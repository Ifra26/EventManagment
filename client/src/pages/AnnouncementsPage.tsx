import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Megaphone, Send, Trash2, Edit3, CalendarClock, Paperclip, Image as ImageIcon } from 'lucide-react';
import { apiFetch, uploadFile } from '../lib/api';
import { Modal } from '../components/Modal';
import { RichTextEditor } from '../components/RichTextEditor';
import type { Announcement, ParticipantCategory } from '../types';

export function AnnouncementsPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [categories, setCategories] = useState<ParticipantCategory[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [form, setForm] = useState({
    title: '',
    content_html: '',
    target_category_ids: [] as string[],
    attachments: [] as Array<{ filename: string; path: string }>,
    image_url: '',
    status: 'Draft' as Announcement['status'],
    scheduled_at: '',
  });
  const [msg, setMsg] = useState('');

  const load = async () => {
    if (!eventId) return;
    const [aRes, cRes] = await Promise.all([
      apiFetch<{ announcements: Announcement[] }>(`/api/events/${eventId}/announcements`),
      apiFetch<{ categories: ParticipantCategory[] }>(`/api/events/${eventId}/categories`),
    ]);
    setAnnouncements(aRes.announcements);
    setCategories(cRes.categories);
  };

  useEffect(() => {
    load();
  }, [eventId]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      content_html: '<p>Share an important event update with participants...</p>',
      target_category_ids: [],
      attachments: [],
      image_url: '',
      status: 'Draft',
      scheduled_at: '',
    });
    setModalOpen(true);
  };

  const openEdit = (ann: Announcement) => {
    let targetIds: string[] = [];
    let atts: any[] = [];
    try {
      targetIds = JSON.parse(ann.target_category_ids_json || '[]');
    } catch {
      targetIds = [];
    }
    try {
      atts = JSON.parse(ann.attachments_json || '[]');
    } catch {
      atts = [];
    }
    setEditing(ann);
    setForm({
      title: ann.title,
      content_html: ann.content_html,
      target_category_ids: targetIds,
      attachments: atts,
      image_url: ann.image_url || '',
      status: ann.status,
      scheduled_at: ann.scheduled_at || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await apiFetch(`/api/events/${eventId}/announcements/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      });
    } else {
      await apiFetch(`/api/events/${eventId}/announcements`, {
        method: 'POST',
        body: JSON.stringify(form),
      });
    }
    setModalOpen(false);
    await load();
  };

  const handlePublishAndEmail = async (ann: Announcement, createEmailDrafts: boolean) => {
    const res = await apiFetch<{ draftsCreated: number }>(`/api/events/${eventId}/announcements/${ann.id}/publish`, {
      method: 'POST',
      body: JSON.stringify({ createEmailDrafts }),
    });
    setMsg(
      createEmailDrafts
        ? `Announcement published! ${res.draftsCreated} personalized email draft(s) created in Email Center for your review.`
        : 'Announcement published!'
    );
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Announcements & Event Posts</h1>
          <p className="text-sm text-slate-500">
            Publish updates, attach media, target specific participant categories, and stage email notifications.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> New Announcement
        </button>
      </div>

      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center justify-between">
          <span>{msg}</span>
          <button
            onClick={() => navigate(`/events/${eventId}/emails`)}
            className="text-xs font-bold text-indigo-700 underline"
          >
            Open Email Center
          </button>
        </div>
      )}

      {announcements.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Megaphone className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="font-bold text-slate-700">No announcements yet</p>
          <p className="text-sm text-slate-500 mt-1">Keep speakers, judges, sponsors, and attendees updated.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((ann) => {
            let targetIds: string[] = [];
            try {
              targetIds = JSON.parse(ann.target_category_ids_json || '[]');
            } catch {
              targetIds = [];
            }
            return (
              <div key={ann.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          ann.status === 'Published'
                            ? 'bg-emerald-100 text-emerald-700'
                            : ann.status === 'Scheduled'
                              ? 'bg-sky-100 text-sky-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ann.status}
                      </span>
                      {ann.scheduled_at && (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <CalendarClock className="h-3.5 w-3.5" /> Scheduled: {new Date(ann.scheduled_at).toLocaleString()}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-lg font-bold text-slate-900">{ann.title}</h3>
                  </div>

                  <div className="flex items-center gap-2">
                    {ann.status !== 'Published' && (
                      <button
                        onClick={() => handlePublishAndEmail(ann, false)}
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Publish Now
                      </button>
                    )}
                    <button
                      onClick={() => handlePublishAndEmail(ann, true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Send className="h-3.5 w-3.5" /> Stage Email Drafts
                    </button>
                    <button
                      onClick={() => openEdit(ann)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={async () => {
                        await apiFetch(`/api/events/${eventId}/announcements/${ann.id}`, { method: 'DELETE' });
                        load();
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {ann.image_url && (
                  <img src={ann.image_url} alt={ann.title} className="max-h-60 rounded-xl object-cover border border-slate-200" />
                )}

                <div
                  className="prose prose-sm max-w-none text-slate-700"
                  dangerouslySetInnerHTML={{ __html: ann.content_html }}
                />

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <div>
                    Target:{' '}
                    {targetIds.length === 0
                      ? 'All Categories'
                      : categories
                          .filter((c) => targetIds.includes(c.id))
                          .map((c) => c.name)
                          .join(', ')}
                  </div>
                  <span>{new Date(ann.published_at || ann.created_at).toLocaleString()}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Announcement' : 'Create Announcement'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as Announcement['status'] })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="Draft">Draft</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Published">Published</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Schedule Date/Time (Optional)</label>
              <input
                type="datetime-local"
                value={form.scheduled_at}
                onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Target Participant Categories (leave empty for all)</label>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <label
                  key={cat.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.target_category_ids.includes(cat.id)}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        target_category_ids: e.target.checked
                          ? [...prev.target_category_ids, cat.id]
                          : prev.target_category_ids.filter((x) => x !== cat.id),
                      }))
                    }
                  />
                  <span>{cat.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Announcement Content</label>
            <RichTextEditor
              value={form.content_html}
              onChange={(html) => setForm({ ...form, content_html: html })}
              placeholderTokens={[]}
              minHeight="180px"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
              <ImageIcon className="h-4 w-4" />
              {form.image_url ? 'Change Banner Image' : 'Add Banner Image'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const up = await uploadFile(f);
                  setForm({ ...form, image_url: up.url });
                }}
              />
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
              <Paperclip className="h-4 w-4" /> Attach Document
              <input
                type="file"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const up = await uploadFile(f);
                  setForm((prev) => ({
                    ...prev,
                    attachments: [...prev.attachments, { filename: up.originalname, path: up.url }],
                  }));
                }}
              />
            </label>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white">
              Save Announcement
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
