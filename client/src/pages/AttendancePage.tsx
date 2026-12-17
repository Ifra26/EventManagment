import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import jsQR from 'jsqr';
import { QrCode, CheckCircle2, XCircle, Clock, Download, Search, Camera, CameraOff } from 'lucide-react';
import { apiFetch, downloadProtectedFile } from '../lib/api';
import type { Participant } from '../types';

export function AttendancePage() {
  const { eventId } = useParams();
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [categoryStats, setCategoryStats] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [scanResult, setScanResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Camera QR Scanner
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const load = async () => {
    if (!eventId) return;
    const res = await apiFetch<any>(`/api/events/${eventId}/attendance`);
    setParticipants(res.participants);
    setCategoryStats(res.categoryStats);
    setLogs(res.logs);
  };

  useEffect(() => {
    load();
    return () => stopCamera();
  }, [eventId]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          requestAnimationFrame(scanFrame);
        }
      }, 150);
    } catch (err: any) {
      setScanResult({ ok: false, text: `Camera unavailable: ${err.message}. Use manual code check-in below.` });
    }
  };

  const scanFrame = () => {
    if (!streamRef.current || !videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imgData.data, imgData.width, imgData.height);
        if (code?.data) {
          handleQrCheckIn(code.data);
          stopCamera();
          return;
        }
      }
    }
    requestAnimationFrame(scanFrame);
  };

  const handleQrCheckIn = async (codeValue: string) => {
    if (!codeValue.trim()) return;
    try {
      const res = await apiFetch<any>(`/api/events/${eventId}/attendance/qr-checkin`, {
        method: 'POST',
        body: JSON.stringify({ code: codeValue.trim() }),
      });
      setScanResult({ ok: true, text: res.message });
      setQrInput('');
      await load();
    } catch (e: any) {
      setScanResult({ ok: false, text: e.message });
    }
  };

  const markAttendance = async (ids: string[], status: 'Checked In' | 'Absent' | 'Registered') => {
    if (ids.length === 0) return;
    await apiFetch(`/api/events/${eventId}/attendance/mark`, {
      method: 'POST',
      body: JSON.stringify({ participantIds: ids, status }),
    });
    setSelectedIds([]);
    await load();
  };

  const checkedInCount = participants.filter((p) => p.attendance_status === 'Checked In').length;
  const absentCount = participants.filter((p) => p.attendance_status === 'Absent').length;
  const pendingCount = participants.filter((p) => p.attendance_status === 'Registered').length;
  const rate = participants.length ? Math.round((checkedInCount / participants.length) * 100) : 0;

  const filtered = participants.filter((p) => {
    const q = search.toLowerCase();
    return (
      !q ||
      p.full_name.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      p.participant_code.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Attendance & QR Check-In</h1>
          <p className="text-sm text-slate-500">Check in attendees via QR scanner or manual marking with live statistics.</p>
        </div>
        <button
          onClick={() => downloadProtectedFile(`/api/events/${eventId}/attendance/export`, 'attendance-report.xlsx')}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" /> Export Attendance Report (.xlsx)
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Attendance Rate</p>
          <p className="mt-2 text-2xl font-extrabold text-indigo-600">{rate}%</p>
          <p className="text-xs text-slate-400 mt-0.5">{checkedInCount} of {participants.length} checked in</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Present / Checked In</p>
          <p className="mt-2 text-2xl font-extrabold text-emerald-600">{checkedInCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Pending Check-In</p>
          <p className="mt-2 text-2xl font-extrabold text-amber-600">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Marked Absent</p>
          <p className="mt-2 text-2xl font-extrabold text-rose-600">{absentCount}</p>
        </div>
      </div>

      {/* QR Check-in Station + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-indigo-600" />
              <h3 className="font-bold text-slate-900">QR Code Check-In Station</h3>
            </div>
            {cameraActive ? (
              <button
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <CameraOff className="h-3.5 w-3.5" /> Stop Camera
              </button>
            ) : (
              <button
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Camera className="h-3.5 w-3.5" /> Scan with Camera
              </button>
            )}
          </div>

          {cameraActive && (
            <div className="rounded-xl overflow-hidden bg-black relative">
              <video ref={videoRef} className="w-full max-h-60 object-cover" muted playsInline />
              <canvas ref={canvasRef} className="hidden" />
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleQrCheckIn(qrInput);
            }}
            className="flex gap-2"
          >
            <input
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Scan QR or enter Participant Code (e.g. EV-GACS-1003)"
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono"
            />
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Check In
            </button>
          </form>

          {scanResult && (
            <div
              className={`rounded-xl p-3 text-xs font-semibold flex items-center gap-2 ${
                scanResult.ok ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {scanResult.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
              <span>{scanResult.text}</span>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold text-slate-900 mb-3">Category-wise Attendance</h3>
          <div className="space-y-3 max-h-56 overflow-y-auto">
            {categoryStats.map((c) => {
              const pct = c.total ? Math.round((c.checked_in / c.total) * 100) : 0;
              return (
                <div key={c.category_name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800">{c.category_name}</span>
                    <span className="text-slate-500">
                      {c.checked_in}/{c.total} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: c.category_color || '#4f46e5' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Attendance Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter participants..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          {selectedIds.length > 0 && (
            <div className="flex gap-2">
              <button
                onClick={() => markAttendance(selectedIds, 'Checked In')}
                className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Check In ({selectedIds.length})
              </button>
              <button
                onClick={() => markAttendance(selectedIds, 'Absent')}
                className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Mark Absent ({selectedIds.length})
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedIds.length === filtered.length}
                    onChange={() =>
                      setSelectedIds(selectedIds.length === filtered.length ? [] : filtered.map((p) => p.id))
                    }
                  />
                </th>
                <th className="px-4 py-3">Participant</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Check-In Time</th>
                <th className="px-4 py-3 text-right">Quick Mark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)
                        )
                      }
                    />
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 text-xs">{p.full_name}</p>
                    <p className="text-[11px] text-slate-500">{p.email}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{p.participant_code}</td>
                  <td className="px-4 py-3 text-xs">{p.category_name || 'Uncategorized'}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        p.attendance_status === 'Checked In'
                          ? 'bg-emerald-100 text-emerald-700'
                          : p.attendance_status === 'Absent'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {p.attendance_status === 'Checked In' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : p.attendance_status === 'Absent' ? (
                        <XCircle className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {p.attendance_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {p.check_in_time ? new Date(p.check_in_time).toLocaleString() : '—'}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5">
                    <button
                      onClick={() => markAttendance([p.id], 'Checked In')}
                      className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      Present
                    </button>
                    <button
                      onClick={() => markAttendance([p.id], 'Absent')}
                      className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Absent
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Check-in Logs */}
      {logs.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold text-slate-900 mb-3">Recent Check-In Activity</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {logs.slice(0, 9).map((l) => (
              <div key={l.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                <p className="font-bold text-slate-800">{l.participant_name}</p>
                <p className="text-slate-500">
                  {l.action} ({l.method}) • {new Date(l.timestamp).toLocaleTimeString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
