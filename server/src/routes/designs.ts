import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import fs from 'node:fs';
import path from 'node:path';
import { db, withTransaction } from '../db.js';
import { AuthedRequest, requireAuth, requireEventAccess } from '../utils/auth.js';
import { logActivity } from '../utils/notifications.js';

const router = Router();
router.use(requireAuth);

const writableFields = ['name', 'category', 'status', 'width', 'height', 'unit', 'project_json', 'preview_url', 'ai_prompt', 'is_ai_generated', 'is_favorite', 'is_archived'] as const;

function designForEvent(eventId: string, designId: string) {
  return db.prepare('SELECT * FROM designs WHERE id = ? AND event_id = ?').get(designId, eventId) as any;
}

function addVersion(designId: string, projectJson: string, userId: string) {
  const current = db.prepare('SELECT COALESCE(MAX(version_number), 0) AS v FROM design_versions WHERE design_id = ?').get(designId) as any;
  db.prepare('INSERT INTO design_versions (id, design_id, version_number, project_json, created_by) VALUES (?, ?, ?, ?, ?)')
    .run(uuid(), designId, Number(current.v) + 1, projectJson, userId);
}

router.get('/events/:eventId/designs', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  const archived = String(req.query.archived || 'false') === 'true' ? 1 : 0;
  const designs = db.prepare(`
    SELECT d.*, (SELECT MAX(version_number) FROM design_versions dv WHERE dv.design_id = d.id) AS version_count
    FROM designs d WHERE d.event_id = ? AND d.is_archived = ? ORDER BY d.updated_at DESC
  `).all(req.params.eventId, archived);
  res.json({ designs });
});

router.get('/events/:eventId/designs/:designId', requireEventAccess('certificates.manage'), (req, res) => {
  const design = designForEvent(req.params.eventId, req.params.designId);
  if (!design) return res.status(404).json({ error: 'Design not found' });
  const versions = db.prepare('SELECT id, version_number, created_at FROM design_versions WHERE design_id = ? ORDER BY version_number DESC').all(design.id);
  res.json({ design, versions });
});

router.post('/events/:eventId/designs', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  if (!String(b.name || '').trim()) return res.status(400).json({ error: 'Design name is required' });
  if (!Number.isFinite(Number(b.width)) || !Number.isFinite(Number(b.height))) return res.status(400).json({ error: 'Valid design dimensions are required' });
  const id = uuid();
  const projectJson = typeof b.project_json === 'string' ? b.project_json : JSON.stringify(b.project_json || {});
  db.prepare(`INSERT INTO designs (id, event_id, owner_id, name, category, status, width, height, unit, project_json, preview_url, ai_prompt, is_ai_generated)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, req.params.eventId, req.user!.id, String(b.name).trim(), b.category || 'Custom Design', b.status || 'Draft', Number(b.width), Number(b.height), b.unit || 'px', projectJson, b.preview_url || '', b.ai_prompt || '', b.is_ai_generated ? 1 : 0);
  addVersion(id, projectJson, req.user!.id);
  res.status(201).json({ design: designForEvent(req.params.eventId, id) });
});

router.put('/events/:eventId/designs/:designId', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  const existing = designForEvent(req.params.eventId, req.params.designId);
  if (!existing) return res.status(404).json({ error: 'Design not found' });
  const b = req.body || {};
  const values = writableFields.map((field) => {
    const value = b[field];
    if (value === undefined) return existing[field];
    if (field === 'project_json' && typeof value !== 'string') return JSON.stringify(value);
    if (field === 'width' || field === 'height') return Number(value);
    if (field === 'is_ai_generated' || field === 'is_favorite' || field === 'is_archived') return value ? 1 : 0;
    return value;
  });
  db.prepare(`UPDATE designs SET ${writableFields.map((field) => `${field} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...values, existing.id);
  if (b.project_json !== undefined) addVersion(existing.id, values[writableFields.indexOf('project_json')] as string, req.user!.id);
  res.json({ design: designForEvent(req.params.eventId, existing.id) });
});

router.post('/events/:eventId/designs/:designId/duplicate', requireEventAccess('certificates.manage'), (req: AuthedRequest, res) => {
  const source = designForEvent(req.params.eventId, req.params.designId);
  if (!source) return res.status(404).json({ error: 'Design not found' });
  const id = uuid();
  db.prepare(`INSERT INTO designs (id, event_id, owner_id, name, category, status, width, height, unit, project_json, preview_url, ai_prompt, is_ai_generated)
    VALUES (?, ?, ?, ?, ?, 'Draft', ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, source.event_id, req.user!.id, `${source.name} (copy)`, source.category, source.width, source.height, source.unit, source.project_json, source.preview_url, source.ai_prompt, source.is_ai_generated);
  addVersion(id, source.project_json, req.user!.id);
  res.status(201).json({ design: designForEvent(req.params.eventId, id) });
});

router.delete('/events/:eventId/designs/:designId', requireEventAccess('certificates.manage'), (req, res) => {
  const result = db.prepare('DELETE FROM designs WHERE id = ? AND event_id = ?').run(req.params.designId, req.params.eventId);
  if (!result.changes) return res.status(404).json({ error: 'Design not found' });
  res.json({ message: 'Design deleted' });
});

router.get('/events/:eventId/designs/:designId/versions/:version', requireEventAccess('certificates.manage'), (req, res) => {
  const design = designForEvent(req.params.eventId, req.params.designId);
  if (!design) return res.status(404).json({ error: 'Design not found' });
  const version = db.prepare('SELECT * FROM design_versions WHERE design_id = ? AND version_number = ?').get(design.id, Number(req.params.version));
  if (!version) return res.status(404).json({ error: 'Version not found' });
  res.json({ version });
});

// Real image generation is deliberately server-only: no provider key ever reaches the browser.
router.post('/events/:eventId/designs/generate/ai', requireEventAccess('certificates.manage'), async (req: AuthedRequest, res) => {
  const prompt = String(req.body?.prompt || '').trim();
  if (!prompt) return res.status(400).json({ error: 'Describe the design you want to create.' });
  const provider = String(process.env.AI_IMAGE_PROVIDER || 'openai').toLowerCase();
  if (provider !== 'openai' || !process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: 'AI image generation is not configured. Set OPENAI_API_KEY and AI_IMAGE_PROVIDER=openai on the server; manual editing remains available.' });
  }
  try {
    const model = process.env.AI_IMAGE_MODEL || 'gpt-image-2';
    const referenceUrl = String(req.body?.referenceUrl || '');
    const requestedFile = path.basename(referenceUrl);
    const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || '../uploads');
    const referencePath = referenceUrl.startsWith('/uploads/') ? path.join(uploadDir, requestedFile) : '';
    const hasReference = Boolean(referencePath && fs.existsSync(referencePath));
    const result = hasReference
      ? await (async () => {
          const form = new FormData();
          form.append('model', model);
          form.append('prompt', prompt);
          form.append('size', req.body?.size || '1024x1024');
          form.append('image', new Blob([fs.readFileSync(referencePath)]), requestedFile || 'reference.png');
          return fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form });
        })()
      : await fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, prompt, size: req.body?.size || '1024x1024', n: 1 }),
        });
    const payload: any = await result.json();
    if (!result.ok || !payload?.data?.[0]) throw new Error(payload?.error?.message || 'The AI provider did not return an image.');
    const item = payload.data[0];
    let url = item.url as string | undefined;
    if (item.b64_json) {
      fs.mkdirSync(uploadDir, { recursive: true });
      const filename = `ai-design-${Date.now()}-${uuid().slice(0, 8)}.png`;
      fs.writeFileSync(path.join(uploadDir, filename), Buffer.from(item.b64_json, 'base64'));
      url = `/uploads/${filename}`;
    }
    if (!url) throw new Error('The AI provider response had no usable image asset.');
    logActivity({ userId: req.user!.id, eventId: req.params.eventId, action: 'Generated AI design asset', details: prompt.slice(0, 180) });
    res.json({ url, prompt, provider, usedReference: hasReference });
  } catch (error: any) {
    res.status(502).json({ error: error?.message || 'AI design generation failed. Please try again.' });
  }
});

export default router;
