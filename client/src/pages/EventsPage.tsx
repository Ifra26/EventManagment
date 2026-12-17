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
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, uploadFile } from '../lib/api';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { Event } from '../types';

const EVENT_CATEGORIES = [
  'University Events',
  'Tech Exhibitions',
  'Conferences & Seminars',
  'Workshops & Bootcamps',
  'Competitions & Hackathons',
  'Corporate Events',
  'Weddings & Social Events',
  'Award Ceremonies',
  'Other Gatherings',
];

const EVENT_STATUSES: Array<Event['status']> = ['Draft', 'Upcoming', 'Ongoing', 'Completed', 'Cancelled'];

const EMPTY_FORM = {
  name: '',
  logo_url: '',
  banner_url: '',
  description: '',
  category: 'Conferences & Seminars',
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
  theme_color: '#4f46e5',
  accent_color: '#0ea5e9',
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

  const openCreate = () => {
    setEditingEvent(null);
    setForm({
      ...EMPTY_FORM,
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
    try {
      socials = JSON.parse(ev.social_links_json || '{}');
    } catch {
      socials = {};
    }
    setEditingEvent(ev);
    setForm({
      name: ev.name,
      logo_url: ev.logo_url || '',
      banner_url: ev.banner_url || '',
      description: ev.description || '',
      category: ev.category || 'Conferences & Seminars',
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
      theme_color: ev.theme_color || '#4f46e5',
      accent_color: ev.accent_color || '#0ea5e9',
      status: ev.status || 'Upcoming',
    });
    setError('');
    setModalOpen(true);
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
      const payload = {
        ...form,
        social_links_json: JSON.stringify({
          linkedin: form.linkedin,
          twitter: form.twitter,
          instagram: form.instagram,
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
      Upcoming: 'bg-indigo-100 text-indigo-700',
      Ongoing: 'bg-emerald-100 text-emerald-700',
      Completed: 'bg-sky-100 text-sky-700',
      Cancelled: 'bg-rose-100 text-rose-700',
    };
    return map[s] || 'bg-slate-100 text-slate-700';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Events</h1>
          <p className="text-sm text-slate-500">Create, brand, duplicate, and enter any event's dedicated workspace.</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition"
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
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', ...EVENT_STATUSES].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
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
          <p className="text-base font-semibold text-slate-700">No events match your filter</p>
          <p className="text-sm text-slate-500 mt-1">Create a new event to launch participants, emails, ID cards, and certificates.</p>
          <button
            onClick={openCreate}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> Create Event
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs hover:shadow-md transition"
            >
              <div
                className="h-24 relative flex items-end p-4"
                style={{
                  background: ev.banner_url
                    ? `url(${ev.banner_url}) center/cover`
                    : `linear-gradient(135deg, ${ev.theme_color || '#4f46e5'}, ${ev.accent_color || '#0ea5e9'})`,
                }}
              >
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusBadge(ev.status)}`}>
                  {ev.status}
                </span>
                {ev.logo_url && (
                  <img
                    src={ev.logo_url}
                    alt={ev.name}
                    className="absolute right-4 -bottom-5 h-12 w-12 rounded-xl bg-white p-1 object-contain shadow border border-slate-200"
                  />
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                  {ev.category}
                </span>
                <h3 className="mt-1 text-lg font-bold text-slate-900 line-clamp-1">{ev.name}</h3>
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
                      {ev.participant_count || 0} participants • {ev.checked_in_count || 0} checked in
                    </span>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      setActiveEventId(ev.id);
                      navigate(`/events/${ev.id}`);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition"
                  >
                    Open Workspace <ExternalLink className="h-3.5 w-3.5" />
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
          ))}
        </div>
      )}

      {/* Create / Edit Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? 'Edit Event Details' : 'Create New Event'}
        subtitle="Configure event branding, schedule, registration window, and contact info."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Global AI & Cloud Summit 2026"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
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

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Description</label>
              <textarea
                rows={3}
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
                placeholder="Grand Convention Center, Hall A or Online Zoom"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Registration Start Date</label>
              <input
                type="date"
                value={form.reg_start_date}
                onChange={(e) => setForm({ ...form, reg_start_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Registration End Date</label>
              <input
                type="date"
                value={form.reg_end_date}
                onChange={(e) => setForm({ ...form, reg_end_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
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

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Phone</label>
              <input
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Website URL</label>
              <input
                value={form.website_url}
                onChange={(e) => setForm({ ...form, website_url: e.target.value })}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Logo</label>
              <label className="flex items-center gap-2 cursor-pointer rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50">
                <Upload className="h-4 w-4" />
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Event Banner</label>
              <label className="flex items-center gap-2 cursor-pointer rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50">
                <Upload className="h-4 w-4" />
                <span>{form.banner_url ? 'Change Banner' : 'Upload Banner Image'}</span>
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

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Theme Brand Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.theme_color}
                  onChange={(e) => setForm({ ...form, theme_color: e.target.value })}
                  className="h-9 w-12 rounded border border-slate-200 cursor-pointer"
                />
                <input
                  value={form.theme_color}
                  onChange={(e) => setForm({ ...form, theme_color: e.target.value })}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Accent Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.accent_color}
                  onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
                  className="h-9 w-12 rounded border border-slate-200 cursor-pointer"
                />
                <input
                  value={form.accent_color}
                  onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono"
                />
              </div>
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                value={form.linkedin}
                onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
                placeholder="LinkedIn URL"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                value={form.twitter}
                onChange={(e) => setForm({ ...form, twitter: e.target.value })}
                placeholder="X / Twitter URL"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                value={form.instagram}
                onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                placeholder="Instagram URL"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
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
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingEvent ? 'Update Event' : 'Create Event'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Event?"
        message={`Are you sure you want to permanently delete "${deleteTarget?.name}"? All participants, categories, email logs, certificates, and attendance records for this event will be removed.`}
      />
    </div>
  );
}
