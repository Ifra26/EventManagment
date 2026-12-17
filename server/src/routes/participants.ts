import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import crypto from 'node:crypto';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { db, withTransaction } from '../db.js';
import { AuthedRequest, requireAuth, requireEventAccess } from '../utils/auth.js';
import { createNotification, logActivity } from '../utils/notifications.js';

const router = Router({ mergeParams: true });
router.use(requireAuth);

const memUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

function generateParticipantCode(eventId: string): string {
  const prefix = eventId.replace(/-/g, '').slice(0, 4).toUpperCase();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `EV-${prefix}-${rand}`;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function autoMapColumns(headers: string[]) {
  const mapping: Record<string, string> = {};
  const patterns: Array<[string, RegExp]> = [
    ['full_name', /^(full[\s_-]?name|name|participant[\s_-]?name|attendee)$/i],
    ['email', /^(e-?mail|email[\s_-]?address|mail)$/i],
    ['phone', /^(phone|mobile|contact|telephone|cell|phone[\s_-]?number)$/i],
    ['organization', /^(organization|org|company|institution|university|college|affiliation)$/i],
    ['designation', /^(designation|title|role|position|job[\s_-]?title)$/i],
    ['category_name', /^(category|participant[\s_-]?category|type|group|pass[\s_-]?type)$/i],
  ];

  for (const h of headers) {
    const clean = h.trim();
    for (const [field, regex] of patterns) {
      if (regex.test(clean) && !Object.values(mapping).includes(field)) {
        mapping[h] = field;
        break;
      }
    }
    if (!mapping[h]) {
      // Partial heuristics
      const lower = clean.toLowerCase();
      if (lower.includes('name') && !Object.values(mapping).includes('full_name')) mapping[h] = 'full_name';
      else if (lower.includes('email') && !Object.values(mapping).includes('email')) mapping[h] = 'email';
      else if ((lower.includes('phone') || lower.includes('mobile')) && !Object.values(mapping).includes('phone'))
        mapping[h] = 'phone';
      else if ((lower.includes('org') || lower.includes('univ') || lower.includes('comp')) && !Object.values(mapping).includes('organization'))
        mapping[h] = 'organization';
      else if ((lower.includes('desig') || lower.includes('title') || lower.includes('role')) && !Object.values(mapping).includes('designation'))
        mapping[h] = 'designation';
      else if (lower.includes('cat') && !Object.values(mapping).includes('category_name'))
        mapping[h] = 'category_name';
      else mapping[h] = `custom:${clean}`;
    }
  }
  return mapping;
}

router.get('/', requireEventAccess('participants.view'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { categoryId, attendanceStatus, search } = req.query as Record<string, string>;

  let sql = `
    SELECT p.*, pc.name as category_name, pc.color as category_color
    FROM participants p
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE p.event_id = ?
  `;
  const params: any[] = [eventId];

  if (categoryId && categoryId !== 'all') {
    if (categoryId === 'uncategorized') {
      sql += ' AND p.category_id IS NULL';
    } else {
      sql += ' AND p.category_id = ?';
      params.push(categoryId);
    }
  }

  if (attendanceStatus && attendanceStatus !== 'all') {
    sql += ' AND p.attendance_status = ?';
    params.push(attendanceStatus);
  }

  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    sql += ' AND (p.full_name LIKE ? OR p.email LIKE ? OR p.organization LIKE ? OR p.participant_code LIKE ? OR p.phone LIKE ?)';
    params.push(q, q, q, q, q);
  }

  sql += ' ORDER BY p.created_at DESC';
  const participants = db.prepare(sql).all(...params);
  res.json({ participants });
});

router.post('/', requireEventAccess('participants.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const {
    full_name,
    email,
    phone = '',
    organization = '',
    designation = '',
    category_id = null,
    avatar_url = '',
    attendance_status = 'Registered',
    custom_fields = {},
  } = req.body || {};

  if (!full_name || !email || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Valid full name and email address are required' });
  }

  const dup = db
    .prepare('SELECT id FROM participants WHERE event_id = ? AND LOWER(email) = LOWER(?)')
    .get(eventId, email.trim());
  if (dup) {
    return res.status(409).json({ error: 'A participant with this email already exists in this event' });
  }

  const id = uuid();
  const code = generateParticipantCode(eventId);
  const qrToken = crypto.randomBytes(16).toString('hex');

  db.prepare(`
    INSERT INTO participants (
      id, event_id, category_id, participant_code, full_name, email, phone,
      organization, designation, avatar_url, attendance_status, custom_fields_json, qr_token
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    eventId,
    category_id || null,
    code,
    full_name.trim(),
    email.trim().toLowerCase(),
    phone,
    organization,
    designation,
    avatar_url,
    attendance_status,
    typeof custom_fields === 'string' ? custom_fields : JSON.stringify(custom_fields || {}),
    qrToken
  );

  createNotification({
    userId: req.eventAccess!.event.owner_id,
    eventId,
    type: 'registration',
    title: 'New Participant Added',
    message: `${full_name.trim()} was registered for ${req.eventAccess!.event.name}.`,
    link: `/events/${eventId}/participants`,
  });

  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Added Participant',
    details: `Registered ${full_name.trim()} (${email.trim()})`,
  });

  const participant = db.prepare(`
    SELECT p.*, pc.name as category_name, pc.color as category_color
    FROM participants p
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE p.id = ?
  `).get(id);

  res.status(201).json({ participant });
});

router.put('/:participantId', requireEventAccess('participants.manage'), (req: AuthedRequest, res) => {
  const { eventId, participantId } = req.params;
  const existing = db
    .prepare('SELECT * FROM participants WHERE id = ? AND event_id = ?')
    .get(participantId, eventId) as any;

  if (!existing) {
    return res.status(404).json({ error: 'Participant not found' });
  }

  const {
    full_name,
    email,
    phone,
    organization,
    designation,
    category_id,
    avatar_url,
    attendance_status,
    custom_fields,
  } = req.body || {};

  if (email && !isValidEmail(email)) {
    return res.status(400).json({ error: 'Invalid email address' });
  }

  if (email && email.trim().toLowerCase() !== existing.email.toLowerCase()) {
    const dup = db
      .prepare('SELECT id FROM participants WHERE event_id = ? AND LOWER(email) = LOWER(?) AND id != ?')
      .get(eventId, email.trim(), participantId);
    if (dup) {
      return res.status(409).json({ error: 'Another participant already uses this email in this event' });
    }
  }

  db.prepare(`
    UPDATE participants SET
      full_name = ?, email = ?, phone = ?, organization = ?, designation = ?,
      category_id = ?, avatar_url = ?, attendance_status = ?, custom_fields_json = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    full_name?.trim() ?? existing.full_name,
    email?.trim().toLowerCase() ?? existing.email,
    phone ?? existing.phone,
    organization ?? existing.organization,
    designation ?? existing.designation,
    category_id === undefined ? existing.category_id : category_id || null,
    avatar_url ?? existing.avatar_url,
    attendance_status ?? existing.attendance_status,
    custom_fields !== undefined
      ? typeof custom_fields === 'string'
        ? custom_fields
        : JSON.stringify(custom_fields)
      : existing.custom_fields_json,
    participantId
  );

  const updated = db.prepare(`
    SELECT p.*, pc.name as category_name, pc.color as category_color
    FROM participants p
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE p.id = ?
  `).get(participantId);

  res.json({ participant: updated });
});

router.delete('/:participantId', requireEventAccess('participants.manage'), (req: AuthedRequest, res) => {
  const { eventId, participantId } = req.params;
  const existing = db
    .prepare('SELECT id, full_name FROM participants WHERE id = ? AND event_id = ?')
    .get(participantId, eventId) as any;
  if (!existing) return res.status(404).json({ error: 'Participant not found' });

  db.prepare('DELETE FROM participants WHERE id = ?').run(participantId);
  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Deleted Participant',
    details: `Removed ${existing.full_name}`,
  });
  res.json({ message: 'Participant deleted' });
});

router.post('/bulk-delete', requireEventAccess('participants.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { participantIds } = req.body || {};
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return res.status(400).json({ error: 'participantIds array is required' });
  }

  const del = db.prepare('DELETE FROM participants WHERE id = ? AND event_id = ?');
  withTransaction(() => {
    for (const id of participantIds) {
      del.run(id, eventId);
    }
  });

  res.json({ message: `Deleted ${participantIds.length} participants` });
});

router.post('/bulk-category', requireEventAccess('participants.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { participantIds, categoryId } = req.body || {};
  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return res.status(400).json({ error: 'participantIds array is required' });
  }

  const upd = db.prepare('UPDATE participants SET category_id = ?, updated_at = datetime(\'now\') WHERE id = ? AND event_id = ?');
  withTransaction(() => {
    for (const id of participantIds) {
      upd.run(categoryId || null, id, eventId);
    }
  });

  res.json({ message: `Updated category for ${participantIds.length} participants` });
});

// Excel / CSV Import Preview
router.post('/import-preview', requireEventAccess('participants.manage'), memUpload.single('file'), (req: AuthedRequest, res) => {
  if (!req.file) return res.status(400).json({ error: 'Please upload an Excel or CSV file' });
  const eventId = req.params.eventId;

  try {
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) return res.status(400).json({ error: 'Workbook has no sheets' });

    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });
    if (rows.length === 0) return res.status(400).json({ error: 'The uploaded file contains no data rows' });

    const headers = Object.keys(rows[0]);
    const suggestedMapping = autoMapColumns(headers);

    const existingEmails = new Set(
      (db.prepare('SELECT LOWER(email) as email FROM participants WHERE event_id = ?').all(eventId) as Array<{ email: string }>).map(
        (r) => r.email
      )
    );

    res.json({
      filename: req.file.originalname,
      sheetName: firstSheetName,
      headers,
      suggestedMapping,
      rows,
      existingEmails: Array.from(existingEmails),
    });
  } catch (err: any) {
    res.status(400).json({ error: `Could not parse file: ${err.message}` });
  }
});

// Confirm Reviewed Import Records
router.post('/import-confirm', requireEventAccess('participants.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { records, defaultCategoryId = null, skipDuplicates = true } = req.body || {};

  if (!Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'No records provided to import' });
  }

  const existingCategories = db
    .prepare('SELECT id, name FROM participant_categories WHERE event_id = ?')
    .all(eventId) as Array<{ id: string; name: string }>;
  const catMap = new Map(existingCategories.map((c) => [c.name.toLowerCase(), c.id]));

  const existingEmails = new Set(
    (db.prepare('SELECT LOWER(email) as email FROM participants WHERE event_id = ?').all(eventId) as Array<{ email: string }>).map(
      (r) => r.email
    )
  );

  let inserted = 0;
  let skipped = 0;
  const errors: Array<{ row: number; email: string; reason: string }> = [];

  const insertStmt = db.prepare(`
    INSERT INTO participants (
      id, event_id, category_id, participant_code, full_name, email, phone,
      organization, designation, attendance_status, custom_fields_json, qr_token
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Registered', ?, ?)
  `);

  const createCatStmt = db.prepare(`
    INSERT INTO participant_categories (id, event_id, name, color, badge_label)
    VALUES (?, ?, ?, ?, ?)
  `);

  const palette = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6'];

  withTransaction(() => {
    records.forEach((rec: any, idx: number) => {
      const fullName = String(rec.full_name || '').trim();
      const email = String(rec.email || '').trim().toLowerCase();

      if (!fullName || !email || !isValidEmail(email)) {
        errors.push({ row: idx + 1, email: email || '(empty)', reason: 'Missing or invalid name/email' });
        return;
      }

      if (existingEmails.has(email)) {
        if (skipDuplicates) {
          skipped++;
          return;
        }
        errors.push({ row: idx + 1, email, reason: 'Duplicate email in event' });
        return;
      }

      let catId = rec.category_id || defaultCategoryId || null;
      if (!catId && rec.category_name && String(rec.category_name).trim()) {
        const catName = String(rec.category_name).trim();
        const existingCatId = catMap.get(catName.toLowerCase());
        if (existingCatId) {
          catId = existingCatId;
        } else {
          const newCatId = uuid();
          const color = palette[catMap.size % palette.length];
          createCatStmt.run(newCatId, eventId, catName, color, catName.toUpperCase());
          catMap.set(catName.toLowerCase(), newCatId);
          catId = newCatId;
        }
      }

      const code = generateParticipantCode(eventId);
      const qrToken = crypto.randomBytes(16).toString('hex');
      insertStmt.run(
        uuid(),
        eventId,
        catId,
        code,
        fullName,
        email,
        String(rec.phone || ''),
        String(rec.organization || ''),
        String(rec.designation || ''),
        JSON.stringify(rec.custom_fields || {}),
        qrToken
      );

      existingEmails.add(email);
      inserted++;
    });
  });

  createNotification({
    userId: req.user!.id,
    eventId,
    type: 'bulk_success',
    title: 'Bulk Import Completed',
    message: `Imported ${inserted} participants (${skipped} duplicates skipped) into ${req.eventAccess!.event.name}.`,
    link: `/events/${eventId}/participants`,
  });

  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Bulk Imported Participants',
    details: `Imported ${inserted} participants from spreadsheet`,
  });

  res.json({ inserted, skipped, errors });
});

// Export Participants to Excel
router.get('/export', requireEventAccess('participants.view'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { categoryId, mode = 'single' } = req.query as Record<string, string>;
  const event = req.eventAccess!.event;

  const wb = XLSX.utils.book_new();

  const toRow = (p: any) => {
    let custom: Record<string, any> = {};
    try {
      custom = JSON.parse(p.custom_fields_json || '{}');
    } catch {
      custom = {};
    }
    return {
      'Participant Code': p.participant_code,
      'Full Name': p.full_name,
      Email: p.email,
      Phone: p.phone || '',
      Organization: p.organization || '',
      Designation: p.designation || '',
      Category: p.category_name || 'Uncategorized',
      'Attendance Status': p.attendance_status,
      'Check-in Time': p.check_in_time || '',
      'Registration Date': p.registration_date,
      ...custom,
    };
  };

  if (mode === 'category_sheets') {
    const categories = db
      .prepare('SELECT * FROM participant_categories WHERE event_id = ? ORDER BY name ASC')
      .all(eventId) as any[];

    const allParticipants = db.prepare(`
      SELECT p.*, pc.name as category_name
      FROM participants p
      LEFT JOIN participant_categories pc ON p.category_id = pc.id
      WHERE p.event_id = ?
      ORDER BY p.full_name ASC
    `).all(eventId) as any[];

    const allWs = XLSX.utils.json_to_sheet(allParticipants.map(toRow));
    XLSX.utils.book_append_sheet(wb, allWs, 'All Participants');

    for (const cat of categories) {
      const catRows = allParticipants.filter((p) => p.category_id === cat.id).map(toRow);
      if (catRows.length > 0) {
        const ws = XLSX.utils.json_to_sheet(catRows);
        const safeSheetName = cat.name.replace(/[\\/*?:[\]]/g, '').slice(0, 31) || 'Category';
        XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
      }
    }
  } else {
    let sql = `
      SELECT p.*, pc.name as category_name
      FROM participants p
      LEFT JOIN participant_categories pc ON p.category_id = pc.id
      WHERE p.event_id = ?
    `;
    const params: any[] = [eventId];
    if (categoryId && categoryId !== 'all') {
      sql += ' AND p.category_id = ?';
      params.push(categoryId);
    }
    sql += ' ORDER BY p.full_name ASC';
    const rows = (db.prepare(sql).all(...params) as any[]).map(toRow);
    const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Message: 'No participants found' }]);
    XLSX.utils.book_append_sheet(wb, ws, 'Participants');
  }

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const safeName = event.name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}-participants.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});

export default router;
