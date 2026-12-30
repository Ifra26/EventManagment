import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { z } from 'zod';
import { db } from '../db.js';
import { AuthedRequest, requireAuth, requireEventAccess } from '../utils/auth.js';
import { logActivity } from '../utils/notifications.js';

const router = Router();
router.use(requireAuth);

const designPayloadSchema = z.object({
  event_id: z.string().nullable().optional(),
  title: z.string().min(1, 'Design title is required'),
  category: z.string().optional().default('Promotional Material'),
  subcategory: z.string().optional().default('Posters'),
  dimension_preset: z.string().optional().default('instagram_post'),
  width_px: z.number().int().positive().max(12000).optional().default(1080),
  height_px: z.number().int().positive().max(12000).optional().default(1080),
  unit: z.enum(['px', 'in', 'cm', 'mm']).optional().default('px'),
  width_value: z.number().positive().optional().default(1080),
  height_value: z.number().positive().optional().default(1080),
  dpi: z.number().int().min(72).max(600).optional().default(300),
  status: z.enum(['Draft', 'Saved', 'Archived']).optional().default('Saved'),
  is_favorite: z.boolean().optional(),
  is_ai_generated: z.boolean().optional(),
  ai_prompt: z.string().optional().default(''),
  thumbnail_data_url: z.string().optional().default(''),
  color_theme_id: z.string().optional().default(''),
  canvas_pages_json: z.string().optional().default('[]'),
  tags_json: z.string().optional().default('[]'),
  saveVersion: z.boolean().optional(),
  versionLabel: z.string().optional(),
});

function canAccessEvent(user: NonNullable<AuthedRequest['user']>, eventId: string | null | undefined): boolean {
  if (!eventId) return true;
  const ev = db.prepare('SELECT id, owner_id FROM events WHERE id = ?').get(eventId) as any;
  if (!ev) return false;
  if (ev.owner_id === user.id) return true;
  const mem = db
    .prepare(`SELECT id FROM event_team_members WHERE event_id = ? AND (user_id = ? OR LOWER(email) = LOWER(?)) AND status = 'Active'`)
    .get(eventId, user.id, user.email);
  return Boolean(mem);
}

function canAccessDesign(user: NonNullable<AuthedRequest['user']>, design: any): boolean {
  if (!design) return false;
  if (design.owner_id === user.id) return true;
  if (design.event_id) return canAccessEvent(user, design.event_id);
  return false;
}

router.get('/designs', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const userEmail = req.user!.email;
  const { eventId, category, status, favorite, aiOnly, search } = req.query as Record<string, string>;

  const rows = db.prepare(`
    SELECT d.id, d.event_id, d.owner_id, d.title, d.category, d.subcategory, d.dimension_preset,
           d.width_px, d.height_px, d.unit, d.width_value, d.height_value, d.dpi, d.status,
           d.is_favorite, d.is_ai_generated, d.ai_prompt, d.thumbnail_data_url, d.color_theme_id,
           d.tags_json, d.created_at, d.updated_at,
           e.name as event_name, e.category as event_category, e.theme_color as event_theme_color,
      (SELECT COUNT(*) FROM design_versions dv WHERE dv.design_id = d.id) as version_count
    FROM designs d
    LEFT JOIN events e ON d.event_id = e.id
    LEFT JOIN event_team_members etm ON d.event_id = etm.event_id AND (etm.user_id = ? OR LOWER(etm.email) = LOWER(?)) AND etm.status = 'Active'
    WHERE (d.owner_id = ? OR e.owner_id = ? OR etm.id IS NOT NULL)
    ORDER BY d.updated_at DESC
  `).all(userId, userEmail, userId, userId) as any[];

  const filtered = rows.filter((d) => {
    if (eventId && eventId !== 'all' && d.event_id !== eventId) return false;
    if (category && category !== 'All' && d.category !== category) return false;
    if (status === 'Recent') {
      if (d.status === 'Archived') return false;
    } else if (status && status !== 'All' && d.status !== status) {
      return false;
    }
    if (favorite === '1' && !d.is_favorite) return false;
    if (aiOnly === '1' && !d.is_ai_generated) return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = `${d.title} ${d.category} ${d.subcategory} ${d.event_name || ''} ${d.ai_prompt || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  res.json({ designs: filtered });
});

router.get('/events/:eventId/designs', requireEventAccess('events.view'), (req: AuthedRequest, res) => {
  const rows = db.prepare(`
    SELECT d.id, d.event_id, d.owner_id, d.title, d.category, d.subcategory, d.dimension_preset,
           d.width_px, d.height_px, d.unit, d.width_value, d.height_value, d.dpi, d.status,
           d.is_favorite, d.is_ai_generated, d.ai_prompt, d.thumbnail_data_url, d.color_theme_id,
           d.tags_json, d.created_at, d.updated_at, e.name as event_name,
           (SELECT COUNT(*) FROM design_versions dv WHERE dv.design_id = d.id) as version_count
    FROM designs d
    LEFT JOIN events e ON d.event_id = e.id
    WHERE d.event_id = ?
    ORDER BY d.updated_at DESC
  `).all(req.params.eventId);

  res.json({ designs: rows });
});

router.post('/designs', (req: AuthedRequest, res) => {
  const parsed = designPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid design payload' });
  }
  const d = parsed.data;
  if (d.event_id && !canAccessEvent(req.user!, d.event_id)) {
    return res.status(403).json({ error: 'Not authorized for this event' });
  }

  const id = uuid();
  db.prepare(`
    INSERT INTO designs (
      id, event_id, owner_id, title, category, subcategory, dimension_preset,
      width_px, height_px, unit, width_value, height_value, dpi,
      status, is_favorite, is_ai_generated, ai_prompt,
      thumbnail_data_url, color_theme_id, canvas_pages_json, tags_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, d.event_id || null, req.user!.id, d.title, d.category, d.subcategory, d.dimension_preset,
    d.width_px, d.height_px, d.unit, d.width_value, d.height_value, d.dpi,
    d.status, d.is_favorite ? 1 : 0, d.is_ai_generated ? 1 : 0, d.ai_prompt,
    d.thumbnail_data_url, d.color_theme_id, d.canvas_pages_json, d.tags_json
  );

  db.prepare(`
    INSERT INTO design_versions (id, design_id, version_number, label, canvas_pages_json, thumbnail_data_url, created_by)
    VALUES (?, ?, 1, 'Initial Version', ?, ?, ?)
  `).run(uuid(), id, d.canvas_pages_json, d.thumbnail_data_url, req.user!.id);

  logActivity({
    userId: req.user!.id,
    eventId: d.event_id || null,
    action: 'Created Design',
    details: `Created "${d.title}" in Creative Design Studio`,
  });

  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(id);
  const versions = db.prepare(`
    SELECT id, design_id, version_number, label, thumbnail_data_url, created_by, created_at
    FROM design_versions WHERE design_id = ? ORDER BY version_number DESC
  `).all(id);
  res.status(201).json({ design, versions });
});

router.get('/designs/:id', (req: AuthedRequest, res) => {
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id) as any;
  if (!design) return res.status(404).json({ error: 'Design not found' });
  if (!canAccessDesign(req.user!, design)) return res.status(403).json({ error: 'Access denied' });

  const versions = db.prepare(`
    SELECT id, design_id, version_number, label, thumbnail_data_url, created_by, created_at
    FROM design_versions WHERE design_id = ? ORDER BY version_number DESC
  `).all(design.id);

  res.json({ design, versions });
});

router.put('/designs/:id', (req: AuthedRequest, res) => {
  const existing = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id) as any;
  if (!existing) return res.status(404).json({ error: 'Design not found' });
  if (!canAccessDesign(req.user!, existing)) return res.status(403).json({ error: 'Access denied' });

  const parsed = designPayloadSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid update payload' });
  }
  const d = parsed.data;
  const newPages = d.canvas_pages_json ?? existing.canvas_pages_json;
  const newThumb = d.thumbnail_data_url ?? existing.thumbnail_data_url;

  db.prepare(`
    UPDATE designs SET
      event_id = ?, title = ?, category = ?, subcategory = ?, dimension_preset = ?,
      width_px = ?, height_px = ?, unit = ?, width_value = ?, height_value = ?, dpi = ?,
      status = ?, is_favorite = ?, is_ai_generated = ?, ai_prompt = ?,
      thumbnail_data_url = ?, color_theme_id = ?, canvas_pages_json = ?, tags_json = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    d.event_id !== undefined ? d.event_id : existing.event_id,
    d.title ?? existing.title,
    d.category ?? existing.category,
    d.subcategory ?? existing.subcategory,
    d.dimension_preset ?? existing.dimension_preset,
    d.width_px ?? existing.width_px,
    d.height_px ?? existing.height_px,
    d.unit ?? existing.unit,
    d.width_value ?? existing.width_value,
    d.height_value ?? existing.height_value,
    d.dpi ?? existing.dpi,
    d.status ?? existing.status,
    d.is_favorite !== undefined ? (d.is_favorite ? 1 : 0) : existing.is_favorite,
    d.is_ai_generated !== undefined ? (d.is_ai_generated ? 1 : 0) : existing.is_ai_generated,
    d.ai_prompt ?? existing.ai_prompt,
    newThumb,
    d.color_theme_id ?? existing.color_theme_id,
    newPages,
    d.tags_json ?? existing.tags_json,
    existing.id
  );

  if (d.saveVersion) {
    const maxVer = db
      .prepare('SELECT COALESCE(MAX(version_number), 0) as mv FROM design_versions WHERE design_id = ?')
      .get(existing.id) as { mv: number };
    db.prepare(`
      INSERT INTO design_versions (id, design_id, version_number, label, canvas_pages_json, thumbnail_data_url, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(uuid(), existing.id, maxVer.mv + 1, d.versionLabel || `Version ${maxVer.mv + 1}`, newPages, newThumb, req.user!.id);
  }

  const updated = db.prepare('SELECT * FROM designs WHERE id = ?').get(existing.id);
  const versions = db.prepare(`
    SELECT id, design_id, version_number, label, thumbnail_data_url, created_by, created_at
    FROM design_versions WHERE design_id = ? ORDER BY version_number DESC
  `).all(existing.id);

  res.json({ design: updated, versions });
});

router.post('/designs/:id/favorite', (req: AuthedRequest, res) => {
  const existing = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id) as any;
  if (!existing) return res.status(404).json({ error: 'Design not found' });
  if (!canAccessDesign(req.user!, existing)) return res.status(403).json({ error: 'Access denied' });
  const nextVal = existing.is_favorite ? 0 : 1;
  db.prepare(`UPDATE designs SET is_favorite = ?, updated_at = datetime('now') WHERE id = ?`).run(nextVal, existing.id);
  res.json({ is_favorite: Boolean(nextVal) });
});

router.post('/designs/:id/archive', (req: AuthedRequest, res) => {
  const existing = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id) as any;
  if (!existing) return res.status(404).json({ error: 'Design not found' });
  if (!canAccessDesign(req.user!, existing)) return res.status(403).json({ error: 'Access denied' });
  const nextStatus = existing.status === 'Archived' ? 'Saved' : 'Archived';
  db.prepare(`UPDATE designs SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(nextStatus, existing.id);
  res.json({ status: nextStatus });
});

router.post('/designs/:id/duplicate', (req: AuthedRequest, res) => {
  const src = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id) as any;
  if (!src) return res.status(404).json({ error: 'Design not found' });
  if (!canAccessDesign(req.user!, src)) return res.status(403).json({ error: 'Access denied' });

  const newId = uuid();
  const title = req.body?.title || `${src.title} (Copy)`;
  db.prepare(`
    INSERT INTO designs (
      id, event_id, owner_id, title, category, subcategory, dimension_preset,
      width_px, height_px, unit, width_value, height_value, dpi,
      status, is_favorite, is_ai_generated, ai_prompt,
      thumbnail_data_url, color_theme_id, canvas_pages_json, tags_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Draft', 0, ?, ?, ?, ?, ?, ?)
  `).run(
    newId, src.event_id, req.user!.id, title, src.category, src.subcategory, src.dimension_preset,
    src.width_px, src.height_px, src.unit, src.width_value, src.height_value, src.dpi,
    src.is_ai_generated, src.ai_prompt, src.thumbnail_data_url, src.color_theme_id,
    src.canvas_pages_json, src.tags_json
  );

  db.prepare(`
    INSERT INTO design_versions (id, design_id, version_number, label, canvas_pages_json, thumbnail_data_url, created_by)
    VALUES (?, ?, 1, 'Duplicated Copy', ?, ?, ?)
  `).run(uuid(), newId, src.canvas_pages_json, src.thumbnail_data_url || '', req.user!.id);

  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(newId);
  res.status(201).json({ design });
});

router.post('/designs/:id/versions/:versionId/restore', (req: AuthedRequest, res) => {
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id) as any;
  if (!design) return res.status(404).json({ error: 'Design not found' });
  if (!canAccessDesign(req.user!, design)) return res.status(403).json({ error: 'Access denied' });

  const version = db
    .prepare('SELECT * FROM design_versions WHERE id = ? AND design_id = ?')
    .get(req.params.versionId, design.id) as any;
  if (!version) return res.status(404).json({ error: 'Version not found' });

  db.prepare(`
    UPDATE designs SET canvas_pages_json = ?, thumbnail_data_url = ?, updated_at = datetime('now') WHERE id = ?
  `).run(version.canvas_pages_json, version.thumbnail_data_url || design.thumbnail_data_url, design.id);

  const updated = db.prepare('SELECT * FROM designs WHERE id = ?').get(design.id);
  res.json({ design: updated, restoredFrom: version.version_number });
});

router.delete('/designs/:id', (req: AuthedRequest, res) => {
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id) as any;
  if (!design) return res.status(404).json({ error: 'Design not found' });
  if (!canAccessDesign(req.user!, design)) return res.status(403).json({ error: 'Access denied' });
  db.prepare('DELETE FROM designs WHERE id = ?').run(design.id);
  res.json({ message: 'Design deleted' });
});

router.get('/design-assets', (req: AuthedRequest, res) => {
  const { eventId } = req.query as Record<string, string>;
  let assets: any[] = [];
  if (eventId && canAccessEvent(req.user!, eventId)) {
    assets = db.prepare(`
      SELECT * FROM design_assets WHERE event_id = ? OR owner_id = ? ORDER BY created_at DESC LIMIT 120
    `).all(eventId, req.user!.id) as any[];
  } else {
    assets = db.prepare(`
      SELECT * FROM design_assets WHERE owner_id = ? ORDER BY created_at DESC LIMIT 120
    `).all(req.user!.id) as any[];
  }
  res.json({ assets });
});

router.post('/design-assets', (req: AuthedRequest, res) => {
  const { event_id, name, url, asset_type, mime_type, size_bytes } = req.body || {};
  if (!url) return res.status(400).json({ error: 'Asset URL is required' });
  if (event_id && !canAccessEvent(req.user!, event_id)) {
    return res.status(403).json({ error: 'Not authorized for this event' });
  }
  const id = uuid();
  db.prepare(`
    INSERT INTO design_assets (id, event_id, owner_id, name, url, asset_type, mime_type, size_bytes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, event_id || null, req.user!.id, name || 'Asset', url, asset_type || 'upload', mime_type || '', Number(size_bytes || 0));
  const asset = db.prepare('SELECT * FROM design_assets WHERE id = ?').get(id);
  res.status(201).json({ asset });
});

router.delete('/design-assets/:id', (req: AuthedRequest, res) => {
  const asset = db.prepare('SELECT * FROM design_assets WHERE id = ?').get(req.params.id) as any;
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  if (asset.owner_id !== req.user!.id) return res.status(403).json({ error: 'Access denied' });
  db.prepare('DELETE FROM design_assets WHERE id = ?').run(asset.id);
  res.json({ message: 'Asset removed' });
});

export default router;
