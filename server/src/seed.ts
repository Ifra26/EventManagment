import 'dotenv/config';
import { v4 as uuid } from 'uuid';
import crypto from 'node:crypto';
import { db, initDatabase, withTransaction } from './db.js';
import { hashPassword } from './utils/auth.js';
import { ensureDefaultEmailTemplatesForUser } from './utils/templates.js';

initDatabase();

export function seedDemoData() {
  const demoEmail = 'organizer@eventra.demo';
  const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(demoEmail);
  if (existing) {
    console.log('Demo data already exists. Skipping seed.');
    return;
  }

  const userId = uuid();
  withTransaction(() => {
    db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, phone, designation, organization)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      demoEmail,
      hashPassword('Demo@1234'),
      'Ayesha Siddiqui',
      '+1 (555) 234-8890',
      'Lead Event Director',
      'Horizon Tech & Academic Forum'
    );

    ensureDefaultEmailTemplatesForUser(userId);

    // Event 1: Tech Conference
    const evt1 = uuid();
    db.prepare(`
      INSERT INTO events (
        id, owner_id, name, description, category, start_date, end_date, start_time, end_time,
        venue, reg_start_date, reg_end_date, organizer_name, contact_email, contact_phone,
        website_url, theme_color, accent_color, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      evt1,
      userId,
      'Global AI & Cloud Summit 2026',
      'Annual flagship summit bringing together cloud architects, AI researchers, industry sponsors, and university innovators for two days of keynotes, panels, and hands-on labs.',
      'Conferences & Seminars',
      '2026-12-28',
      '2026-12-29',
      '09:00',
      '18:00',
      'Grand Convention Center, Hall A',
      '2026-11-01',
      '2026-12-26',
      'Ayesha Siddiqui',
      'summit@eventra.demo',
      '+1 (555) 234-8890',
      'https://aisummit.example.com',
      '#4f46e5',
      '#0ea5e9',
      'Upcoming'
    );

    // Event 2: University Hackathon
    const evt2 = uuid();
    db.prepare(`
      INSERT INTO events (
        id, owner_id, name, description, category, start_date, end_date, start_time, end_time,
        venue, reg_start_date, reg_end_date, organizer_name, contact_email, contact_phone,
        website_url, theme_color, accent_color, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      evt2,
      userId,
      'InnovateU Winter Hackathon',
      '36-hour inter-university software and hardware hackathon focused on climate tech, fintech, and accessible education.',
      'Competitions & Hackathons',
      '2026-12-16',
      '2026-12-17',
      '08:30',
      '20:00',
      'Engineering Innovation Hub',
      '2026-11-15',
      '2026-12-15',
      'Ayesha Siddiqui',
      'hack@eventra.demo',
      '+1 (555) 234-8890',
      'https://innovateu.example.com',
      '#059669',
      '#f59e0b',
      'Ongoing'
    );

    // Categories for Event 1
    const e1Cats = [
      { id: uuid(), name: 'Keynote Speaker', color: '#8b5cf6', desc: 'Main stage speakers & panelists' },
      { id: uuid(), name: 'Sponsor', color: '#f59e0b', desc: 'Corporate & community partners' },
      { id: uuid(), name: 'Judge', color: '#ec4899', desc: 'Innovation showcase evaluators' },
      { id: uuid(), name: 'Attendee', color: '#4f46e5', desc: 'General conference delegates' },
      { id: uuid(), name: 'Media', color: '#06b6d4', desc: 'Press & media representatives' },
    ];
    for (const c of e1Cats) {
      db.prepare(`INSERT INTO participant_categories (id, event_id, name, description, color, badge_label) VALUES (?, ?, ?, ?, ?, ?)`)
        .run(c.id, evt1, c.name, c.desc, c.color, c.name.toUpperCase());
    }

    // Categories for Event 2
    const e2Cats = [
      { id: uuid(), name: 'Hacker', color: '#10b981', desc: 'Competing student builders' },
      { id: uuid(), name: 'Mentor', color: '#0ea5e9', desc: 'Technical mentors' },
      { id: uuid(), name: 'Judge', color: '#ec4899', desc: 'Project evaluation jury' },
      { id: uuid(), name: 'Volunteer', color: '#f97316', desc: 'On-ground support volunteers' },
    ];
    for (const c of e2Cats) {
      db.prepare(`INSERT INTO participant_categories (id, event_id, name, description, color, badge_label) VALUES (?, ?, ?, ?, ?, ?)`)
        .run(c.id, evt2, c.name, c.desc, c.color, c.name.toUpperCase());
    }

    // Participants for Event 1
    const e1Participants = [
      { name: 'Dr. Elena Rostova', email: 'elena.rostova@example.com', org: 'MIT CSAIL', desig: 'Principal AI Scientist', cat: e1Cats[0].id, status: 'Checked In' },
      { name: 'Marcus Vance', email: 'm.vance@cloudscale.example.com', org: 'CloudScale Corp', desig: 'VP of Developer Relations', cat: e1Cats[1].id, status: 'Checked In' },
      { name: 'Prof. Tariq Mahmood', email: 't.mahmood@techuniv.example.edu', org: 'National Tech University', desig: 'Dean of Computing', cat: e1Cats[2].id, status: 'Registered' },
      { name: 'Sophia Chen', email: 'sophia.chen@example.com', org: 'NovaLabs', desig: 'Staff ML Engineer', cat: e1Cats[3].id, status: 'Checked In' },
      { name: 'Daniel Okafor', email: 'd.okafor@example.com', org: 'FinPulse', desig: 'Solutions Architect', cat: e1Cats[3].id, status: 'Registered' },
      { name: 'Hana Takahashi', email: 'hana@techpress.example.com', org: 'TechPulse Daily', desig: 'Senior Editor', cat: e1Cats[4].id, status: 'Registered' },
      { name: 'Liam Gallagher', email: 'liam.g@example.com', org: 'ByteForge', desig: 'Product Lead', cat: e1Cats[3].id, status: 'Absent' },
      { name: 'Priya Nair', email: 'priya.nair@example.com', org: 'Vertex Systems', desig: 'Head of AI Ethics', cat: e1Cats[0].id, status: 'Checked In' },
    ];

    const e1PIds: string[] = [];
    e1Participants.forEach((p, idx) => {
      const pid = uuid();
      e1PIds.push(pid);
      const code = `EV-GACS-${1001 + idx}`;
      db.prepare(`
        INSERT INTO participants (id, event_id, category_id, participant_code, full_name, email, phone, organization, designation, attendance_status, check_in_time, qr_token)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        pid, evt1, p.cat, code, p.name, p.email, `+1 555-010-${10 + idx}`, p.org, p.desig,
        p.status, p.status === 'Checked In' ? new Date().toISOString() : '', crypto.randomBytes(16).toString('hex')
      );
    });

    // Participants for Event 2
    const e2Participants = [
      { name: 'Zainab Ali', email: 'zainab@uni.example.edu', org: 'CS Department', desig: 'Team Lead', cat: e2Cats[0].id, status: 'Checked In' },
      { name: 'Noah Brooks', email: 'noah.b@uni.example.edu', org: 'Robotics Club', desig: 'Hardware Hacker', cat: e2Cats[0].id, status: 'Checked In' },
      { name: 'Claire Dupont', email: 'claire@mentor.example.com', org: 'Stripe', desig: 'Staff Engineer', cat: e2Cats[1].id, status: 'Checked In' },
      { name: 'Omar Farooq', email: 'omar.f@uni.example.edu', org: 'IEEE Chapter', desig: 'Event Volunteer', cat: e2Cats[3].id, status: 'Registered' },
    ];
    e2Participants.forEach((p, idx) => {
      db.prepare(`
        INSERT INTO participants (id, event_id, category_id, participant_code, full_name, email, phone, organization, designation, attendance_status, check_in_time, qr_token)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        uuid(), evt2, p.cat, `EV-HACK-${2001 + idx}`, p.name, p.email, `+1 555-020-${20 + idx}`, p.org, p.desig,
        p.status, p.status === 'Checked In' ? new Date().toISOString() : '', crypto.randomBytes(16).toString('hex')
      );
    });

    // Default ID card & Certificate templates for both events
    const idTpl1 = uuid();
    db.prepare(`
      INSERT INTO id_card_templates (id, event_id, name, layout, primary_color, secondary_color, text_color)
      VALUES (?, ?, 'Summit Official Pass', 'modern', '#4f46e5', '#0f172a', '#ffffff')
    `).run(idTpl1, evt1);

    db.prepare(`
      INSERT INTO id_card_templates (id, event_id, name, layout, primary_color, secondary_color, text_color)
      VALUES (?, ?, 'Hackathon All-Access Badge', 'badge', '#059669', '#064e3b', '#ffffff')
    `).run(uuid(), evt2);

    const certTpl1 = uuid();
    db.prepare(`
      INSERT INTO certificate_templates (id, event_id, name, cert_type, layout, title_text, subtitle_text, body_template, primary_color, accent_color, signatory_name, signatory_title)
      VALUES (?, ?, 'Summit Gold Certificate', 'Participation', 'classic_gold', 'Certificate of Participation', 'This certificate is proudly presented to', 'for active participation in {event_name} held on {event_date} at {event_venue}.', '#1e293b', '#d97706', 'Ayesha Siddiqui', 'Lead Event Director')
    `).run(certTpl1, evt1);

    db.prepare(`
      INSERT INTO certificate_templates (id, event_id, name, cert_type, layout, title_text, subtitle_text, body_template, primary_color, accent_color, signatory_name, signatory_title)
      VALUES (?, ?, 'Hackathon Winner Award', 'Winners', 'tech_dark', 'Certificate of Excellence', 'Awarded with distinction to', 'in recognition of outstanding innovation at {event_name} ({event_date}).', '#0f172a', '#10b981', 'Ayesha Siddiqui', 'Hackathon Chair')
    `).run(uuid(), evt2);

    // Issue sample ID cards & verifiable certificate for Event 1
    db.prepare(`INSERT INTO id_cards (id, event_id, participant_id, template_id, card_number) VALUES (?, ?, ?, ?, ?)`)
      .run(uuid(), evt1, e1PIds[0], idTpl1, 'ID-EV-GACS-1001');
    db.prepare(`INSERT INTO id_cards (id, event_id, participant_id, template_id, card_number) VALUES (?, ?, ?, ?, ?)`)
      .run(uuid(), evt1, e1PIds[1], idTpl1, 'ID-EV-GACS-1002');

    db.prepare(`
      INSERT INTO certificates (id, event_id, participant_id, template_id, certificate_code, cert_type, recipient_name, issued_date, status)
      VALUES (?, ?, ?, ?, 'CERT-2026-DEMO01', 'Speakers', 'Dr. Elena Rostova', '2026-12-16', 'Issued')
    `).run(uuid(), evt1, e1PIds[0], certTpl1);

    // Team & Tasks for Event 1
    const ownerMemberId = uuid();
    const regLeadId = uuid();
    db.prepare(`
      INSERT INTO event_team_members (id, event_id, user_id, full_name, email, phone, role, responsibilities)
      VALUES (?, ?, ?, 'Ayesha Siddiqui', ?, '+1 (555) 234-8890', 'Main Organizer', 'Overall event leadership')
    `).run(ownerMemberId, evt1, userId, demoEmail);

    db.prepare(`
      INSERT INTO event_team_members (id, event_id, user_id, full_name, email, phone, role, responsibilities)
      VALUES (?, ?, NULL, 'Bilal Ahmed', 'bilal.reg@eventra.demo', '+1 555-333-0102', 'Registration Manager', 'Manage participant spreadsheets & desk check-in')
    `).run(regLeadId, evt1);

    db.prepare(`
      INSERT INTO event_team_members (id, event_id, user_id, full_name, email, phone, role, responsibilities)
      VALUES (?, ?, ?, 'Ayesha Siddiqui', ?, '+1 (555) 234-8890', 'Main Organizer', 'Hackathon lead organizer')
    `).run(uuid(), evt2, userId, demoEmail);

    db.prepare(`
      INSERT INTO event_tasks (id, event_id, assigned_to, title, description, priority, status, due_date)
      VALUES (?, ?, ?, 'Print VIP & Speaker ID Badges', 'Batch export PDF badges for Keynote Speakers and Judges', 'High', 'In Progress', '2026-12-25')
    `).run(uuid(), evt1, regLeadId);

    db.prepare(`
      INSERT INTO event_tasks (id, event_id, assigned_to, title, description, priority, status, due_date)
      VALUES (?, ?, ?, 'Send Event Reminder Emails', 'Review and dispatch 48-hour reminder drafts to all confirmed attendees', 'Medium', 'Pending', '2026-12-26')
    `).run(uuid(), evt1, ownerMemberId);

    // Announcements
    db.prepare(`
      INSERT INTO announcements (id, event_id, title, content_html, status, published_at, created_by)
      VALUES (?, ?, 'Keynote Schedule & Hall A Check-in Guide', '<p>Doors open at <strong>8:15 AM</strong> at Grand Convention Center, Hall A. Please have your Eventra QR badge ready for express scanning.</p>', 'Published', datetime('now'), ?)
    `).run(uuid(), evt1, userId);

    // Draft email awaiting organizer review
    db.prepare(`
      INSERT INTO email_logs (id, event_id, participant_id, recipient_email, recipient_name, subject, body_html, status)
      VALUES (?, ?, ?, 't.mahmood@techuniv.example.edu', 'Prof. Tariq Mahmood', 'Official Invitation to Serve as a Judge at Global AI & Cloud Summit 2026', '<p>Dear <strong>Prof. Tariq Mahmood</strong>,</p><p>We are honored to invite you to serve on the judging panel for <strong>Global AI & Cloud Summit 2026</strong> on 2026-12-28.</p>', 'Draft')
    `).run(uuid(), evt1, e1PIds[2]);

    // Notification & Activity
    db.prepare(`
      INSERT INTO notifications (id, user_id, event_id, type, title, message, link)
      VALUES (?, ?, ?, 'upcoming_event', 'Upcoming Summit Reminder', 'Global AI & Cloud Summit 2026 starts on 2026-12-28. 1 email draft awaiting your approval.', ?)
    `).run(uuid(), userId, evt1, `/events/${evt1}/emails`);

    db.prepare(`
      INSERT INTO activity_logs (id, user_id, event_id, action, details)
      VALUES (?, ?, ?, 'Initialized Event Workspace', 'Set up categories, team, and templates for Global AI & Cloud Summit 2026')
    `).run(uuid(), userId, evt1);
  });

  console.log('Seeded demo organizer account: organizer@eventra.demo / Demo@1234');
}

// Run when invoked directly via tsx src/seed.ts
if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  seedDemoData();
}
