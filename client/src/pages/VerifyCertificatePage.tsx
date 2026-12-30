import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Award, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { XegvaLogo } from '../components/XegvaLogo';

export function VerifyCertificatePage() {
  const { code: routeCode } = useParams();
  const navigate = useNavigate();
  const [inputCode, setInputCode] = useState(routeCode || '');
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const verify = async (lookup: string) => {
    if (!lookup.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await apiFetch(`/api/public/verify-certificate/${encodeURIComponent(lookup.trim())}`);
      setResult(res);
    } catch (e: any) {
      setError(e.message || 'Certificate not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeCode) {
      setInputCode(routeCode);
      verify(routeCode);
    }
  }, [routeCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputCode.trim()) {
      navigate(`/verify/${inputCode.trim()}`);
      verify(inputCode);
    }
  };

  return (
    <div className="min-h-screen bg-mesh-hero flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-3xl bg-white p-8 shadow-2xl border border-white/20 space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <XegvaLogo variant="dark" size="md" showTagline />
          </div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEEAFE] text-[#6254E8]">
            <Award className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#17172B]">Certificate Verification Portal</h1>
          <p className="text-sm text-slate-500 mt-1">
            Enter a unique XEGVA Certificate Verification ID or scan the certificate QR code.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="e.g. CERT-2026-DEMO01"
              className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm font-mono uppercase"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {loading ? 'Checking...' : 'Verify'}
          </button>
        </form>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-center gap-3 text-sm text-rose-700">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result?.certificate && (
          <div
            className={`rounded-2xl border p-6 space-y-3 ${
              result.valid ? 'bg-emerald-50/70 border-emerald-200' : 'bg-rose-50 border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 text-emerald-700 font-bold">
              <CheckCircle2 className="h-5 w-5" />
              <span>{result.valid ? 'Verified Authentic Certificate' : `Certificate Status: ${result.certificate.status}`}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-emerald-200/70">
              <div>
                <p className="text-slate-500">Recipient</p>
                <p className="font-bold text-slate-900 text-sm">{result.certificate.recipient_name}</p>
              </div>
              <div>
                <p className="text-slate-500">Certificate ID</p>
                <p className="font-mono font-bold text-slate-900">{result.certificate.certificate_code}</p>
              </div>
              <div>
                <p className="text-slate-500">Event Name</p>
                <p className="font-semibold text-slate-800">{result.certificate.event_name}</p>
              </div>
              <div>
                <p className="text-slate-500">Category / Award</p>
                <p className="font-semibold text-slate-800">{result.certificate.cert_type}</p>
              </div>
              <div>
                <p className="text-slate-500">Event Date & Venue</p>
                <p className="text-slate-700">
                  {result.certificate.event_date} • {result.certificate.event_venue}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Authorized Signatory</p>
                <p className="text-slate-700">
                  {result.certificate.organizer_name} ({result.certificate.signatory_title})
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
