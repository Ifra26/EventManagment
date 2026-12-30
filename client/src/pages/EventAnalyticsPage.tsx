import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { apiFetch, downloadProtectedFile } from '../lib/api';
import { resolveEventTheme } from '../lib/themes';

export function EventAnalyticsPage() {
  const { eventId } = useParams();
  const [eventInfo, setEventInfo] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);

  useEffect(() => {
    if (!eventId) return;
    Promise.all([
      apiFetch(`/api/events/${eventId}`),
      apiFetch(`/api/events/${eventId}/analytics`),
    ]).then(([ev, an]) => {
      setEventInfo(ev);
      setAnalytics(an);
    });
  }, [eventId]);

  if (!analytics || !eventInfo) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading event analytics...</div>;
  }

  const s = eventInfo.stats;
  const evTheme = resolveEventTheme(eventInfo.event);
  const attColors: Record<string, string> = {
    'Checked In': '#10b981',
    Registered: evTheme.primary,
    Absent: '#ef4444',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Analytics & Reports</h1>
          <p className="text-sm text-slate-500">Event-specific metrics for {eventInfo.event.name}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() =>
              downloadProtectedFile(
                `/api/events/${eventId}/participants/export?mode=category_sheets`,
                'event-participants-report.xlsx'
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" /> Participant Workbook (.xlsx)
          </button>
          <button
            onClick={() => downloadProtectedFile(`/api/events/${eventId}/attendance/export`, 'attendance-report.xlsx')}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" /> Attendance Report (.xlsx)
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Participants', value: s.total_participants },
          { label: 'Checked In', value: s.checked_in },
          { label: 'Emails Sent', value: s.emails_sent },
          { label: 'ID Cards Generated', value: s.id_cards_generated },
          { label: 'Certificates Issued', value: s.certificates_generated },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">{k.label}</p>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold text-slate-900 mb-4">Category-wise Participants & Check-Ins</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.categoryStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="total" name="Registered" fill={evTheme.primary} radius={[6, 6, 0, 0]} />
                <Bar dataKey="checked_in" name="Checked In" fill={evTheme.accent} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold text-slate-900 mb-4">Attendance Breakdown</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics.attendanceSummary}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  label
                >
                  {analytics.attendanceSummary.map((entry: any, i: number) => (
                    <Cell key={i} fill={attColors[entry.status] || '#64748b'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold text-slate-900 mb-4">Registration Timeline</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.registrationTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="count" name="Registrations" stroke="#4f46e5" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold text-slate-900 mb-4">Email Delivery Status</h3>
          <div className="space-y-3">
            {analytics.emailStats.length === 0 ? (
              <p className="text-sm text-slate-400">No email activity yet for this event.</p>
            ) : (
              analytics.emailStats.map((es: any) => (
                <div key={es.status} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm">
                  <span className="font-semibold text-slate-700">{es.status}</span>
                  <span className="font-extrabold text-slate-900">{es.count}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
