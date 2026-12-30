import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Users,
  Mail,
  CreditCard,
  Award,
  CheckCircle2,
  Clock,
  FileEdit,
  Plus,
  ArrowUpRight,
  Activity,
  QrCode,
  Sparkles,
  Palette,
} from 'lucide-react';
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
} from 'recharts';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { resolveEventTheme } from '../lib/themes';

export function DashboardPage() {
  const { user, activeEventId, setActiveEventId } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/dashboard/overview')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading XEGVA command center...</div>;
  }

  const s = data?.summary || {};
  const attendancePct = s.totalParticipants
    ? Math.round((s.checkedInParticipants / s.totalParticipants) * 100)
    : 0;

  const cards = [
    { label: 'Total Events', value: s.totalEvents || 0, sub: `${s.upcomingEvents || 0} active/upcoming`, icon: CalendarDays, iconBg: 'bg-[#6254E8] text-white shadow-[#6254E8]/25', borderAccent: 'border-t-[#6254E8]' },
    { label: 'Studio Designs', value: s.designsCreated || 0, sub: 'Saved creative assets', icon: Palette, iconBg: 'bg-[#8B5CF6] text-white shadow-[#8B5CF6]/25', borderAccent: 'border-t-[#8B5CF6]' },
    { label: 'Total Participants', value: s.totalParticipants || 0, sub: `${attendancePct}% checked in (${s.checkedInParticipants || 0})`, icon: Users, iconBg: 'bg-sky-600 text-white shadow-sky-600/20', borderAccent: 'border-t-sky-500' },
    { label: 'Emails Sent', value: s.totalEmailsSent || 0, sub: `${s.pendingEmailDrafts || 0} drafts pending`, icon: Mail, iconBg: 'bg-indigo-600 text-white shadow-indigo-600/20', borderAccent: 'border-t-indigo-500' },
    { label: 'ID Cards Generated', value: s.idCardsGenerated || 0, sub: 'Printable QR passes', icon: CreditCard, iconBg: 'bg-amber-500 text-white shadow-amber-500/20', borderAccent: 'border-t-amber-500' },
    { label: 'Certificates Issued', value: s.certificatesGenerated || 0, sub: 'QR verifiable awards', icon: Award, iconBg: 'bg-emerald-600 text-white shadow-emerald-600/20', borderAccent: 'border-t-emerald-500' },
  ];

  const eid = activeEventId || data?.events?.[0]?.id || '';

  return (
    <div className="space-y-6">
      {/* XEGVA Hero Banner */}
      <div className="rounded-3xl bg-mesh-hero p-6 sm:p-8 text-white shadow-xl border border-white/10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-bold text-[#EEEAFE]">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" /> XEGVA Command Center • Every Event. One Experience.
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {user?.full_name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">
            Plan, manage, design, and deliver personalized event experiences — from Futuristic Tech Summits and Luxury Weddings to Playful Birthdays and Corporate Galas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={() => navigate(eid ? `/events/${eid}/design-studio` : '/design-studio')}
            className="inline-flex items-center gap-2 rounded-xl bg-white/12 border border-white/20 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
          >
            <Palette className="h-4 w-4 text-cyan-300" /> Design Studio
          </button>
          {eid && (
            <button
              onClick={() => navigate(`/events/${eid}/attendance`)}
              className="inline-flex items-center gap-2 rounded-xl bg-white/12 border border-white/20 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
            >
              <QrCode className="h-4 w-4 text-emerald-300" /> QR Check-In
            </button>
          )}
          <button
            onClick={() => navigate('/events?new=1')}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#6254E8] to-[#8B5CF6] px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-[#6254E8]/35 hover:opacity-95 transition"
          >
            <Plus className="h-4 w-4" /> Create Event
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className={`rounded-2xl border border-slate-200/90 border-t-4 ${c.borderAccent} bg-white p-4 shadow-sm hover:shadow-md transition-all`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">{c.label}</span>
                <div className={`rounded-xl p-2 shadow-sm ${c.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-3xl font-extrabold text-[#17172B] tracking-tight">{c.value}</div>
              <p className="mt-1 text-[11px] font-medium text-slate-500">{c.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-extrabold text-[#17172B]">Participants & Attendance by Event</h3>
              <p className="text-xs text-slate-500">Registered vs checked-in attendees across events</p>
            </div>
          </div>
          {data?.eventParticipation?.length > 0 ? (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.eventParticipation} margin={{ top: 10, right: 16, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 10px 25px -5px rgba(15,23,42,0.1)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="participants" name="Registered" fill="#6254E8" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="checked_in" name="Checked In" fill="#10b981" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              Add events and participants to view participation trends.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <h3 className="text-base font-extrabold text-[#17172B]">Category Distribution</h3>
          <p className="text-xs text-slate-500 mb-3">Participants across dynamic categories</p>
          {data?.categoryStats?.length > 0 ? (
            <>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.categoryStats}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={4}
                    >
                      {data.categoryStats.map((entry: any, i: number) => (
                        <Cell key={i} fill={entry.color || '#6254E8'} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2 max-h-32 overflow-y-auto pr-1">
                {data.categoryStats.map((cat: any) => (
                  <div key={cat.name} className="flex items-center justify-between text-xs rounded-lg bg-[#F8F8FC] px-2.5 py-1.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                      <span className="text-slate-700 font-semibold">{cat.name}</span>
                    </div>
                    <span className="font-extrabold text-[#17172B]">{cat.count}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-60 flex items-center justify-center text-sm text-slate-400">No categories yet</div>
          )}
        </div>
      </div>

      {/* Events List & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-extrabold text-[#17172B]">Themed Event Workspaces</h3>
            <button onClick={() => navigate('/events')} className="text-xs font-bold text-[#6254E8] hover:underline">
              Manage All Events →
            </button>
          </div>
          <div className="space-y-3">
            {data?.events?.length > 0 ? (
              data.events.map((ev: any) => {
                const evTheme = resolveEventTheme(ev);
                return (
                  <div
                    key={ev.id}
                    onClick={() => {
                      setActiveEventId(ev.id);
                      navigate(`/events/${ev.id}`);
                    }}
                    className="group flex items-center justify-between rounded-2xl border border-slate-200 p-4 hover:border-[#6254E8]/50 hover:bg-[#EEEAFE]/25 hover:shadow-sm cursor-pointer transition-all"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className="h-12 w-12 rounded-2xl flex items-center justify-center text-white font-extrabold text-base shrink-0 shadow-sm"
                        style={{ background: `linear-gradient(135deg, ${evTheme.primary}, ${evTheme.secondary})` }}
                      >
                        {ev.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[#17172B] truncate group-hover:text-[#6254E8] transition">{ev.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {ev.start_date} • {ev.venue} • <span className="font-semibold" style={{ color: evTheme.primary }}>{evTheme.name}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                          ev.status === 'Ongoing'
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-[#EEEAFE] text-[#6254E8]'
                        }`}
                      >
                        {ev.status === 'Ongoing' && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                        {ev.status}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-[#6254E8] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm text-slate-500">No events created yet.</p>
                <button
                  onClick={() => navigate('/events?new=1')}
                  className="mt-3 rounded-xl bg-[#6254E8] px-4 py-2 text-xs font-bold text-white"
                >
                  Create First Event
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <div className="rounded-lg bg-[#EEEAFE] p-1.5 text-[#6254E8]">
              <Activity className="h-4 w-4" />
            </div>
            <h3 className="text-base font-extrabold text-[#17172B]">Recent Activities</h3>
          </div>
          <div className="space-y-3 max-h-72 overflow-y-auto flex-1 pr-1">
            {data?.recentActivities?.length > 0 ? (
              data.recentActivities.map((act: any) => (
                <div key={act.id} className="flex gap-3 text-xs border-b border-slate-100 pb-2.5 last:border-0">
                  <div className="mt-1.5 h-2 w-2 rounded-full bg-[#6254E8] shrink-0 ring-4 ring-[#EEEAFE]" />
                  <div>
                    <p className="font-bold text-[#17172B]">{act.action}</p>
                    <p className="text-slate-600 mt-0.5">{act.details}</p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {act.event_name ? `${act.event_name} • ` : ''}
                      {new Date(act.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-400">No recent activities recorded.</p>
            )}
          </div>
          {s.pendingEmailDrafts > 0 && (
            <button
              onClick={() => eid && navigate(`/events/${eid}/emails`)}
              className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-center gap-2.5 text-xs text-amber-900 hover:bg-amber-100 transition text-left"
            >
              <FileEdit className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>{s.pendingEmailDrafts}</strong> email draft(s) awaiting review in Email Center.
              </span>
            </button>
          )}
          {s.upcomingEvents > 0 && (
            <div className="mt-2 rounded-xl bg-[#EEEAFE] border border-[#6254E8]/20 p-3 flex items-center gap-2.5 text-xs text-[#17172B]">
              <Clock className="h-4 w-4 shrink-0 text-[#6254E8]" />
              <span>{s.upcomingEvents} upcoming or ongoing event(s) active.</span>
            </div>
          )}
          {s.completedEvents > 0 && (
            <div className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center gap-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{s.completedEvents} completed event(s) archived cleanly.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
