import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { z } from 'zod';
import { db, withTransaction } from '../db.js';
import { AuthedRequest, requireAuth, requireEventAccess } from '../utils/auth.js';
import { createNotification, logActivity } from '../utils/notifications.js';
import { getOrCreateBrandKit } from './brandKit.js';

const router = Router();
router.use(requireAuth);

const eventSchema = z.object({
  name: z.string().min(2, 'Event name is required'),
  logo_url: z.string().optional().default(''),
  banner_url: z.string().optional().default(''),
  description: z.string().optional().default(''),
  category: z.string().optional().default('Conferences & Seminars'),
  event_type: z.string().optional().default(''),
  theme_preset: z.string().optional().default(''),
  visual_style: z.string().optional().default(''),
  secondary_color: z.string().optional().default(''),
  background_color: z.string().optional().default(''),
  font_family: z.string().optional().default(''),
  custom_metadata_json: z.string().optional().default('{}'),
  start_date: z.string().min(1, 'Event start date is required'),
  end_date: z.string().optional().default(''),
  start_time: z.string().optional().default('09:00'),
  end_time: z.string().optional().default('17:00'),
  venue: z.string().min(1, 'Venue/location is required'),
  reg_start_date: z.string().optional().default(''),
  reg_end_date: z.string().optional().default(''),
  organizer_name: z.string().optional().default(''),
  contact_email: z.string().optional().default(''),
  contact_phone: z.string().optional().default(''),
  website_url: z.string().optional().default(''),
  social_links_json: z.string().optional().default('{}'),
  theme_color: z.string().optional().default('#6254E8'),
  accent_color: z.string().optional().default('#8B5CF6'),
  branding_json: z.string().optional().default('{}'),
  status: z.enum(['Draft', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled']).optional().default('Upcoming'),
});

function createDefaultTemplatesForEvent(eventId: string, organizerName: string, themeColor: string, accentColor: string) {
  db.prepare(`
    INSERT INTO id_card_templates (id, event_id, name, layout, primary_color, secondary_color, text_color)
    VALUES (?, ?, 'Modern Event Pass', 'modern', ?, '#0f172a', '#ffffff')
  `).run(uuid(), eventId, themeColor || '#4f46e5');

  db.prepare(`
    INSERT INTO certificate_templates (id, event_id, name, cert_type, layout, title_text, subtitle_text, body_template, primary_color, accent_color, signatory_name, signatory_title)
    VALUES (?, ?, 'Official Participation Certificate', 'Participation', 'classic_gold', 'Certificate of Participation', 'This certificate is proudly presented to', 'for active participation in {event_name} held on {event_date} at {event_venue}.', '#1e293b', ?, ?, 'Lead Organizer')
  `).run(uuid(), eventId, accentColor || '#d97706', organizerName || 'Event Organizer');
}

router.get('/', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const userEmail = req.user!.email;

  const events = db.prepare(`
    SELECT DISTINCT e.*,
      CASE WHEN e.owner_id = ? THEN 'Main Organizer' ELSE COALESCE(etm.role, 'Member') END as user_role,
      (SELECT COUNT(*) FROM participants p WHERE p.event_id = e.id) as participant_count,
      (SELECT COUNT(*) FROM participants p WHERE p.event_id = e.id AND p.attendance_status = 'Checked In') as checked_in_count,
      (SELECT COUNT(*) FROM participant_categories pc WHERE pc.event_id = e.id) as category_count,
      (SELECT COUNT(*) FROM email_logs el WHERE el.event_id = e.id AND el.status = 'Sent') as emails_sent_count,
      (SELECT COUNT(*) FROM id_cards ic WHERE ic.event_id = e.id) as id_cards_count,
      (SELECT COUNT(*) FROM certificates c WHERE c.event_id = e.id) as certificates_count,
      (SELECT COUNT(*) FROM designs d WHERE d.event_id = e.id) as designs_count
    FROM events e
    LEFT JOIN event_team_members etm ON etm.event_id = e.id AND (etm.user_id = ? OR LOWER(etm.email) = LOWER(?)) AND etm.status = 'Active'
    WHERE e.owner_id = ? OR etm.id IS NOT NULL
    ORDER BY e.created_at DESC
  `).all(userId, userId, userEmail, userId);

  res.json({ events });
});

router.post('/', (req: AuthedRequest, res) => {
  const parsed = eventSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid event payload' });
  }

  const data = parsed.data;
  const eventId = uuid();
  const orgName = data.organizer_name || req.user!.full_name;

  withTransaction(() => {
    db.prepare(`
      INSERT INTO events (
        id, owner_id, name, logo_url, banner_url, description, category,
        event_type, theme_preset, visual_style, secondary_color, background_color, font_family, custom_metadata_json,
        start_date, end_date, start_time, end_time, venue,
        reg_start_date, reg_end_date, organizer_name, contact_email, contact_phone,
        website_url, social_links_json, theme_color, accent_color, branding_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      eventId,
      req.user!.id,
      data.name,
      data.logo_url,
      data.banner_url,
      data.description,
      data.category,
      data.event_type,
      data.theme_preset,
      data.visual_style,
      data.secondary_color,
      data.background_color,
      data.font_family,
      data.custom_metadata_json,
      data.start_date,
      data.end_date || data.start_date,
      data.start_time,
      data.end_time,
      data.venue,
      data.reg_start_date,
      data.reg_end_date,
      orgName,
      data.contact_email || req.user!.email,
      data.contact_phone || req.user!.phone,
      data.website_url,
      data.social_links_json,
      data.theme_color,
      data.accent_color,
      data.branding_json,
      data.status
    );

    db.prepare(`
      INSERT INTO event_team_members (id, event_id, user_id, full_name, email, phone, role, responsibilities)
      VALUES (?, ?, ?, ?, ?, ?, 'Main Organizer', 'Full event administration and oversight')
    `).run(uuid(), eventId, req.user!.id, req.user!.full_name, req.user!.email, req.user!.phone || '');

    createDefaultTemplatesForEvent(eventId, orgName, data.theme_color, data.accent_color);

    createNotification({
      userId: req.user!.id,
      eventId,
      type: 'event_update',
      title: 'Event Created',
      message: `"${data.name}" has been created (${data.status}).`,
      link: `/events/${eventId}`,
    });

    logActivity({
      userId: req.user!.id,
      eventId,
      action: 'Created Event',
      details: `Created event "${data.name}"`,
    });
  });

  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as any;
  getOrCreateBrandKit(event);
  res.status(201).json({ event });
});

router.get('/:id', requireEventAccess('events.view'), (req: AuthedRequest, res) => {
  const event = req.eventAccess!.event;
  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM participants WHERE event_id = ?) as total_participants,
      (SELECT COUNT(*) FROM participants WHERE event_id = ? AND attendance_status = 'Checked In') as checked_in,
      (SELECT COUNT(*) FROM participants WHERE event_id = ? AND attendance_status = 'Absent') as absent,
      (SELECT COUNT(*) FROM participant_categories WHERE event_id = ?) as total_categories,
      (SELECT COUNT(*) FROM email_logs WHERE event_id = ? AND status = 'Sent') as emails_sent,
      (SELECT COUNT(*) FROM email_logs WHERE event_id = ? AND status = 'Draft') as email_drafts,
      (SELECT COUNT(*) FROM email_logs WHERE event_id = ? AND status = 'Failed') as email_failed,
      (SELECT COUNT(*) FROM id_cards WHERE event_id = ?) as id_cards_generated,
      (SELECT COUNT(*) FROM certificates WHERE event_id = ?) as certificates_generated,
      (SELECT COUNT(*) FROM announcements WHERE event_id = ?) as announcements_count,
      (SELECT COUNT(*) FROM event_team_members WHERE event_id = ?) as team_count,
      (SELECT COUNT(*) FROM designs WHERE event_id = ?) as designs_count
  `).get(
    event.id, event.id, event.id, event.id, event.id,
    event.id, event.id, event.id, event.id, event.id, event.id, event.id
  );

  res.json({
    event,
    stats,
    access: {
      role: req.eventAccess!.role,
      permissions: req.eventAccess!.permissions,
      isOwner: req.eventAccess!.isOwner,
    },
  });
});

router.put('/:id', requireEventAccess('events.edit'), (req: AuthedRequest, res) => {
  const parsed = eventSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid input' });
  }
  const existing = req.eventAccess!.event;
  const d = parsed.data;

  db.prepare(`
    UPDATE events SET
      name = ?, logo_url = ?, banner_url = ?, description = ?, category = ?,
      event_type = ?, theme_preset = ?, visual_style = ?, secondary_color = ?, background_color = ?, font_family = ?, custom_metadata_json = ?,
      start_date = ?, end_date = ?, start_time = ?, end_time = ?, venue = ?,
      reg_start_date = ?, reg_end_date = ?, organizer_name = ?, contact_email = ?,
      contact_phone = ?, website_url = ?, social_links_json = ?, theme_color = ?,
      accent_color = ?, branding_json = ?, status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    d.name ?? existing.name,
    d.logo_url ?? existing.logo_url,
    d.banner_url ?? existing.banner_url,
    d.description ?? existing.description,
    d.category ?? existing.category,
    d.event_type ?? existing.event_type ?? '',
    d.theme_preset ?? existing.theme_preset ?? '',
    d.visual_style ?? existing.visual_style ?? '',
    d.secondary_color ?? existing.secondary_color ?? '',
    d.background_color ?? existing.background_color ?? '',
    d.font_family ?? existing.font_family ?? '',
    d.custom_metadata_json ?? existing.custom_metadata_json ?? '{}',
    d.start_date ?? existing.start_date,
    d.end_date ?? existing.end_date,
    d.start_time ?? existing.start_time,
    d.end_time ?? existing.end_time,
    d.venue ?? existing.venue,
    d.reg_start_date ?? existing.reg_start_date,
    d.reg_end_date ?? existing.reg_end_date,
    d.organizer_name ?? existing.organizer_name,
    d.contact_email ?? existing.contact_email,
    d.contact_phone ?? existing.contact_phone,
    d.website_url ?? existing.website_url,
    d.social_links_json ?? existing.social_links_json,
    d.theme_color ?? existing.theme_color,
    d.accent_color ?? existing.accent_color,
    d.branding_json ?? existing.branding_json,
    d.status ?? existing.status,
    existing.id
  );

  logActivity({
    userId: req.user!.id,
    eventId: existing.id,
    action: 'Updated Event',
    details: `Updated settings for "${d.name ?? existing.name}"`,
  });

  const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(existing.id);
  res.json({ event: updated });
});

router.delete('/:id', requireEventAccess('events.edit'), (req: AuthedRequest, res) => {
  const existing = req.eventAccess!.event;
  if (!req.eventAccess!.isOwner) {
    return res.status(403).json({ error: 'Only the event owner can delete this event' });
  }
  db.prepare('DELETE FROM events WHERE id = ?').run(existing.id);
  logActivity({
    userId: req.user!.id,
    eventId: null,
    action: 'Deleted Event',
    details: `Deleted event "${existing.name}"`,
  });
  res.json({ message: 'Event deleted successfully' });
});

router.post('/:id/duplicate', requireEventAccess('events.view'), (req: AuthedRequest, res) => {
  const src = req.eventAccess!.event;
  const newEventId = uuid();
  const newName = req.body?.name || `${src.name} (Copy)`;

  withTransaction(() => {
    db.prepare(`
      INSERT INTO events (
        id, owner_id, name, logo_url, banner_url, description, category,
        event_type, theme_preset, visual_style, secondary_color, background_color, font_family, custom_metadata_json,
        start_date, end_date, start_time, end_time, venue,
        reg_start_date, reg_end_date, organizer_name, contact_email, contact_phone,
        website_url, social_links_json, theme_color, accent_color, branding_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Draft')
    `).run(
      newEventId,
      req.user!.id,
      newName,
      src.logo_url,
      src.banner_url,
      src.description,
      src.category,
      src.event_type || '',
      src.theme_preset || '',
      src.visual_style || '',
      src.secondary_color || '',
      src.background_color || '',
      src.font_family || '',
      src.custom_metadata_json || '{}',
      src.start_date,
      src.end_date,
      src.start_time,
      src.end_time,
      src.venue,
      src.reg_start_date,
      src.reg_end_date,
      src.organizer_name,
      src.contact_email,
      src.contact_phone,
      src.website_url,
      src.social_links_json,
      src.theme_color,
      src.accent_color,
      src.branding_json
    );

    // Copy categories
    const cats = db.prepare('SELECT * FROM participant_categories WHERE event_id = ?').all(src.id) as any[];
    for (const c of cats) {
      db.prepare(`
        INSERT INTO participant_categories (id, event_id, name, description, color, badge_label)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(uuid(), newEventId, c.name, c.description, c.color, c.badge_label);
    }

    // Copy ID card & cert templates
    const idTpls = db.prepare('SELECT * FROM id_card_templates WHERE event_id = ?').all(src.id) as any[];
    for (const t of idTpls) {
      db.prepare(`
        INSERT INTO id_card_templates (id, event_id, name, layout, primary_color, secondary_color, text_color, show_photo, show_qr, show_org, show_designation, show_category, custom_footer)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(uuid(), newEventId, t.name, t.layout, t.primary_color, t.secondary_color, t.text_color, t.show_photo, t.show_qr, t.show_org, t.show_designation, t.show_category, t.custom_footer);
    }

    const certTpls = db.prepare('SELECT * FROM certificate_templates WHERE event_id = ?').all(src.id) as any[];
    for (const ct of certTpls) {
      db.prepare(`
        INSERT INTO certificate_templates (id, event_id, name, cert_type, layout, title_text, subtitle_text, body_template, primary_color, accent_color, signatory_name, signatory_title, signature_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(uuid(), newEventId, ct.name, ct.cert_type, ct.layout, ct.title_text, ct.subtitle_text, ct.body_template, ct.primary_color, ct.accent_color, ct.signatory_name, ct.signatory_title, ct.signature_url);
    }

    db.prepare(`
      INSERT INTO event_team_members (id, event_id, user_id, full_name, email, phone, role, responsibilities)
      VALUES (?, ?, ?, ?, ?, ?, 'Main Organizer', 'Full event administration and oversight')
    `).run(uuid(), newEventId, req.user!.id, req.user!.full_name, req.user!.email, req.user!.phone || '');

    logActivity({
      userId: req.user!.id,
      eventId: newEventId,
      action: 'Duplicated Event',
      details: `Duplicated "${src.name}" into "${newName}"`,
    });
  });

  const cloned = db.prepare('SELECT * FROM events WHERE id = ?').get(newEventId);
  res.status(201).json({ event: cloned });
});

router.get('/:id/analytics', requireEventAccess('analytics.view'), (req: AuthedRequest, res) => {
  const eventId = req.params.id;

  const categoryStats = db.prepare(`
    SELECT COALESCE(pc.name, 'Uncategorized') as name,
           COALESCE(pc.color, '#64748b') as color,
           COUNT(p.id) as total,
           SUM(CASE WHEN p.attendance_status = 'Checked In' THEN 1 ELSE 0 END) as checked_in
    FROM participants p
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE p.event_id = ?
    GROUP BY pc.id, pc.name, pc.color
    ORDER BY total DESC
  `).all(eventId);

  const registrationTrend = db.prepare(`
    SELECT substr(registration_date, 1, 10) as date, COUNT(*) as count
    FROM participants
    WHERE event_id = ?
    GROUP BY substr(registration_date, 1, 10)
    ORDER BY date ASC
  `).all(eventId);

  const emailStats = db.prepare(`
    SELECT status, COUNT(*) as count
    FROM email_logs
    WHERE event_id = ?
    GROUP BY status
  `).all(eventId);

  const attendanceSummary = db.prepare(`
    SELECT attendance_status as status, COUNT(*) as count
    FROM participants
    WHERE event_id = ?
    GROUP BY attendance_status
  `).all(eventId);

  const recentActivity = db.prepare(`
    SELECT * FROM activity_logs
    WHERE event_id = ?
    ORDER BY created_at DESC
    LIMIT 15
  `).all(eventId);

  res.json({
    categoryStats,
    registrationTrend,
    emailStats,
    attendanceSummary,
    recentActivity,
  });
});

export default router;
