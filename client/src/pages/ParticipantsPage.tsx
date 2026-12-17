import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Upload,
  Download,
  Trash2,
  Edit3,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Camera,
} from 'lucide-react';
import { apiFetch, downloadProtectedFile, uploadFile } from '../lib/api';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { Participant, ParticipantCategory } from '../types';

const TARGET_FIELDS = [
  { key: 'full_name', label: 'Full Name *' },
  { key: 'email', label: 'Email Address *' },
  { key: 'phone', label: 'Phone Number' },
  { key: 'organization', label: 'Organization / Institution' },
  { key: 'designation', label: 'Designation' },
  { key: 'category_name', label: 'Participant Category' },
];

export function ParticipantsPage() {
  const { eventId } = useParams();
  const [searchParams] = useSearchParams();

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [categories, setCategories] = useState<ParticipantCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || 'all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Participant | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Participant | null>(null);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    organization: '',
    designation: '',
    category_id: '',
    avatar_url: '',
    attendance_status: 'Registered' as Participant['attendance_status'],
    customPairs: [] as Array<{ key: string; value: string }>,
  });
  const [formError, setFormError] = useState('');

  // Excel/CSV Import Wizard State
  const [importOpen, setImportOpen] = useState(false);
  const [importStep, setImportStep] = useState<'upload' | 'map' | 'preview'>('upload');
  const [importHeaders, setImportHeaders] = useState<string[]>([]);
  const [columnMap, setColumnMap] = useState<Record<string, string>>({});
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [existingEmails, setExistingEmails] = useState<Set<string>>(new Set());
  const [previewRecords, setPreviewRecords] = useState<any[]>([]);
  const [defaultImportCat, setDefaultImportCat] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importBusy, setImportBusy] = useState(false);
  const [importMessage, setImportMessage] = useState('');

  const loadData = async () => {
    if (!eventId) return;
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        apiFetch<{ participants: Participant[] }>(
          `/api/events/${eventId}/participants?categoryId=${encodeURIComponent(categoryFilter)}&search=${encodeURIComponent(search)}`
        ),
        apiFetch<{ categories: ParticipantCategory[] }>(`/api/events/${eventId}/categories`),
      ]);
      setParticipants(pRes.participants);
      setCategories(cRes.categories);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [eventId, categoryFilter]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.organization.toLowerCase().includes(q) ||
        p.participant_code.toLowerCase().includes(q)
    );
  }, [participants, search]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      full_name: '',
      email: '',
      phone: '',
      organization: '',
      designation: '',
      category_id: categories[0]?.id || '',
      avatar_url: '',
      attendance_status: 'Registered',
      customPairs: [],
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p: Participant) => {
    let custom: Record<string, string> = {};
    try {
      custom = JSON.parse(p.custom_fields_json || '{}');
    } catch {
      custom = {};
    }
    setEditing(p);
    setForm({
      full_name: p.full_name,
      email: p.email,
      phone: p.phone || '',
      organization: p.organization || '',
      designation: p.designation || '',
      category_id: p.category_id || '',
      avatar_url: p.avatar_url || '',
      attendance_status: p.attendance_status,
      customPairs: Object.entries(custom).map(([key, value]) => ({ key, value: String(value) })),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const custom_fields: Record<string, string> = {};
    form.customPairs.forEach((pair) => {
      if (pair.key.trim()) custom_fields[pair.key.trim()] = pair.value;
    });

    try {
      const payload = {
        full_name: form.full_name,
        email: form.email,
        phone: form.phone,
        organization: form.organization,
        designation: form.designation,
        category_id: form.category_id || null,
        avatar_url: form.avatar_url,
        attendance_status: form.attendance_status,
        custom_fields,
      };
      if (editing) {
        await apiFetch(`/api/events/${eventId}/participants/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch(`/api/events/${eventId}/participants`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (e: any) {
      setFormError(e.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/api/events/${eventId}/participants/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleteTarget(null);
    await loadData();
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Delete ${selectedIds.length} selected participant(s)?`)) return;
    await apiFetch(`/api/events/${eventId}/participants/bulk-delete`, {
      method: 'POST',
      body: JSON.stringify({ participantIds: selectedIds }),
    });
    setSelectedIds([]);
    await loadData();
  };

  const handleBulkAssignCategory = async (categoryId: string) => {
    if (!categoryId || selectedIds.length === 0) return;
    await apiFetch(`/api/events/${eventId}/participants/bulk-category`, {
      method: 'POST',
      body: JSON.stringify({ participantIds: selectedIds, categoryId }),
    });
    setSelectedIds([]);
    await loadData();
  };

  // --- EXCEL / CSV IMPORT HANDLERS ---
  const handleExcelUpload = async (file: File) => {
    setImportBusy(true);
    setImportMessage('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<any>(`/api/events/${eventId}/participants/import-preview`, {
        method: 'POST',
        body: fd,
      });
      setImportHeaders(res.headers);
      setColumnMap(res.suggestedMapping);
      setRawRows(res.rows);
      setExistingEmails(new Set(res.existingEmails || []));
      setImportStep('map');
    } catch (e: any) {
      setImportMessage(e.message);
    } finally {
      setImportBusy(false);
    }
  };

  const buildPreviewFromMapping = () => {
    const mapped = rawRows.map((row) => {
      const rec: any = {
        full_name: '',
        email: '',
        phone: '',
        organization: '',
        designation: '',
        category_name: '',
        category_id: defaultImportCat || null,
        custom_fields: {},
      };
      for (const h of importHeaders) {
        const target = columnMap[h];
        const val = row[h] ?? '';
        if (!target || target === 'ignore') continue;
        if (target.startsWith('custom:')) {
          const k = target.slice(7);
          if (val !== '') rec.custom_fields[k] = val;
        } else {
          rec[target] = String(val).trim();
        }
      }
      return rec;
    });
    setPreviewRecords(mapped);
    setImportStep('preview');
  };

  const validatePreviewRow = (rec: any, idx: number, all: any[]) => {
    const email = String(rec.email || '').trim().toLowerCase();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const hasName = String(rec.full_name || '').trim().length > 0;
    const dupInDb = email && existingEmails.has(email);
    const dupInFile =
      email && all.findIndex((other, oIdx) => oIdx < idx && String(other.email || '').trim().toLowerCase() === email) !== -1;

    return {
      validEmail,
      hasName,
      dupInDb,
      dupInFile,
      hasError: !validEmail || !hasName,
      isDuplicate: dupInDb || dupInFile,
    };
  };

  const handleConfirmImport = async () => {
    setImportBusy(true);
    setImportMessage('');
    try {
      const res = await apiFetch<any>(`/api/events/${eventId}/participants/import-confirm`, {
        method: 'POST',
        body: JSON.stringify({
          records: previewRecords,
          defaultCategoryId: defaultImportCat || null,
          skipDuplicates,
        }),
      });
      setImportMessage(`Successfully imported ${res.inserted} participant(s) (${res.skipped} duplicate(s) skipped).`);
      await loadData();
      setTimeout(() => {
        setImportOpen(false);
        setImportStep('upload');
      }, 1200);
    } catch (e: any) {
      setImportMessage(e.message);
    } finally {
      setImportBusy(false);
    }
  };

  const toggleAll = () => {
    if (selectedIds.length === filteredList.length) setSelectedIds([]);
    else setSelectedIds(filteredList.map((p) => p.id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Participants</h1>
          <p className="text-sm text-slate-500">Manage registrations manually or via Excel/CSV import and export.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => {
              setImportOpen(true);
              setImportStep('upload');
              setImportMessage('');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4 text-indigo-600" /> Import Excel / CSV
          </button>
          <button
            onClick={() =>
              downloadProtectedFile(
                `/api/events/${eventId}/participants/export?categoryId=${categoryFilter}`,
                'event-participants.xlsx'
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" /> Export Excel
          </button>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Add Participant
          </button>
        </div>
      </div>

      {/* Filters & Bulk Actions */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white p-4 rounded-2xl border border-slate-200">
        <div className="flex flex-1 flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, code, or organization..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="uncategorized">Uncategorized</option>
          </select>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-1.5">
            <span className="text-xs font-bold text-indigo-800">{selectedIds.length} selected</span>
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) handleBulkAssignCategory(e.target.value);
                e.target.value = '';
              }}
              className="rounded-lg border border-indigo-200 bg-white px-2 py-1 text-xs"
            >
              <option value="">Assign Category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              onClick={handleBulkDelete}
              className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5 w-10">
                  <input
                    type="checkbox"
                    checked={filteredList.length > 0 && selectedIds.length === filteredList.length}
                    onChange={toggleAll}
                    className="rounded border-slate-300"
                  />
                </th>
                <th className="px-4 py-3.5">Participant</th>
                <th className="px-4 py-3.5">Code</th>
                <th className="px-4 py-3.5">Organization & Role</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Attendance</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading participants...
                  </td>
                </tr>
              ) : filteredList.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No participants found. Add manually or import an Excel/CSV sheet.
                  </td>
                </tr>
              ) : (
                filteredList.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                          )
                        }
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {p.avatar_url ? (
                          <img src={p.avatar_url} alt={p.full_name} className="h-9 w-9 rounded-full object-cover" />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs">
                            {p.full_name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900">{p.full_name}</p>
                          <p className="text-xs text-slate-500">{p.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.participant_code}</td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-slate-800">{p.organization || '—'}</p>
                      <p className="text-[11px] text-slate-500">{p.designation || ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      {p.category_name ? (
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                          style={{ backgroundColor: p.category_color || '#4f46e5' }}
                        >
                          {p.category_name}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Uncategorized</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.attendance_status === 'Checked In'
                            ? 'bg-emerald-100 text-emerald-700'
                            : p.attendance_status === 'Absent'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {p.attendance_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(p)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          title="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(p)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Participant Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Participant' : 'Add Participant'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveParticipant} className="space-y-4">
          {formError && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{formError}</div>}
          <div className="flex items-center gap-4">
            {form.avatar_url ? (
              <img src={form.avatar_url} alt="Participant" className="h-14 w-14 rounded-xl object-cover border" />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                <Camera className="h-5 w-5" />
              </div>
            )}
            <label className="cursor-pointer rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              Upload Photo (Optional)
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const up = await uploadFile(f);
                  setForm((prev) => ({ ...prev, avatar_url: up.url }));
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">Uncategorized</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Organization / Institution</label>
              <input
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
              <input
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Custom Fields */}
          <div className="border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700">Additional Custom Fields</span>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({ ...prev, customPairs: [...prev.customPairs, { key: '', value: '' }] }))
                }
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                + Add Custom Field
              </button>
            </div>
            <div className="space-y-2">
              {form.customPairs.map((pair, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    placeholder="Field Name (e.g. T-Shirt Size)"
                    value={pair.key}
                    onChange={(e) => {
                      const next = [...form.customPairs];
                      next[idx].key = e.target.value;
                      setForm({ ...form, customPairs: next });
                    }}
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    placeholder="Value"
                    value={pair.value}
                    onChange={(e) => {
                      const next = [...form.customPairs];
                      next[idx].value = e.target.value;
                      setForm({ ...form, customPairs: next });
                    }}
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, customPairs: form.customPairs.filter((_, i) => i !== idx) })
                    }
                    className="text-rose-500 text-xs px-2"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white">
              {editing ? 'Save Changes' : 'Add Participant'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Excel / CSV Import Wizard Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Excel / CSV Participant Import Wizard"
        subtitle="Upload, map columns, validate emails, resolve duplicates, and edit before importing."
        maxWidth="max-w-5xl"
      >
        <div className="space-y-5">
          {importMessage && (
            <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-sm text-indigo-800">
              {importMessage}
            </div>
          )}

          {importStep === 'upload' && (
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-12 cursor-pointer hover:border-indigo-400 transition">
              <FileSpreadsheet className="h-12 w-12 text-indigo-600 mb-3" />
              <p className="text-sm font-bold text-slate-800">
                {importBusy ? 'Parsing spreadsheet...' : 'Click to upload Excel (.xlsx, .xls) or CSV (.csv)'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Headers will be detected automatically and mapped to participant fields.
              </p>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleExcelUpload(f);
                  e.target.value = '';
                }}
              />
            </label>
          )}

          {importStep === 'map' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <p className="text-sm font-bold text-slate-900">Step 2: Map Columns ({rawRows.length} rows detected)</p>
                  <p className="text-xs text-slate-500">Match spreadsheet columns to Eventra fields or custom fields.</p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-600">Default Category:</label>
                  <select
                    value={defaultImportCat}
                    onChange={(e) => setDefaultImportCat(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Auto from column / Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                {importHeaders.map((header) => (
                  <div key={header} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                    <span className="text-xs font-bold text-slate-800 truncate">{header}</span>
                    <select
                      value={columnMap[header] || 'ignore'}
                      onChange={(e) => setColumnMap({ ...columnMap, [header]: e.target.value })}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value="ignore">Ignore Column</option>
                      {TARGET_FIELDS.map((tf) => (
                        <option key={tf.key} value={tf.key}>
                          {tf.label}
                        </option>
                      ))}
                      <option value={`custom:${header}`}>Custom Field ({header})</option>
                    </select>
                  </div>
                ))}
              </div>

              <div className="flex justify-between pt-3 border-t border-slate-100">
                <button
                  onClick={() => setImportStep('upload')}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium"
                >
                  Back
                </button>
                <button
                  onClick={buildPreviewFromMapping}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Preview & Validate Records
                </button>
              </div>
            </div>
          )}

          {importStep === 'preview' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  Review and edit cells inline before saving. Invalid emails or duplicates are highlighted.
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                  />
                  Automatically skip duplicate emails
                </label>
              </div>

              <div className="max-h-96 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Full Name</th>
                      <th className="p-2.5">Email</th>
                      <th className="p-2.5">Phone</th>
                      <th className="p-2.5">Organization</th>
                      <th className="p-2.5">Category</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRecords.map((rec, idx) => {
                      const v = validatePreviewRow(rec, idx, previewRecords);
                      return (
                        <tr
                          key={idx}
                          className={v.hasError ? 'bg-rose-50/70' : v.isDuplicate ? 'bg-amber-50/70' : ''}
                        >
                          <td className="p-2">
                            {v.hasError ? (
                              <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                                <AlertCircle className="h-3.5 w-3.5" /> Invalid
                              </span>
                            ) : v.isDuplicate ? (
                              <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                                <AlertCircle className="h-3.5 w-3.5" /> Duplicate
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                              </span>
                            )}
                          </td>
                          <td className="p-1.5">
                            <input
                              value={rec.full_name}
                              onChange={(e) => {
                                const next = [...previewRecords];
                                next[idx].full_name = e.target.value;
                                setPreviewRecords(next);
                              }}
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              value={rec.email}
                              onChange={(e) => {
                                const next = [...previewRecords];
                                next[idx].email = e.target.value;
                                setPreviewRecords(next);
                              }}
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              value={rec.phone}
                              onChange={(e) => {
                                const next = [...previewRecords];
                                next[idx].phone = e.target.value;
                                setPreviewRecords(next);
                              }}
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              value={rec.organization}
                              onChange={(e) => {
                                const next = [...previewRecords];
                                next[idx].organization = e.target.value;
                                setPreviewRecords(next);
                              }}
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              value={rec.category_name}
                              onChange={(e) => {
                                const next = [...previewRecords];
                                next[idx].category_name = e.target.value;
                                setPreviewRecords(next);
                              }}
                              placeholder="Auto"
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-between pt-3 border-t border-slate-100">
                <button
                  onClick={() => setImportStep('map')}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium"
                >
                  Back to Mapping
                </button>
                <button
                  onClick={handleConfirmImport}
                  disabled={importBusy}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {importBusy ? 'Importing...' : `Confirm & Import (${previewRecords.length} rows)`}
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Remove Participant?"
        message={`Remove "${deleteTarget?.full_name}" from this event?`}
      />
    </div>
  );
}
