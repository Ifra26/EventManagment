import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { db } from '../db.js';
import { AuthedRequest, ROLE_PERMISSIONS, requireAuth, requireEventAccess } from '../utils/auth.js';
import { createNotification, logActivity } from '../utils/notifications.js';

const router = Router({ mergeParams: true });
router.use(requireAuth);

router.get('/', requireEventAccess('events.view'), (req: AuthedRequest, res) => {
  const members = db.prepare(`
    SELECT etm.*,
      (SELECT COUNT(*) FROM event_tasks t WHERE t.assigned_to = etm.id) as task_count,
      (SELECT COUNT(*) FROM event_tasks t WHERE t.assigned_to = etm.id AND t.status = 'Completed') as completed_task_count
    FROM event_team_members etm
    WHERE etm.event_id = ?
    ORDER BY etm.created_at ASC
  `).all(req.params.eventId);

  res.json({ members, rolePermissions: ROLE_PERMISSIONS });
});

router.post('/', requireEventAccess('team.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { full_name, email, phone = '', role = 'Volunteer', permissions = [], responsibilities = '' } = req.body || {};
  if (!full_name || !email) {
    return res.status(400).json({ error: 'Name and email are required' });
  }

  const dup = db.prepare('SELECT id FROM event_team_members WHERE event_id = ? AND LOWER(email) = LOWER(?)').get(eventId, email);
  if (dup) return res.status(409).json({ error: 'This team member is already added to the event' });

  const matchedUser = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(email) as any;
  const id = uuid();
  const effectivePerms = Array.isArray(permissions) && permissions.length > 0 ? permissions : ROLE_PERMISSIONS[role] || [];

  db.prepare(`
    INSERT INTO event_team_members (id, event_id, user_id, full_name, email, phone, role, permissions_json, responsibilities)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, eventId, matchedUser?.id || null, full_name.trim(), email.trim().toLowerCase(), phone, role, JSON.stringify(effectivePerms), responsibilities);

  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Added Team Member',
    details: `Added ${full_name.trim()} as ${role}`,
  });

  if (matchedUser?.id && matchedUser.id !== req.user!.id) {
    createNotification({
      userId: matchedUser.id,
      eventId,
      type: 'task',
      title: 'Added to Event Team',
      message: `You were added as ${role} for ${req.eventAccess!.event.name}.`,
      link: `/events/${eventId}`,
    });
  }

  res.status(201).json({ member: db.prepare('SELECT * FROM event_team_members WHERE id = ?').get(id) });
});

router.put('/:memberId', requireEventAccess('team.manage'), (req: AuthedRequest, res) => {
  const { eventId, memberId } = req.params;
  const existing = db.prepare('SELECT * FROM event_team_members WHERE id = ? AND event_id = ?').get(memberId, eventId) as any;
  if (!existing) return res.status(404).json({ error: 'Team member not found' });

  const b = req.body || {};
  const nextRole = b.role ?? existing.role;
  const nextPerms =
    b.permissions !== undefined
      ? JSON.stringify(b.permissions)
      : b.role && b.role !== existing.role
        ? JSON.stringify(ROLE_PERMISSIONS[b.role] || [])
        : existing.permissions_json;

  db.prepare(`
    UPDATE event_team_members SET
      full_name = ?, phone = ?, role = ?, permissions_json = ?, responsibilities = ?, status = ?
    WHERE id = ?
  `).run(
    b.full_name ?? existing.full_name,
    b.phone ?? existing.phone,
    nextRole,
    nextPerms,
    b.responsibilities ?? existing.responsibilities,
    b.status ?? existing.status,
    memberId
  );

  res.json({ member: db.prepare('SELECT * FROM event_team_members WHERE id = ?').get(memberId) });
});

router.delete('/:memberId', requireEventAccess('team.manage'), (req: AuthedRequest, res) => {
  const { eventId, memberId } = req.params;
  const member = db.prepare('SELECT * FROM event_team_members WHERE id = ? AND event_id = ?').get(memberId, eventId) as any;
  if (!member) return res.status(404).json({ error: 'Team member not found' });
  if (member.user_id === req.eventAccess!.event.owner_id) {
    return res.status(400).json({ error: 'Cannot remove the primary event owner' });
  }
  db.prepare('DELETE FROM event_team_members WHERE id = ?').run(memberId);
  res.json({ message: 'Team member removed' });
});

// Event Tasks
router.get('/tasks', requireEventAccess('events.view'), (req: AuthedRequest, res) => {
  const tasks = db.prepare(`
    SELECT t.*, m.full_name as assignee_name, m.role as assignee_role
    FROM event_tasks t
    LEFT JOIN event_team_members m ON t.assigned_to = m.id
    WHERE t.event_id = ?
    ORDER BY
      CASE t.status WHEN 'Pending' THEN 1 WHEN 'In Progress' THEN 2 ELSE 3 END,
      t.created_at DESC
  `).all(req.params.eventId);

  res.json({ tasks });
});

router.post('/tasks', requireEventAccess('team.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { title, description = '', assigned_to = null, priority = 'Medium', status = 'Pending', due_date = '' } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Task title is required' });

  const id = uuid();
  db.prepare(`
    INSERT INTO event_tasks (id, event_id, assigned_to, title, description, priority, status, due_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, eventId, assigned_to || null, title.trim(), description, priority, status, due_date);

  createNotification({
    userId: req.user!.id,
    eventId,
    type: 'task',
    title: 'New Task Assigned',
    message: `Task "${title.trim()}" added to ${req.eventAccess!.event.name}.`,
    link: `/events/${eventId}/team`,
  });

  const task = db.prepare(`
    SELECT t.*, m.full_name as assignee_name, m.role as assignee_role
    FROM event_tasks t LEFT JOIN event_team_members m ON t.assigned_to = m.id
    WHERE t.id = ?
  `).get(id);
  res.status(201).json({ task });
});

router.put('/tasks/:taskId', requireEventAccess('events.view'), (req: AuthedRequest, res) => {
  const { eventId, taskId } = req.params;
  const existing = db.prepare('SELECT * FROM event_tasks WHERE id = ? AND event_id = ?').get(taskId, eventId) as any;
  if (!existing) return res.status(404).json({ error: 'Task not found' });

  const b = req.body || {};
  db.prepare(`
    UPDATE event_tasks SET
      title = ?, description = ?, assigned_to = ?, priority = ?, status = ?, due_date = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.title ?? existing.title,
    b.description ?? existing.description,
    b.assigned_to === undefined ? existing.assigned_to : b.assigned_to || null,
    b.priority ?? existing.priority,
    b.status ?? existing.status,
    b.due_date ?? existing.due_date,
    taskId
  );

  const task = db.prepare(`
    SELECT t.*, m.full_name as assignee_name, m.role as assignee_role
    FROM event_tasks t LEFT JOIN event_team_members m ON t.assigned_to = m.id
    WHERE t.id = ?
  `).get(taskId);
  res.json({ task });
});

router.delete('/tasks/:taskId', requireEventAccess('team.manage'), (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM event_tasks WHERE id = ? AND event_id = ?').run(req.params.taskId, req.params.eventId);
  res.json({ message: 'Task deleted' });
});

export default router;
