import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../db.js';
import { AuthedRequest, requireAuth, requireEventAccess } from '../utils/auth.js';
import { createNotification, logActivity } from '../utils/notifications.js';

const router = Router({ mergeParams: true });
router.use(requireAuth);

router.get('/', requireEventAccess('events.view'), (req: AuthedRequest, res) => {
  const announcements = db.prepare(`
    SELECT a.*, u.full_name as author_name
    FROM announcements a
    LEFT JOIN users u ON a.created_by = u.id
    WHERE a.event_id = ?
    ORDER BY a.created_at DESC
  `).all(req.params.eventId);

  res.json({ announcements });
});

router.post('/', requireEventAccess('announcements.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const {
    title,
    content_html,
    target_category_ids = [],
    attachments = [],
    image_url = '',
    status = 'Draft',
    scheduled_at = '',
  } = req.body || {};

  if (!title || !content_html) {
    return res.status(400).json({ error: 'Announcement title and content are required' });
  }

  const id = uuid();
  const publishedAt = status === 'Published' ? new Date().toISOString() : '';

  db.prepare(`
    INSERT INTO announcements (
      id, event_id, title, content_html, target_category_ids_json, attachments_json,
      image_url, status, scheduled_at, published_at, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    eventId,
    title.trim(),
    content_html,
    JSON.stringify(target_category_ids),
    JSON.stringify(attachments),
    image_url,
    status,
    scheduled_at,
    publishedAt,
    req.user!.id
  );

  logActivity({
    userId: req.user!.id,
    eventId,
    action: status === 'Published' ? 'Published Announcement' : 'Created Announcement',
    details: title.trim(),
  });

  const announcement = db.prepare('SELECT * FROM announcements WHERE id = ?').get(id);
  res.status(201).json({ announcement });
});

router.put('/:annId', requireEventAccess('announcements.manage'), (req: AuthedRequest, res) => {
  const { eventId, annId } = req.params;
  const existing = db.prepare('SELECT * FROM announcements WHERE id = ? AND event_id = ?').get(annId, eventId) as any;
  if (!existing) return res.status(404).json({ error: 'Announcement not found' });

  const b = req.body || {};
  const nextStatus = b.status ?? existing.status;
  const publishedAt =
    nextStatus === 'Published' && !existing.published_at ? new Date().toISOString() : existing.published_at;

  db.prepare(`
    UPDATE announcements SET
      title = ?, content_html = ?, target_category_ids_json = ?, attachments_json = ?,
      image_url = ?, status = ?, scheduled_at = ?, published_at = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.title ?? existing.title,
    b.content_html ?? existing.content_html,
    b.target_category_ids !== undefined ? JSON.stringify(b.target_category_ids) : existing.target_category_ids_json,
    b.attachments !== undefined ? JSON.stringify(b.attachments) : existing.attachments_json,
    b.image_url ?? existing.image_url,
    nextStatus,
    b.scheduled_at ?? existing.scheduled_at,
    publishedAt,
    annId
  );

  const announcement = db.prepare('SELECT * FROM announcements WHERE id = ?').get(annId);
  res.json({ announcement });
});

router.delete('/:annId', requireEventAccess('announcements.manage'), (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM announcements WHERE id = ? AND event_id = ?').run(req.params.annId, req.params.eventId);
  res.json({ message: 'Announcement deleted' });
});

// Publish and optionally stage personalized email drafts in Email Center for organizer review
router.post('/:annId/publish', requireEventAccess('announcements.manage'), (req: AuthedRequest, res) => {
  const { eventId, annId } = req.params;
  const { createEmailDrafts = false } = req.body || {};
  const ann = db.prepare('SELECT * FROM announcements WHERE id = ? AND event_id = ?').get(annId, eventId) as any;
  if (!ann) return res.status(404).json({ error: 'Announcement not found' });

  const now = new Date().toISOString();
  db.prepare(`UPDATE announcements SET status = 'Published', published_at = ?, updated_at = datetime('now') WHERE id = ?`).run(
    now,
    annId
  );

  let draftsCreated = 0;
  if (createEmailDrafts) {
    let targetCatIds: string[] = [];
    try {
      targetCatIds = JSON.parse(ann.target_category_ids_json || '[]');
    } catch {
      targetCatIds = [];
    }

    let sql = 'SELECT id, full_name, email FROM participants WHERE event_id = ?';
    const params: any[] = [eventId];
    if (targetCatIds.length > 0) {
      const ph = targetCatIds.map(() => '?').join(',');
      sql += ` AND category_id IN (${ph})`;
      params.push(...targetCatIds);
    }

    const recipients = db.prepare(sql).all(...params) as any[];
    const event = req.eventAccess!.event;
    const batchId = `ann-${annId.slice(0, 8)}`;

    const insertEmail = db.prepare(`
      INSERT INTO email_logs (id, event_id, participant_id, batch_id, recipient_email, recipient_name, subject, body_html, attachments_json, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Draft')
    `);

    for (const r of recipients) {
      const body = `<p>Dear <strong>${r.full_name}</strong>,</p>${ann.content_html}<p>Best regards,<br/><strong>${event.organizer_name || req.user!.full_name}</strong></p>`;
      insertEmail.run(
        uuid(),
        eventId,
        r.id,
        batchId,
        r.email,
        r.full_name,
        `[${event.name}] ${ann.title}`,
        body,
        ann.attachments_json || '[]'
      );
      draftsCreated++;
    }
  }

  createNotification({
    userId: req.user!.id,
    eventId,
    type: 'event_update',
    title: 'Announcement Published',
    message: `"${ann.title}" was published.${draftsCreated ? ` ${draftsCreated} email draft(s) staged in Email Center for review.` : ''}`,
    link: draftsCreated ? `/events/${eventId}/emails` : `/events/${eventId}/announcements`,
  });

  res.json({
    announcement: db.prepare('SELECT * FROM announcements WHERE id = ?').get(annId),
    draftsCreated,
  });
});

export default router;
