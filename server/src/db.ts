import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const dbPath = path.resolve(process.cwd(), process.env.DB_PATH || '../data/eventra.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function ensureColumn(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      designation TEXT DEFAULT '',
      organization TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      name TEXT NOT NULL,
      logo_url TEXT DEFAULT '',
      banner_url TEXT DEFAULT '',
      description TEXT DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Conference',
      event_type TEXT DEFAULT '',
      theme_preset TEXT DEFAULT '',
      visual_style TEXT DEFAULT '',
      secondary_color TEXT DEFAULT '',
      background_color TEXT DEFAULT '',
      font_family TEXT DEFAULT '',
      custom_metadata_json TEXT DEFAULT '{}',
      start_date TEXT NOT NULL,
      end_date TEXT DEFAULT '',
      start_time TEXT DEFAULT '09:00',
      end_time TEXT DEFAULT '17:00',
      venue TEXT NOT NULL DEFAULT '',
      reg_start_date TEXT DEFAULT '',
      reg_end_date TEXT DEFAULT '',
      organizer_name TEXT DEFAULT '',
      contact_email TEXT DEFAULT '',
      contact_phone TEXT DEFAULT '',
      website_url TEXT DEFAULT '',
      social_links_json TEXT DEFAULT '{}',
      theme_color TEXT DEFAULT '#6254E8',
      accent_color TEXT DEFAULT '#8B5CF6',
      branding_json TEXT DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'Upcoming',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS event_brand_kits (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL UNIQUE,
      logo_url TEXT DEFAULT '',
      organization_logo_url TEXT DEFAULT '',
      primary_color TEXT DEFAULT '#6254E8',
      secondary_color TEXT DEFAULT '#8B5CF6',
      accent_color TEXT DEFAULT '#EEEAFE',
      background_color TEXT DEFAULT '#F8F8FC',
      heading_font TEXT DEFAULT 'Plus Jakarta Sans',
      body_font TEXT DEFAULT 'Inter',
      background_style TEXT DEFAULT 'clean',
      sponsor_logos_json TEXT DEFAULT '[]',
      guidelines TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS designs (
      id TEXT PRIMARY KEY,
      event_id TEXT,
      owner_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Promotional Material',
      subcategory TEXT DEFAULT 'Posters',
      dimension_preset TEXT DEFAULT 'instagram_post',
      width_px INTEGER NOT NULL DEFAULT 1080,
      height_px INTEGER NOT NULL DEFAULT 1080,
      unit TEXT NOT NULL DEFAULT 'px',
      width_value REAL NOT NULL DEFAULT 1080,
      height_value REAL NOT NULL DEFAULT 1080,
      dpi INTEGER NOT NULL DEFAULT 300,
      status TEXT NOT NULL DEFAULT 'Draft',
      is_favorite INTEGER NOT NULL DEFAULT 0,
      is_ai_generated INTEGER NOT NULL DEFAULT 0,
      ai_prompt TEXT DEFAULT '',
      thumbnail_data_url TEXT DEFAULT '',
      color_theme_id TEXT DEFAULT '',
      canvas_pages_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS design_versions (
      id TEXT PRIMARY KEY,
      design_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      label TEXT DEFAULT '',
      canvas_pages_json TEXT NOT NULL,
      thumbnail_data_url TEXT DEFAULT '',
      created_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS design_assets (
      id TEXT PRIMARY KEY,
      event_id TEXT,
      owner_id TEXT NOT NULL,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      asset_type TEXT NOT NULL DEFAULT 'upload',
      mime_type TEXT DEFAULT '',
      size_bytes INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_settings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      provider TEXT NOT NULL DEFAULT 'openai',
      model TEXT DEFAULT '',
      api_key TEXT DEFAULT '',
      custom_endpoint TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS participant_categories (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      color TEXT DEFAULT '#6254E8',
      badge_label TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      UNIQUE(event_id, name)
    );

    CREATE TABLE IF NOT EXISTS participants (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      category_id TEXT,
      participant_code TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE,
      phone TEXT DEFAULT '',
      organization TEXT DEFAULT '',
      designation TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      registration_date TEXT NOT NULL DEFAULT (datetime('now')),
      attendance_status TEXT NOT NULL DEFAULT 'Registered',
      check_in_time TEXT DEFAULT '',
      custom_fields_json TEXT DEFAULT '{}',
      qr_token TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES participant_categories(id) ON DELETE SET NULL,
      UNIQUE(event_id, email),
      UNIQUE(event_id, participant_code)
    );

    CREATE TABLE IF NOT EXISTS email_settings (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      provider TEXT NOT NULL DEFAULT 'ethereal',
      smtp_host TEXT DEFAULT '',
      smtp_port INTEGER DEFAULT 587,
      smtp_secure INTEGER DEFAULT 0,
      smtp_user TEXT DEFAULT '',
      smtp_pass TEXT DEFAULT '',
      from_name TEXT DEFAULT '',
      from_email TEXT DEFAULT '',
      signature_html TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS email_templates (
      id TEXT PRIMARY KEY,
      event_id TEXT,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_html TEXT NOT NULL,
      is_system INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      participant_id TEXT,
      template_id TEXT,
      batch_id TEXT DEFAULT '',
      recipient_email TEXT NOT NULL,
      recipient_name TEXT DEFAULT '',
      cc TEXT DEFAULT '',
      bcc TEXT DEFAULT '',
      subject TEXT NOT NULL,
      body_html TEXT NOT NULL,
      attachments_json TEXT DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'Draft',
      error_message TEXT DEFAULT '',
      preview_url TEXT DEFAULT '',
      provider_message_id TEXT DEFAULT '',
      sent_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS id_card_templates (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      name TEXT NOT NULL,
      layout TEXT NOT NULL DEFAULT 'modern',
      primary_color TEXT DEFAULT '#6254E8',
      secondary_color TEXT DEFAULT '#0f172a',
      text_color TEXT DEFAULT '#ffffff',
      show_photo INTEGER NOT NULL DEFAULT 1,
      show_qr INTEGER NOT NULL DEFAULT 1,
      show_org INTEGER NOT NULL DEFAULT 1,
      show_designation INTEGER NOT NULL DEFAULT 1,
      show_category INTEGER NOT NULL DEFAULT 1,
      custom_footer TEXT DEFAULT 'Present this pass at the registration desk.',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS id_cards (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      participant_id TEXT NOT NULL,
      template_id TEXT,
      card_number TEXT NOT NULL,
      generated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE,
      FOREIGN KEY (template_id) REFERENCES id_card_templates(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS certificate_templates (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      name TEXT NOT NULL,
      cert_type TEXT NOT NULL DEFAULT 'Participation',
      layout TEXT NOT NULL DEFAULT 'classic_gold',
      title_text TEXT NOT NULL DEFAULT 'Certificate of Participation',
      subtitle_text TEXT NOT NULL DEFAULT 'This certificate is proudly presented to',
      body_template TEXT NOT NULL DEFAULT 'for active participation in {event_name} held on {event_date} at {event_venue}.',
      primary_color TEXT DEFAULT '#1e293b',
      accent_color TEXT DEFAULT '#d97706',
      signatory_name TEXT DEFAULT '',
      signatory_title TEXT DEFAULT 'Event Organizer',
      signature_url TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      participant_id TEXT NOT NULL,
      template_id TEXT,
      certificate_code TEXT NOT NULL UNIQUE,
      cert_type TEXT NOT NULL DEFAULT 'Participation',
      recipient_name TEXT NOT NULL,
      issued_date TEXT NOT NULL,
      custom_text TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Issued',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE,
      FOREIGN KEY (template_id) REFERENCES certificate_templates(id) ON DELETE SET NULL
    );

    -- The project JSON is intentionally kept with the design: it is the editable source,
    -- rather than a flattened preview image.  Assets live in the existing uploads store.
    CREATE TABLE IF NOT EXISTS designs (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Custom Design',
      status TEXT NOT NULL DEFAULT 'Draft',
      width REAL NOT NULL DEFAULT 1080,
      height REAL NOT NULL DEFAULT 1080,
      unit TEXT NOT NULL DEFAULT 'px',
      project_json TEXT NOT NULL DEFAULT '{}',
      preview_url TEXT DEFAULT '',
      ai_prompt TEXT DEFAULT '',
      is_ai_generated INTEGER NOT NULL DEFAULT 0,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS design_versions (
      id TEXT PRIMARY KEY,
      design_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      project_json TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(design_id, version_number)
    );

    CREATE TABLE IF NOT EXISTS attendance_logs (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      participant_id TEXT NOT NULL,
      action TEXT NOT NULL,
      method TEXT NOT NULL DEFAULT 'Manual',
      checked_by_user_id TEXT,
      notes TEXT DEFAULT '',
      timestamp TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE CASCADE,
      FOREIGN KEY (checked_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content_html TEXT NOT NULL,
      target_category_ids_json TEXT DEFAULT '[]',
      attachments_json TEXT DEFAULT '[]',
      image_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Draft',
      scheduled_at TEXT DEFAULT '',
      published_at TEXT DEFAULT '',
      created_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS event_team_members (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      user_id TEXT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE,
      phone TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'Volunteer',
      permissions_json TEXT DEFAULT '[]',
      responsibilities TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(event_id, email)
    );

    CREATE TABLE IF NOT EXISTS event_tasks (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL,
      assigned_to TEXT,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      priority TEXT NOT NULL DEFAULT 'Medium',
      status TEXT NOT NULL DEFAULT 'Pending',
      due_date TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (assigned_to) REFERENCES event_team_members(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      event_id TEXT,
      type TEXT NOT NULL DEFAULT 'activity',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      link TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      event_id TEXT,
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_events_owner ON events(owner_id);
    CREATE INDEX IF NOT EXISTS idx_participants_event ON participants(event_id);
    CREATE INDEX IF NOT EXISTS idx_participants_cat ON participants(category_id);
    CREATE INDEX IF NOT EXISTS idx_email_logs_event ON email_logs(event_id);
    CREATE INDEX IF NOT EXISTS idx_certificates_code ON certificates(certificate_code);
    CREATE INDEX IF NOT EXISTS idx_designs_event ON designs(event_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_design_versions_design ON design_versions(design_id, version_number DESC);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_designs_event ON designs(event_id);
    CREATE INDEX IF NOT EXISTS idx_designs_owner ON designs(owner_id);
    CREATE INDEX IF NOT EXISTS idx_design_versions_design ON design_versions(design_id);
    CREATE INDEX IF NOT EXISTS idx_design_assets_event ON design_assets(event_id);
  `);

  // Non-destructive column migrations for pre-existing databases
  ensureColumn('events', 'event_type', "TEXT DEFAULT ''");
  ensureColumn('events', 'theme_preset', "TEXT DEFAULT ''");
  ensureColumn('events', 'visual_style', "TEXT DEFAULT ''");
  ensureColumn('events', 'secondary_color', "TEXT DEFAULT ''");
  ensureColumn('events', 'background_color', "TEXT DEFAULT ''");
  ensureColumn('events', 'font_family', "TEXT DEFAULT ''");
  ensureColumn('events', 'custom_metadata_json', "TEXT DEFAULT '{}'");
}

export function withTransaction<T>(fn: () => T): T {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
