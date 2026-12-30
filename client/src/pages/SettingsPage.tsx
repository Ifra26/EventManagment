import React, { useEffect, useState } from 'react';
import { Mail, Save, Send, Sparkles, CheckCircle2, Wand2, ShieldCheck, AlertCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { RichTextEditor } from '../components/RichTextEditor';

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'email' | 'ai'>('email');

  // Email Provider State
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

  // AI Design Provider State
  const [aiForm, setAiForm] = useState({
    provider: 'openai' as 'openai' | 'gemini' | 'stability',
    model: '',
    api_key: '',
    api_key_set: false,
    env_provider: null as string | null,
  });

  const loadEmail = async () => {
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

  const loadAi = async () => {
    const res = await apiFetch<{ settings: any }>('/api/ai/settings');
    const s = res.settings;
    setAiForm({
      provider: s.provider || 'openai',
      model: s.model || '',
      api_key: '',
      api_key_set: Boolean(s.api_key_set),
      env_provider: s.env_provider || null,
    });
  };

  useEffect(() => {
    loadEmail().catch(() => {});
    loadAi().catch(() => {});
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
      await loadEmail();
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
      await loadEmail();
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

  const handleSaveAi = async (e: React.FormEvent, clearKey = false) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setBusy(true);
    try {
      await apiFetch('/api/ai/settings', {
        method: 'PUT',
        body: JSON.stringify({
          provider: aiForm.provider,
          model: aiForm.model,
          api_key: clearKey ? '' : aiForm.api_key,
          clear_key: clearKey,
        }),
      });
      setMsg(clearKey ? 'AI API key removed.' : 'AI Design Provider settings saved securely!');
      await loadAi();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-[#17172B]">XEGVA Platform Settings</h1>
        <p className="text-sm text-slate-500">
          Configure SMTP email delivery and optional live AI image generation providers for the Creative Design Studio.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 w-fit">
        <button
          onClick={() => { setActiveTab('email'); setMsg(''); setErr(''); }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'email' ? 'bg-[#6254E8] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Mail className="h-4 w-4" /> Email Provider (SMTP)
        </button>
        <button
          onClick={() => { setActiveTab('ai'); setMsg(''); setErr(''); }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            activeTab === 'ai' ? 'bg-[#6254E8] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Wand2 className="h-4 w-4" /> AI Design Provider
        </button>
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

      {activeTab === 'email' ? (
        <>
          <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-[#6254E8]" />
                <h3 className="font-bold text-[#17172B]">Email Transport Configuration</h3>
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
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-5 py-2.5 text-sm font-bold text-white hover:opacity-95"
            >
              <Save className="h-4 w-4" /> Save Email Configuration
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 shadow-xs">
            <h3 className="font-bold text-[#17172B]">Verify Email Delivery</h3>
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
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#17172B] px-5 py-2 text-sm font-semibold text-white hover:opacity-90"
              >
                <Send className="h-4 w-4" /> Send Test Email
              </button>
            </div>
          </div>
        </>
      ) : (
        <form onSubmit={(e) => handleSaveAi(e, false)} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Wand2 className="h-5 w-5 text-[#6254E8]" />
              <h3 className="font-bold text-[#17172B]">AI Image Generation Provider</h3>
            </div>
            {aiForm.api_key_set || aiForm.env_provider ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Configured ({aiForm.api_key_set ? 'Saved Key' : `Env: ${aiForm.env_provider}`})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-800">
                <AlertCircle className="h-3.5 w-3.5" /> Not Configured
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Connect a real AI image provider to enable live background and visual generation inside the XEGVA Creative Design Studio. API keys are stored securely on the backend and are never exposed in the browser. You can also set <code className="bg-slate-100 px-1.5 py-0.5 rounded">OPENAI_API_KEY</code>, <code className="bg-slate-100 px-1.5 py-0.5 rounded">GEMINI_API_KEY</code>, or <code className="bg-slate-100 px-1.5 py-0.5 rounded">STABILITY_API_KEY</code> in the server <code className="bg-slate-100 px-1.5 py-0.5 rounded">.env</code> file.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Provider</label>
              <select
                value={aiForm.provider}
                onChange={(e) => setAiForm({ ...aiForm, provider: e.target.value as any })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              >
                <option value="openai">OpenAI (gpt-image-1 / dall-e-3)</option>
                <option value="gemini">Google Gemini (Imagen 3)</option>
                <option value="stability">Stability AI (Stable Image)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Model Override (Optional)</label>
              <input
                value={aiForm.model}
                onChange={(e) => setAiForm({ ...aiForm, model: e.target.value })}
                placeholder={
                  aiForm.provider === 'openai'
                    ? 'gpt-image-1'
                    : aiForm.provider === 'gemini'
                      ? 'imagen-3.0-generate-002'
                      : 'core'
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                API Key {aiForm.api_key_set && '(Saved on server)'}
              </label>
              <input
                type="password"
                value={aiForm.api_key}
                onChange={(e) => setAiForm({ ...aiForm, api_key: e.target.value })}
                placeholder={aiForm.api_key_set ? 'Leave blank to keep existing key' : 'sk-... / AIza...'}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {aiForm.api_key_set ? (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => handleSaveAi(e, true)}
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                Clear Saved Key
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">Manual Design Studio templates work without any API key.</span>
            )}
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-5 py-2.5 text-sm font-bold text-white hover:opacity-95"
            >
              <Save className="h-4 w-4" /> Save AI Provider Settings
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
