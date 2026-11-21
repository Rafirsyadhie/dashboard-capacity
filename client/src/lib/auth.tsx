import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { api, ApiError, setUnauthorizedHandler } from './api';

export type Permission =
  | 'dashboard.view'
  | 'records.view'
  | 'records.edit'
  | 'actions.edit'
  | 'import.run'
  | 'import.view'
  | 'reports.export'
  | 'audit.view'
  | 'users.manage'
  | 'settings.manage';

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  email: string | null;
  role: 'ADMIN' | 'CAPACITY' | 'VIEWER';
  roleName: string;
  teamName: string | null;
  permissions: Permission[];
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  can: (p: Permission) => boolean;
  login: (username: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const me = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return (await api.get<{ user: AuthUser }>('/auth/me')).user;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });

  useEffect(() => {
    // A 401 on any data request means the session expired: drop cached data.
    setUnauthorizedHandler(() => {
      qc.setQueryData(['auth', 'me'], null);
    });
  }, [qc]);

  const login = useCallback(
    async (username: string, password: string) => {
      const { user } = await api.post<{ user: AuthUser }>('/auth/login', { username, password });
      qc.clear();
      qc.setQueryData(['auth', 'me'], user);
      return user;
    },
    [qc],
  );

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined);
    qc.clear();
    qc.setQueryData(['auth', 'me'], null);
  }, [qc]);

  const value = useMemo<AuthState>(() => {
    const user = me.data ?? null;
    return {
      user,
      loading: me.isLoading,
      can: (p) => !!user?.permissions.includes(p),
      login,
      logout,
    };
  }, [me.data, me.isLoading, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
