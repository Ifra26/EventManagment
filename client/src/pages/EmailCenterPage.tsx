import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Mail,
  Send,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Clock,
  RefreshCw,
  Paperclip,
  Upload,
  Eye,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch, uploadFile } from '../lib/api';
import { RichTextEditor } from '../components/RichTextEditor';
import { Modal } from '../components/Modal';
import type { EmailLog, EmailTemplate, Participant, ParticipantCategory } from '../types';

export function EmailCenterPage() {
  const { eventId } = useParams();
  const [tab, setTab] = useState<'compose' | 'history'>('compose');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'Draft' | 'Sent' | 'Failed'>('all');

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [categories, setCategories] = useState<ParticipantCategory[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>([]);

  // Composer State
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [cc, setCc] = useState('');
  const [bcc, setBcc] = useState('');
  const [attachments, setAttachments] = useState<Array<{ filename: string; path: string }>>([]);

  // Recipient Selection State
  const [targetMode, setTargetMode] = useState<'selected' | 'category' | 'all' | 'custom_list'>('selected');
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<string[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [excelRecipients, setExcelRecipients] = useState<any[]>([]);

  // Generated Drafts Review Modal/Drawer
  const [reviewDrafts, setReviewDrafts] = useState<EmailLog[]>([]);
  const [activeDraft, setActiveDraft] = useState<EmailLog | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    if (!eventId) return;
    const [tRes, pRes, cRes, eRes] = await Promise.all([
      apiFetch<{ templates: EmailTemplate[] }>(`/api/email-templates?eventId=${eventId}`),
      apiFetch<{ participants: Participant[] }>(`/api/events/${eventId}/participants`),
      apiFetch<{ categories: ParticipantCategory[] }>(`/api/events/${eventId}/categories`),
      apiFetch<{ emails: EmailLog[] }>(`/api/events/${eventId}/emails`),
    ]);
    setTemplates(tRes.templates);
    setParticipants(pRes.participants);
    setCategories(cRes.categories);
    setEmailLogs(eRes.emails);
    if (!selectedTemplateId && tRes.templates.length > 0) {
      applyTemplate(tRes.templates[0]);
    }
  };

  useEffect(() => {
    loadAll();
  }, [eventId]);

  const applyTemplate = (tpl: EmailTemplate) => {
    setSelectedTemplateId(tpl.id);
    setSubject(tpl.subject);
    setBodyHtml(tpl.body_html);
  };

  const handleAttachmentUpload = async (file: File) => {
    try {
      const res = await uploadFile(file);
      setAttachments((prev) => [...prev, { filename: res.originalname, path: res.url }]);
    } catch (e: any) {
      setErrorMsg(e.message);
    }
  };

  const handleExcelRecipientsUpload = async (file: File) => {
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ recipients: any[]; totalRows: number }>(
        `/api/events/${eventId}/emails/parse-recipients`,
        { method: 'POST', body: fd }
      );
      setExcelRecipients(res.recipients);
      setStatusMsg(`Loaded ${res.recipients.length} valid recipient(s) from Excel.`);
    } catch (e: any) {
      setErrorMsg(e.message);
    }
  };

  // Step 1: Generate Personalized Drafts (Never auto-sends!)
  const handleGenerateDrafts = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      const res = await apiFetch<{ drafts: EmailLog[]; message: string }>(
        `/api/events/${eventId}/emails/generate`,
        {
          method: 'POST',
          body: JSON.stringify({
            templateId: selectedTemplateId || null,
            subjectTemplate: subject,
            bodyTemplate: bodyHtml,
            targetMode,
            participantIds: selectedParticipantIds,
            categoryId: selectedCategoryId,
            customRecipients: excelRecipients,
            cc,
            bcc,
            attachments,
          }),
        }
      );
      setReviewDrafts(res.drafts);
      setActiveDraft(res.drafts[0] || null);
      setStatusMsg(res.message);
      await loadAll();
    } catch (e: any) {
      setErrorMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraftEdits = async (draft: EmailLog) => {
    const res = await apiFetch<{ email: EmailLog }>(`/api/events/${eventId}/emails/${draft.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        subject: draft.subject,
        body_html: draft.body_html,
        recipient_email: draft.recipient_email,
        cc: draft.cc,
        bcc: draft.bcc,
      }),
    });
    setReviewDrafts((prev) => prev.map((d) => (d.id === draft.id ? res.email : d)));
    setActiveDraft(res.email);
    await loadAll();
  };

  const handleSendSingleApproved = async (draftId: string) => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ email: EmailLog; previewUrl?: string }>(
        `/api/events/${eventId}/emails/${draftId}/send`,
        { method: 'POST' }
      );
      setReviewDrafts((prev) => prev.map((d) => (d.id === draftId ? res.email : d)));
      if (activeDraft?.id === draftId) setActiveDraft(res.email);
      setStatusMsg(
        res.previewUrl
          ? `Email sent! Preview link ready in Email History.`
          : `Email sent to ${res.email.recipient_email}`
      );
      await loadAll();
    } catch (e: any) {
      setErrorMsg(e.message);
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleSendAllReviewedBatch = async (ids: string[]) => {
    if (ids.length === 0) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await apiFetch<{ sentCount: number; failedCount: number }>(
        `/api/events/${eventId}/emails/send-batch`,
        {
          method: 'POST',
          body: JSON.stringify({ emailIds: ids }),
        }
      );
      setStatusMsg(`Batch complete: ${res.sentCount} sent individually (privacy-protected), ${res.failedCount} failed.`);
      setReviewDrafts([]);
      setTab('history');
      await loadAll();
    } catch (e: any) {
      setErrorMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRetry = async (id: string) => {
    setBusy(true);
    setErrorMsg('');
    try {
      await apiFetch(`/api/events/${eventId}/emails/${id}/retry`, { method: 'POST' });
      setStatusMsg('Email retried and sent successfully.');
      await loadAll();
    } catch (e: any) {
      setErrorMsg(e.message);
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const filteredHistory = emailLogs.filter((l) => historyFilter === 'all' || l.status === historyFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Email Generation & Invitation Center</h1>
          <p className="text-sm text-slate-500">
            Generate personalized drafts with dynamic placeholders, review every email, and dispatch securely.
          </p>
        </div>
        <div className="flex rounded-xl bg-slate-200/70 p-1">
          <button
            onClick={() => setTab('compose')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'compose' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Compose & Generate
          </button>
          <button
            onClick={() => setTab('history')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              tab === 'history' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Email History ({emailLogs.length})
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      {tab === 'compose' ? (
        <form onSubmit={handleGenerateDrafts} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Template + Composer */}
          <div className="lg:col-span-2 space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-indigo-600" />
                  <h3 className="font-bold text-slate-900">Email Template & Composer</h3>
                </div>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => {
                    const tpl = templates.find((t) => t.id === e.target.value);
                    if (tpl) applyTemplate(tpl);
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold bg-slate-50"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Line *</label>
                <input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium"
                  placeholder="Invitation: {event_name}"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">CC (Optional)</label>
                  <input
                    value={cc}
                    onChange={(e) => setCc(e.target.value)}
                    placeholder="co-organizer@org.com"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">BCC (Optional)</label>
                  <input
                    value={bcc}
                    onChange={(e) => setBcc(e.target.value)}
                    placeholder="archive@org.com"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Body (Rich Text + Placeholders)</label>
                <RichTextEditor value={bodyHtml} onChange={setBodyHtml} />
              </div>

              {/* Attachments */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    <Paperclip className="h-3.5 w-3.5" /> Attach File
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleAttachmentUpload(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {attachments.map((att, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs">
                      {att.filename}
                      <button
                        type="button"
                        onClick={() => setAttachments(attachments.filter((_, idx) => idx !== i))}
                        className="text-rose-600 font-bold"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Target Audience & Generate Drafts CTA */}
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h3 className="font-bold text-slate-900">Select Recipients</h3>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'selected', label: 'Pick Participants' },
                  { id: 'category', label: 'Entire Category' },
                  { id: 'all', label: 'All Participants' },
                  { id: 'custom_list', label: 'Upload Excel' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTargetMode(opt.id as any)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      targetMode === opt.id
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {targetMode === 'selected' && (
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {participants.map((p) => (
                    <label key={p.id} className="flex items-center gap-2.5 px-3 py-2 hover:bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedParticipantIds.includes(p.id)}
                        onChange={(e) =>
                          setSelectedParticipantIds((prev) =>
                            e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                          )
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-800 truncate">{p.full_name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{p.email}</p>
                      </div>
                      {p.category_name && (
                        <span className="text-[10px] font-bold text-slate-500">{p.category_name}</span>
                      )}
                    </label>
                  ))}
                </div>
              )}

              {targetMode === 'category' && (
                <select
                  value={selectedCategoryId}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                >
                  <option value="">Choose a participant category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.participant_count || 0})
                    </option>
                  ))}
                </select>
              )}

              {targetMode === 'all' && (
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  Targets all <strong>{participants.length}</strong> registered participants in this event.
                </div>
              )}

              {targetMode === 'custom_list' && (
                <div className="space-y-2">
                  <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-4 cursor-pointer text-xs font-semibold text-slate-600 hover:bg-slate-50">
                    <Upload className="h-4 w-4" /> Upload Excel/CSV Recipients
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleExcelRecipientsUpload(f);
                      }}
                    />
                  </label>
                  {excelRecipients.length > 0 && (
                    <p className="text-xs font-semibold text-emerald-700">
                      {excelRecipients.length} recipients loaded from spreadsheet.
                    </p>
                  )}
                </div>
              )}

              <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-3 flex gap-2.5 text-xs text-indigo-800">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Privacy & Review Guard: Emails are generated as personalized drafts first. You review & approve before individual sending — recipients never see each other's addresses.
                </span>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition"
              >
                <Sparkles className="h-4 w-4" />
                {busy ? 'Generating Drafts...' : 'Generate Personalized Drafts'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        /* Email History Section */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5">
              {(['all', 'Draft', 'Sent', 'Failed'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setHistoryFilter(st)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    historyFilter === st
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {st === 'all' ? 'All' : st} ({emailLogs.filter((l) => st === 'all' || l.status === st).length})
                </button>
              ))}
            </div>
            {emailLogs.some((l) => l.status === 'Draft') && (
              <button
                onClick={() => {
                  const drafts = emailLogs.filter((l) => l.status === 'Draft');
                  setReviewDrafts(drafts);
                  setActiveDraft(drafts[0] || null);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Eye className="h-3.5 w-3.5" /> Review & Send Pending Drafts
              </button>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                        No emails in this view.
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900 text-xs">{log.recipient_name || 'Recipient'}</p>
                          <p className="text-xs text-slate-500">{log.recipient_email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-xs font-medium text-slate-800 max-w-md truncate">{log.subject}</p>
                          {log.error_message && <p className="text-[11px] text-rose-600 mt-0.5">{log.error_message}</p>}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              log.status === 'Sent'
                                ? 'bg-emerald-100 text-emerald-700'
                                : log.status === 'Failed'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {log.status === 'Sent' ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : log.status === 'Failed' ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <Clock className="h-3 w-3" />
                            )}
                            {log.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {new Date(log.sent_at || log.created_at).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {log.preview_url && (
                              <a
                                href={log.preview_url}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                              >
                                SMTP Preview
                              </a>
                            )}
                            <button
                              onClick={() => {
                                setReviewDrafts([log]);
                                setActiveDraft(log);
                              }}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                              title="Inspect / Edit"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {log.status === 'Failed' && (
                              <button
                                onClick={() => handleRetry(log.id)}
                                className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-200 inline-flex items-center gap-1"
                              >
                                <RefreshCw className="h-3 w-3" /> Retry
                              </button>
                            )}
                            <button
                              onClick={async () => {
                                await apiFetch(`/api/events/${eventId}/emails/${log.id}`, { method: 'DELETE' });
                                loadAll();
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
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
        </div>
      )}

      {/* Review & Approve Generated Drafts Modal */}
      <Modal
        open={reviewDrafts.length > 0}
        onClose={() => setReviewDrafts([])}
        title={`Review Personalized Emails (${reviewDrafts.length})`}
        subtitle="Inspect, edit if needed, and approve sending. Bulk sends dispatch each email individually."
        maxWidth="max-w-5xl"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 min-h-[420px]">
          <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[450px] divide-y divide-slate-100">
            {reviewDrafts.map((d) => (
              <button
                key={d.id}
                onClick={() => setActiveDraft(d)}
                className={`w-full text-left p-3 transition ${
                  activeDraft?.id === d.id ? 'bg-indigo-50 border-l-4 border-l-indigo-600' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 truncate">{d.recipient_name || d.recipient_email}</span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      d.status === 'Sent'
                        ? 'bg-emerald-100 text-emerald-700'
                        : d.status === 'Failed'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">{d.recipient_email}</p>
              </button>
            ))}
          </div>

          <div className="md:col-span-2 flex flex-col justify-between space-y-4">
            {activeDraft && (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      <strong>To:</strong> {activeDraft.recipient_email}
                    </span>
                    {activeDraft.preview_url && (
                      <a href={activeDraft.preview_url} target="_blank" rel="noreferrer" className="text-indigo-600 font-semibold">
                        View Sent Email
                      </a>
                    )}
                  </div>
                  <input
                    value={activeDraft.subject}
                    onChange={(e) => setActiveDraft({ ...activeDraft, subject: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                  />
                  <RichTextEditor
                    value={activeDraft.body_html}
                    onChange={(html) => setActiveDraft({ ...activeDraft, body_html: html })}
                    placeholderTokens={[]}
                    minHeight="240px"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleSaveDraftEdits(activeDraft)}
                    className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Save Draft Changes
                  </button>
                  <div className="flex gap-2">
                    {activeDraft.status !== 'Sent' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          await handleSaveDraftEdits(activeDraft);
                          await handleSendSingleApproved(activeDraft.id);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Mail className="h-3.5 w-3.5" /> Approve & Send This Email
                      </button>
                    )}
                    {reviewDrafts.filter((d) => d.status !== 'Sent').length > 1 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleSendAllReviewedBatch(reviewDrafts.filter((d) => d.status !== 'Sent').map((d) => d.id))
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" /> Approve & Send All ({reviewDrafts.filter((d) => d.status !== 'Sent').length})
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
