import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import axios from 'axios';
import { api, http } from '../services/api';
import type { AuthUser, Language } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthUser>;
  /** Creates a private key protected by the PIN; the returned user carries the key once. */
  createKey: (pin: string, language: Language) => Promise<AuthUser>;
  restoreKey: (privateKey: string, pin: string) => Promise<AuthUser>;
  unlock: (pin: string) => Promise<void>;
  lock: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const GUEST: AuthUser = { anonymous: true, role: 'user', userId: null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setUser(await api.auth.me());
    } catch {
      setUser(GUEST);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // When the server says the device has locked itself (after a quiet pause), show the lock screen.
  useEffect(() => {
    const id = http.interceptors.response.use(undefined, (error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.status === 423) {
        setUser((current) => (current && !current.anonymous ? { ...current, locked: true } : current));
      }
      return Promise.reject(error);
    });
    return () => http.interceptors.response.eject(id);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const signIn = (next: AuthUser) => {
      // The one-time key is handed back to the caller but never kept in app state.
      const { privateKey: _privateKey, ...rest } = next;
      setUser(rest);
      return next;
    };
    return {
      user,
      loading,
      refresh,
      login: async (email, password) => signIn(await api.auth.login({ email, password })),
      createKey: async (pin, language) => signIn(await api.auth.createKey({ pin, language })),
      restoreKey: async (privateKey, pin) => signIn(await api.auth.restoreKey({ privateKey, pin })),
      unlock: async (pin) => {
        await api.auth.unlock(pin);
        setUser((current) => (current ? { ...current, locked: false } : current));
      },
      lock: async () => {
        await api.auth.lock();
        setUser((current) => (current ? { ...current, locked: true } : current));
      },
      logout: async () => {
        await api.auth.logout();
        setUser(GUEST);
      }
    };
  }, [user, loading, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
