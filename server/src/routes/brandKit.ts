import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { z } from 'zod';
import { db } from '../db.js';
import { AuthedRequest, requireAuth, requireEventAccess } from '../utils/auth.js';
import { logActivity } from '../utils/notifications.js';

const router = Router({ mergeParams: true });
router.use(requireAuth);

const brandKitSchema = z.object({
  logo_url: z.string().optional(),
  organization_logo_url: z.string().optional(),
  primary_color: z.string().optional(),
  secondary_color: z.string().optional(),
  accent_color: z.string().optional(),
  background_color: z.string().optional(),
  heading_font: z.string().optional(),
  body_font: z.string().optional(),
  background_style: z.string().optional(),
  sponsor_logos_json: z.string().optional(),
  guidelines: z.string().optional(),
  syncToEvent: z.boolean().optional(),
});

export function getOrCreateBrandKit(event: any) {
  let kit = db.prepare('SELECT * FROM event_brand_kits WHERE event_id = ?').get(event.id) as any;
  if (!kit) {
    let branding: any = {};
    try {
      branding = event.branding_json ? JSON.parse(event.branding_json) : {};
    } catch {
      branding = {};
    }
    const id = uuid();
    db.prepare(`
      INSERT INTO event_brand_kits (
        id, event_id, logo_url, organization_logo_url,
        primary_color, secondary_color, accent_color, background_color,
        heading_font, body_font, background_style, sponsor_logos_json, guidelines
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      event.id,
      event.logo_url || '',
      '',
      event.theme_color || '#6254E8',
      event.secondary_color || branding.customSecondary || '#8B5CF6',
      event.accent_color || '#EEEAFE',
      event.background_color || branding.customBackground || '#F8F8FC',
      event.font_family || branding.headingFont || 'Plus Jakarta Sans',
      'Inter',
      event.visual_style || 'modern',
      '[]',
      `Brand kit for ${event.name}. Keep logos clear of busy backgrounds and maintain high text contrast.`
    );
    kit = db.prepare('SELECT * FROM event_brand_kits WHERE id = ?').get(id);
  }
  return kit;
}

router.get('/', requireEventAccess('events.view'), (req: AuthedRequest, res) => {
  const brandKit = getOrCreateBrandKit(req.eventAccess!.event);
  res.json({ brandKit });
});

router.put('/', requireEventAccess('events.edit'), (req: AuthedRequest, res) => {
  const parsed = brandKitSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.errors[0]?.message || 'Invalid Brand Kit payload' });
  }
  const event = req.eventAccess!.event;
  const existing = getOrCreateBrandKit(event);
  const d = parsed.data;

  db.prepare(`
    UPDATE event_brand_kits SET
      logo_url = ?, organization_logo_url = ?,
      primary_color = ?, secondary_color = ?, accent_color = ?, background_color = ?,
      heading_font = ?, body_font = ?, background_style = ?,
      sponsor_logos_json = ?, guidelines = ?, updated_at = datetime('now')
    WHERE event_id = ?
  `).run(
    d.logo_url ?? existing.logo_url,
    d.organization_logo_url ?? existing.organization_logo_url,
    d.primary_color ?? existing.primary_color,
    d.secondary_color ?? existing.secondary_color,
    d.accent_color ?? existing.accent_color,
    d.background_color ?? existing.background_color,
    d.heading_font ?? existing.heading_font,
    d.body_font ?? existing.body_font,
    d.background_style ?? existing.background_style,
    d.sponsor_logos_json ?? existing.sponsor_logos_json,
    d.guidelines ?? existing.guidelines,
    event.id
  );

  if (d.syncToEvent) {
    db.prepare(`
      UPDATE events SET
        logo_url = ?, theme_color = ?, secondary_color = ?, accent_color = ?, background_color = ?,
        font_family = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      d.logo_url ?? existing.logo_url,
      d.primary_color ?? existing.primary_color,
      d.secondary_color ?? existing.secondary_color,
      d.accent_color ?? existing.accent_color,
      d.background_color ?? existing.background_color,
      d.heading_font ?? existing.heading_font,
      event.id
    );
  }

  logActivity({
    userId: req.user!.id,
    eventId: event.id,
    action: 'Updated Brand Kit',
    details: `Updated brand identity for "${event.name}"`,
  });

  const updated = db.prepare('SELECT * FROM event_brand_kits WHERE event_id = ?').get(event.id);
  res.json({ brandKit: updated });
});

router.post('/apply-to-designs', requireEventAccess('events.edit'), (req: AuthedRequest, res) => {
  const event = req.eventAccess!.event;
  const designIds = Array.isArray(req.body?.designIds) ? (req.body.designIds as string[]) : [];
  if (designIds.length === 0) {
    return res.status(400).json({ error: 'Select at least one design to apply the Brand Kit.' });
  }

  const kit = getOrCreateBrandKit(event);
  let updatedCount = 0;

  for (const id of designIds) {
    const design = db.prepare('SELECT * FROM designs WHERE id = ? AND event_id = ?').get(id, event.id) as any;
    if (!design) continue;

    // Preserve previous version before updating so nothing is ever lost
    const maxVer = db
      .prepare('SELECT COALESCE(MAX(version_number), 0) as mv FROM design_versions WHERE design_id = ?')
      .get(design.id) as { mv: number };
    db.prepare(`
      INSERT INTO design_versions (id, design_id, version_number, label, canvas_pages_json, thumbnail_data_url, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      uuid(),
      design.id,
      maxVer.mv + 1,
      'Before Brand Kit Sync',
      design.canvas_pages_json,
      design.thumbnail_data_url || '',
      req.user!.id
    );

    let pages: any[] = [];
    try {
      pages = JSON.parse(design.canvas_pages_json || '[]');
    } catch {
      pages = [];
    }

    const updatedPages = pages.map((page) => {
      if (!page?.json) return page;
      const objs = Array.isArray(page.json.objects) ? page.json.objects : [];
      const newObjs = objs.map((obj: any) => {
        if (obj.brandRole === 'primary') return { ...obj, fill: kit.primary_color };
        if (obj.brandRole === 'secondary') return { ...obj, fill: kit.secondary_color };
        if (obj.brandRole === 'accent') return { ...obj, fill: kit.accent_color };
        if (obj.brandRole === 'heading' && obj.type?.toLowerCase?.().includes('text')) {
          return { ...obj, fontFamily: kit.heading_font };
        }
        if (obj.brandRole === 'body' && obj.type?.toLowerCase?.().includes('text')) {
          return { ...obj, fontFamily: kit.body_font };
        }
        if (obj.stroke && obj.brandRole === 'border') {
          return { ...obj, stroke: kit.accent_color };
        }
        return obj;
      });
      return {
        ...page,
        backgroundColor: page.useBrandBackground ? kit.background_color : page.backgroundColor,
        json: { ...page.json, objects: newObjs },
      };
    });

    db.prepare(`
      UPDATE designs SET canvas_pages_json = ?, updated_at = datetime('now') WHERE id = ?
    `).run(JSON.stringify(updatedPages), design.id);
    updatedCount++;
  }

  logActivity({
    userId: req.user!.id,
    eventId: event.id,
    action: 'Applied Brand Kit',
    details: `Synced Brand Kit to ${updatedCount} selected design(s) with version snapshots saved.`,
  });

  res.json({ message: `Brand Kit applied to ${updatedCount} design(s). Previous versions were preserved.`, updatedCount });
});

export default router;
