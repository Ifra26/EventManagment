import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Copy,
  Edit3,
  Trash2,
  MapPin,
  Calendar,
  Users,
  ExternalLink,
  Upload,
  Sparkles,
  Palette,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, uploadFile } from '../lib/api';
import {
  EVENT_THEMES,
  EVENT_TYPE_OPTIONS,
  VISUAL_STYLE_OPTIONS,
  resolveEventTheme,
  suggestThemeForCategory,
  type ThemePresetId,
} from '../lib/themes';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { Event } from '../types';

const EVENT_STATUSES: Array<Event['status']> = ['Draft', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled'];

const EMPTY_FORM = {
  name: '',
  logo_url: '',
  banner_url: '',
  description: '',
  category: 'Technology & IT Events',
  event_type: 'Technology & IT Events',
  theme_preset: '' as string,
  visual_style: 'auto',
  start_date: '',
  end_date: '',
  start_time: '09:00',
  end_time: '17:00',
  venue: '',
  reg_start_date: '',
  reg_end_date: '',
  organizer_name: '',
  contact_email: '',
  contact_phone: '',
  website_url: '',
  linkedin: '',
  twitter: '',
  instagram: '',
  theme_color: '#3B82F6',
  secondary_color: '#8B5CF6',
  accent_color: '#22D3EE',
  background_color: '#070B1A',
  coupleNames: '',
  honoreeName: '',
  tableCount: '',
  status: 'Upcoming' as Event['status'],
};

export function EventsPage() {
  const { events, refreshEvents, setActiveEventId, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Event | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreate();
      setSearchParams({});
    }
  }, [searchParams]);

  const applyThemeDefaults = (presetId: ThemePresetId) => {
    const t = EVENT_THEMES[presetId];
    setForm((prev) => ({
      ...prev,
      theme_preset: presetId,
      theme_color: t.primary,
      secondary_color: t.secondary,
      accent_color: t.accent,
      background_color: t.pageBg,
    }));
  };

  const openCreate = () => {
    setEditingEvent(null);
    const defaultPreset = EVENT_THEMES.technology;
    setForm({
      ...EMPTY_FORM,
      theme_preset: 'technology',
      theme_color: defaultPreset.primary,
      secondary_color: defaultPreset.secondary,
      accent_color: defaultPreset.accent,
      background_color: defaultPreset.pageBg,
      organizer_name: user?.full_name || '',
      contact_email: user?.email || '',
      contact_phone: user?.phone || '',
      start_date: new Date().toISOString().slice(0, 10),
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (ev: Event) => {
    let socials: any = {};
    let meta: any = {};
    try { socials = JSON.parse(ev.social_links_json || '{}'); } catch { socials = {}; }
    try { meta = JSON.parse(ev.custom_metadata_json || '{}'); } catch { meta = {}; }
    const resolved = resolveEventTheme(ev);
    setEditingEvent(ev);
    setForm({
      name: ev.name,
      logo_url: ev.logo_url || '',
      banner_url: ev.banner_url || '',
      description: ev.description || '',
      category: ev.category || 'Conferences & Seminars',
      event_type: ev.event_type || ev.category || 'Conferences & Seminars',
      theme_preset: ev.theme_preset || resolved.id,
      visual_style: ev.visual_style || 'auto',
      start_date: ev.start_date || '',
      end_date: ev.end_date || '',
      start_time: ev.start_time || '09:00',
      end_time: ev.end_time || '17:00',
      venue: ev.venue || '',
      reg_start_date: ev.reg_start_date || '',
      reg_end_date: ev.reg_end_date || '',
      organizer_name: ev.organizer_name || '',
      contact_email: ev.contact_email || '',
      contact_phone: ev.contact_phone || '',
      website_url: ev.website_url || '',
      linkedin: socials.linkedin || '',
      twitter: socials.twitter || '',
      instagram: socials.instagram || '',
      theme_color: ev.theme_color || resolved.primary,
      secondary_color: ev.secondary_color || resolved.secondary,
      accent_color: ev.accent_color || resolved.accent,
      background_color: ev.background_color || resolved.pageBg,
      coupleNames: meta.coupleNames || '',
      honoreeName: meta.honoreeName || '',
      tableCount: meta.tableCount || '',
      status: ev.status || 'Upcoming',
    });
    setError('');
    setModalOpen(true);
  };

  const handleCategoryChange = (newCat: string) => {
    const autoPreset = suggestThemeForCategory(newCat, newCat, form.name);
    const t = EVENT_THEMES[autoPreset];
    setForm((prev) => ({
      ...prev,
      category: newCat,
      event_type: newCat,
      theme_preset: autoPreset,
      theme_color: t.primary,
      secondary_color: t.secondary,
      accent_color: t.accent,
      background_color: t.pageBg,
    }));
  };

  const handleUpload = async (file: File, field: 'logo_url' | 'banner_url') => {
    try {
      const up = await uploadFile(file);
      setForm((prev) => ({ ...prev, [field]: up.url }));
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const chosenPreset = (form.theme_preset || suggestThemeForCategory(form.category, form.event_type, form.name)) as ThemePresetId;
      const presetObj = EVENT_THEMES[chosenPreset] || EVENT_THEMES.custom;

      const payload = {
        name: form.name,
        logo_url: form.logo_url,
        banner_url: form.banner_url,
        description: form.description,
        category: form.category,
        event_type: form.event_type || form.category,
        theme_preset: chosenPreset,
        visual_style: form.visual_style === 'auto' ? presetObj.headerStyle : form.visual_style,
        start_date: form.start_date,
        end_date: form.end_date,
        start_time: form.start_time,
        end_time: form.end_time,
        venue: form.venue,
        reg_start_date: form.reg_start_date,
        reg_end_date: form.reg_end_date,
        organizer_name: form.organizer_name,
        contact_email: form.contact_email,
        contact_phone: form.contact_phone,
        website_url: form.website_url,
        theme_color: form.theme_color,
        secondary_color: form.secondary_color,
        accent_color: form.accent_color,
        background_color: form.background_color,
        status: form.status,
        social_links_json: JSON.stringify({
          linkedin: form.linkedin,
          twitter: form.twitter,
          instagram: form.instagram,
        }),
        custom_metadata_json: JSON.stringify({
          coupleNames: form.coupleNames,
          honoreeName: form.honoreeName,
          tableCount: form.tableCount,
        }),
        branding_json: JSON.stringify({
          themePreset: chosenPreset,
          customPrimary: form.theme_color,
          customSecondary: form.secondary_color,
          customAccent: form.accent_color,
          customBackground: form.background_color,
        }),
      };

      if (editingEvent) {
        await apiFetch(`/api/events/${editingEvent.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        const res = await apiFetch<{ event: Event }>('/api/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setActiveEventId(res.event.id);
      }
      await refreshEvents();
      setModalOpen(false);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (ev: Event) => {
    const res = await apiFetch<{ event: Event }>(`/api/events/${ev.id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ name: `${ev.name} (Copy)` }),
    });
    await refreshEvents();
    setActiveEventId(res.event.id);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/api/events/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleteTarget(null);
    await refreshEvents();
  };

  const filtered = events.filter((ev) => {
    const matchesStatus = statusFilter === 'All' || ev.status === statusFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      ev.name.toLowerCase().includes(q) ||
      ev.venue.toLowerCase().includes(q) ||
      ev.category.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const statusBadge = (s: string) => {
    const map: Record<string, string> = {
      Draft: 'bg-slate-100 text-slate-700',
      Upcoming: 'bg-[#EEEAFE] text-[#6254E8]',
      Ongoing: 'bg-emerald-100 text-emerald-700',
      Completed: 'bg-sky-100 text-sky-700',
      Cancelled: 'bg-rose-100 text-rose-700',
    };
    return map[s] || 'bg-slate-100 text-slate-700';
  };

  const detectedPreset = (form.theme_preset || suggestThemeForCategory(form.category, form.event_type, form.name)) as ThemePresetId;
  const previewTheme = EVENT_THEMES[detectedPreset] || EVENT_THEMES.custom;
  const isWeddingCat = detectedPreset === 'wedding';
  const isBirthdayCat = detectedPreset === 'birthday';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#17172B]">My Events</h1>
          <p className="text-sm text-slate-500">
            Every event adapts its workspace theme automatically — from Futuristic Tech Summits to Luxury Weddings & Playful Birthdays.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-[#6254E8]/25 hover:opacity-95 transition"
        >
          <Plus className="h-4 w-4" /> Create New Event
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events by name, category, or venue..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#6254E8] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', ...EVENT_STATUSES].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                statusFilter === st
                  ? 'bg-[#17172B] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Event Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-[#17172B]">No events match your filter</p>
          <p className="text-sm text-slate-500 mt-1">Create a new event to unlock a dynamic theme workspace, Brand Kit, and Creative Design Studio.</p>
          <button
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6254E8] px-4 py-2 text-sm font-bold text-white"
          >
            <Plus className="h-4 w-4" /> Create Event
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((ev) => {
            const evTheme = resolveEventTheme(ev);
            return (
              <div
                key={ev.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-lg transition-all"
              >
                <div
                  className="h-28 relative flex items-end justify-between p-4"
                  style={{
                    background: ev.banner_url
                      ? `linear-gradient(rgba(10,12,24,0.28), rgba(10,12,24,0.7)), url(${ev.banner_url}) center/cover`
                      : evTheme.bannerGradient,
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusBadge(ev.status)}`}>
                      {ev.status}
                    </span>
                    <span className="rounded-full bg-black/30 backdrop-blur-xs border border-white/20 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {evTheme.name}
                    </span>
                  </div>
                  {ev.logo_url && (
                    <img
                      src={ev.logo_url}
                      alt={ev.name}
                      className="absolute right-4 -bottom-5 h-12 w-12 rounded-xl bg-white p-1 object-contain shadow-md border border-slate-200"
                    />
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: evTheme.isDark ? evTheme.secondary : evTheme.primary }}
                  >
                    {ev.event_type || ev.category}
                  </span>
                  <h3 className="mt-1 text-lg font-extrabold text-[#17172B] line-clamp-1" style={{ fontFamily: evTheme.headingFont }}>
                    {ev.name}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 flex-1">
                    {ev.description || 'No description provided.'}
                  </p>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {ev.start_date}
                        {ev.end_date && ev.end_date !== ev.start_date ? ` → ${ev.end_date}` : ''} ({ev.start_time})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span className="truncate">{ev.venue}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {ev.participant_count || 0} participants • {ev.designs_count || 0} designs
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      onClick={() => {
                        setActiveEventId(ev.id);
                        navigate(`/events/${ev.id}`);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition hover:opacity-95"
                      style={{ background: `linear-gradient(90deg, ${evTheme.primary}, ${evTheme.secondary})` }}
                    >
                      Open Workspace <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setActiveEventId(ev.id);
                        navigate(`/events/${ev.id}/design-studio`);
                      }}
                      title="Open Design Studio"
                      className="rounded-xl border border-slate-200 p-2 text-[#6254E8] hover:bg-[#EEEAFE]"
                    >
                      <Sparkles className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => openEdit(ev)}
                      title="Edit Event"
                      className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDuplicate(ev)}
                      title="Duplicate Event"
                      className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(ev)}
                      title="Delete Event"
                      className="rounded-xl border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? 'Edit Event & Theme Identity' : 'Create New Event'}
        subtitle="Select your event type and XEGVA automatically configures a tailored visual experience, palette, and typography."
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSave} className="space-y-5">
          {error && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

          {/* Auto-Theme Preview Banner */}
          <div
            className="rounded-2xl p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md"
            style={{
              background: form.banner_url
                ? `linear-gradient(rgba(10,12,24,0.45), rgba(10,12,24,0.8)), url(${form.banner_url}) center/cover`
                : `linear-gradient(135deg, ${previewTheme.isDark ? '#070B1A' : form.theme_color} 0%, ${form.secondary_color} 55%, ${form.accent_color} 100%)`,
            }}
          >
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold">
                <Palette className="h-3 w-3" /> Auto-Detected Theme: {previewTheme.name}
              </span>
              <h4 className="mt-1.5 text-lg font-extrabold" style={{ fontFamily: previewTheme.headingFont }}>
                {form.name || 'Your Event Name Preview'}
              </h4>
              <p className="text-[11px] text-white/80">{previewTheme.tagline}</p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              {[form.theme_color, form.secondary_color, form.accent_color].map((col, idx) => (
                <span key={idx} className="h-6 w-6 rounded-full border-2 border-white/60 shadow" style={{ backgroundColor: col }} />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Global AI & Cloud Summit 2026, Sara's 25th Birthday, Hamza & Ayesha Wedding"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Type / Category *</label>
              <select
                value={form.category}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              >
                {EVENT_TYPE_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Visual Theme Preset</label>
              <select
                value={detectedPreset}
                onChange={(e) => applyThemeDefaults(e.target.value as ThemePresetId)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              >
                {Object.values(EVENT_THEMES).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.isDark ? 'Dark' : 'Light'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Visual Style</label>
              <select
                value={form.visual_style}
                onChange={(e) => setForm({ ...form, visual_style: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              >
                {VISUAL_STYLE_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Status *</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as Event['status'] })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              >
                {EVENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {isWeddingCat && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-amber-800 mb-1">Couple Names (Wedding Workspace)</label>
                  <input
                    value={form.coupleNames}
                    onChange={(e) => setForm({ ...form, coupleNames: e.target.value })}
                    placeholder="e.g., Ayesha & Hamza"
                    className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-amber-800 mb-1">Number of Banquet Tables</label>
                  <input
                    value={form.tableCount}
                    onChange={(e) => setForm({ ...form, tableCount: e.target.value })}
                    placeholder="e.g., 24"
                    className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3.5 py-2 text-sm"
                  />
                </div>
              </>
            )}

            {isBirthdayCat && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-pink-700 mb-1">Birthday Person's Name</label>
                <input
                  value={form.honoreeName}
                  onChange={(e) => setForm({ ...form, honoreeName: e.target.value })}
                  placeholder="e.g., Sara Khan"
                  className="w-full rounded-xl border border-pink-200 bg-pink-50/40 px-3.5 py-2 text-sm"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                placeholder="Describe the agenda, audience, and purpose of this event..."
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
              <input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Time</label>
              <input
                type="time"
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Venue / Location *</label>
              <input
                required
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="Grand Convention Center, Hall A or Online"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Logo</label>
              <label className="flex items-center gap-2 cursor-pointer rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50">
                <Upload className="h-4 w-4 text-[#6254E8]" />
                <span>{form.logo_url ? 'Change Logo' : 'Upload Logo Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUpload(f, 'logo_url');
                  }}
                />
              </label>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Cover Image</label>
              <label className="flex items-center gap-2 cursor-pointer rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50">
                <Upload className="h-4 w-4 text-[#6254E8]" />
                <span>{form.banner_url ? 'Change Cover Image' : 'Upload Cover Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUpload(f, 'banner_url');
                  }}
                />
              </label>
            </div>

            <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Primary Color', key: 'theme_color' as const },
                { label: 'Secondary Color', key: 'secondary_color' as const },
                { label: 'Accent Color', key: 'accent_color' as const },
                { label: 'Background', key: 'background_color' as const },
              ].map((c) => (
                <div key={c.key}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">{c.label}</label>
                  <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 p-1">
                    <input
                      type="color"
                      value={form[c.key]}
                      onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
                      className="h-7 w-7 rounded cursor-pointer"
                    />
                    <input
                      value={form[c.key]}
                      onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
                      className="w-full text-[11px] font-mono focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Organizer Name</label>
              <input
                value={form.organizer_name}
                onChange={(e) => setForm({ ...form, organizer_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Email</label>
              <input
                type="email"
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-5 py-2 text-sm font-bold text-white shadow-md shadow-[#6254E8]/25 hover:opacity-95 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingEvent ? 'Update Event' : 'Create Event & Launch Theme'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Event?"
        message={`Are you sure you want to permanently delete "${deleteTarget?.name}"? All participants, categories, email logs, certificates, designs, and attendance records for this event will be removed.`}
      />
    </div>
  );
}
