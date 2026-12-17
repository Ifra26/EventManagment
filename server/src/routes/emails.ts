import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { db, withTransaction } from '../db.js';
import { AuthedRequest, requireAuth, requireEventAccess } from '../utils/auth.js';
import { ensureDefaultEmailTemplatesForUser, replacePlaceholders } from '../utils/templates.js';
import { sendEmailViaProvider } from '../utils/mailer.js';
import { createNotification, logActivity } from '../utils/notifications.js';

const router = Router();
router.use(requireAuth);

const memUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Email Templates (global + event-scoped)
router.get('/email-templates', (req: AuthedRequest, res) => {
  ensureDefaultEmailTemplatesForUser(req.user!.id);
  const { eventId } = req.query as Record<string, string>;
  const templates = db.prepare(`
    SELECT * FROM email_templates
    WHERE user_id = ? AND (event_id IS NULL OR event_id = ?)
    ORDER BY is_system DESC, created_at DESC
  `).all(req.user!.id, eventId || '');
  res.json({ templates });
});

router.post('/email-templates', (req: AuthedRequest, res) => {
  const { eventId = null, type = 'custom', name, subject, body_html } = req.body || {};
  if (!name || !subject || !body_html) {
    return res.status(400).json({ error: 'Template name, subject, and body are required' });
  }
  const id = uuid();
  db.prepare(`
    INSERT INTO email_templates (id, event_id, user_id, type, name, subject, body_html, is_system)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0)
  `).run(id, eventId || null, req.user!.id, type, name, subject, body_html);

  const template = db.prepare('SELECT * FROM email_templates WHERE id = ?').get(id);
  res.status(201).json({ template });
});

router.put('/email-templates/:id', (req: AuthedRequest, res) => {
  const existing = db.prepare('SELECT * FROM email_templates WHERE id = ? AND user_id = ?').get(req.params.id, req.user!.id) as any;
  if (!existing) return res.status(404).json({ error: 'Template not found' });

  const { name, subject, body_html, type } = req.body || {};
  db.prepare(`
    UPDATE email_templates SET name = ?, subject = ?, body_html = ?, type = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    name ?? existing.name,
    subject ?? existing.subject,
    body_html ?? existing.body_html,
    type ?? existing.type,
    existing.id
  );
  const template = db.prepare('SELECT * FROM email_templates WHERE id = ?').get(existing.id);
  res.json({ template });
});

router.delete('/email-templates/:id', (req: AuthedRequest, res) => {
  const existing = db.prepare('SELECT * FROM email_templates WHERE id = ? AND user_id = ?').get(req.params.id, req.user!.id) as any;
  if (!existing) return res.status(404).json({ error: 'Template not found' });
  if (existing.is_system) {
    return res.status(400).json({ error: 'System templates cannot be deleted, though you can edit them' });
  }
  db.prepare('DELETE FROM email_templates WHERE id = ?').run(existing.id);
  res.json({ message: 'Template deleted' });
});

// Event Email History
router.get('/events/:eventId/emails', requireEventAccess('emails.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { status } = req.query as Record<string, string>;

  let sql = 'SELECT * FROM email_logs WHERE event_id = ?';
  const params: any[] = [eventId];
  if (status && status !== 'all') {
    sql += ' AND status = ?';
    params.push(status);
  }
  sql += ' ORDER BY created_at DESC';

  const emails = db.prepare(sql).all(...params);
  res.json({ emails });
});

// Parse Excel recipients for bulk email without importing them as participants
router.post('/events/:eventId/emails/parse-recipients', requireEventAccess('emails.manage'), memUpload.single('file'), (req: AuthedRequest, res) => {
  if (!req.file) return res.status(400).json({ error: 'No spreadsheet file uploaded' });
  try {
    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });
    const recipients = rows
      .map((row) => {
        const keys = Object.keys(row);
        const emailKey = keys.find((k) => /email|mail/i.test(k)) || '';
        const nameKey = keys.find((k) => /name/i.test(k)) || '';
        const catKey = keys.find((k) => /category|role|type/i.test(k)) || '';
        const orgKey = keys.find((k) => /org|company|univ|inst/i.test(k)) || '';
        return {
          full_name: String(row[nameKey] || 'Recipient').trim(),
          email: String(row[emailKey] || '').trim().toLowerCase(),
          participant_category: String(row[catKey] || 'Guest').trim(),
          organization: String(row[orgKey] || '').trim(),
        };
      })
      .filter((r) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email));

    res.json({ recipients, totalRows: rows.length });
  } catch (err: any) {
    res.status(400).json({ error: `Failed to parse recipient sheet: ${err.message}` });
  }
});

// Generate Personalized Email Drafts (Never sends automatically — waits for organizer review/approval!)
router.post('/events/:eventId/emails/generate', requireEventAccess('emails.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const event = req.eventAccess!.event;
  const {
    templateId = null,
    subjectTemplate,
    bodyTemplate,
    targetMode = 'selected', // 'selected' | 'category' | 'all' | 'custom_list'
    participantIds = [],
    categoryId = '',
    customRecipients = [],
    cc = '',
    bcc = '',
    attachments = [],
  } = req.body || {};

  if (!subjectTemplate || !bodyTemplate) {
    return res.status(400).json({ error: 'Subject and email body template are required' });
  }

  let recipients: Array<{
    participant_id: string | null;
    email: string;
    full_name: string;
    category_name: string;
    participant_code: string;
    organization: string;
    designation: string;
  }> = [];

  if (targetMode === 'custom_list' && Array.isArray(customRecipients)) {
    recipients = customRecipients
      .filter((r: any) => r.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(r.email).trim()))
      .map((r: any) => ({
        participant_id: r.participant_id || null,
        email: String(r.email).trim().toLowerCase(),
        full_name: String(r.full_name || 'Recipient').trim(),
        category_name: String(r.participant_category || 'Guest'),
        participant_code: String(r.participant_code || ''),
        organization: String(r.organization || ''),
        designation: String(r.designation || ''),
      }));
  } else {
    let sql = `
      SELECT p.id as participant_id, p.email, p.full_name, p.participant_code, p.organization, p.designation,
             COALESCE(pc.name, 'Participant') as category_name
      FROM participants p
      LEFT JOIN participant_categories pc ON p.category_id = pc.id
      WHERE p.event_id = ?
    `;
    const params: any[] = [eventId];

    if (targetMode === 'category' && categoryId) {
      sql += ' AND p.category_id = ?';
      params.push(categoryId);
    } else if (targetMode === 'selected') {
      if (!Array.isArray(participantIds) || participantIds.length === 0) {
        return res.status(400).json({ error: 'Select at least one participant' });
      }
      const placeholders = participantIds.map(() => '?').join(',');
      sql += ` AND p.id IN (${placeholders})`;
      params.push(...participantIds);
    }

    recipients = db.prepare(sql).all(...params) as any[];
  }

  if (recipients.length === 0) {
    return res.status(400).json({ error: 'No valid recipients matched your selection' });
  }

  const batchId = recipients.length > 1 ? `batch-${uuid().slice(0, 8)}` : '';
  const createdIds: string[] = [];

  const insert = db.prepare(`
    INSERT INTO email_logs (
      id, event_id, participant_id, template_id, batch_id,
      recipient_email, recipient_name, cc, bcc, subject, body_html, attachments_json, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Draft')
  `);

  withTransaction(() => {
    for (const r of recipients) {
      const ctx = {
        participant_name: r.full_name,
        participant_email: r.email,
        participant_category: r.category_name,
        participant_code: r.participant_code,
        organization: r.organization,
        designation: r.designation,
        event_name: event.name,
        event_date: event.end_date && event.end_date !== event.start_date
          ? `${event.start_date} to ${event.end_date}`
          : event.start_date,
        event_time: `${event.start_time || ''} - ${event.end_time || ''}`.trim(),
        event_venue: event.venue,
        organizer_name: event.organizer_name || req.user!.full_name,
        contact_email: event.contact_email,
      };

      const subj = replacePlaceholders(subjectTemplate, ctx);
      const body = replacePlaceholders(bodyTemplate, ctx);
      const id = uuid();
      insert.run(
        id,
        eventId,
        r.participant_id,
        templateId,
        batchId,
        r.email,
        r.full_name,
        cc,
        bcc,
        subj,
        body,
        JSON.stringify(attachments || [])
      );
      createdIds.push(id);
    }
  });

  const placeholders = createdIds.map(() => '?').join(',');
  const drafts = db.prepare(`SELECT * FROM email_logs WHERE id IN (${placeholders})`).all(...createdIds);

  res.status(201).json({
    drafts,
    batchId,
    count: drafts.length,
    message: `Generated ${drafts.length} personalized draft(s) for review. Approve and send when ready.`,
  });
});

// Edit Draft Before Sending
router.put('/events/:eventId/emails/:emailId', requireEventAccess('emails.manage'), (req: AuthedRequest, res) => {
  const { eventId, emailId } = req.params;
  const existing = db.prepare('SELECT * FROM email_logs WHERE id = ? AND event_id = ?').get(emailId, eventId) as any;
  if (!existing) return res.status(404).json({ error: 'Email record not found' });

  const { subject, body_html, recipient_email, cc, bcc, attachments } = req.body || {};
  db.prepare(`
    UPDATE email_logs
    SET subject = ?, body_html = ?, recipient_email = ?, cc = ?, bcc = ?, attachments_json = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    subject ?? existing.subject,
    body_html ?? existing.body_html,
    recipient_email ?? existing.recipient_email,
    cc ?? existing.cc,
    bcc ?? existing.bcc,
    attachments !== undefined ? JSON.stringify(attachments) : existing.attachments_json,
    emailId
  );

  const updated = db.prepare('SELECT * FROM email_logs WHERE id = ?').get(emailId);
  res.json({ email: updated });
});

async function dispatchSingleEmail(emailRow: any, userId: string) {
  let attachments: Array<{ filename: string; path: string }> = [];
  try {
    attachments = JSON.parse(emailRow.attachments_json || '[]');
  } catch {
    attachments = [];
  }

  const result = await sendEmailViaProvider({
    userId,
    to: emailRow.recipient_email,
    cc: emailRow.cc || undefined,
    bcc: emailRow.bcc || undefined,
    subject: emailRow.subject,
    bodyHtml: emailRow.body_html,
    attachments,
  });

  if (result.success) {
    db.prepare(`
      UPDATE email_logs
      SET status = 'Sent', error_message = '', preview_url = ?, provider_message_id = ?, sent_at = datetime('now'), updated_at = datetime('now')
      WHERE id = ?
    `).run(result.previewUrl || '', result.messageId || '', emailRow.id);
  } else {
    db.prepare(`
      UPDATE email_logs
      SET status = 'Failed', error_message = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(result.error || 'Unknown SMTP failure', emailRow.id);
  }

  return result;
}

// Send Single Approved Email
router.post('/events/:eventId/emails/:emailId/send', requireEventAccess('emails.manage'), async (req: AuthedRequest, res) => {
  const { eventId, emailId } = req.params;
  const emailRow = db.prepare('SELECT * FROM email_logs WHERE id = ? AND event_id = ?').get(emailId, eventId) as any;
  if (!emailRow) return res.status(404).json({ error: 'Email record not found' });

  const result = await dispatchSingleEmail(emailRow, req.user!.id);
  const updated = db.prepare('SELECT * FROM email_logs WHERE id = ?').get(emailId);

  if (!result.success) {
    createNotification({
      userId: req.user!.id,
      eventId,
      type: 'email_failed',
      title: 'Email Delivery Failed',
      message: `Failed sending to ${emailRow.recipient_email}: ${result.error}`,
      link: `/events/${eventId}/emails`,
    });
    return res.status(502).json({ error: result.error, email: updated });
  }

  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Sent Email',
    details: `Sent "${emailRow.subject}" to ${emailRow.recipient_email}`,
  });

  res.json({ email: updated, previewUrl: result.previewUrl });
});

// Send Approved Batch Individually (Privacy-Protected: one SMTP message per recipient!)
router.post('/events/:eventId/emails/send-batch', requireEventAccess('emails.manage'), async (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { emailIds } = req.body || {};
  if (!Array.isArray(emailIds) || emailIds.length === 0) {
    return res.status(400).json({ error: 'emailIds array is required' });
  }

  const placeholders = emailIds.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT * FROM email_logs WHERE event_id = ? AND id IN (${placeholders})`)
    .all(eventId, ...emailIds) as any[];

  let sentCount = 0;
  let failedCount = 0;
  const results: Array<{ id: string; recipient: string; success: boolean; previewUrl?: string; error?: string }> = [];

  for (const row of rows) {
    const result = await dispatchSingleEmail(row, req.user!.id);
    if (result.success) {
      sentCount++;
    } else {
      failedCount++;
    }
    results.push({
      id: row.id,
      recipient: row.recipient_email,
      success: result.success,
      previewUrl: result.previewUrl,
      error: result.error,
    });
  }

  if (failedCount > 0) {
    createNotification({
      userId: req.user!.id,
      eventId,
      type: 'email_failed',
      title: 'Some Bulk Emails Failed',
      message: `Sent ${sentCount} emails, ${failedCount} failed in ${req.eventAccess!.event.name}.`,
      link: `/events/${eventId}/emails`,
    });
  } else {
    createNotification({
      userId: req.user!.id,
      eventId,
      type: 'bulk_success',
      title: 'Bulk Emails Dispatched',
      message: `Successfully sent ${sentCount} personalized individual emails for ${req.eventAccess!.event.name}.`,
      link: `/events/${eventId}/emails`,
    });
  }

  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Bulk Email Send',
    details: `Dispatched ${sentCount} sent, ${failedCount} failed`,
  });

  res.json({ sentCount, failedCount, results });
});

router.post('/events/:eventId/emails/:emailId/retry', requireEventAccess('emails.manage'), async (req: AuthedRequest, res) => {
  const { eventId, emailId } = req.params;
  const emailRow = db.prepare('SELECT * FROM email_logs WHERE id = ? AND event_id = ?').get(emailId, eventId) as any;
  if (!emailRow) return res.status(404).json({ error: 'Email record not found' });

  const result = await dispatchSingleEmail(emailRow, req.user!.id);
  const updated = db.prepare('SELECT * FROM email_logs WHERE id = ?').get(emailId);
  if (!result.success) {
    return res.status(502).json({ error: result.error, email: updated });
  }
  res.json({ email: updated, previewUrl: result.previewUrl });
});

router.delete('/events/:eventId/emails/:emailId', requireEventAccess('emails.manage'), (req: AuthedRequest, res) => {
  const { eventId, emailId } = req.params;
  db.prepare('DELETE FROM email_logs WHERE id = ? AND event_id = ?').run(emailId, eventId);
  res.json({ message: 'Email record deleted' });
});

export default router;
