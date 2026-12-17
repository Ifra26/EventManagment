import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Edit3, Trash2, Users, Download, Tags } from 'lucide-react';
import { apiFetch, downloadProtectedFile } from '../lib/api';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { ParticipantCategory } from '../types';

const COLOR_SWATCHES = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#ef4444', '#14b8a6'];

export function CategoriesPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [categories, setCategories] = useState<ParticipantCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ParticipantCategory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ParticipantCategory | null>(null);
  const [form, setForm] = useState({ name: '', description: '', color: '#4f46e5', badge_label: '' });
  const [error, setError] = useState('');

  const load = async () => {
    if (!eventId) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ categories: ParticipantCategory[] }>(`/api/events/${eventId}/categories`);
      setCategories(res.categories);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [eventId]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', color: '#4f46e5', badge_label: '' });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (cat: ParticipantCategory) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      description: cat.description || '',
      color: cat.color || '#4f46e5',
      badge_label: cat.badge_label || cat.name.toUpperCase(),
    });
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await apiFetch(`/api/events/${eventId}/categories/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiFetch(`/api/events/${eventId}/categories`, {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      await load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/api/events/${eventId}/categories/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleteTarget(null);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Participant Categories</h1>
          <p className="text-sm text-slate-500">
            Create dynamic roles for this event (e.g., Speakers, Judges, Sponsors, VIPs, Volunteers, Guests).
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            onClick={() =>
              downloadProtectedFile(
                `/api/events/${eventId}/participants/export?mode=category_sheets`,
                'participants-by-category.xlsx'
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" /> Export All Categories (.xlsx)
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Add Category
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading categories...</div>
      ) : categories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Tags className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-700">No participant categories yet</h3>
          <p className="text-sm text-slate-500 mt-1">
            Add custom categories tailored to your event so you can organize badges, emails, and reports.
          </p>
          <button
            onClick={openCreate}
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Create First Category
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <div key={cat.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="h-10 w-10 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
                    style={{ backgroundColor: cat.color }}
                  >
                    {cat.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">{cat.name}</h3>
                    <span
                      className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold text-white mt-0.5"
                      style={{ backgroundColor: cat.color }}
                    >
                      {cat.badge_label || cat.name.toUpperCase()}
                    </span>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEdit(cat)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    title="Edit Category"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(cat)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete Category"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-500 flex-1">
                {cat.description || 'No description added for this participant category.'}
              </p>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  {cat.participant_count || 0} participants ({cat.checked_in_count || 0} checked in)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      downloadProtectedFile(
                        `/api/events/${eventId}/participants/export?categoryId=${cat.id}`,
                        `${cat.name.toLowerCase().replace(/\s+/g, '-')}-participants.xlsx`
                      )
                    }
                    className="text-slate-500 hover:text-indigo-600 font-medium"
                    title="Export Category Excel"
                  >
                    Export
                  </button>
                  <button
                    onClick={() => navigate(`/events/${eventId}/participants?category=${cat.id}`)}
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    <Users className="h-3.5 w-3.5" /> View
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'Add Participant Category'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Chief Guest, Speaker, Judge, Student"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Badge Label</label>
            <input
              value={form.badge_label}
              onChange={(e) => setForm({ ...form, badge_label: e.target.value })}
              placeholder="Defaults to UPPERCASE name on ID cards"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Badge Color</label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, color: c })}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    form.color === c ? 'border-slate-900 scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                className="h-7 w-10 rounded cursor-pointer"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
              {editing ? 'Update Category' : 'Create Category'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Category?"
        message={`Delete "${deleteTarget?.name}"? Participants assigned to this category will become Uncategorized (they will not be deleted).`}
      />
    </div>
  );
}
