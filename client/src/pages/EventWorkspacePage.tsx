import { useEffect, useMemo, useState } from 'react';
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
  Palette,
  Sparkles,
  Heart,
  PartyPopper,
  Cpu,
  Clock,
  Briefcase,
  Layers,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { apiFetch } from '../lib/api';
import {
  getCardClasses,
  getEventMetadata,
  getPatternClass,
  getThemeCssVars,
  resolveEventTheme,
} from '../lib/themes';
import { ThemeCustomizerModal } from '../components/ThemeCustomizerModal';
import { useAuth } from '../context/AuthContext';
import type { Event } from '../types';

function useCountdown(targetDateStr: string) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => {
    if (!targetDateStr) return null;
    const diff = new Date(`${targetDateStr}T09:00:00`).getTime() - now;
    if (Number.isNaN(diff)) return null;
    if (diff <= 0) return { days: 0, hours: 0, mins: 0, past: true };
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    return { days, hours, mins, past: false };
  }, [targetDateStr, now]);
}

export function EventWorkspacePage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { refreshEvents } = useAuth();
  const [data, setData] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [customizerOpen, setCustomizerOpen] = useState(false);

  const loadWorkspace = () => {
    if (!eventId) return;
    setLoading(true);
    Promise.all([
      apiFetch(`/api/events/${eventId}`),
      apiFetch(`/api/events/${eventId}/analytics`).catch(() => null),
    ])
      .then(([evData, anData]) => {
        setData(evData);
        setAnalytics(anData);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadWorkspace();
  }, [eventId]);

  const event: Event | undefined = data?.event;
  const countdown = useCountdown(event?.start_date || '');

  if (loading) return <div className="py-12 text-center text-sm text-slate-500">Loading XEGVA event workspace...</div>;
  if (!event) return <div className="py-12 text-center text-sm text-rose-600">Event not found.</div>;

  const { stats, access } = data;
  const theme = resolveEventTheme(event);
  const meta = getEventMetadata(event);
  const cardCls = getCardClasses(theme);
  const isTech = theme.id === 'technology' || theme.id === 'sports';
  const isWedding = theme.id === 'wedding' || theme.id === 'awards';
  const isBirthday = theme.id === 'birthday';
  const isCorporate = theme.id === 'corporate';

  const modules = [
    { title: 'Creative Design Studio', desc: `${stats.designs_count || 0} saved graphics • AI & Canvas`, icon: Sparkles, path: 'design-studio', featured: true },
    { title: 'Event Brand Kit', desc: 'Logos, palette & guidelines', icon: Palette, path: 'brand-kit', featured: true },
    { title: isWedding || isBirthday ? 'Guest List & Excel' : 'Participants & Excel', desc: `${stats.total_participants} registered`, icon: Users, path: 'participants' },
    { title: isWedding ? 'Guest Categories' : 'Dynamic Categories', desc: `${stats.total_categories} categories`, icon: Tags, path: 'categories' },
    { title: isWedding || isBirthday ? 'Invitations & Emails' : 'Email Center', desc: `${stats.emails_sent} sent • ${stats.email_drafts} drafts`, icon: Mail, path: 'emails' },
    { title: 'ID Cards & Passes', desc: `${stats.id_cards_generated} generated`, icon: CreditCard, path: 'id-cards' },
    { title: 'Certificates', desc: `${stats.certificates_generated} issued`, icon: Award, path: 'certificates' },
    { title: isWedding || isBirthday ? 'RSVP & Check-In' : 'Attendance & QR', desc: `${stats.checked_in} checked in`, icon: CheckSquare, path: 'attendance' },
    { title: 'Announcements', desc: `${stats.announcements_count} posts`, icon: Megaphone, path: 'announcements' },
    { title: 'Team & Tasks', desc: `${stats.team_count} team members`, icon: UserCog, path: 'team' },
    { title: 'Event Analytics', desc: 'Charts & reports', icon: BarChart3, path: 'analytics' },
  ];

  const trendData =
    analytics?.registrationTrend?.length > 0
      ? analytics.registrationTrend
      : [
          { date: 'Wk 1', count: Math.max(2, Math.round(stats.total_participants * 0.25)) },
          { date: 'Wk 2', count: Math.max(4, Math.round(stats.total_participants * 0.55)) },
          { date: 'Wk 3', count: Math.max(5, Math.round(stats.total_participants * 0.8)) },
          { date: 'Now', count: stats.total_participants },
        ];

  return (
    <div
      style={{
        ...getThemeCssVars(theme),
        backgroundColor: theme.pageBg,
        color: theme.textPrimary,
      }}
      className={`-m-4 sm:-m-6 lg:-m-8 p-4 sm:p-6 lg:p-8 min-h-[calc(100vh-4rem)] transition-colors duration-300 ${getPatternClass(theme.pattern)}`}
    >
      <div className="max-w-[1520px] mx-auto space-y-6">
        {/* Dynamic Hero Header */}
        <div
          className={`relative overflow-hidden border ${cardCls}`}
          style={{
            borderColor: theme.cardBorder,
            boxShadow: `0 18px 42px -18px ${theme.glowColor}`,
          }}
        >
          <div
            className="relative p-6 sm:p-9 text-white overflow-hidden"
            style={{
              background: event.banner_url
                ? `linear-gradient(rgba(8,10,24,0.52), rgba(8,10,24,0.86)), url(${event.banner_url}) center/cover`
                : theme.bannerGradient,
            }}
          >
            {/* Decorative SVG accents based on event theme */}
            {isTech && (
              <svg className="pointer-events-none absolute right-0 top-0 h-full w-96 opacity-20" viewBox="0 0 360 220" fill="none">
                <path d="M40 0V60H140V140H260V220M180 0V40H300V110M0 150H90V220" stroke="#22D3EE" strokeWidth="1.5" />
                <circle cx="140" cy="60" r="5" fill="#22D3EE" />
                <circle cx="260" cy="140" r="5" fill="#8B5CF6" />
                <circle cx="300" cy="110" r="4" fill="#38BDF8" />
                <circle cx="90" cy="150" r="4" fill="#22D3EE" />
              </svg>
            )}
            {isWedding && (
              <svg className="pointer-events-none absolute -right-4 -top-4 h-52 w-52 opacity-25" viewBox="0 0 200 200" fill="none">
                <circle cx="140" cy="60" r="52" stroke="#FDE68A" strokeWidth="1" strokeDasharray="4 4" />
                <circle cx="140" cy="60" r="34" stroke="#FBCFE8" strokeWidth="1" />
                <path d="M100 20C120 40 160 40 180 20M100 100C120 80 160 80 180 100" stroke="#FDE68A" strokeWidth="1.2" />
              </svg>
            )}
            {isBirthday && (
              <svg className="pointer-events-none absolute right-6 bottom-0 h-44 w-48 opacity-30 animate-float-slow" viewBox="0 0 200 160" fill="none">
                <ellipse cx="70" cy="52" rx="22" ry="27" fill="#FDE047" />
                <ellipse cx="122" cy="40" rx="24" ry="30" fill="#F9A8D4" />
                <ellipse cx="164" cy="64" rx="18" ry="23" fill="#7DD3FC" />
                <path d="M70 79Q68 115 80 150M122 70Q120 110 116 150M164 87Q158 120 150 150" stroke="white" strokeWidth="1.5" />
              </svg>
            )}

            <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="flex items-start sm:items-center gap-4">
                {event.logo_url ? (
                  <img
                    src={event.logo_url}
                    alt={event.name}
                    className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-white p-1.5 object-contain shadow-2xl ring-2 ring-white/30"
                  />
                ) : (
                  <div
                    className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl flex items-center justify-center shadow-2xl ring-2 ring-white/25 backdrop-blur-md"
                    style={{ backgroundColor: `${theme.primary}CC` }}
                  >
                    {isTech ? <Cpu className="h-8 w-8" /> : isWedding ? <Heart className="h-8 w-8" /> : isBirthday ? <PartyPopper className="h-8 w-8" /> : isCorporate ? <Briefcase className="h-8 w-8" /> : <Sparkles className="h-8 w-8" />}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/25 px-3 py-0.5 text-[11px] font-bold backdrop-blur-xs">
                      <Sparkles className="h-3 w-3" /> {theme.badgeText}
                    </span>
                    <span className="rounded-full bg-white/15 border border-white/20 px-3 py-0.5 text-[11px] font-semibold backdrop-blur-xs">
                      {event.event_type || event.category}
                    </span>
                    <span className="rounded-full bg-emerald-400/25 border border-emerald-300/35 px-3 py-0.5 text-[11px] font-semibold">
                      {event.status} • {access.role}
                    </span>
                  </div>

                  {isWedding && meta.coupleNames && (
                    <p className="mt-2 text-sm italic tracking-wide text-amber-200" style={{ fontFamily: theme.headingFont }}>
                      Celebrating {meta.coupleNames}
                    </p>
                  )}
                  {isBirthday && meta.honoreeName && (
                    <p className="mt-2 text-sm font-bold text-yellow-200">
                      Happy Birthday, {meta.honoreeName}!
                    </p>
                  )}

                  <h1
                    className="mt-1.5 text-2xl sm:text-4xl font-extrabold tracking-tight"
                    style={{ fontFamily: theme.headingFont }}
                  >
                    {event.name}
                  </h1>
                  <p className="mt-1.5 text-xs sm:text-sm text-white/80 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" /> {event.start_date} {event.end_date && event.end_date !== event.start_date ? `→ ${event.end_date}` : ''}</span>
                    <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {event.venue}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  onClick={() => setCustomizerOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/25 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md hover:bg-white/25 transition"
                >
                  <Palette className="h-4 w-4" /> Customize Theme
                </button>
                <button
                  onClick={() => navigate(`/events/${eventId}/design-studio`)}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold shadow-lg transition hover:scale-[1.02]"
                  style={{ backgroundColor: theme.accent, color: theme.isDark && theme.accent === '#22D3EE' ? '#070B1A' : theme.buttonTextColor }}
                >
                  <Sparkles className="h-4 w-4" /> Launch Design Studio
                </button>
              </div>
            </div>
          </div>

          {/* KPI Strip */}
          <div
            className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0"
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.cardBorder,
            }}
          >
            {[
              { label: isWedding || isBirthday ? 'Invited Guests' : 'Participants', val: stats.total_participants, icon: Users },
              { label: isWedding || isBirthday ? 'Confirmed / Checked In' : 'Checked In', val: stats.checked_in, icon: CheckSquare },
              { label: 'Emails Sent', val: stats.emails_sent, icon: Mail },
              { label: 'Studio Designs', val: stats.designs_count || 0, icon: Layers },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div key={kpi.label} className="p-5 flex items-center justify-between" style={{ borderColor: theme.cardBorder }}>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: theme.textMuted }}>
                      {kpi.label}
                    </p>
                    <p className="mt-1 text-3xl font-extrabold" style={{ fontFamily: theme.headingFont, color: theme.textPrimary }}>
                      {kpi.val}
                    </p>
                  </div>
                  <div
                    className="h-11 w-11 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: theme.softSurface, color: theme.primary }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Contextual Experience Panel + Analytics */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Event Details + Theme-Specific Highlights */}
          <div
            className={`lg:col-span-1 border p-6 space-y-4 ${cardCls}`}
            style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}
          >
            <h3 className="text-sm font-extrabold uppercase tracking-wider" style={{ color: theme.primary, fontFamily: theme.headingFont }}>
              {isWedding ? 'Wedding Details' : isBirthday ? 'Celebration Countdown' : isTech ? 'Summit Brief' : 'Event Overview'}
            </h3>

            {isBirthday && countdown && (
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: 'Days', val: countdown.days },
                  { label: 'Hours', val: countdown.hours },
                  { label: 'Mins', val: countdown.mins },
                ].map((c) => (
                  <div key={c.label} className="rounded-2xl p-3" style={{ backgroundColor: theme.softSurface }}>
                    <p className="text-2xl font-extrabold" style={{ color: theme.primary, fontFamily: theme.headingFont }}>
                      {c.val}
                    </p>
                    <p className="text-[10px] font-bold uppercase" style={{ color: theme.textMuted }}>
                      {c.label}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {isWedding && (
              <div className="rounded-xl p-4 space-y-1.5 border" style={{ backgroundColor: theme.softSurface, borderColor: theme.cardBorder }}>
                <p className="text-xs font-bold" style={{ color: theme.primary }}>Couple & Hospitality</p>
                <p className="text-sm font-semibold" style={{ fontFamily: theme.headingFont }}>
                  {meta.coupleNames || 'Add couple names in Edit Event'}
                </p>
                <p className="text-xs" style={{ color: theme.textMuted }}>
                  {meta.tableCount ? `${meta.tableCount} banquet tables planned • ` : ''}
                  {stats.total_categories} guest categories configured
                </p>
              </div>
            )}

            <p className="text-sm leading-relaxed" style={{ color: theme.textMuted }}>
              {event.description || 'No description provided yet. Edit event settings to add highlights and schedule info.'}
            </p>

            <div className="space-y-2.5 text-xs pt-2 border-t" style={{ borderColor: theme.cardBorder, color: theme.textMuted }}>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0" style={{ color: theme.primary }} />
                <span>{event.start_time} – {event.end_time}</span>
              </div>
              {event.contact_phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0" style={{ color: theme.primary }} />
                  <span>{event.contact_phone}</span>
                </div>
              )}
              {event.website_url && (
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 shrink-0" style={{ color: theme.primary }} />
                  <a href={event.website_url} target="_blank" rel="noreferrer" className="font-semibold hover:underline truncate" style={{ color: theme.primary }}>
                    {event.website_url}
                  </a>
                </div>
              )}
            </div>

            {/* Quick Design Shortcuts */}
            <div className="pt-2 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.textMuted }}>
                Quick Creative Shortcuts
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(isWedding
                  ? ['Invitations', 'Welcome Boards', 'Table Cards', 'Main Stage Backdrops']
                  : isBirthday
                    ? ['Invitations', 'Main Stage Backdrops', 'Photo Booth Backdrops', 'Social Media Posts']
                    : isTech
                      ? ['Main Stage Backdrops', 'ID Cards', 'Roll-up Standees', 'Participation Certificates']
                      : ['Posters', 'Roll-up Standees', 'ID Cards', 'Participation Certificates']
                ).map((sub) => (
                  <button
                    key={sub}
                    onClick={() => navigate(`/events/${eventId}/design-studio?preset=${encodeURIComponent(sub)}`)}
                    className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition hover:opacity-85"
                    style={{ backgroundColor: theme.softSurface, color: theme.primary }}
                  >
                    + {sub}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live Registration Analytics Chart */}
          <div
            className={`lg:col-span-2 border p-6 flex flex-col ${cardCls}`}
            style={{ backgroundColor: theme.cardBg, borderColor: theme.cardBorder }}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold" style={{ fontFamily: theme.headingFont, color: theme.textPrimary }}>
                  {isWedding || isBirthday ? 'RSVP & Guest Growth' : 'Registration Momentum'}
                </h3>
                <p className="text-xs" style={{ color: theme.textMuted }}>
                  Styled dynamically to match your {theme.name} theme
                </p>
              </div>
              <button
                onClick={() => navigate(`/events/${eventId}/analytics`)}
                className="text-xs font-bold hover:underline"
                style={{ color: theme.primary }}
              >
                Full Analytics →
              </button>
            </div>
            <div className="h-60 flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id={`grad-${event.id}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={theme.primary} stopOpacity={theme.isDark ? 0.55 : 0.32} />
                      <stop offset="95%" stopColor={theme.primary} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme.isDark ? '#1E2A52' : '#E2E8F0'} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: theme.textMuted }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: theme.textMuted }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.cardBorder,
                      color: theme.textPrimary,
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name={isWedding || isBirthday ? 'Guests' : 'Registrations'}
                    stroke={theme.accent}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill={`url(#grad-${event.id})`}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* All Event Modules */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-extrabold" style={{ fontFamily: theme.headingFont, color: theme.textPrimary }}>
              Event Modules & Operations
            </h2>
            <span className="text-xs font-medium" style={{ color: theme.textMuted }}>
              Unified management tools styled for this event
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {modules.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.path}
                  onClick={() => navigate(`/events/${eventId}/${m.path}`)}
                  className={`group flex items-center justify-between gap-3 border p-4 text-left transition-all hover:-translate-y-0.5 ${cardCls}`}
                  style={{
                    backgroundColor: m.featured ? (theme.isDark ? '#151F42' : theme.softSurface) : theme.cardBg,
                    borderColor: m.featured ? theme.primary : theme.cardBorder,
                    boxShadow: m.featured ? `0 8px 24px -10px ${theme.glowColor}` : undefined,
                  }}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="rounded-xl p-3 shrink-0 transition-transform group-hover:scale-105"
                      style={{
                        background: m.featured
                          ? `linear-gradient(135deg, ${theme.primary}, ${theme.secondary})`
                          : theme.softSurface,
                        color: m.featured ? '#FFFFFF' : theme.primary,
                      }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm truncate" style={{ color: theme.textPrimary, fontFamily: theme.headingFont }}>
                        {m.title}
                      </h3>
                      <p className="text-[11px] truncate mt-0.5" style={{ color: theme.textMuted }}>
                        {m.desc}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition" style={{ color: theme.primary }} />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <ThemeCustomizerModal
        open={customizerOpen}
        onClose={() => setCustomizerOpen(false)}
        event={event}
        onSaved={async (updated) => {
          setData((prev: any) => ({ ...prev, event: updated }));
          await refreshEvents();
        }}
      />
    </div>
  );
}
