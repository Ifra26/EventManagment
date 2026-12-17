import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  MapPin,
  Users,
  Tags,
  Mail,
  CreditCard,
  Award,
  CheckSquare,
  Megaphone,
  UserCog,
  BarChart3,
  Globe,
  Phone,
  ArrowRight,
} from 'lucide-react';
import { apiFetch } from '../lib/api';

export function EventWorkspacePage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!eventId) return;
    setLoading(true);
    apiFetch(`/api/events/${eventId}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [eventId]);

  if (loading) return <div className="py-12 text-center text-sm text-slate-500">Loading event workspace...</div>;
  if (!data?.event) return <div className="py-12 text-center text-sm text-rose-600">Event not found.</div>;

  const { event, stats, access } = data;
  const modules = [
    { title: 'Participants & Excel', desc: `${stats.total_participants} registered`, icon: Users, path: 'participants', color: 'bg-sky-600 text-white shadow-sky-600/20' },
    { title: 'Dynamic Categories', desc: `${stats.total_categories} categories`, icon: Tags, path: 'categories', color: 'bg-violet-600 text-white shadow-violet-600/20' },
    { title: 'Email Center', desc: `${stats.emails_sent} sent • ${stats.email_drafts} drafts`, icon: Mail, path: 'emails', color: 'bg-indigo-600 text-white shadow-indigo-600/20' },
    { title: 'ID Cards Studio', desc: `${stats.id_cards_generated} generated`, icon: CreditCard, path: 'id-cards', color: 'bg-amber-500 text-white shadow-amber-500/20' },
    { title: 'Certificates', desc: `${stats.certificates_generated} issued`, icon: Award, path: 'certificates', color: 'bg-rose-600 text-white shadow-rose-600/20' },
    { title: 'Attendance & QR', desc: `${stats.checked_in} checked in`, icon: CheckSquare, path: 'attendance', color: 'bg-emerald-600 text-white shadow-emerald-600/20' },
    { title: 'Announcements', desc: `${stats.announcements_count} posts`, icon: Megaphone, path: 'announcements', color: 'bg-orange-500 text-white shadow-orange-500/20' },
    { title: 'Team & Tasks', desc: `${stats.team_count} team members`, icon: UserCog, path: 'team', color: 'bg-cyan-600 text-white shadow-cyan-600/20' },
    { title: 'Event Analytics', desc: 'Charts & reports', icon: BarChart3, path: 'analytics', color: 'bg-slate-800 text-white shadow-slate-800/20' },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div
          className="min-h-44 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6 text-white"
          style={{
            background: event.banner_url
              ? `linear-gradient(rgba(15,23,42,0.55), rgba(15,23,42,0.82)), url(${event.banner_url}) center/cover`
              : `linear-gradient(135deg, ${event.theme_color || '#4f46e5'}, ${event.accent_color || '#0ea5e9'})`,
          }}
        >
          <div className="flex items-center gap-4">
            {event.logo_url && (
              <img
                src={event.logo_url}
                alt={event.name}
                className="h-16 w-16 rounded-2xl bg-white p-1.5 object-contain shadow-xl"
              />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/15 border border-white/20 px-3 py-0.5 text-xs font-semibold backdrop-blur-xs">
                  {event.category}
                </span>
                <span className="rounded-full bg-white/15 border border-white/20 px-3 py-0.5 text-xs font-semibold backdrop-blur-xs">
                  {event.status}
                </span>
                <span className="rounded-full bg-emerald-400/25 border border-emerald-300/30 px-3 py-0.5 text-xs font-semibold">
                  {access.role}
                </span>
              </div>
              <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight">{event.name}</h1>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            {[
              { label: 'Participants', val: stats.total_participants },
              { label: 'Checked In', val: stats.checked_in },
              { label: 'Emails Sent', val: stats.emails_sent },
              { label: 'Certificates', val: stats.certificates_generated },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-2xl bg-black/25 border border-white/15 px-4 py-2.5 backdrop-blur-md">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-white/75">{kpi.label}</p>
                <p className="text-xl font-extrabold text-white">{kpi.val}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">About This Event</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{event.description || 'No description provided.'}</p>
          </div>
          <div className="space-y-2.5 text-xs text-slate-600 bg-slate-50 rounded-2xl p-4 border border-slate-100">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>
                <strong>Schedule:</strong> {event.start_date} {event.end_date && event.end_date !== event.start_date ? `to ${event.end_date}` : ''} ({event.start_time} - {event.end_time})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-indigo-600 shrink-0" />
              <span>
                <strong>Venue:</strong> {event.venue}
              </span>
            </div>
            {event.contact_phone && (
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-indigo-600 shrink-0" />
                <span>{event.contact_phone}</span>
              </div>
            )}
            {event.website_url && (
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-indigo-600 shrink-0" />
                <a href={event.website_url} target="_blank" rel="noreferrer" className="text-indigo-600 font-semibold hover:underline truncate">
                  {event.website_url}
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-lg font-extrabold text-slate-900 mb-3">Event Operations & Modules</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.path}
                onClick={() => navigate(`/events/${eventId}/${m.path}`)}
                className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 text-left shadow-sm hover:border-indigo-300 hover:shadow-md transition-all"
              >
                <div className="flex items-center gap-4">
                  <div className={`rounded-2xl p-3.5 shadow-sm transition-transform group-hover:scale-105 ${m.color}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 group-hover:text-indigo-700 transition">{m.title}</h3>
                    <p className="text-xs font-medium text-slate-500 mt-0.5">{m.desc}</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
