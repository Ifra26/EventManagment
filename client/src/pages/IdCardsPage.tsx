import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { Download, FileArchive, Printer, Save, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { downloadIdCardsPdf, downloadIdCardsZip } from '../lib/pdfGenerators';
import type { Event, IdCardTemplate, Participant, ParticipantCategory } from '../types';

export function IdCardsPage() {
  const { eventId } = useParams();
  const [event, setEvent] = useState<Event | null>(null);
  const [templates, setTemplates] = useState<IdCardTemplate[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [categories, setCategories] = useState<ParticipantCategory[]>([]);
  const [activeTpl, setActiveTpl] = useState<IdCardTemplate | null>(null);

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewParticipant, setPreviewParticipant] = useState<Participant | null>(null);
  const [previewQr, setPreviewQr] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = async () => {
    if (!eventId) return;
    const [eRes, tRes, pRes, cRes] = await Promise.all([
      apiFetch<{ event: Event }>(`/api/events/${eventId}`),
      apiFetch<{ templates: IdCardTemplate[] }>(`/api/events/${eventId}/id-cards/templates`),
      apiFetch<{ participants: Participant[] }>(`/api/events/${eventId}/participants`),
      apiFetch<{ categories: ParticipantCategory[] }>(`/api/events/${eventId}/categories`),
    ]);
    setEvent(eRes.event);
    setTemplates(tRes.templates);
    setParticipants(pRes.participants);
    setCategories(cRes.categories);
    if (tRes.templates.length > 0 && !activeTpl) setActiveTpl(tRes.templates[0]);
    if (pRes.participants.length > 0 && !previewParticipant) setPreviewParticipant(pRes.participants[0]);
  };

  useEffect(() => {
    load();
  }, [eventId]);

  useEffect(() => {
    if (!previewParticipant) {
      setPreviewQr('');
      return;
    }
    QRCode.toDataURL(
      JSON.stringify({ qr_token: previewParticipant.qr_token, participant_code: previewParticipant.participant_code }),
      { width: 160, margin: 1 }
    ).then(setPreviewQr);
  }, [previewParticipant]);

  const filteredParticipants = participants.filter(
    (p) => categoryFilter === 'all' || p.category_id === categoryFilter
  );

  const targetParticipants =
    selectedIds.length > 0
      ? filteredParticipants.filter((p) => selectedIds.includes(p.id))
      : filteredParticipants;

  const saveTemplate = async () => {
    if (!activeTpl) return;
    const res = await apiFetch<{ template: IdCardTemplate }>(
      `/api/events/${eventId}/id-cards/templates/${activeTpl.id}`,
      { method: 'PUT', body: JSON.stringify(activeTpl) }
    );
    setActiveTpl(res.template);
    setMsg('ID card design saved!');
    load();
  };

  const recordGeneration = async (list: Participant[]) => {
    if (list.length === 0) return;
    await apiFetch(`/api/events/${eventId}/id-cards/generate`, {
      method: 'POST',
      body: JSON.stringify({
        participantIds: list.map((p) => p.id),
        templateId: activeTpl?.id || null,
      }),
    });
  };

  const handleDownloadPdf = async (list: Participant[], filename: string) => {
    if (!event || !activeTpl || list.length === 0) return;
    setBusy(true);
    try {
      await recordGeneration(list);
      await downloadIdCardsPdf(list, event, activeTpl, filename);
      setMsg(`Downloaded PDF for ${list.length} ID card(s).`);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadZip = async (list: Participant[]) => {
    if (!event || !activeTpl || list.length === 0) return;
    setBusy(true);
    try {
      await recordGeneration(list);
      await downloadIdCardsZip(list, event, activeTpl, `${event.name.replace(/\s+/g, '_')}-id-cards.zip`);
      setMsg(`Downloaded ZIP archive of ${list.length} individual ID card PDFs.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">ID Card Generation Studio</h1>
          <p className="text-sm text-slate-500">Customize layouts, preview QR badges, and export individual or bulk passes.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> Print Preview
          </button>
          <button
            disabled={busy || targetParticipants.length === 0}
            onClick={() => handleDownloadZip(targetParticipants)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileArchive className="h-4 w-4 text-amber-600" /> Download ZIP ({targetParticipants.length})
          </button>
          <button
            disabled={busy || targetParticipants.length === 0}
            onClick={() => handleDownloadPdf(targetParticipants, 'event-id-cards.pdf')}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> Export PDF ({targetParticipants.length})
          </button>
        </div>
      </div>

      {msg && <div className="no-print rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-700">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Designer Controls */}
        {activeTpl && (
          <div className="no-print lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Card Design & Layout</h3>
              <button
                onClick={saveTemplate}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Save className="h-3.5 w-3.5" /> Save Design
              </button>
            </div>

            {templates.length > 1 && (
              <select
                value={activeTpl.id}
                onChange={(e) => {
                  const found = templates.find((t) => t.id === e.target.value);
                  if (found) setActiveTpl(found);
                }}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Template Layout</label>
              <div className="grid grid-cols-2 gap-2">
                {(['modern', 'classic', 'badge', 'minimal'] as const).map((lay) => (
                  <button
                    key={lay}
                    type="button"
                    onClick={() => setActiveTpl({ ...activeTpl, layout: lay })}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize ${
                      activeTpl.layout === lay
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {lay}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Primary Color</label>
                <input
                  type="color"
                  value={activeTpl.primary_color}
                  onChange={(e) => setActiveTpl({ ...activeTpl, primary_color: e.target.value })}
                  className="h-9 w-full rounded border border-slate-200 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Secondary Color</label>
                <input
                  type="color"
                  value={activeTpl.secondary_color}
                  onChange={(e) => setActiveTpl({ ...activeTpl, secondary_color: e.target.value })}
                  className="h-9 w-full rounded border border-slate-200 cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
              {[
                ['show_photo', 'Show Participant Photo / Avatar'],
                ['show_designation', 'Show Designation'],
                ['show_org', 'Show Organization'],
                ['show_category', 'Show Category Pill'],
                ['show_qr', 'Show Verification QR Code'],
              ].map(([field, label]) => (
                <label key={field} className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-700">{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean((activeTpl as any)[field])}
                    onChange={(e) => setActiveTpl({ ...activeTpl, [field]: e.target.checked ? 1 : 0 })}
                  />
                </label>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Footer Note</label>
              <input
                value={activeTpl.custom_footer}
                onChange={(e) => setActiveTpl({ ...activeTpl, custom_footer: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
          </div>
        )}

        {/* Live Card Preview */}
        <div className="lg:col-span-4 flex flex-col items-center justify-start">
          <p className="no-print text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Live Badge Preview</p>
          {previewParticipant && activeTpl && event ? (
            <div className="w-[300px] min-h-[450px] rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden flex flex-col justify-between">
              {/* Header */}
              <div
                className="px-5 py-4 text-center"
                style={{
                  backgroundColor: activeTpl.layout === 'minimal' ? '#ffffff' : activeTpl.primary_color,
                  color: activeTpl.layout === 'minimal' ? '#0f172a' : '#ffffff',
                  borderBottom: activeTpl.layout === 'minimal' ? `4px solid ${activeTpl.primary_color}` : 'none',
                }}
              >
                <div className="flex items-center justify-center gap-2">
                  {event.logo_url && (
                    <img src={event.logo_url} alt="Logo" className="h-8 w-8 rounded bg-white p-0.5 object-contain" />
                  )}
                  <p className="text-xs font-extrabold uppercase tracking-wide leading-tight">{event.name}</p>
                </div>
                <p className="text-[10px] opacity-85 mt-1">
                  {event.start_date} • {event.venue}
                </p>
              </div>

              {/* Body */}
              <div className="p-5 flex-1 flex flex-col items-center text-center justify-center space-y-2.5">
                {Boolean(activeTpl.show_photo) && (
                  previewParticipant.avatar_url ? (
                    <img
                      src={previewParticipant.avatar_url}
                      alt={previewParticipant.full_name}
                      className="h-20 w-20 rounded-full object-cover border-2"
                      style={{ borderColor: activeTpl.primary_color }}
                    />
                  ) : (
                    <div
                      className="h-20 w-20 rounded-full flex items-center justify-center text-xl font-extrabold bg-slate-100 border-2"
                      style={{ borderColor: activeTpl.primary_color, color: activeTpl.primary_color }}
                    >
                      {previewParticipant.full_name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                  )
                )}

                <div>
                  <h4 className="text-lg font-extrabold text-slate-900 leading-tight">{previewParticipant.full_name}</h4>
                  {Boolean(activeTpl.show_designation) && previewParticipant.designation && (
                    <p className="text-xs text-slate-500 mt-0.5">{previewParticipant.designation}</p>
                  )}
                  {Boolean(activeTpl.show_org) && previewParticipant.organization && (
                    <p className="text-xs font-semibold text-slate-700 mt-0.5">{previewParticipant.organization}</p>
                  )}
                </div>

                {Boolean(activeTpl.show_category) && (
                  <span
                    className="rounded-full px-3.5 py-1 text-[11px] font-bold text-white tracking-wider"
                    style={{ backgroundColor: previewParticipant.category_color || activeTpl.primary_color }}
                  >
                    {(previewParticipant.category_name || 'PARTICIPANT').toUpperCase()}
                  </span>
                )}

                {Boolean(activeTpl.show_qr) && previewQr && (
                  <div className="pt-2 flex flex-col items-center">
                    <img src={previewQr} alt="QR" className="h-24 w-24" />
                    <span className="text-[11px] font-mono font-bold text-slate-600 mt-1">
                      {previewParticipant.participant_code}
                    </span>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div
                className="px-4 py-2 text-center text-[10px] font-medium text-white"
                style={{ backgroundColor: activeTpl.primary_color }}
              >
                {activeTpl.custom_footer}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-400">
              Add participants to preview ID cards.
            </div>
          )}

          {previewParticipant && (
            <button
              onClick={() =>
                handleDownloadPdf(
                  [previewParticipant],
                  `${previewParticipant.participant_code}-id-card.pdf`
                )
              }
              className="no-print mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Download This Card PDF
            </button>
          )}
        </div>

        {/* Participant Selector */}
        <div className="no-print lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">Select Participants</h3>
            <span className="text-xs text-slate-500">{selectedIds.length || filteredParticipants.length} targeted</span>
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setSelectedIds([]);
            }}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
          >
            <option value="all">All Categories ({participants.length})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.participant_count || 0})
              </option>
            ))}
          </select>

          <div className="flex justify-between text-xs">
            <button
              onClick={() => setSelectedIds(filteredParticipants.map((p) => p.id))}
              className="font-semibold text-indigo-600 hover:underline"
            >
              Select All
            </button>
            <button onClick={() => setSelectedIds([])} className="text-slate-500 hover:underline">
              Clear Selection (Use All Filtered)
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {filteredParticipants.map((p) => (
              <div
                key={p.id}
                className={`flex items-center gap-2.5 px-3 py-2.5 cursor-pointer hover:bg-slate-50 ${
                  previewParticipant?.id === p.id ? 'bg-indigo-50/50' : ''
                }`}
                onClick={() => setPreviewParticipant(p)}
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(p.id)}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    setSelectedIds((prev) =>
                      e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                    )
                  }
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 truncate">{p.full_name}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {p.category_name || 'Uncategorized'} • {p.participant_code}
                  </p>
                </div>
                <Sparkles className="h-3.5 w-3.5 text-slate-300" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
