import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import crypto from 'node:crypto';
import { z } from 'zod';
import { db } from '../db.js';
import { AuthedRequest, hashPassword, requireAuth, signToken, verifyPassword } from '../utils/auth.js';
import { ensureDefaultEmailTemplatesForUser } from '../utils/templates.js';
import { createOrGetUserEmailSettings, sendEmailViaProvider } from '../utils/mailer.js';

const router = Router();

const signupSchema = z.object({
  full_name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional().default(''),
  designation: z.string().optional().default(''),
  organization: z.string().optional().default(''),
});

router.post('/signup', async (req, res) => {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid input' });
    }

    const { full_name, email, password, phone, designation, organization } = parsed.data;
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const userId = uuid();
    const passwordHash = hashPassword(password);

    db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, phone, designation, organization)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(userId, email.toLowerCase(), passwordHash, full_name, phone, designation, organization);

    // Link any pending team invitations matching this email
    db.prepare('UPDATE event_team_members SET user_id = ? WHERE LOWER(email) = LOWER(?) AND user_id IS NULL').run(
      userId,
      email
    );

    ensureDefaultEmailTemplatesForUser(userId);
    await createOrGetUserEmailSettings(userId);

    const user = db.prepare(
      'SELECT id, email, full_name, phone, designation, organization, avatar_url, created_at FROM users WHERE id = ?'
    ).get(userId) as any;

    const token = signToken({ userId: user.id, email: user.email });
    res.status(201).json({ token, user });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Signup failed' });
  }
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)').get(email) as any;
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  ensureDefaultEmailTemplatesForUser(user.id);
  const token = signToken({ userId: user.id, email: user.email });
  const { password_hash: _, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

router.post('/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.status(400).json({ error: 'Email is required' });

  const user = db.prepare('SELECT id, email, full_name FROM users WHERE LOWER(email) = LOWER(?)').get(email) as any;
  if (!user) {
    return res.json({
      message: 'If an account exists for that email, a password reset link has been generated.',
    });
  }

  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO password_resets (id, user_id, token, expires_at)
    VALUES (?, ?, ?, ?)
  `).run(uuid(), user.id, token, expiresAt);

  const appUrl = process.env.APP_URL || 'http://localhost:5173';
  const resetUrl = `${appUrl}/reset-password?token=${token}`;

  const emailResult = await sendEmailViaProvider({
    userId: user.id,
    to: user.email,
    subject: 'Eventra Password Reset Request',
    bodyHtml: `<p>Hello <strong>${user.full_name}</strong>,</p>
      <p>We received a request to reset your Eventra password. Click the link below to set a new password:</p>
      <p><a href="${resetUrl}" style="display:inline-block;padding:10px 18px;background:#4f46e5;color:#fff;border-radius:6px;text-decoration:none;">Reset Password</a></p>
      <p>Or use reset token: <code>${token}</code></p>
      <p>This link expires in 1 hour.</p>`,
  });

  res.json({
    message: 'Password reset instructions generated.',
    emailSent: emailResult.success,
    previewUrl: emailResult.previewUrl || undefined,
    // Provided in local environment for instant testing when no external inbox is used
    resetToken: token,
  });
});

router.post('/reset-password', (req, res) => {
  const { token, password } = req.body || {};
  if (!token || !password || password.length < 6) {
    return res.status(400).json({ error: 'Valid reset token and password (min 6 chars) are required' });
  }

  const record = db.prepare('SELECT * FROM password_resets WHERE token = ? AND used = 0').get(token) as any;
  if (!record || new Date(record.expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'Reset token is invalid or has expired' });
  }

  db.prepare('UPDATE users SET password_hash = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
    hashPassword(password),
    record.user_id
  );
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(record.id);

  res.json({ message: 'Password updated successfully. You can now sign in.' });
});

router.get('/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});

router.put('/profile', requireAuth, (req: AuthedRequest, res) => {
  const { full_name, phone, designation, organization, avatar_url } = req.body || {};
  if (!full_name || String(full_name).trim().length < 2) {
    return res.status(400).json({ error: 'Full name is required' });
  }

  db.prepare(`
    UPDATE users
    SET full_name = ?, phone = ?, designation = ?, organization = ?, avatar_url = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    String(full_name).trim(),
    phone ?? req.user!.phone,
    designation ?? req.user!.designation,
    organization ?? req.user!.organization,
    avatar_url ?? req.user!.avatar_url,
    req.user!.id
  );

  const updated = db.prepare(
    'SELECT id, email, full_name, phone, designation, organization, avatar_url, created_at FROM users WHERE id = ?'
  ).get(req.user!.id);
  res.json({ user: updated });
});

router.put('/password', requireAuth, (req: AuthedRequest, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Current password and new password (min 6 chars) are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as any;
  if (!verifyPassword(currentPassword, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }

  db.prepare('UPDATE users SET password_hash = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
    hashPassword(newPassword),
    req.user!.id
  );

  res.json({ message: 'Password changed successfully' });
});

export default router;
