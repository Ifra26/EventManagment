import React, { useEffect, useState } from 'react';
import { Palette, RotateCcw, Save, Upload, Sparkles, Check } from 'lucide-react';
import { Modal } from './Modal';
import {
  EVENT_THEMES,
  FONT_OPTIONS,
  PATTERN_OPTIONS,
  getPatternClass,
  suggestThemeForCategory,
  type CardStyleId,
  type HeaderStyleId,
  type ThemePattern,
  type ThemePresetId,
} from '../lib/themes';
import { apiFetch, uploadFile } from '../lib/api';
import type { Event } from '../types';

interface ThemeCustomizerModalProps {
  open: boolean;
  onClose: () => void;
  event: Event;
  onSaved: (updated: Event) => void;
}

export function ThemeCustomizerModal({ open, onClose, event, onSaved }: ThemeCustomizerModalProps) {
  const recommended = suggestThemeForCategory(event.category, event.event_type || '', event.name);

  const [preset, setPreset] = useState<ThemePresetId>(recommended);
  const [primary, setPrimary] = useState('#6254E8');
  const [secondary, setSecondary] = useState('#8B5CF6');
  const [accent, setAccent] = useState('#22D3EE');
  const [pageBg, setPageBg] = useState('#F8F8FC');
  const [headingFont, setHeadingFont] = useState(EVENT_THEMES.custom.headingFont);
  const [cardStyle, setCardStyle] = useState<CardStyleId>('rounded');
  const [headerStyle, setHeaderStyle] = useState<HeaderStyleId>('modern');
  const [pattern, setPattern] = useState<ThemePattern>('dots');
  const [bannerUrl, setBannerUrl] = useState(event.banner_url || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let branding: any = {};
    try {
      branding = event.branding_json ? JSON.parse(event.branding_json) : {};
    } catch {
      branding = {};
    }
    const initialPreset: ThemePresetId =
      (event.theme_preset && EVENT_THEMES[event.theme_preset as ThemePresetId] ? (event.theme_preset as ThemePresetId) : null) ||
      (branding.themePreset && EVENT_THEMES[branding.themePreset as ThemePresetId] ? (branding.themePreset as ThemePresetId) : null) ||
      recommended;
    const base = EVENT_THEMES[initialPreset];

    setPreset(initialPreset);
    setPrimary(branding.customPrimary || event.theme_color || base.primary);
    setSecondary(branding.customSecondary || event.secondary_color || base.secondary);
    setAccent(branding.customAccent || event.accent_color || base.accent);
    setPageBg(branding.customBackground || event.background_color || base.pageBg);
    setHeadingFont(branding.headingFont || event.font_family || base.headingFont);
    setCardStyle((branding.cardStyle as CardStyleId) || base.cardStyle);
    setHeaderStyle((branding.headerStyle as HeaderStyleId) || base.headerStyle);
    setPattern((branding.pattern as ThemePattern) || base.pattern);
    setBannerUrl(event.banner_url || '');
    setError('');
  }, [open, event, recommended]);

  const applyPreset = (id: ThemePresetId) => {
    const p = EVENT_THEMES[id];
    setPreset(id);
    setPrimary(p.primary);
    setSecondary(p.secondary);
    setAccent(p.accent);
    setPageBg(p.pageBg);
    setHeadingFont(p.headingFont);
    setCardStyle(p.cardStyle);
    setHeaderStyle(p.headerStyle);
    setPattern(p.pattern);
  };

  const handleReset = () => applyPreset(recommended);

  const handleBannerUpload = async (file: File) => {
    try {
      const up = await uploadFile(file);
      setBannerUrl(up.url);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      let existingBranding: any = {};
      try {
        existingBranding = event.branding_json ? JSON.parse(event.branding_json) : {};
      } catch {
        existingBranding = {};
      }

      const brandingJson = JSON.stringify({
        ...existingBranding,
        themePreset: preset,
        customPrimary: primary,
        customSecondary: secondary,
        customAccent: accent,
        customBackground: pageBg,
        headingFont,
        cardStyle,
        headerStyle,
        pattern,
      });

      const res = await apiFetch<{ event: Event }>(`/api/events/${event.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          theme_preset: preset,
          theme_color: primary,
          secondary_color: secondary,
          accent_color: accent,
          background_color: pageBg,
          font_family: headingFont,
          visual_style: headerStyle,
          banner_url: bannerUrl,
          branding_json: brandingJson,
        }),
      });
      onSaved(res.event);
      onClose();
    } catch (e: any) {
      setError(e.message || 'Could not save theme');
    } finally {
      setSaving(false);
    }
  };

  const basePreset = EVENT_THEMES[preset];
  const previewDark = basePreset.isDark && pageBg.toLowerCase().startsWith('#0') || pageBg.toLowerCase().startsWith('#1');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Dynamic Event Theme Studio"
      subtitle="Customize how this event workspace looks. Changes are saved to the database independently for this event."
      maxWidth="max-w-5xl"
    >
      <div className="space-y-6">
        {error && <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Controls */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Theme Presets</label>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#6254E8] hover:underline"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset to Recommended ({EVENT_THEMES[recommended].name})
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.values(EVENT_THEMES).map((t) => {
                  const active = preset === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => applyPreset(t.id)}
                      className={`relative rounded-xl border p-2.5 text-left transition ${
                        active
                          ? 'border-[#6254E8] bg-[#EEEAFE]/50 ring-2 ring-[#6254E8]/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex -space-x-1">
                          <span className="h-4 w-4 rounded-full border border-white shadow-xs" style={{ backgroundColor: t.primary }} />
                          <span className="h-4 w-4 rounded-full border border-white shadow-xs" style={{ backgroundColor: t.secondary }} />
                          <span className="h-4 w-4 rounded-full border border-white shadow-xs" style={{ backgroundColor: t.accent }} />
                        </div>
                        {active && <Check className="h-3.5 w-3.5 text-[#6254E8]" />}
                      </div>
                      <p className="text-xs font-bold text-slate-900 leading-tight">{t.name}</p>
                      <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{t.isDark ? 'Dark UI' : 'Light UI'} • {t.pattern}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Primary', value: primary, set: setPrimary },
                { label: 'Secondary', value: secondary, set: setSecondary },
                { label: 'Accent', value: accent, set: setAccent },
                { label: 'Background', value: pageBg, set: setPageBg },
              ].map((c) => (
                <div key={c.label}>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">{c.label}</label>
                  <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
                    <input
                      type="color"
                      value={c.value}
                      onChange={(e) => c.set(e.target.value)}
                      className="h-7 w-7 rounded-lg cursor-pointer border-0 bg-transparent"
                    />
                    <input
                      value={c.value}
                      onChange={(e) => c.set(e.target.value)}
                      className="w-full text-[11px] font-mono text-slate-700 focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Heading Typography</label>
                <select
                  value={headingFont}
                  onChange={(e) => setHeadingFont(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Background Pattern</label>
                <select
                  value={pattern}
                  onChange={(e) => setPattern(e.target.value as ThemePattern)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
                >
                  {PATTERN_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Header Style</label>
                <select
                  value={headerStyle}
                  onChange={(e) => setHeaderStyle(e.target.value as HeaderStyleId)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
                >
                  <option value="futuristic">Futuristic Neon</option>
                  <option value="editorial">Luxury Editorial</option>
                  <option value="festive">Festive Celebratory</option>
                  <option value="executive">Minimal Executive</option>
                  <option value="vibrant">Vibrant Cultural</option>
                  <option value="modern">Modern Gradient</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Card Style</label>
                <select
                  value={cardStyle}
                  onChange={(e) => setCardStyle(e.target.value as CardStyleId)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
                >
                  <option value="rounded">Soft Rounded</option>
                  <option value="playful">Playful Extra-Rounded</option>
                  <option value="ornate">Ornate Editorial Border</option>
                  <option value="glass">Futuristic Glass</option>
                  <option value="sharp">Sharp Executive</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Cover / Header Image</label>
              <div className="flex items-center gap-3">
                <label className="flex-1 flex items-center justify-center gap-2 cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                  <Upload className="h-4 w-4 text-[#6254E8]" />
                  <span>{bannerUrl ? 'Replace Cover Image' : 'Upload Cover Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleBannerUpload(f);
                    }}
                  />
                </label>
                {bannerUrl && (
                  <button
                    type="button"
                    onClick={() => setBannerUrl('')}
                    className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Live Preview */}
          <div className="lg:col-span-5 flex flex-col">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#6254E8]" /> Live Workspace Preview
            </label>
            <div
              className={`flex-1 rounded-2xl border p-4 transition-all overflow-hidden ${getPatternClass(pattern)}`}
              style={{
                backgroundColor: pageBg,
                borderColor: previewDark ? '#1E2A52' : '#E2E8F0',
              }}
            >
              <div
                className="rounded-xl p-4 text-white shadow-md relative overflow-hidden"
                style={{
                  background: bannerUrl
                    ? `linear-gradient(rgba(10,12,24,0.52), rgba(10,12,24,0.82)), url(${bannerUrl}) center/cover`
                    : `linear-gradient(135deg, ${previewDark ? '#070B1A' : primary} 0%, ${secondary} 58%, ${accent} 100%)`,
                }}
              >
                <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold backdrop-blur-xs">
                  {basePreset.badgeText}
                </span>
                <h4 className="mt-2 text-lg font-extrabold leading-tight" style={{ fontFamily: headingFont }}>
                  {event.name}
                </h4>
                <p className="mt-1 text-[11px] text-white/80">
                  {event.start_date} • {event.venue}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 mt-3">
                {[
                  { label: 'Participants', val: event.participant_count ?? 128 },
                  { label: 'Checked In', val: event.checked_in_count ?? 94 },
                ].map((k) => (
                  <div
                    key={k.label}
                    className={`p-3 border transition-all ${
                      cardStyle === 'playful'
                        ? 'rounded-3xl'
                        : cardStyle === 'sharp'
                          ? 'rounded-md'
                          : 'rounded-xl'
                    }`}
                    style={{
                      backgroundColor: previewDark ? '#0F1630' : '#FFFFFF',
                      borderColor: previewDark ? '#1E2A52' : `${primary}33`,
                      color: previewDark ? '#F1F5F9' : '#17172B',
                    }}
                  >
                    <p className="text-[10px] uppercase tracking-wider opacity-70">{k.label}</p>
                    <p className="text-xl font-extrabold mt-0.5" style={{ fontFamily: headingFont, color: primary }}>
                      {k.val}
                    </p>
                  </div>
                ))}
              </div>

              <div
                className="mt-3 p-3 border rounded-xl"
                style={{
                  backgroundColor: previewDark ? '#0F1630' : '#FFFFFF',
                  borderColor: previewDark ? '#1E2A52' : `${accent}66`,
                }}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold" style={{ color: previewDark ? '#F1F5F9' : '#17172B' }}>
                    Palette Accent Bar
                  </span>
                  <Palette className="h-3.5 w-3.5" style={{ color: primary }} />
                </div>
                <div className="flex h-2.5 rounded-full overflow-hidden">
                  <div className="flex-1" style={{ backgroundColor: primary }} />
                  <div className="flex-1" style={{ backgroundColor: secondary }} />
                  <div className="flex-1" style={{ backgroundColor: accent }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-5 py-2 text-sm font-bold text-white shadow-md shadow-[#6254E8]/25 hover:opacity-95 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving Theme...' : 'Save Theme to Event'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
