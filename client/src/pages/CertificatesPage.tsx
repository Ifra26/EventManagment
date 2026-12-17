import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { Award, Download, FileArchive, Printer, Save, Upload, ExternalLink, Trash2 } from 'lucide-react';
import { apiFetch, uploadFile } from '../lib/api';
import { downloadCertificatesPdf, downloadCertificatesZip } from '../lib/pdfGenerators';
import type { CertificateRecord, CertificateTemplate, Event, Participant, ParticipantCategory } from '../types';

const CERT_TYPES = [
  'Participation',
  'Appreciation',
  'Winners',
  'Judges',
  'Speakers',
  'Volunteers',
  'Organizing Team',
];

export function CertificatesPage() {
  const { eventId } = useParams();
  const [event, setEvent] = useState<Event | null>(null);
  const [templates, setTemplates] = useState<CertificateTemplate[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [categories, setCategories] = useState<ParticipantCategory[]>([]);
  const [activeTpl, setActiveTpl] = useState<CertificateTemplate | null>(null);

  const [certType, setCertType] = useState('Participation');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);
  const [issuedDate, setIssuedDate] = useState(new Date().toISOString().slice(0, 10));
  const [previewQr, setPreviewQr] = useState('');
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!eventId) return;
    const [eRes, tRes, cRes, pRes, catRes] = await Promise.all([
      apiFetch<{ event: Event }>(`/api/events/${eventId}`),
      apiFetch<{ templates: CertificateTemplate[] }>(`/api/events/${eventId}/certificates/templates`),
      apiFetch<{ certificates: CertificateRecord[] }>(`/api/events/${eventId}/certificates`),
      apiFetch<{ participants: Participant[] }>(`/api/events/${eventId}/participants`),
      apiFetch<{ categories: ParticipantCategory[] }>(`/api/events/${eventId}/categories`),
    ]);
    setEvent(eRes.event);
    setTemplates(tRes.templates);
    setCertificates(cRes.certificates);
    setParticipants(pRes.participants);
    setCategories(catRes.categories);
    if (tRes.templates.length > 0 && !activeTpl) setActiveTpl(tRes.templates[0]);
    if (cRes.certificates.length > 0 && !previewCert) setPreviewCert(cRes.certificates[0]);
  };

  useEffect(() => {
    load();
  }, [eventId]);

  useEffect(() => {
    const code = previewCert?.certificate_code || 'CERT-PREVIEW-001';
    QRCode.toDataURL(`${window.location.origin}/verify/${code}`, { width: 140, margin: 1 }).then(setPreviewQr);
  }, [previewCert]);

  const saveTemplate = async () => {
    if (!activeTpl) return;
    const res = await apiFetch<{ template: CertificateTemplate }>(
      `/api/events/${eventId}/certificates/templates/${activeTpl.id}`,
      { method: 'PUT', body: JSON.stringify(activeTpl) }
    );
    setActiveTpl(res.template);
    setMsg('Certificate design saved.');
    load();
  };

  const handleSignatureUpload = async (file: File) => {
    if (!activeTpl) return;
    const up = await uploadFile(file);
    setActiveTpl({ ...activeTpl, signature_url: up.url });
  };

  const filteredParticipants = participants.filter(
    (p) => categoryFilter === 'all' || p.category_id === categoryFilter
  );

  const handleIssueCertificates = async () => {
    const targetIds =
      selectedParticipantIds.length > 0
        ? selectedParticipantIds
        : filteredParticipants.map((p) => p.id);

    if (targetIds.length === 0) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ certificates: CertificateRecord[] }>(
        `/api/events/${eventId}/certificates/generate`,
        {
          method: 'POST',
          body: JSON.stringify({
            participantIds: targetIds,
            templateId: activeTpl?.id || null,
            certType,
            issuedDate,
          }),
        }
      );
      setMsg(`Issued ${res.certificates.length} ${certType} certificate(s) with verification QR codes!`);
      if (res.certificates[0]) setPreviewCert(res.certificates[0]);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Certificate Generation & Verification</h1>
          <p className="text-sm text-slate-500">
            Design custom certificates, issue individually or in bulk, and verify via QR code or certificate ID.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={previewCert ? `/verify/${previewCert.certificate_code}` : '/verify'}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4 text-emerald-600" /> Verification Portal
          </Link>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" /> Print
          </button>
          {certificates.length > 0 && event && activeTpl && (
            <>
              <button
                onClick={() =>
                  downloadCertificatesZip(certificates, event, activeTpl, `${event.name.replace(/\s+/g, '_')}-certificates.zip`)
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileArchive className="h-4 w-4 text-amber-600" /> Bulk ZIP ({certificates.length})
              </button>
              <button
                onClick={() => downloadCertificatesPdf(certificates, event, activeTpl, 'event-certificates.pdf')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Download className="h-4 w-4" /> Bulk PDF ({certificates.length})
              </button>
            </>
          )}
        </div>
      </div>

      {msg && <div className="no-print rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-700">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Designer & Issue Controls */}
        <div className="no-print lg:col-span-5 space-y-5">
          {activeTpl && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900">Certificate Template Designer</h3>
                <button
                  onClick={saveTemplate}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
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

              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'classic_gold', label: 'Classic Gold' },
                  { id: 'modern_minimal', label: 'Modern Minimal' },
                  { id: 'academic_crest', label: 'Academic Crest' },
                  { id: 'tech_dark', label: 'Tech Dark' },
                ].map((lay) => (
                  <button
                    key={lay.id}
                    type="button"
                    onClick={() => setActiveTpl({ ...activeTpl, layout: lay.id as any })}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      activeTpl.layout === lay.id
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {lay.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Certificate Title</label>
                <input
                  value={activeTpl.title_text}
                  onChange={(e) => setActiveTpl({ ...activeTpl, title_text: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Subtitle</label>
                <input
                  value={activeTpl.subtitle_text}
                  onChange={(e) => setActiveTpl({ ...activeTpl, subtitle_text: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Body Text (supports {'{event_name}'}, {'{event_date}'}, {'{event_venue}'})
                </label>
                <textarea
                  rows={2}
                  value={activeTpl.body_template}
                  onChange={(e) => setActiveTpl({ ...activeTpl, body_template: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Signatory Name</label>
                  <input
                    value={activeTpl.signatory_name}
                    onChange={(e) => setActiveTpl({ ...activeTpl, signatory_name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Signatory Title</label>
                  <input
                    value={activeTpl.signatory_title}
                    onChange={(e) => setActiveTpl({ ...activeTpl, signatory_title: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={activeTpl.primary_color}
                    onChange={(e) => setActiveTpl({ ...activeTpl, primary_color: e.target.value })}
                    className="h-8 w-10 rounded border"
                  />
                  <input
                    type="color"
                    value={activeTpl.accent_color}
                    onChange={(e) => setActiveTpl({ ...activeTpl, accent_color: e.target.value })}
                    className="h-8 w-10 rounded border"
                  />
                </div>
                <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  {activeTpl.signature_url ? 'Change Signature' : 'Upload Signature'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSignatureUpload(f);
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* Issue Certificates Box */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="font-bold text-slate-900">Issue New Certificates</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Certificate Type</label>
                <select
                  value={certType}
                  onChange={(e) => {
                    setCertType(e.target.value);
                    if (activeTpl) {
                      setActiveTpl({ ...activeTpl, title_text: `Certificate of ${e.target.value}` });
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
                >
                  {CERT_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Issue Date</label>
                <input
                  type="date"
                  value={issuedDate}
                  onChange={(e) => setIssuedDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setSelectedParticipantIds([]);
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold"
            >
              <option value="all">Filter by Category: All ({participants.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.participant_count || 0})
                </option>
              ))}
            </select>

            <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
              {filteredParticipants.map((p) => (
                <label key={p.id} className="flex items-center gap-2 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={selectedParticipantIds.includes(p.id)}
                    onChange={(e) =>
                      setSelectedParticipantIds((prev) =>
                        e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                      )
                    }
                  />
                  <span className="font-medium text-slate-800 truncate flex-1">{p.full_name}</span>
                  <span className="text-slate-400">{p.category_name || 'Participant'}</span>
                </label>
              ))}
            </div>

            <button
              disabled={busy || filteredParticipants.length === 0}
              onClick={handleIssueCertificates}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Award className="h-4 w-4" />
              {busy
                ? 'Issuing...'
                : `Issue ${selectedParticipantIds.length || filteredParticipants.length} Certificate(s)`}
            </button>
          </div>
        </div>

        {/* Live Certificate Preview + Issued List */}
        <div className="lg:col-span-7 space-y-6">
          {activeTpl && event && (
            <div
              className="rounded-2xl p-6 sm:p-10 shadow-xl border relative overflow-hidden"
              style={{
                backgroundColor: activeTpl.layout === 'tech_dark' ? '#0f172a' : '#ffffff',
                color: activeTpl.layout === 'tech_dark' ? '#f8fafc' : '#0f172a',
                borderColor: activeTpl.accent_color,
                borderWidth: activeTpl.layout === 'classic_gold' || activeTpl.layout === 'academic_crest' ? '6px' : '1px',
              }}
            >
              <div
                className="text-center space-y-3 p-4 sm:p-6"
                style={{
                  border:
                    activeTpl.layout === 'classic_gold' || activeTpl.layout === 'academic_crest'
                      ? `1px solid ${activeTpl.primary_color}`
                      : 'none',
                }}
              >
                {event.logo_url && (
                  <img src={event.logo_url} alt={event.name} className="h-12 mx-auto object-contain" />
                )}
                <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-70">{event.name}</p>
                <h2
                  className="text-2xl sm:text-4xl font-serif font-bold"
                  style={{ color: activeTpl.layout === 'tech_dark' ? '#ffffff' : activeTpl.primary_color }}
                >
                  {activeTpl.title_text}
                </h2>
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: activeTpl.accent_color }}>
                  {activeTpl.subtitle_text}
                </p>
                <div className="py-2">
                  <p className="text-2xl sm:text-3xl font-serif italic font-bold border-b-2 inline-block px-8 pb-1" style={{ borderColor: activeTpl.accent_color }}>
                    {previewCert?.recipient_name || participants[0]?.full_name || 'Recipient Name'}
                  </p>
                </div>
                <p className="text-sm opacity-85 max-w-xl mx-auto">
                  {activeTpl.body_template
                    .replace(/\{event_name\}/gi, event.name)
                    .replace(/\{event_date\}/gi, event.start_date)
                    .replace(/\{event_venue\}/gi, event.venue)}
                </p>

                <div className="pt-6 grid grid-cols-3 items-end gap-4 text-xs">
                  <div className="text-center">
                    <p className="font-bold border-b border-slate-300 pb-1">
                      {previewCert?.issued_date || issuedDate}
                    </p>
                    <p className="text-[11px] opacity-65 mt-1">Date of Issue</p>
                  </div>
                  <div className="flex flex-col items-center">
                    {previewQr && <img src={previewQr} alt="Verify QR" className="h-16 w-16 bg-white p-1 rounded" />}
                    <span className="font-mono text-[10px] mt-1 opacity-75">
                      {previewCert?.certificate_code || 'CERT-PREVIEW'}
                    </span>
                  </div>
                  <div className="text-center">
                    {activeTpl.signature_url && (
                      <img src={activeTpl.signature_url} alt="Signature" className="h-10 mx-auto object-contain mb-1" />
                    )}
                    <p className="font-bold border-b border-slate-300 pb-1">
                      {activeTpl.signatory_name || event.organizer_name}
                    </p>
                    <p className="text-[11px] opacity-65 mt-1">{activeTpl.signatory_title}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Issued Certificates Table */}
          <div className="no-print rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Issued Certificates ({certificates.length})</h3>
            </div>
            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Recipient</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Verification ID</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {certificates.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                        No certificates issued yet. Select participants on the left and click Issue.
                      </td>
                    </tr>
                  ) : (
                    certificates.map((c) => (
                      <tr
                        key={c.id}
                        onClick={() => setPreviewCert(c)}
                        className={`cursor-pointer hover:bg-slate-50 ${
                          previewCert?.id === c.id ? 'bg-indigo-50/40' : ''
                        }`}
                      >
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{c.recipient_name}</td>
                        <td className="px-4 py-2.5">{c.cert_type}</td>
                        <td className="px-4 py-2.5 font-mono text-indigo-700">{c.certificate_code}</td>
                        <td className="px-4 py-2.5 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                          {event && activeTpl && (
                            <button
                              onClick={() =>
                                downloadCertificatesPdf([c], event, activeTpl, `${c.certificate_code}.pdf`)
                              }
                              className="text-indigo-600 font-semibold hover:underline"
                            >
                              PDF
                            </button>
                          )}
                          <Link
                            to={`/verify/${c.certificate_code}`}
                            target="_blank"
                            className="text-emerald-600 font-semibold hover:underline"
                          >
                            Verify
                          </Link>
                          <button
                            onClick={async () => {
                              await apiFetch(`/api/events/${eventId}/certificates/${c.id}`, { method: 'DELETE' });
                              load();
                            }}
                            className="text-rose-500 hover:text-rose-700 inline-flex align-middle"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
