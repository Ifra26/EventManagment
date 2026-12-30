import { Router } from 'express';
import { db } from '../db.js';
import { AuthedRequest, requireAuth } from '../utils/auth.js';
import { createOrGetUserEmailSettings, provisionEtherealAccount, sendEmailViaProvider } from '../utils/mailer.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard/overview', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const userEmail = req.user!.email;

  const events = db.prepare(`
    SELECT DISTINCT e.id, e.name, e.status, e.start_date, e.category, e.event_type, e.theme_preset, e.venue, e.theme_color, e.accent_color, e.secondary_color, e.branding_json
    FROM events e
    LEFT JOIN event_team_members etm ON etm.event_id = e.id AND (etm.user_id = ? OR LOWER(etm.email) = LOWER(?)) AND etm.status = 'Active'
    WHERE e.owner_id = ? OR etm.id IS NOT NULL
    ORDER BY e.start_date ASC
  `).all(userId, userEmail, userId) as any[];

  const eventIds = events.map((e) => e.id);
  if (eventIds.length === 0) {
    return res.json({
      summary: {
        totalEvents: 0,
        upcomingEvents: 0,
        completedEvents: 0,
        totalParticipants: 0,
        checkedInParticipants: 0,
        totalEmailsSent: 0,
        pendingEmailDrafts: 0,
        idCardsGenerated: 0,
        certificatesGenerated: 0,
      },
      events: [],
      categoryStats: [],
      eventParticipation: [],
      recentActivities: [],
    });
  }

  const ph = eventIds.map(() => '?').join(',');

  const counts = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM participants WHERE event_id IN (${ph})) as totalParticipants,
      (SELECT COUNT(*) FROM participants WHERE event_id IN (${ph}) AND attendance_status = 'Checked In') as checkedInParticipants,
      (SELECT COUNT(*) FROM email_logs WHERE event_id IN (${ph}) AND status = 'Sent') as totalEmailsSent,
      (SELECT COUNT(*) FROM email_logs WHERE event_id IN (${ph}) AND status = 'Draft') as pendingEmailDrafts,
      (SELECT COUNT(*) FROM id_cards WHERE event_id IN (${ph})) as idCardsGenerated,
      (SELECT COUNT(*) FROM certificates WHERE event_id IN (${ph})) as certificatesGenerated,
      (SELECT COUNT(*) FROM designs WHERE event_id IN (${ph})) as designsCreated
  `).get(...eventIds, ...eventIds, ...eventIds, ...eventIds, ...eventIds, ...eventIds, ...eventIds) as any;

  const categoryStats = db.prepare(`
    SELECT COALESCE(pc.name, 'Uncategorized') as name,
           COALESCE(pc.color, '#64748b') as color,
           COUNT(p.id) as count
    FROM participants p
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE p.event_id IN (${ph})
    GROUP BY COALESCE(pc.name, 'Uncategorized')
    ORDER BY count DESC
    LIMIT 10
  `).all(...eventIds);

  const eventParticipation = db.prepare(`
    SELECT e.name,
           COUNT(p.id) as participants,
           SUM(CASE WHEN p.attendance_status = 'Checked In' THEN 1 ELSE 0 END) as checked_in
    FROM events e
    LEFT JOIN participants p ON p.event_id = e.id
    WHERE e.id IN (${ph})
    GROUP BY e.id
    ORDER BY participants DESC
    LIMIT 8
  `).all(...eventIds);

  const recentActivities = db.prepare(`
    SELECT al.*, e.name as event_name
    FROM activity_logs al
    LEFT JOIN events e ON al.event_id = e.id
    WHERE al.user_id = ? OR al.event_id IN (${ph})
    ORDER BY al.created_at DESC
    LIMIT 15
  `).all(userId, ...eventIds);

  res.json({
    summary: {
      totalEvents: events.length,
      upcomingEvents: events.filter((e) => e.status === 'Upcoming' || e.status === 'Ongoing').length,
      completedEvents: events.filter((e) => e.status === 'Completed').length,
      totalParticipants: counts.totalParticipants || 0,
      checkedInParticipants: counts.checkedInParticipants || 0,
      totalEmailsSent: counts.totalEmailsSent || 0,
      pendingEmailDrafts: counts.pendingEmailDrafts || 0,
      idCardsGenerated: counts.idCardsGenerated || 0,
      certificatesGenerated: counts.certificatesGenerated || 0,
      designsCreated: counts.designsCreated || 0,
    },
    events,
    categoryStats,
    eventParticipation,
    recentActivities,
  });
});

// Notifications
router.get('/notifications', (req: AuthedRequest, res) => {
  const notifications = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = ?
    ORDER BY created_at DESC
    LIMIT 40
  `).all(req.user!.id);

  const unreadCount = db
    .prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(req.user!.id) as { cnt: number };

  res.json({ notifications, unreadCount: unreadCount.cnt });
});

router.put('/notifications/read-all', (req: AuthedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ message: 'All notifications marked as read' });
});

router.put('/notifications/:id/read', (req: AuthedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  res.json({ message: 'Notification marked as read' });
});

// Email Provider Settings
router.get('/settings/email', async (req: AuthedRequest, res) => {
  const settings = await createOrGetUserEmailSettings(req.user!.id);
  res.json({
    settings: {
      ...settings,
      smtp_pass_set: Boolean(settings.smtp_pass),
      smtp_pass: settings.provider === 'ethereal' ? settings.smtp_pass : '',
    },
  });
});

router.put('/settings/email', async (req: AuthedRequest, res) => {
  await createOrGetUserEmailSettings(req.user!.id);
  const b = req.body || {};
  const existing = db.prepare('SELECT * FROM email_settings WHERE user_id = ?').get(req.user!.id) as any;

  db.prepare(`
    UPDATE email_settings SET
      provider = ?, smtp_host = ?, smtp_port = ?, smtp_secure = ?,
      smtp_user = ?, smtp_pass = ?, from_name = ?, from_email = ?, signature_html = ?,
      updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    b.provider ?? existing.provider,
    b.smtp_host ?? existing.smtp_host,
    Number(b.smtp_port ?? existing.smtp_port) || 587,
    b.smtp_secure !== undefined ? (b.smtp_secure ? 1 : 0) : existing.smtp_secure,
    b.smtp_user ?? existing.smtp_user,
    b.smtp_pass ? b.smtp_pass : existing.smtp_pass,
    b.from_name ?? existing.from_name,
    b.from_email ?? existing.from_email,
    b.signature_html ?? existing.signature_html,
    req.user!.id
  );

  const updated = db.prepare('SELECT * FROM email_settings WHERE user_id = ?').get(req.user!.id) as any;
  res.json({
    settings: { ...updated, smtp_pass_set: Boolean(updated.smtp_pass), smtp_pass: '' },
  });
});

router.post('/settings/email/provision-ethereal', async (req: AuthedRequest, res) => {
  try {
    const settings = await provisionEtherealAccount(req.user!.id);
    res.json({ settings });
  } catch (err: any) {
    res.status(502).json({ error: `Could not create Ethereal SMTP account: ${err.message}` });
  }
});

router.post('/settings/email/test', async (req: AuthedRequest, res) => {
  const to = req.body?.to || req.user!.email;
  const result = await sendEmailViaProvider({
    userId: req.user!.id,
    to,
    subject: 'XEGVA Email Provider Test',
    bodyHtml: `<p>Hello <strong>${req.user!.full_name}</strong>,</p><p>Your XEGVA SMTP email configuration is working properly!</p>`,
  });
  if (!result.success) {
    return res.status(502).json({ error: result.error });
  }
  res.json({ message: 'Test email sent!', previewUrl: result.previewUrl, messageId: result.messageId });
});

export default router;
