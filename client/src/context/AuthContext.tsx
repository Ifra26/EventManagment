import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch, getAuthToken, setAuthToken } from '../lib/api';
import type { Event, User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  events: Event[];
  activeEventId: string;
  setActiveEventId: (id: string) => void;
  refreshEvents: () => Promise<Event[]>;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (payload: any) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<Event[]>([]);
  const [activeEventId, setActiveEventIdState] = useState<string>(
    () => localStorage.getItem('xegva_active_event') || localStorage.getItem('eventra_active_event') || ''
  );

  const setActiveEventId = useCallback((id: string) => {
    setActiveEventIdState(id);
    if (id) localStorage.setItem('xegva_active_event', id);
    else {
      localStorage.removeItem('xegva_active_event');
      localStorage.removeItem('eventra_active_event');
    }
  }, []);

  const refreshEvents = useCallback(async (): Promise<Event[]> => {
    if (!getAuthToken()) {
      setEvents([]);
      return [];
    }
    try {
      const res = await apiFetch<{ events: Event[] }>('/api/events');
      setEvents(res.events);
      if (res.events.length > 0) {
        const stored = localStorage.getItem('xegva_active_event') || localStorage.getItem('eventra_active_event');
        if (!stored || !res.events.some((e) => e.id === stored)) {
          setActiveEventId(res.events[0].id);
        }
      } else {
        setActiveEventId('');
      }
      return res.events;
    } catch {
      return [];
    }
  }, [setActiveEventId]);

  const refreshUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: User }>('/api/auth/me');
      setUser(data.user);
      await refreshEvents();
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshEvents]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(data.token);
    setUser(data.user);
    await refreshEvents();
  };

  const signup = async (payload: any) => {
    const data = await apiFetch<{ token: string; user: User }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(data.token);
    setUser(data.user);
    await refreshEvents();
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
    setEvents([]);
    setActiveEventId('');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        events,
        activeEventId,
        setActiveEventId,
        refreshEvents,
        refreshUser,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
