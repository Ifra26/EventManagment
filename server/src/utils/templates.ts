import { v4 as uuid } from 'uuid';
import { db } from '../db.js';

export interface PlaceholderContext {
  participant_name?: string;
  participant_email?: string;
  participant_category?: string;
  participant_code?: string;
  organization?: string;
  designation?: string;
  event_name?: string;
  event_date?: string;
  event_time?: string;
  event_venue?: string;
  organizer_name?: string;
  contact_email?: string;
  certificate_code?: string;
}

export function replacePlaceholders(template: string, ctx: PlaceholderContext): string {
  const map: Record<string, string> = {
    participant_name: ctx.participant_name || 'Participant',
    participant_email: ctx.participant_email || '',
    participant_category: ctx.participant_category || 'Participant',
    participant_code: ctx.participant_code || '',
    organization: ctx.organization || '',
    designation: ctx.designation || '',
    event_name: ctx.event_name || 'Our Event',
    event_date: ctx.event_date || 'TBA',
    event_time: ctx.event_time || 'TBA',
    event_venue: ctx.event_venue || 'TBA',
    organizer_name: ctx.organizer_name || 'Event Organizer',
    contact_email: ctx.contact_email || '',
    certificate_code: ctx.certificate_code || '',
  };

  let output = template;
  for (const [key, val] of Object.entries(map)) {
    const curly = new RegExp(`\\{${key}\\}`, 'gi');
    output = output.replace(curly, val);
  }
  return output;
}

export const SYSTEM_EMAIL_TEMPLATES = [
  {
    type: 'invitation',
    name: 'General Event Invitation',
    subject: 'Invitation: {event_name} — Join Us as {participant_category}',
    body_html: `<p>Dear <strong>{participant_name}</strong>,</p>
<p>We are pleased to invite you to <strong>{event_name}</strong> as a valued <strong>{participant_category}</strong>.</p>
<p><strong>Event Details:</strong></p>
<ul>
  <li><strong>Date:</strong> {event_date}</li>
  <li><strong>Time:</strong> {event_time}</li>
  <li><strong>Venue:</strong> {event_venue}</li>
</ul>
<p>Your participation code is <code>{participant_code}</code>. Please keep this email handy for smooth check-in at the venue.</p>
<p>We look forward to welcoming you!</p>
<p>Warm regards,<br/><strong>{organizer_name}</strong></p>`,
  },
  {
    type: 'sponsor_invitation',
    name: 'Sponsor Partnership Invitation',
    subject: 'Sponsorship Invitation: Partner with {event_name}',
    body_html: `<p>Dear <strong>{participant_name}</strong>,</p>
<p>On behalf of the organizing team, we are delighted to invite <strong>{organization}</strong> to partner with us as a <strong>{participant_category}</strong> for <strong>{event_name}</strong>.</p>
<p><strong>Event Snapshot:</strong></p>
<ul>
  <li><strong>Date:</strong> {event_date} ({event_time})</li>
  <li><strong>Venue:</strong> {event_venue}</li>
</ul>
<p>Your partnership will directly empower attendees and showcase your brand to an engaged audience. We would love to schedule a brief call to discuss tailored sponsorship benefits.</p>
<p>Best regards,<br/><strong>{organizer_name}</strong></p>`,
  },
  {
    type: 'judge_invitation',
    name: 'Judge Invitation',
    subject: 'Official Invitation to Serve as a Judge at {event_name}',
    body_html: `<p>Dear <strong>{participant_name}</strong>,</p>
<p>Recognizing your distinguished expertise, we are honored to invite you to serve on the judging panel for <strong>{event_name}</strong>.</p>
<ul>
  <li><strong>Date:</strong> {event_date}</li>
  <li><strong>Reporting Time:</strong> {event_time}</li>
  <li><strong>Venue:</strong> {event_venue}</li>
</ul>
<p>Evaluation criteria and the judging schedule will be shared ahead of the event. Kindly confirm your availability at your earliest convenience.</p>
<p>Respectfully,<br/><strong>{organizer_name}</strong></p>`,
  },
  {
    type: 'guest_invitation',
    name: 'VIP / Chief Guest Invitation',
    subject: 'Honorable Guest Invitation: {event_name}',
    body_html: `<p>Dear <strong>{participant_name}</strong>,</p>
<p>It is our distinct privilege to invite you as a <strong>{participant_category}</strong> to grace <strong>{event_name}</strong> with your esteemed presence.</p>
<ul>
  <li><strong>Date:</strong> {event_date}</li>
  <li><strong>Time:</strong> {event_time}</li>
  <li><strong>Venue:</strong> {event_venue}</li>
</ul>
<p>Our hospitality team will be at the main reception to welcome and assist you upon arrival.</p>
<p>With highest regards,<br/><strong>{organizer_name}</strong></p>`,
  },
  {
    type: 'speaker_invitation',
    name: 'Speaker Invitation',
    subject: 'Speaker Invitation: Share Your Insights at {event_name}',
    body_html: `<p>Dear <strong>{participant_name}</strong>,</p>
<p>We would be thrilled to host you as a featured <strong>{participant_category}</strong> at <strong>{event_name}</strong>.</p>
<ul>
  <li><strong>Date:</strong> {event_date}</li>
  <li><strong>Time:</strong> {event_time}</li>
  <li><strong>Venue:</strong> {event_venue}</li>
</ul>
<p>Please reply with your session title and AV requirements so our production team can prepare accordingly.</p>
<p>Warm regards,<br/><strong>{organizer_name}</strong></p>`,
  },
  {
    type: 'registration_confirmation',
    name: 'Registration Confirmation',
    subject: 'Registration Confirmed: {event_name} ({participant_code})',
    body_html: `<p>Hello <strong>{participant_name}</strong>,</p>
<p>Your registration for <strong>{event_name}</strong> under the category <strong>{participant_category}</strong> has been confirmed!</p>
<ul>
  <li><strong>Registration Code:</strong> {participant_code}</li>
  <li><strong>Date:</strong> {event_date}</li>
  <li><strong>Time:</strong> {event_time}</li>
  <li><strong>Venue:</strong> {event_venue}</li>
</ul>
<p>Please present your ID pass or QR code at the check-in desk on event day.</p>
<p>See you there,<br/><strong>{organizer_name}</strong></p>`,
  },
  {
    type: 'event_reminder',
    name: 'Event Reminder',
    subject: 'Reminder: {event_name} is Coming Up on {event_date}',
    body_html: `<p>Dear <strong>{participant_name}</strong>,</p>
<p>This is a friendly reminder that <strong>{event_name}</strong> is right around the corner!</p>
<ul>
  <li><strong>Date:</strong> {event_date}</li>
  <li><strong>Time:</strong> {event_time}</li>
  <li><strong>Venue:</strong> {event_venue}</li>
  <li><strong>Category:</strong> {participant_category}</li>
</ul>
<p>Please arrive 15 minutes early for badge pickup and QR check-in.</p>
<p>Best regards,<br/><strong>{organizer_name}</strong></p>`,
  },
  {
    type: 'thank_you',
    name: 'Post-Event Thank You',
    subject: 'Thank You for Attending {event_name}!',
    body_html: `<p>Dear <strong>{participant_name}</strong>,</p>
<p>Thank you for being part of <strong>{event_name}</strong> as a <strong>{participant_category}</strong>! Your presence and energy made the event truly memorable.</p>
<p>If you have any feedback or photos to share, simply reply to this email.</p>
<p>With appreciation,<br/><strong>{organizer_name}</strong></p>`,
  },
  {
    type: 'certificate_notification',
    name: 'Certificate Ready Notification',
    subject: 'Your Certificate for {event_name} is Ready!',
    body_html: `<p>Dear <strong>{participant_name}</strong>,</p>
<p>Congratulations! Your official certificate for <strong>{event_name}</strong> has been issued.</p>
<p><strong>Certificate Verification ID:</strong> <code>{certificate_code}</code></p>
<p>Thank you for your contribution as a <strong>{participant_category}</strong>.</p>
<p>Best regards,<br/><strong>{organizer_name}</strong></p>`,
  },
  {
    type: 'announcement',
    name: 'General Event Announcement',
    subject: 'Important Update: {event_name}',
    body_html: `<p>Dear <strong>{participant_name}</strong>,</p>
<p>We have an important update regarding <strong>{event_name}</strong> ({event_date} at {event_venue}):</p>
<p>[Write your announcement message here]</p>
<p>Best regards,<br/><strong>{organizer_name}</strong></p>`,
  },
  {
    type: 'custom',
    name: 'Custom Blank Email',
    subject: '{event_name} — Message for {participant_name}',
    body_html: `<p>Dear <strong>{participant_name}</strong>,</p>
<p>Write your custom message here.</p>
<p>Best regards,<br/><strong>{organizer_name}</strong></p>`,
  },
];

export function ensureDefaultEmailTemplatesForUser(userId: string) {
  const existing = db
    .prepare('SELECT COUNT(*) as cnt FROM email_templates WHERE user_id = ? AND is_system = 1')
    .get(userId) as { cnt: number };

  if (existing.cnt > 0) return;

  const insert = db.prepare(`
    INSERT INTO email_templates (id, event_id, user_id, type, name, subject, body_html, is_system)
    VALUES (?, NULL, ?, ?, ?, ?, ?, 1)
  `);

  for (const tpl of SYSTEM_EMAIL_TEMPLATES) {
    insert.run(uuid(), userId, tpl.type, tpl.name, tpl.subject, tpl.body_html);
  }
}
