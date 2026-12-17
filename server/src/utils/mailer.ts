import nodemailer from 'nodemailer';
import path from 'node:path';
import fs from 'node:fs';
import { db } from '../db.js';

export interface EmailSendInput {
  userId: string;
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  bodyHtml: string;
  attachments?: Array<{ filename: string; path: string }>;
}

export interface EmailSendResult {
  success: boolean;
  messageId?: string;
  previewUrl?: string;
  error?: string;
}

export async function createOrGetUserEmailSettings(userId: string) {
  let settings = db.prepare('SELECT * FROM email_settings WHERE user_id = ?').get(userId) as any;
  if (!settings) {
    const user = db.prepare('SELECT full_name, email FROM users WHERE id = ?').get(userId) as any;
    const { v4: uuid } = await import('uuid');
    db.prepare(`
      INSERT INTO email_settings (id, user_id, provider, smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, from_name, from_email, signature_html)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuid(),
      userId,
      process.env.SMTP_HOST ? 'smtp' : 'ethereal',
      process.env.SMTP_HOST || '',
      Number(process.env.SMTP_PORT || 587),
      process.env.SMTP_SECURE === 'true' ? 1 : 0,
      process.env.SMTP_USER || '',
      process.env.SMTP_PASS || '',
      process.env.SMTP_FROM_NAME || user?.full_name || 'Eventra Organizer',
      process.env.SMTP_FROM_EMAIL || user?.email || 'noreply@eventra.local',
      `<p style="color:#64748b;font-size:13px;margin-top:16px;">Sent via Eventra Event Management Platform</p>`
    );
    settings = db.prepare('SELECT * FROM email_settings WHERE user_id = ?').get(userId);
  }
  return settings;
}

export async function provisionEtherealAccount(userId: string) {
  const testAccount = await nodemailer.createTestAccount();
  const settings = await createOrGetUserEmailSettings(userId);
  db.prepare(`
    UPDATE email_settings
    SET provider = 'ethereal', smtp_host = ?, smtp_port = ?, smtp_secure = ?, smtp_user = ?, smtp_pass = ?, updated_at = datetime('now')
    WHERE user_id = ?
  `).run(
    testAccount.smtp.host,
    testAccount.smtp.port,
    testAccount.smtp.secure ? 1 : 0,
    testAccount.user,
    testAccount.pass,
    userId
  );
  return {
    ...settings,
    provider: 'ethereal',
    smtp_host: testAccount.smtp.host,
    smtp_port: testAccount.smtp.port,
    smtp_secure: testAccount.smtp.secure ? 1 : 0,
    smtp_user: testAccount.user,
    smtp_pass: testAccount.pass,
  };
}

export async function sendEmailViaProvider(input: EmailSendInput): Promise<EmailSendResult> {
  try {
    let settings = await createOrGetUserEmailSettings(input.userId);

    // If ethereal selected and credentials aren't provisioned yet, auto-provision a real Ethereal SMTP inbox
    if (settings.provider === 'ethereal' && (!settings.smtp_host || !settings.smtp_user || !settings.smtp_pass)) {
      settings = await provisionEtherealAccount(input.userId);
    }

    if (!settings.smtp_host || !settings.smtp_user || !settings.smtp_pass) {
      return {
        success: false,
        error: 'Email SMTP provider is not configured. Go to Settings > Email Configuration to set up SMTP or provision an Ethereal test inbox.',
      };
    }

    const transporter = nodemailer.createTransport({
      host: settings.smtp_host,
      port: Number(settings.smtp_port) || 587,
      secure: Boolean(settings.smtp_secure),
      auth: {
        user: settings.smtp_user,
        pass: settings.smtp_pass,
      },
    });

    const uploadRoot = path.resolve(process.cwd(), process.env.UPLOAD_DIR || '../uploads');
    const resolvedAttachments = (input.attachments || [])
      .map((att) => {
        const cleanRel = att.path.replace(/^\/uploads\//, '');
        const fullPath = path.join(uploadRoot, cleanRel);
        if (fs.existsSync(fullPath)) {
          return { filename: att.filename || path.basename(fullPath), path: fullPath };
        }
        return null;
      })
      .filter(Boolean) as Array<{ filename: string; path: string }>;

    const fullHtml = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; line-height: 1.6; max-width: 640px;">
        ${input.bodyHtml}
        ${settings.signature_html ? `<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />${settings.signature_html}` : ''}
      </div>
    `;

    const fromName = settings.from_name || 'Eventra Organizer';
    const fromEmail = settings.from_email || settings.smtp_user;

    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: input.to,
      cc: input.cc || undefined,
      bcc: input.bcc || undefined,
      subject: input.subject,
      html: fullHtml,
      attachments: resolvedAttachments,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info) || '';
    return {
      success: true,
      messageId: info.messageId,
      previewUrl: typeof previewUrl === 'string' ? previewUrl : '',
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to send email via SMTP',
    };
  }
}
