import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import crypto from 'node:crypto';
import { db, withTransaction } from '../db.js';
import { AuthedRequest, requireAuth, requireEventAccess } from '../utils/auth.js';
import { createNotification, logActivity } from '../utils/notifications.js';

export const publicCredentialRouter = Router();

// PUBLIC Certificate Verification Endpoint (no auth required so QR codes work everywhere)
publicCredentialRouter.get('/public/verify-certificate/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const cert = db.prepare(`
    SELECT c.*, e.name as event_name, e.start_date, e.end_date, e.venue, e.organizer_name, e.logo_url as event_logo,
           p.email as participant_email, p.organization as participant_org, p.designation as participant_designation,
           pc.name as participant_category,
           ct.signatory_name, ct.signatory_title
    FROM certificates c
    JOIN events e ON c.event_id = e.id
    JOIN participants p ON c.participant_id = p.id
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    LEFT JOIN certificate_templates ct ON c.template_id = ct.id
    WHERE UPPER(c.certificate_code) = ?
  `).get(code) as any;

  if (!cert) {
    return res.status(404).json({ valid: false, error: 'No certificate found matching this verification ID' });
  }

  res.json({
    valid: cert.status === 'Issued',
    certificate: {
      certificate_code: cert.certificate_code,
      recipient_name: cert.recipient_name,
      cert_type: cert.cert_type,
      issued_date: cert.issued_date,
      status: cert.status,
      custom_text: cert.custom_text,
      event_name: cert.event_name,
      event_date: cert.end_date && cert.end_date !== cert.start_date ? `${cert.start_date} to ${cert.end_date}` : cert.start_date,
      event_venue: cert.venue,
      event_logo: cert.event_logo,
      organizer_name: cert.signatory_name || cert.organizer_name,
      signatory_title: cert.signatory_title || 'Event Organizer',
      participant_org: cert.participant_org,
      participant_category: cert.participant_category || 'Participant',
    },
  });
});

// Authenticated Credential Routes
const router = Router();
router.use(requireAuth);

// --- ID CARD TEMPLATES & GENERATION ---
router.get('/events/:eventId/id-cards/templates', requireEventAccess('id_cards.view'), (req: AuthedRequest, res) => {
  const templates = db.prepare('SELECT * FROM id_card_templates WHERE event_id = ? ORDER BY created_at ASC').all(req.params.eventId);
  res.json({ templates });
});

router.post('/events/:eventId/id-cards/templates', requireEventAccess('id_cards.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const {
    name,
    layout = 'modern',
    primary_color = '#4f46e5',
    secondary_color = '#0f172a',
    text_color = '#ffffff',
    show_photo = true,
    show_qr = true,
    show_org = true,
    show_designation = true,
    show_category = true,
    custom_footer = 'Present this pass at the registration desk.',
  } = req.body || {};

  if (!name) return res.status(400).json({ error: 'Template name is required' });
  const id = uuid();
  db.prepare(`
    INSERT INTO id_card_templates (
      id, event_id, name, layout, primary_color, secondary_color, text_color,
      show_photo, show_qr, show_org, show_designation, show_category, custom_footer
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, eventId, name, layout, primary_color, secondary_color, text_color,
    show_photo ? 1 : 0, show_qr ? 1 : 0, show_org ? 1 : 0, show_designation ? 1 : 0, show_category ? 1 : 0, custom_footer
  );

  const template = db.prepare('SELECT * FROM id_card_templates WHERE id = ?').get(id);
  res.status(201).json({ template });
});

router.put('/events/:eventId/id-cards/templates/:tplId', requireEventAccess('id_cards.manage'), (req: AuthedRequest, res) => {
  const { eventId, tplId } = req.params;
  const existing = db.prepare('SELECT * FROM id_card_templates WHERE id = ? AND event_id = ?').get(tplId, eventId) as any;
  if (!existing) return res.status(404).json({ error: 'ID card template not found' });

  const b = req.body || {};
  db.prepare(`
    UPDATE id_card_templates SET
      name = ?, layout = ?, primary_color = ?, secondary_color = ?, text_color = ?,
      show_photo = ?, show_qr = ?, show_org = ?, show_designation = ?, show_category = ?, custom_footer = ?
    WHERE id = ?
  `).run(
    b.name ?? existing.name,
    b.layout ?? existing.layout,
    b.primary_color ?? existing.primary_color,
    b.secondary_color ?? existing.secondary_color,
    b.text_color ?? existing.text_color,
    b.show_photo !== undefined ? (b.show_photo ? 1 : 0) : existing.show_photo,
    b.show_qr !== undefined ? (b.show_qr ? 1 : 0) : existing.show_qr,
    b.show_org !== undefined ? (b.show_org ? 1 : 0) : existing.show_org,
    b.show_designation !== undefined ? (b.show_designation ? 1 : 0) : existing.show_designation,
    b.show_category !== undefined ? (b.show_category ? 1 : 0) : existing.show_category,
    b.custom_footer ?? existing.custom_footer,
    tplId
  );

  const template = db.prepare('SELECT * FROM id_card_templates WHERE id = ?').get(tplId);
  res.json({ template });
});

router.delete('/events/:eventId/id-cards/templates/:tplId', requireEventAccess('id_cards.manage'), (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM id_card_templates WHERE id = ? AND event_id = ?').run(req.params.tplId, req.params.eventId);
  res.json({ message: 'Template deleted' });
});

router.get('/events/:eventId/id-cards', requireEventAccess('id_cards.view'), (req: AuthedRequest, res) => {
  const cards = db.prepare(`
    SELECT ic.*, p.full_name, p.email, p.organization, p.designation, p.avatar_url, p.participant_code, p.qr_token,
           pc.name as category_name, pc.color as category_color
    FROM id_cards ic
    JOIN participants p ON ic.participant_id = p.id
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE ic.event_id = ?
    ORDER BY ic.generated_at DESC
  `).all(req.params.eventId);
  res.json({ cards });
});

router.post('/events/:eventId/id-cards/generate', requireEventAccess('id_cards.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { participantIds, templateId = null } = req.body || {};
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return res.status(400).json({ error: 'participantIds array is required' });
  }

  const upsertCheck = db.prepare('SELECT id FROM id_cards WHERE event_id = ? AND participant_id = ?');
  const insert = db.prepare(`
    INSERT INTO id_cards (id, event_id, participant_id, template_id, card_number)
    VALUES (?, ?, ?, ?, ?)
  `);
  const update = db.prepare('UPDATE id_cards SET template_id = ?, generated_at = datetime(\'now\') WHERE id = ?');

  let created = 0;
  withTransaction(() => {
    for (const pid of participantIds) {
      const p = db.prepare('SELECT id, participant_code FROM participants WHERE id = ? AND event_id = ?').get(pid, eventId) as any;
      if (!p) continue;
      const existing = upsertCheck.get(eventId, pid) as any;
      if (existing) {
        update.run(templateId, existing.id);
      } else {
        insert.run(uuid(), eventId, pid, templateId, `ID-${p.participant_code}`);
        created++;
      }
    }
  });

  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Generated ID Cards',
    details: `Generated ID cards for ${participantIds.length} participant(s)`,
  });

  res.json({ message: `Recorded ID cards for ${participantIds.length} participant(s)`, newlyCreated: created });
});

// --- CERTIFICATE TEMPLATES & GENERATION ---
router.get('/events/:eventId/certificates/templates', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  const templates = db.prepare('SELECT * FROM certificate_templates WHERE event_id = ? ORDER BY created_at ASC').all(req.params.eventId);
  res.json({ templates });
});

router.post('/events/:eventId/certificates/templates', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const b = req.body || {};
  if (!b.name) return res.status(400).json({ error: 'Template name is required' });

  const id = uuid();
  db.prepare(`
    INSERT INTO certificate_templates (
      id, event_id, name, cert_type, layout, title_text, subtitle_text,
      body_template, primary_color, accent_color, signatory_name, signatory_title, signature_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    eventId,
    b.name,
    b.cert_type || 'Participation',
    b.layout || 'classic_gold',
    b.title_text || 'Certificate of Participation',
    b.subtitle_text || 'This certificate is proudly presented to',
    b.body_template || 'for active participation in {event_name} held on {event_date} at {event_venue}.',
    b.primary_color || '#1e293b',
    b.accent_color || '#d97706',
    b.signatory_name || req.user!.full_name,
    b.signatory_title || 'Event Organizer',
    b.signature_url || ''
  );

  const template = db.prepare('SELECT * FROM certificate_templates WHERE id = ?').get(id);
  res.status(201).json({ template });
});

router.put('/events/:eventId/certificates/templates/:tplId', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  const { eventId, tplId } = req.params;
  const existing = db.prepare('SELECT * FROM certificate_templates WHERE id = ? AND event_id = ?').get(tplId, eventId) as any;
  if (!existing) return res.status(404).json({ error: 'Certificate template not found' });

  const b = req.body || {};
  db.prepare(`
    UPDATE certificate_templates SET
      name = ?, cert_type = ?, layout = ?, title_text = ?, subtitle_text = ?,
      body_template = ?, primary_color = ?, accent_color = ?, signatory_name = ?, signatory_title = ?, signature_url = ?
    WHERE id = ?
  `).run(
    b.name ?? existing.name,
    b.cert_type ?? existing.cert_type,
    b.layout ?? existing.layout,
    b.title_text ?? existing.title_text,
    b.subtitle_text ?? existing.subtitle_text,
    b.body_template ?? existing.body_template,
    b.primary_color ?? existing.primary_color,
    b.accent_color ?? existing.accent_color,
    b.signatory_name ?? existing.signatory_name,
    b.signatory_title ?? existing.signatory_title,
    b.signature_url ?? existing.signature_url,
    tplId
  );

  const template = db.prepare('SELECT * FROM certificate_templates WHERE id = ?').get(tplId);
  res.json({ template });
});

router.delete('/events/:eventId/certificates/templates/:tplId', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM certificate_templates WHERE id = ? AND event_id = ?').run(req.params.tplId, req.params.eventId);
  res.json({ message: 'Template deleted' });
});

router.get('/events/:eventId/certificates', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  const certificates = db.prepare(`
    SELECT c.*, p.email, p.organization, p.designation, pc.name as category_name
    FROM certificates c
    JOIN participants p ON c.participant_id = p.id
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE c.event_id = ?
    ORDER BY c.created_at DESC
  `).all(req.params.eventId);
  res.json({ certificates });
});

router.post('/events/:eventId/certificates/generate', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { participantIds, templateId = null, certType = 'Participation', issuedDate, customText = '' } = req.body || {};
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return res.status(400).json({ error: 'participantIds array is required' });
  }

  const issueDt = issuedDate || new Date().toISOString().slice(0, 10);
  const insert = db.prepare(`
    INSERT INTO certificates (id, event_id, participant_id, template_id, certificate_code, cert_type, recipient_name, issued_date, custom_text, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Issued')
  `);

  const generated: any[] = [];
  withTransaction(() => {
    for (const pid of participantIds) {
      const p = db.prepare('SELECT id, full_name FROM participants WHERE id = ? AND event_id = ?').get(pid, eventId) as any;
      if (!p) continue;

      const existing = db
        .prepare('SELECT * FROM certificates WHERE event_id = ? AND participant_id = ? AND cert_type = ?')
        .get(eventId, pid, certType) as any;

      if (existing) {
        db.prepare('UPDATE certificates SET template_id = ?, issued_date = ?, custom_text = ?, status = \'Issued\' WHERE id = ?')
          .run(templateId, issueDt, customText || existing.custom_text, existing.id);
        generated.push(db.prepare('SELECT * FROM certificates WHERE id = ?').get(existing.id));
      } else {
        const id = uuid();
        const code = `CERT-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        insert.run(id, eventId, pid, templateId, code, certType, p.full_name, issueDt, customText);
        generated.push(db.prepare('SELECT * FROM certificates WHERE id = ?').get(id));
      }
    }
  });

  createNotification({
    userId: req.user!.id,
    eventId,
    type: 'bulk_success',
    title: 'Certificates Issued',
    message: `Issued ${generated.length} ${certType} certificate(s) for ${req.eventAccess!.event.name}.`,
    link: `/events/${eventId}/certificates`,
  });

  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Issued Certificates',
    details: `Generated ${generated.length} ${certType} certificate(s)`,
  });

  res.status(201).json({ certificates: generated });
});

router.put('/events/:eventId/certificates/:certId', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  const { eventId, certId } = req.params;
  const existing = db.prepare('SELECT * FROM certificates WHERE id = ? AND event_id = ?').get(certId, eventId) as any;
  if (!existing) return res.status(404).json({ error: 'Certificate not found' });

  const { recipient_name, cert_type, issued_date, custom_text, status } = req.body || {};
  db.prepare(`
    UPDATE certificates SET recipient_name = ?, cert_type = ?, issued_date = ?, custom_text = ?, status = ?
    WHERE id = ?
  `).run(
    recipient_name ?? existing.recipient_name,
    cert_type ?? existing.cert_type,
    issued_date ?? existing.issued_date,
    custom_text ?? existing.custom_text,
    status ?? existing.status,
    certId
  );

  res.json({ certificate: db.prepare('SELECT * FROM certificates WHERE id = ?').get(certId) });
});

router.delete('/events/:eventId/certificates/:certId', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM certificates WHERE id = ? AND event_id = ?').run(req.params.certId, req.params.eventId);
  res.json({ message: 'Certificate deleted' });
});

export default router;
