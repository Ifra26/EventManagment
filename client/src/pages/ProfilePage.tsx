import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Save, KeyRound, CalendarDays, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, uploadFile } from '../lib/api';

export function ProfilePage() {
  const { user, events, refreshUser, setActiveEventId } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    designation: user?.designation || '',
    organization: user?.organization || '',
    avatar_url: user?.avatar_url || '',
  });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAvatarUpload = async (file: File) => {
    try {
      const uploaded = await uploadFile(file);
      setForm((prev) => ({ ...prev, avatar_url: uploaded.url }));
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      await refreshUser();
      setMsg('Profile updated successfully.');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await apiFetch('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify(pwForm),
      });
      setPwForm({ currentPassword: '', newPassword: '' });
      setMsg('Password changed successfully.');
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">My Organizer Profile</h1>
        <p className="text-sm text-slate-500">Manage your personal details, avatar, password, and created events.</p>
      </div>

      {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">{msg}</div>}
      {err && <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">{err}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleSaveProfile} className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-center gap-5">
            <div className="relative">
              {form.avatar_url ? (
                <img src={form.avatar_url} alt="Avatar" className="h-20 w-20 rounded-2xl object-cover border border-slate-200" />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700 text-2xl font-bold">
                  {form.full_name?.charAt(0).toUpperCase()}
                </div>
              )}
              <label className="absolute -bottom-2 -right-2 cursor-pointer rounded-full bg-indigo-600 p-2 text-white shadow hover:bg-indigo-700 transition">
                <Camera className="h-3.5 w-3.5" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAvatarUpload(f);
                  }}
                />
              </label>
            </div>
            <div>
              <h3 className="font-bold text-slate-900">{user?.full_name}</h3>
              <p className="text-sm text-slate-500">{user?.email}</p>
              <p className="text-xs text-slate-400 mt-0.5">Upload a square PNG or JPG avatar</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email (Account Login)</label>
              <input
                disabled
                value={user?.email || ''}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
              <input
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Organization / University / Company</label>
            <input
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>

        <form onSubmit={handlePasswordChange} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900">Password Management</h3>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition"
          >
            Update Password
          </button>
        </form>
      </div>

      {/* Events Created by Organizer */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 mb-4">
          <CalendarDays className="h-5 w-5 text-indigo-600" />
          <h3 className="text-base font-bold text-slate-900">Events Managed by You ({events.length})</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {events.map((ev) => (
            <div
              key={ev.id}
              onClick={() => {
                setActiveEventId(ev.id);
                navigate(`/events/${ev.id}`);
              }}
              className="flex items-center justify-between rounded-xl border border-slate-200 p-4 hover:border-indigo-300 cursor-pointer transition"
            >
              <div>
                <p className="font-bold text-slate-900">{ev.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {ev.category} • {ev.start_date} • Role: {ev.user_role || 'Main Organizer'}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
