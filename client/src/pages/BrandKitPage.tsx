import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Palette,
  Save,
  Upload,
  Trash2,
  CheckCircle2,
  Sparkles,
  Plus,
  Layers,
  Building2,
  Image as ImageIcon,
} from 'lucide-react';
import { apiFetch, uploadFile } from '../lib/api';
import { FONT_OPTIONS } from '../lib/themes';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import type { DesignRecord, Event, EventBrandKit } from '../types';

interface SponsorLogo {
  id: string;
  name: string;
  url: string;
  tier?: string;
}

export function BrandKitPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { refreshEvents } = useAuth();

  const [event, setEvent] = useState<Event | null>(null);
  const [kit, setKit] = useState<EventBrandKit | null>(null);
  const [sponsorLogos, setSponsorLogos] = useState<SponsorLogo[]>([]);
  const [syncToEvent, setSyncToEvent] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [designs, setDesigns] = useState<DesignRecord[]>([]);
  const [selectedDesignIds, setSelectedDesignIds] = useState<string[]>([]);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!eventId) return;
    setLoading(true);
    Promise.all([
      apiFetch<{ event: Event }>(`/api/events/${eventId}`),
      apiFetch<{ brandKit: EventBrandKit }>(`/api/events/${eventId}/brand-kit`),
      apiFetch<{ designs: DesignRecord[] }>(`/api/events/${eventId}/designs`),
    ])
      .then(([evRes, kitRes, desRes]) => {
        setEvent(evRes.event);
        setKit(kitRes.brandKit);
        setDesigns(desRes.designs || []);
        try {
          setSponsorLogos(JSON.parse(kitRes.brandKit.sponsor_logos_json || '[]'));
        } catch {
          setSponsorLogos([]);
        }
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [eventId]);

  const handleImageUpload = async (file: File, target: 'logo_url' | 'organization_logo_url' | 'sponsor') => {
    if (!kit) return;
    try {
      const up = await uploadFile(file);
      if (target === 'sponsor') {
        setSponsorLogos((prev) => [
          ...prev,
          { id: crypto.randomUUID(), name: file.name.replace(/\.[^.]+$/, ''), url: up.url, tier: 'Partner' },
        ]);
      } else {
        setKit({ ...kit, [target]: up.url });
      }
      // Also store as design asset so it appears in Design Studio immediately
      await apiFetch('/api/design-assets', {
        method: 'POST',
        body: JSON.stringify({
          event_id: eventId,
          name: file.name,
          url: up.url,
          asset_type: target === 'sponsor' ? 'sponsor_logo' : 'upload',
          mime_type: up.mimetype,
          size_bytes: up.size,
        }),
      });
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kit || !eventId) return;
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch<{ brandKit: EventBrandKit }>(`/api/events/${eventId}/brand-kit`, {
        method: 'PUT',
        body: JSON.stringify({
          logo_url: kit.logo_url,
          organization_logo_url: kit.organization_logo_url,
          primary_color: kit.primary_color,
          secondary_color: kit.secondary_color,
          accent_color: kit.accent_color,
          background_color: kit.background_color,
          heading_font: kit.heading_font,
          body_font: kit.body_font,
          background_style: kit.background_style,
          sponsor_logos_json: JSON.stringify(sponsorLogos),
          guidelines: kit.guidelines,
          syncToEvent,
        }),
      });
      setKit(res.brandKit);
      if (syncToEvent) await refreshEvents();
      setMsg('Event Brand Kit saved successfully! Creative Design Studio will now load this branding automatically.');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleApplyToDesigns = async () => {
    if (!eventId || selectedDesignIds.length === 0) return;
    setApplying(true);
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch<{ message: string }>(`/api/events/${eventId}/brand-kit/apply-to-designs`, {
        method: 'POST',
        body: JSON.stringify({ designIds: selectedDesignIds }),
      });
      setMsg(res.message);
      setApplyModalOpen(false);
      setSelectedDesignIds([]);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setApplying(false);
    }
  };

  if (loading) return <div className="py-12 text-center text-sm text-slate-500">Loading Event Brand Kit...</div>;
  if (!kit || !event) return <div className="py-12 text-center text-sm text-rose-600">Brand Kit unavailable.</div>;

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEEAFE] px-3 py-0.5 text-[11px] font-bold text-[#6254E8]">
            <Palette className="h-3.5 w-3.5" /> Event Brand Kit
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-[#17172B]">{event.name}</h1>
          <p className="text-sm text-slate-500">
            Centralize logos, colors, fonts, sponsor marks, and guidelines synced directly with the Creative Design Studio.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setApplyModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Layers className="h-4 w-4 text-[#6254E8]" /> Apply to Selected Designs
          </button>
          <button
            type="button"
            onClick={() => navigate(`/events/${eventId}/design-studio`)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-[#6254E8]/25 hover:opacity-95"
          >
            <Sparkles className="h-4 w-4" /> Open Design Studio
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {err && <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">{err}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-8 space-y-5">
          {/* Logos */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
            <h3 className="font-bold text-[#17172B] flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-[#6254E8]" /> Brand Logos
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Event Logo', key: 'logo_url' as const, url: kit.logo_url },
                { label: 'Organization Logo', key: 'organization_logo_url' as const, url: kit.organization_logo_url },
              ].map((item) => (
                <div key={item.key} className="rounded-xl border border-slate-200 p-4 flex items-center gap-4 bg-[#F8F8FC]">
                  {item.url ? (
                    <img src={item.url} alt={item.label} className="h-16 w-16 rounded-xl bg-white object-contain p-1.5 border border-slate-200" />
                  ) : (
                    <div className="h-16 w-16 rounded-xl bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                      <Building2 className="h-6 w-6" />
                    </div>
                  )}
                  <div className="space-y-2 flex-1">
                    <p className="text-xs font-bold text-slate-800">{item.label}</p>
                    <div className="flex gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        <Upload className="h-3.5 w-3.5" /> Upload
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleImageUpload(f, item.key);
                          }}
                        />
                      </label>
                      {item.url && (
                        <button
                          type="button"
                          onClick={() => setKit({ ...kit, [item.key]: '' })}
                          className="rounded-lg border border-slate-200 px-2 py-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Colors */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
            <h3 className="font-bold text-[#17172B]">Brand Color System</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Primary', key: 'primary_color' as const },
                { label: 'Secondary', key: 'secondary_color' as const },
                { label: 'Accent', key: 'accent_color' as const },
                { label: 'Background', key: 'background_color' as const },
              ].map((c) => (
                <div key={c.key}>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">{c.label}</label>
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 p-2 bg-[#F8F8FC]">
                    <input
                      type="color"
                      value={kit[c.key]}
                      onChange={(e) => setKit({ ...kit, [c.key]: e.target.value })}
                      className="h-8 w-8 rounded-lg cursor-pointer"
                    />
                    <input
                      value={kit[c.key]}
                      onChange={(e) => setKit({ ...kit, [c.key]: e.target.value })}
                      className="w-full text-xs font-mono bg-transparent focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Typography & Style */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
            <h3 className="font-bold text-[#17172B]">Typography & Visual Style</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Heading Font</label>
                <select
                  value={kit.heading_font}
                  onChange={(e) => setKit({ ...kit, heading_font: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Body Font</label>
                <select
                  value={kit.body_font}
                  onChange={(e) => setKit({ ...kit, body_font: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Background Style</label>
                <select
                  value={kit.background_style}
                  onChange={(e) => setKit({ ...kit, background_style: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
                >
                  <option value="clean">Clean Minimal</option>
                  <option value="gradient">Rich Gradient</option>
                  <option value="dark_tech">Dark Futuristic</option>
                  <option value="editorial">Editorial Floral</option>
                  <option value="festive">Playful Festive</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Brand Guidelines</label>
              <textarea
                rows={3}
                value={kit.guidelines}
                onChange={(e) => setKit({ ...kit, guidelines: e.target.value })}
                placeholder="Logo spacing rules, tone of voice, preferred photography style..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {/* Sponsor Logos */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-[#17172B]">Sponsor & Partner Logos</h3>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#EEEAFE] px-3 py-1.5 text-xs font-bold text-[#6254E8] hover:bg-[#6254E8] hover:text-white transition">
                <Plus className="h-3.5 w-3.5" /> Add Sponsor Logo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImageUpload(f, 'sponsor');
                  }}
                />
              </label>
            </div>
            {sponsorLogos.length === 0 ? (
              <p className="text-xs text-slate-400">No sponsor logos uploaded yet. Add them here to drop straight onto sponsor walls and backdrops.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {sponsorLogos.map((s) => (
                  <div key={s.id} className="rounded-xl border border-slate-200 p-3 bg-[#F8F8FC] flex flex-col items-center gap-2">
                    <img src={s.url} alt={s.name} className="h-12 object-contain" />
                    <input
                      value={s.name}
                      onChange={(e) =>
                        setSponsorLogos((prev) => prev.map((x) => (x.id === s.id ? { ...x, name: e.target.value } : x)))
                      }
                      className="w-full text-center text-[11px] font-semibold bg-white border border-slate-200 rounded-lg px-2 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => setSponsorLogos((prev) => prev.filter((x) => x.id !== s.id))}
                      className="text-[11px] text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={syncToEvent}
                onChange={(e) => setSyncToEvent(e.target.checked)}
              />
              Also update event header colors & logo
            </label>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-[#6254E8]/25 hover:opacity-95 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Brand Kit'}
            </button>
          </div>
        </form>

        {/* Live Brand Preview */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sticky top-24 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Live Brand Sheet</h3>
            <div
              className="rounded-2xl p-5 border space-y-4"
              style={{
                backgroundColor: kit.background_color,
                borderColor: `${kit.primary_color}35`,
              }}
            >
              <div className="flex items-center gap-3">
                {kit.logo_url ? (
                  <img src={kit.logo_url} alt="Event logo" className="h-12 w-12 rounded-xl object-contain bg-white p-1 shadow" />
                ) : (
                  <div
                    className="h-12 w-12 rounded-xl flex items-center justify-center text-white font-extrabold text-lg shadow"
                    style={{ backgroundColor: kit.primary_color }}
                  >
                    {event.name.charAt(0)}
                  </div>
                )}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: kit.secondary_color }}>
                    Official Identity
                  </p>
                  <h4 className="text-base font-extrabold leading-tight" style={{ fontFamily: kit.heading_font, color: kit.primary_color }}>
                    {event.name}
                  </h4>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {[kit.primary_color, kit.secondary_color, kit.accent_color, kit.background_color].map((col, i) => (
                  <div key={i} className="space-y-1">
                    <div className="h-10 rounded-lg border border-black/10" style={{ backgroundColor: col }} />
                    <p className="text-[9px] font-mono text-center text-slate-500">{col}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl p-3 bg-white/80 border border-black/5">
                <p className="text-sm font-bold text-slate-900" style={{ fontFamily: kit.heading_font }}>
                  Heading Sample Aa
                </p>
                <p className="text-xs text-slate-600 mt-1" style={{ fontFamily: kit.body_font }}>
                  Body text specimen — clean, balanced hierarchy for event signage, certificates, and passes.
                </p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Existing manually customized designs are <strong>never</strong> overwritten automatically. Use "Apply to Selected Designs" to update chosen graphics safely with automatic version backup.
            </p>
          </div>
        </div>
      </div>

      {/* Selective Apply Modal */}
      <Modal
        open={applyModalOpen}
        onClose={() => setApplyModalOpen(false)}
        title="Apply Brand Kit to Selected Designs"
        subtitle="Only designs you check will be updated. A backup version snapshot is saved automatically before syncing."
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          {designs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              No saved designs for this event yet. Create one in the Creative Design Studio first.
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
              {designs.map((d) => {
                const checked = selectedDesignIds.includes(d.id);
                return (
                  <label key={d.id} className="flex items-center gap-3 p-3 hover:bg-slate-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedDesignIds((prev) =>
                          prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                        )
                      }
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{d.title}</p>
                      <p className="text-xs text-slate-500">{d.subcategory} • {d.status}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setApplyModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700">
              Cancel
            </button>
            <button
              disabled={selectedDesignIds.length === 0 || applying}
              onClick={handleApplyToDesigns}
              className="rounded-xl bg-[#6254E8] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
            >
              {applying ? 'Applying...' : `Apply to ${selectedDesignIds.length} Design(s)`}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
