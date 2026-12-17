import React, { useEffect, useState } from 'react';
import { Mail, Save, Send, Sparkles, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { RichTextEditor } from '../components/RichTextEditor';

export function SettingsPage() {
  const [form, setForm] = useState({
    provider: 'ethereal',
    smtp_host: '',
    smtp_port: 587,
    smtp_secure: false,
    smtp_user: '',
    smtp_pass: '',
    from_name: '',
    from_email: '',
    signature_html: '',
    smtp_pass_set: false,
  });
  const [testTo, setTestTo] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await apiFetch<{ settings: any }>('/api/settings/email');
    const s = res.settings;
    setForm({
      provider: s.provider || 'ethereal',
      smtp_host: s.smtp_host || '',
      smtp_port: s.smtp_port || 587,
      smtp_secure: Boolean(s.smtp_secure),
      smtp_user: s.smtp_user || '',
      smtp_pass: s.smtp_pass || '',
      from_name: s.from_name || '',
      from_email: s.from_email || '',
      signature_html: s.signature_html || '',
      smtp_pass_set: Boolean(s.smtp_pass_set),
    });
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setBusy(true);
    try {
      await apiFetch('/api/settings/email', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setMsg('Email configuration saved!');
      await load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleProvisionEthereal = async () => {
    setMsg('');
    setErr('');
    setBusy(true);
    try {
      await apiFetch('/api/settings/email/provision-ethereal', { method: 'POST' });
      setMsg('Provisioned a real Ethereal SMTP test inbox! You can now send and inspect emails.');
      await load();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async () => {
    setMsg('');
    setErr('');
    setPreviewUrl('');
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string; previewUrl?: string }>('/api/settings/email/test', {
        method: 'POST',
        body: JSON.stringify({ to: testTo || undefined }),
      });
      setMsg(res.message);
      if (res.previewUrl) setPreviewUrl(res.previewUrl);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Platform & Email Provider Settings</h1>
        <p className="text-sm text-slate-500">
          Configure your real SMTP server (Gmail, Outlook, SendGrid, Resend SMTP) or provision an Ethereal test inbox.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{msg}</span>
          </div>
          {previewUrl && (
            <a href={previewUrl} target="_blank" rel="noreferrer" className="font-bold underline">
              Open Sent Email Preview
            </a>
          )}
        </div>
      )}
      {err && <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">{err}</div>}

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-indigo-600" />
            <h3 className="font-bold text-slate-900">Email Transport Configuration</h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleProvisionEthereal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
          >
            <Sparkles className="h-3.5 w-3.5" /> Auto-Provision Ethereal SMTP Inbox
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Provider Mode</label>
            <select
              value={form.provider}
              onChange={(e) => setForm({ ...form, provider: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            >
              <option value="ethereal">Ethereal Real Test SMTP (Sandboxed Inbox)</option>
              <option value="smtp">Custom Production SMTP (Gmail / SendGrid / SES / Custom)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">SMTP Host</label>
            <input
              value={form.smtp_host}
              onChange={(e) => setForm({ ...form, smtp_host: e.target.value })}
              placeholder="smtp.gmail.com"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">SMTP Port</label>
            <input
              type="number"
              value={form.smtp_port}
              onChange={(e) => setForm({ ...form, smtp_port: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.smtp_secure}
                onChange={(e) => setForm({ ...form, smtp_secure: e.target.checked })}
              />
              Use SSL/TLS (Port 465)
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">SMTP Username</label>
            <input
              value={form.smtp_user}
              onChange={(e) => setForm({ ...form, smtp_user: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              SMTP Password / App Key {form.smtp_pass_set && '(Configured)'}
            </label>
            <input
              type="password"
              value={form.smtp_pass}
              onChange={(e) => setForm({ ...form, smtp_pass: e.target.value })}
              placeholder={form.smtp_pass_set ? 'Leave blank to keep existing password' : 'Enter SMTP password'}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sender Display Name</label>
            <input
              value={form.from_name}
              onChange={(e) => setForm({ ...form, from_name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sender From Email</label>
            <input
              type="email"
              value={form.from_email}
              onChange={(e) => setForm({ ...form, from_email: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Default Email Signature</label>
          <RichTextEditor
            value={form.signature_html}
            onChange={(html) => setForm({ ...form, signature_html: html })}
            placeholderTokens={[]}
            minHeight="110px"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Save className="h-4 w-4" /> Save Email Configuration
        </button>
      </form>

      {/* Send Test Email */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <h3 className="font-bold text-slate-900">Verify Email Delivery</h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            value={testTo}
            onChange={(e) => setTestTo(e.target.value)}
            placeholder="Recipient email (leave blank to send to your account email)"
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleSendTest}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Send className="h-4 w-4" /> Send Test Email
          </button>
        </div>
      </div>
    </div>
  );
}
