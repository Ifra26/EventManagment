import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import * as XLSX from 'xlsx';
import { db, withTransaction } from '../db.js';
import { AuthedRequest, requireAuth, requireEventAccess } from '../utils/auth.js';
import { logActivity } from '../utils/notifications.js';

const router = Router({ mergeParams: true });
router.use(requireAuth);

router.get('/', requireEventAccess('attendance.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;

  const participants = db.prepare(`
    SELECT p.*, pc.name as category_name, pc.color as category_color
    FROM participants p
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE p.event_id = ?
    ORDER BY p.full_name ASC
  `).all(eventId);

  const categoryStats = db.prepare(`
    SELECT COALESCE(pc.name, 'Uncategorized') as category_name,
           COALESCE(pc.color, '#64748b') as category_color,
           COUNT(p.id) as total,
           SUM(CASE WHEN p.attendance_status = 'Checked In' THEN 1 ELSE 0 END) as checked_in,
           SUM(CASE WHEN p.attendance_status = 'Absent' THEN 1 ELSE 0 END) as absent,
           SUM(CASE WHEN p.attendance_status = 'Registered' THEN 1 ELSE 0 END) as pending
    FROM participants p
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE p.event_id = ?
    GROUP BY pc.id, pc.name, pc.color
    ORDER BY total DESC
  `).all(eventId);

  const logs = db.prepare(`
    SELECT al.*, p.full_name as participant_name, p.participant_code, u.full_name as checked_by_name
    FROM attendance_logs al
    JOIN participants p ON al.participant_id = p.id
    LEFT JOIN users u ON al.checked_by_user_id = u.id
    WHERE al.event_id = ?
    ORDER BY al.timestamp DESC
    LIMIT 40
  `).all(eventId);

  res.json({ participants, categoryStats, logs });
});

router.post('/mark', requireEventAccess('attendance.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { participantIds, status, notes = '' } = req.body || {};

  if (!Array.isArray(participantIds) || participantIds.length === 0) {
    return res.status(400).json({ error: 'participantIds array is required' });
  }
  if (!['Registered', 'Checked In', 'Absent'].includes(status)) {
    return res.status(400).json({ error: 'Invalid attendance status' });
  }

  const now = new Date().toISOString();
  const upd = db.prepare(`
    UPDATE participants SET attendance_status = ?, check_in_time = ?, updated_at = datetime('now')
    WHERE id = ? AND event_id = ?
  `);
  const log = db.prepare(`
    INSERT INTO attendance_logs (id, event_id, participant_id, action, method, checked_by_user_id, notes, timestamp)
    VALUES (?, ?, ?, ?, 'Manual', ?, ?, ?)
  `);

  withTransaction(() => {
    for (const pid of participantIds) {
      upd.run(status, status === 'Checked In' ? now : '', pid, eventId);
      log.run(
        uuid(),
        eventId,
        pid,
        status === 'Checked In' ? 'Check In' : status === 'Absent' ? 'Mark Absent' : 'Reset',
        req.user!.id,
        notes,
        now
      );
    }
  });

  logActivity({
    userId: req.user!.id,
    eventId,
    action: 'Updated Attendance',
    details: `Marked ${participantIds.length} participant(s) as ${status}`,
  });

  res.json({ message: `Updated attendance to ${status} for ${participantIds.length} participant(s)` });
});

router.post('/qr-checkin', requireEventAccess('attendance.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const { code } = req.body || {};
  if (!code || !String(code).trim()) {
    return res.status(400).json({ error: 'QR code or participant code is required' });
  }

  let lookup = String(code).trim();
  // Support JSON payload encoded inside QR code
  try {
    const parsed = JSON.parse(lookup);
    if (parsed.qr_token) lookup = parsed.qr_token;
    else if (parsed.participant_code) lookup = parsed.participant_code;
  } catch {
    // Plain code string
  }

  const participant = db.prepare(`
    SELECT p.*, pc.name as category_name, pc.color as category_color
    FROM participants p
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE p.event_id = ? AND (p.qr_token = ? OR UPPER(p.participant_code) = UPPER(?))
  `).get(eventId, lookup, lookup) as any;

  if (!participant) {
    return res.status(404).json({ error: 'No participant found in this event for the scanned QR/code' });
  }

  const alreadyCheckedIn = participant.attendance_status === 'Checked In';
  const now = new Date().toISOString();

  if (!alreadyCheckedIn) {
    db.prepare(`
      UPDATE participants SET attendance_status = 'Checked In', check_in_time = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(now, participant.id);

    db.prepare(`
      INSERT INTO attendance_logs (id, event_id, participant_id, action, method, checked_by_user_id, notes, timestamp)
      VALUES (?, ?, ?, 'Check In', 'QR Scan', ?, 'Checked in via QR scanner', ?)
    `).run(uuid(), eventId, participant.id, req.user!.id, now);
  }

  const updated = db.prepare(`
    SELECT p.*, pc.name as category_name, pc.color as category_color
    FROM participants p
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE p.id = ?
  `).get(participant.id);

  res.json({
    alreadyCheckedIn,
    participant: updated,
    message: alreadyCheckedIn
      ? `${participant.full_name} was already checked in at ${participant.check_in_time}`
      : `${participant.full_name} checked in successfully!`,
  });
});

router.get('/export', requireEventAccess('attendance.manage'), (req: AuthedRequest, res) => {
  const eventId = req.params.eventId;
  const event = req.eventAccess!.event;

  const rows = db.prepare(`
    SELECT p.participant_code as 'Participant Code',
           p.full_name as 'Full Name',
           p.email as 'Email',
           p.phone as 'Phone',
           p.organization as 'Organization',
           COALESCE(pc.name, 'Uncategorized') as 'Category',
           p.attendance_status as 'Attendance Status',
           p.check_in_time as 'Check-in Timestamp'
    FROM participants p
    LEFT JOIN participant_categories pc ON p.category_id = pc.id
    WHERE p.event_id = ?
    ORDER BY p.attendance_status DESC, p.full_name ASC
  `).all(eventId);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Message: 'No participants' }]);
  XLSX.utils.book_append_sheet(wb, ws, 'Attendance Report');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const safe = event.name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  res.setHeader('Content-Disposition', `attachment; filename="${safe}-attendance.xlsx"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

export default router;
