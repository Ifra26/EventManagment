import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  User as UserIcon,
  CalendarDays,
  Users,
  Tags,
  Mail,
  CreditCard,
  Palette,
  CheckSquare,
  Megaphone,
  UserCog,
  BarChart3,
  Settings,
  Bell,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  Check,
  Plus,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import type { NotificationItem } from '../types';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, events, activeEventId, setActiveEventId, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const match = location.pathname.match(/^\/events\/([^/]+)/);
    if (match && match[1] && match[1] !== 'new' && events.some((e) => e.id === match[1])) {
      if (activeEventId !== match[1]) {
        setActiveEventId(match[1]);
      }
    }
  }, [location.pathname, events, activeEventId, setActiveEventId]);

  const fetchNotifications = async () => {
    try {
      const res = await apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>('/api/notifications');
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
  }, []);

  const markAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'PUT' });
    fetchNotifications();
  };

  const handleNotifClick = async (n: NotificationItem) => {
    if (!n.is_read) {
      await apiFetch(`/api/notifications/${n.id}/read`, { method: 'PUT' });
    }
    setNotifOpen(false);
    fetchNotifications();
    if (n.link) navigate(n.link);
  };

  const activeEvent = events.find((e) => e.id === activeEventId) || events[0];
  const eid = activeEvent?.id || '';

  const navGroups: Array<{
    heading: string;
    items: Array<{ label: string; to: string; icon: React.ComponentType<{ className?: string }>; exact?: boolean; needsEvent?: boolean }>;
  }> = [
    {
      heading: 'Overview',
      items: [
        { label: 'Dashboard', to: '/', icon: LayoutDashboard, exact: true },
        { label: 'My Profile', to: '/profile', icon: UserIcon },
        { label: 'My Events', to: '/events', icon: CalendarDays },
      ],
    },
    {
      heading: 'People & Comms',
      items: [
        { label: 'Participants', to: eid ? `/events/${eid}/participants` : '/events', icon: Users, needsEvent: true },
        { label: 'Categories', to: eid ? `/events/${eid}/categories` : '/events', icon: Tags, needsEvent: true },
        { label: 'Email Center', to: eid ? `/events/${eid}/emails` : '/events', icon: Mail, needsEvent: true },
        { label: 'Announcements', to: eid ? `/events/${eid}/announcements` : '/events', icon: Megaphone, needsEvent: true },
      ],
    },
    {
      heading: 'Credentials & Check-In',
      items: [
        { label: 'ID Cards', to: eid ? `/events/${eid}/id-cards` : '/events', icon: CreditCard, needsEvent: true },
        { label: 'Design Studio', to: eid ? `/events/${eid}/design-studio` : '/events', icon: Palette, needsEvent: true },
        { label: 'Attendance', to: eid ? `/events/${eid}/attendance` : '/events', icon: CheckSquare, needsEvent: true },
      ],
    },
    {
      heading: 'Operations & System',
      items: [
        { label: 'Team Management', to: eid ? `/events/${eid}/team` : '/events', icon: UserCog, needsEvent: true },
        { label: 'Analytics & Reports', to: eid ? `/events/${eid}/analytics` : '/events', icon: BarChart3, needsEvent: true },
        { label: 'Settings', to: '/settings', icon: Settings },
      ],
    },
  ];

  const handleEventSwitch = (newId: string) => {
    setActiveEventId(newId);
    const subMatch = location.pathname.match(/^\/events\/[^/]+(\/.*)?$/);
    if (subMatch) {
      const subPath = subMatch[1] || '';
      navigate(`/events/${newId}${subPath}`);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50/80 text-slate-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-[272px] bg-gradient-to-b from-slate-950 via-[#0d1326] to-slate-950 text-slate-200 flex flex-col border-r border-slate-800/70 transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/')}>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-white/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-white">Eventra</span>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-indigo-300/90">
                Event Lifecycle OS
              </p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-3.5 border-b border-white/10">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Active Event Workspace
            </label>
            {activeEvent && (
              <span
                className="h-2 w-2 rounded-full ring-2 ring-white/20"
                style={{ backgroundColor: activeEvent.theme_color || '#6366f1' }}
              />
            )}
          </div>
          {events.length > 0 ? (
            <div className="relative">
              <select
                value={activeEvent?.id || ''}
                onChange={(e) => handleEventSwitch(e.target.value)}
                className="w-full appearance-none rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 pr-8 text-xs font-semibold text-white hover:bg-white/10 focus:border-indigo-400 focus:outline-none transition"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id} className="bg-slate-900 text-white">
                    {ev.name} ({ev.status})
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-3 h-3.5 w-3.5 text-slate-400" />
            </div>
          ) : (
            <button
              onClick={() => navigate('/events?new=1')}
              className="w-full rounded-xl border border-dashed border-slate-700 px-3 py-2.5 text-xs font-medium text-slate-300 hover:border-indigo-400 hover:text-white transition text-left"
            >
              + Create your first event
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {navGroups.map((group) => (
            <div key={group.heading}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const disabled = item.needsEvent && !eid;
                  return (
                    <NavLink
                      key={item.label}
                      to={item.to}
                      end={item.exact}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `group flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
                          disabled
                            ? 'opacity-40 hover:bg-white/5'
                            : isActive
                              ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-900/40 ring-1 ring-white/15'
                              : 'text-slate-300 hover:bg-white/5 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0 transition-transform group-hover:scale-105" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 border border-white/10 px-3 py-2.5">
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt={user.full_name} className="h-9 w-9 rounded-full object-cover ring-2 ring-indigo-500/40" />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-sky-500 text-white font-bold text-sm shadow">
                {user?.full_name?.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{user?.full_name}</p>
              <p className="truncate text-[11px] text-slate-400">{user?.designation || user?.email}</p>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400 transition"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            {activeEvent ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-3 w-3 rounded-full shrink-0 ring-4 ring-slate-100"
                  style={{ backgroundColor: activeEvent.theme_color || '#4f46e5' }}
                />
                <span className="truncate text-sm font-bold text-slate-800">{activeEvent.name}</span>
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    activeEvent.status === 'Ongoing'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : activeEvent.status === 'Upcoming'
                        ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {activeEvent.status === 'Ongoing' && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                  {activeEvent.status}
                </span>
              </div>
            ) : (
              <span className="text-sm font-semibold text-slate-600">Organizer Workspace</span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => navigate('/events?new=1')}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 transition"
            >
              <Plus className="h-3.5 w-3.5" /> New Event
            </button>

            {activeEvent && (
              <button
                onClick={() => navigate(`/events/${activeEvent.id}`)}
                className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Workspace <ExternalLink className="h-3 w-3 text-slate-400" />
              </button>
            )}

            <div className="relative">
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 transition"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-2xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-slate-50/70">
                    <span className="text-sm font-bold text-slate-900">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        <Check className="h-3.5 w-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-400">You're all caught up!</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => handleNotifClick(n)}
                          className={`w-full text-left px-4 py-3.5 hover:bg-slate-50 transition flex gap-3 ${
                            !n.is_read ? 'bg-indigo-50/40' : ''
                          }`}
                        >
                          <span
                            className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                              n.type === 'email_failed'
                                ? 'bg-rose-500'
                                : !n.is_read
                                  ? 'bg-indigo-600'
                                  : 'bg-slate-300'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-900">{n.title}</p>
                            <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                            <p className="text-[10px] text-slate-400 mt-1">
                              {new Date(n.created_at).toLocaleString()}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
