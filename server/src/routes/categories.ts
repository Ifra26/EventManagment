import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../db.js';
import { AuthedRequest, requireAuth, requireEventAccess } from '../utils/auth.js';
import { logActivity } from '../utils/notifications.js';

const router = Router({ mergeParams: true });
router.use(requireAuth);

router.get('/', requireEventAccess('events.view'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const categories = db.prepare(`
    SELECT pc.*,
      (SELECT COUNT(*) FROM participants p WHERE p.category_id = pc.id) as participant_count,
      (SELECT COUNT(*) FROM participants p WHERE p.category_id = pc.id AND p.attendance_status = 'Checked In') as checked_in_count
    FROM participant_categories pc
    WHERE pc.event_id = ?
    ORDER BY pc.created_at ASC
  `).all(eventId);

  res.json({ categories });
});

router.post('/', requireEventAccess('categories.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { name, description = '', color = '#4f46e5', badge_label = '' } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Category name is required' });
  }

  const trimmed = String(name).trim();
  const dup = db
    .prepare('SELECT id FROM participant_categories WHERE event_id = ? AND LOWER(name) = LOWER(?)')
    .get(eventId, trimmed);
  if (dup) {
    return res.status(409).json({ error: 'A category with this name already exists in this event' });
  }

  const id = uuid();
  db.prepare(`
    INSERT INTO participant_categories (id, event_id, name, description, color, badge_label)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, eventId, trimmed, description, color, badge_label || trimmed.toUpperCase());

  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Created Category',
    details: `Added participant category "${trimmed}"`,
  });

  const category = db.prepare('SELECT * FROM participant_categories WHERE id = ?').get(id);
  res.status(201).json({ category });
});

router.put('/:catId', requireEventAccess('categories.manage'), (req: AuthedRequest, res) => {
  const { eventId, catId } = req.params;
  const existing = db
    .prepare('SELECT * FROM participant_categories WHERE id = ? AND event_id = ?')
    .get(catId, eventId) as any;
  if (!existing) {
    return res.status(404).json({ error: 'Category not found' });
  }

  const { name, description, color, badge_label } = req.body || {};
  db.prepare(`
    UPDATE participant_categories
    SET name = ?, description = ?, color = ?, badge_label = ?
    WHERE id = ?
  `).run(
    name ? String(name).trim() : existing.name,
    description ?? existing.description,
    color ?? existing.color,
    badge_label ?? existing.badge_label,
    catId
  );

  const updated = db.prepare('SELECT * FROM participant_categories WHERE id = ?').get(catId);
  res.json({ category: updated });
});

router.delete('/:catId', requireEventAccess('categories.manage'), (req: AuthedRequest, res) => {
  const { eventId, catId } = req.params;
  const existing = db
    .prepare('SELECT * FROM participant_categories WHERE id = ? AND event_id = ?')
    .get(catId, eventId) as any;
  if (!existing) {
    return res.status(404).json({ error: 'Category not found' });
  }

  db.prepare('DELETE FROM participant_categories WHERE id = ?').run(catId);
  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Deleted Category',
    details: `Deleted participant category "${existing.name}"`,
  });
  res.json({ message: 'Category deleted' });
});

export default router;
