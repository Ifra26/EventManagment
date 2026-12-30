import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db.js';
import { AuthedRequest, requireAuth } from '../utils/auth.js';

const router = Router();
router.use(requireAuth);

const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || '../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

interface ResolvedAIConfig {
  configured: boolean;
  provider: 'openai' | 'gemini' | 'stability' | 'none';
  model: string;
  apiKey: string;
  source: 'env' | 'settings' | 'none';
  customEndpoint: string;
}

function resolveAIConfig(userId: string): ResolvedAIConfig {
  const userSetting = db.prepare('SELECT * FROM ai_settings WHERE user_id = ?').get(userId) as any;
  if (userSetting?.api_key && userSetting.provider) {
    return {
      configured: true,
      provider: userSetting.provider,
      model:
        userSetting.model ||
        (userSetting.provider === 'openai'
          ? 'gpt-image-1'
          : userSetting.provider === 'gemini'
            ? 'imagen-3.0-generate-002'
            : 'core'),
      apiKey: userSetting.api_key,
      source: 'settings',
      customEndpoint: userSetting.custom_endpoint || '',
    };
  }

  if (process.env.OPENAI_API_KEY) {
    return {
      configured: true,
      provider: 'openai',
      model: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1',
      apiKey: process.env.OPENAI_API_KEY,
      source: 'env',
      customEndpoint: '',
    };
  }
  if (process.env.GEMINI_API_KEY) {
    return {
      configured: true,
      provider: 'gemini',
      model: process.env.GEMINI_IMAGE_MODEL || 'imagen-3.0-generate-002',
      apiKey: process.env.GEMINI_API_KEY,
      source: 'env',
      customEndpoint: '',
    };
  }
  if (process.env.STABILITY_API_KEY) {
    return {
      configured: true,
      provider: 'stability',
      model: process.env.STABILITY_IMAGE_MODEL || 'core',
      apiKey: process.env.STABILITY_API_KEY,
      source: 'env',
      customEndpoint: '',
    };
  }

  return {
    configured: false,
    provider: 'none',
    model: '',
    apiKey: '',
    source: 'none',
    customEndpoint: '',
  };
}

function saveBase64Png(base64Data: string, prefix: string): { url: string; filename: string; size: number } {
  const clean = base64Data.replace(/^data:image\/\w+;base64,/, '');
  const buffer = Buffer.from(clean, 'base64');
  const filename = `${Date.now()}-${uuid().slice(0, 8)}-${prefix}.png`;
  fs.writeFileSync(path.join(uploadDir, filename), buffer);
  return { url: `/uploads/${filename}`, filename, size: buffer.length };
}

function buildConfigurationGuide() {
  return {
    summary:
      'No live AI image generation API key is configured yet. Manual editing, editable templates, Smart Color Themes, and Brand Kit remain fully available.',
    options: [
      'Open Settings → AI Design Provider and save an OpenAI, Google Gemini (Imagen), or Stability AI API key.',
      'Or set OPENAI_API_KEY, GEMINI_API_KEY, or STABILITY_API_KEY in the server .env file and restart the API.',
    ],
  };
}

router.get('/status', (req: AuthedRequest, res) => {
  const cfg = resolveAIConfig(req.user!.id);
  res.json({
    configured: cfg.configured,
    provider: cfg.provider,
    model: cfg.model,
    source: cfg.source,
    configurationGuide: cfg.configured ? undefined : buildConfigurationGuide(),
  });
});

router.get('/settings', (req: AuthedRequest, res) => {
  const row = db
    .prepare('SELECT id, provider, model, custom_endpoint, api_key, updated_at FROM ai_settings WHERE user_id = ?')
    .get(req.user!.id) as any;
  const envDetected = process.env.OPENAI_API_KEY
    ? 'openai'
    : process.env.GEMINI_API_KEY
      ? 'gemini'
      : process.env.STABILITY_API_KEY
        ? 'stability'
        : null;
  res.json({
    settings: {
      provider: row?.provider || envDetected || 'openai',
      model: row?.model || '',
      custom_endpoint: row?.custom_endpoint || '',
      api_key_set: Boolean(row?.api_key),
      env_provider: envDetected,
      updated_at: row?.updated_at || null,
    },
  });
});

router.put('/settings', (req: AuthedRequest, res) => {
  const { provider, model, api_key, custom_endpoint, clear_key } = req.body || {};
  const validProvider = ['openai', 'gemini', 'stability'].includes(provider) ? provider : 'openai';
  const existing = db.prepare('SELECT * FROM ai_settings WHERE user_id = ?').get(req.user!.id) as any;
  const finalKey = clear_key ? '' : api_key ? String(api_key).trim() : existing?.api_key || '';

  if (existing) {
    db.prepare(`
      UPDATE ai_settings
      SET provider = ?, model = ?, api_key = ?, custom_endpoint = ?, updated_at = datetime('now')
      WHERE user_id = ?
    `).run(validProvider, model ?? existing.model ?? '', finalKey, custom_endpoint ?? existing.custom_endpoint ?? '', req.user!.id);
  } else {
    db.prepare(`
      INSERT INTO ai_settings (id, user_id, provider, model, api_key, custom_endpoint)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(uuid(), req.user!.id, validProvider, model || '', finalKey, custom_endpoint || '');
  }

  const cfg = resolveAIConfig(req.user!.id);
  res.json({
    message: 'AI provider settings saved.',
    status: { configured: cfg.configured, provider: cfg.provider, model: cfg.model, source: cfg.source },
  });
});

router.post('/enhance-prompt', async (req: AuthedRequest, res) => {
  const { prompt, eventContext, style, colorTheme, subcategory } = req.body || {};
  const rawPrompt = String(prompt || '').trim();
  if (!rawPrompt) {
    return res.status(400).json({ error: 'Please enter a design description first.' });
  }

  const cfg = resolveAIConfig(req.user!.id);
  const evtSummary = eventContext?.name
    ? `Event: "${eventContext.name}" (${eventContext.category || 'Event'}), Date: ${eventContext.start_date || 'TBA'}, Venue: ${eventContext.venue || 'TBA'}.`
    : '';

  if (cfg.configured && cfg.provider === 'openai') {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_TEXT_MODEL || 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are a senior graphic design art director. Rewrite the user prompt into a crisp visual background prompt for event graphics. Leave clean negative space for editable text overlays. Return ONLY the enhanced prompt string.',
            },
            {
              role: 'user',
              content: `Prompt: ${rawPrompt}\nFormat: ${subcategory || 'Event Graphic'}\nStyle: ${style || 'Premium Modern'}\nColors: ${colorTheme || 'Event Brand Palette'}\n${evtSummary}`,
            },
          ],
          max_tokens: 220,
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as any;
        const enhanced = json?.choices?.[0]?.message?.content?.trim();
        if (enhanced) {
          return res.json({ enhancedPrompt: enhanced, mode: 'ai_provider', provider: 'openai' });
        }
      }
    } catch {
      // fall through cleanly
    }
  }

  const parts = [
    rawPrompt,
    subcategory ? `Designed specifically as a high-resolution ${subcategory.toLowerCase()}` : '',
    style ? `in a ${style.toLowerCase()} visual style` : 'in a polished editorial design style',
    colorTheme ? `featuring a cohesive ${colorTheme} color palette` : '',
    eventContext?.category ? `tailored for a ${eventContext.category} aesthetic` : '',
    'balanced studio lighting, crisp decorative accents along the edges, generous clean center negative space reserved for editable typography and logos, no embedded garbled text, print-ready composition.',
  ].filter(Boolean);

  res.json({
    enhancedPrompt: parts.join(', '),
    mode: 'structured_fallback',
    note: cfg.configured
      ? 'Applied event-aware structured prompt enhancement.'
      : 'No live AI text API key configured — applied event-aware structured prompt enhancement.',
  });
});

router.post('/generate-image', async (req: AuthedRequest, res) => {
  const cfg = resolveAIConfig(req.user!.id);
  if (!cfg.configured) {
    return res.status(400).json({
      code: 'AI_NOT_CONFIGURED',
      error:
        'Live AI image generation is not configured because no AI provider API key is set. Please add an OpenAI, Gemini, or Stability AI key in Settings → AI Design Provider (or set OPENAI_API_KEY / GEMINI_API_KEY / STABILITY_API_KEY in .env). Manual editing and templates remain fully available.',
      configurationGuide: buildConfigurationGuide(),
    });
  }

  const { prompt, style, colorTheme, width_px, height_px, event_id, variations, eventContext, includeEventInfo } =
    req.body || {};
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) {
    return res.status(400).json({ error: 'Please describe the design you want to generate.' });
  }

  const count = Math.min(Math.max(Number(variations || 1), 1), 3);
  const w = Number(width_px || 1080);
  const h = Number(height_px || 1080);
  const isLandscape = w > h * 1.15;
  const isPortrait = h > w * 1.15;

  const fullPrompt = [
    cleanPrompt,
    style ? `Visual style: ${style}.` : '',
    colorTheme ? `Color palette: ${colorTheme}.` : '',
    includeEventInfo && eventContext?.category ? `Event mood: ${eventContext.category}.` : '',
    'Leave clean balanced negative space so editable titles, dates, venues, and logos can be layered cleanly on top. Avoid random illegible text.',
  ]
    .filter(Boolean)
    .join(' ');

  try {
    const generated: Array<{ url: string; assetId: string; filename: string }> = [];

    if (cfg.provider === 'openai') {
      const size = isLandscape ? '1536x1024' : isPortrait ? '1024x1536' : '1024x1024';
      const dalleSize = isLandscape ? '1792x1024' : isPortrait ? '1024x1792' : '1024x1024';
      const useDalle3 = cfg.model.includes('dall-e-3');
      const runs = useDalle3 ? count : 1;

      for (let r = 0; r < runs; r++) {
        const body: any = {
          model: cfg.model || 'gpt-image-1',
          prompt: fullPrompt,
          size: useDalle3 ? dalleSize : size,
          n: useDalle3 ? 1 : count,
        };
        if (useDalle3) body.response_format = 'b64_json';

        const resp = await fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify(body),
        });
        const json = (await resp.json()) as any;
        if (!resp.ok) {
          throw new Error(json?.error?.message || `OpenAI image API failed (${resp.status})`);
        }
        for (const item of json.data || []) {
          let saved: { url: string; filename: string; size: number };
          if (item.b64_json) {
            saved = saveBase64Png(item.b64_json, 'ai-openai');
          } else if (item.url) {
            const imgResp = await fetch(item.url);
            const buf = Buffer.from(await imgResp.arrayBuffer());
            const filename = `${Date.now()}-${uuid().slice(0, 8)}-ai-openai.png`;
            fs.writeFileSync(path.join(uploadDir, filename), buf);
            saved = { url: `/uploads/${filename}`, filename, size: buf.length };
          } else {
            continue;
          }
          const assetId = uuid();
          db.prepare(`
            INSERT INTO design_assets (id, event_id, owner_id, name, url, asset_type, mime_type, size_bytes)
            VALUES (?, ?, ?, ?, ?, 'ai_generated', 'image/png', ?)
          `).run(assetId, event_id || null, req.user!.id, `AI: ${cleanPrompt.slice(0, 48)}`, saved.url, saved.size);
          generated.push({ url: saved.url, assetId, filename: saved.filename });
        }
      }
    } else if (cfg.provider === 'gemini') {
      const aspectRatio = isLandscape ? '16:9' : isPortrait ? '9:16' : '1:1';
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model || 'imagen-3.0-generate-002'}:predict?key=${encodeURIComponent(cfg.apiKey)}`;
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: [{ prompt: fullPrompt }],
          parameters: { sampleCount: count, aspectRatio },
        }),
      });
      const json = (await resp.json()) as any;
      if (!resp.ok) {
        throw new Error(json?.error?.message || `Gemini/Imagen API failed (${resp.status})`);
      }
      for (const pred of json.predictions || []) {
        if (!pred.bytesBase64Encoded) continue;
        const saved = saveBase64Png(pred.bytesBase64Encoded, 'ai-gemini');
        const assetId = uuid();
        db.prepare(`
          INSERT INTO design_assets (id, event_id, owner_id, name, url, asset_type, mime_type, size_bytes)
          VALUES (?, ?, ?, ?, ?, 'ai_generated', 'image/png', ?)
        `).run(assetId, event_id || null, req.user!.id, `AI: ${cleanPrompt.slice(0, 48)}`, saved.url, saved.size);
        generated.push({ url: saved.url, assetId, filename: saved.filename });
      }
    } else if (cfg.provider === 'stability') {
      const aspectRatio = isLandscape ? '16:9' : isPortrait ? '9:16' : '1:1';
      for (let i = 0; i < count; i++) {
        const fd = new FormData();
        fd.append('prompt', fullPrompt);
        fd.append('aspect_ratio', aspectRatio);
        fd.append('output_format', 'png');
        const resp = await fetch(`https://api.stability.ai/v2beta/stable-image/generate/${cfg.model || 'core'}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${cfg.apiKey}`, Accept: 'image/*' },
          body: fd,
        });
        if (!resp.ok) {
          const errText = await resp.text();
          throw new Error(`Stability AI error (${resp.status}): ${errText.slice(0, 200)}`);
        }
        const buf = Buffer.from(await resp.arrayBuffer());
        const filename = `${Date.now()}-${uuid().slice(0, 8)}-ai-stability.png`;
        fs.writeFileSync(path.join(uploadDir, filename), buf);
        const url = `/uploads/${filename}`;
        const assetId = uuid();
        db.prepare(`
          INSERT INTO design_assets (id, event_id, owner_id, name, url, asset_type, mime_type, size_bytes)
          VALUES (?, ?, ?, ?, ?, 'ai_generated', 'image/png', ?)
        `).run(assetId, event_id || null, req.user!.id, `AI: ${cleanPrompt.slice(0, 48)}`, url, buf.length);
        generated.push({ url, assetId, filename });
      }
    }

    if (generated.length === 0) {
      throw new Error('The AI provider returned no images. Check your model name and API quota.');
    }

    res.json({ provider: cfg.provider, model: cfg.model, promptUsed: fullPrompt, images: generated });
  } catch (err: any) {
    res.status(502).json({
      error: err?.message || 'AI image generation failed. Verify your API key, model, and quota in Settings.',
    });
  }
});

export default router;
