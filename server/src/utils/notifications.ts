import { v4 as uuid } from 'uuid';
import { db } from '../db.js';

export function createNotification(params: {
  userId: string;
  eventId?: string | null;
  type: 'registration' | 'event_update' | 'task' | 'email_failed' | 'bulk_success' | 'upcoming_event' | 'activity';
  title: string;
  message: string;
  link?: string;
}) {
  db.prepare(`
    INSERT INTO notifications (id, user_id, event_id, type, title, message, link)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    uuid(),
    params.userId,
    params.eventId || null,
    params.type,
    params.title,
    params.message,
    params.link || ''
  );
}

export function logActivity(params: {
  userId: string;
  eventId?: string | null;
  action: string;
  details?: string;
}) {
  db.prepare(`
    INSERT INTO activity_logs (id, user_id, event_id, action, details)
    VALUES (?, ?, ?, ?, ?)
  `).run(uuid(), params.userId, params.eventId || null, params.action, params.details || '');
}
