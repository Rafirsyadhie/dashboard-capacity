import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { api, ApiError, setUnauthorizedHandler } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const me = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return (await api.get('/auth/me')).user;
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

  // Drops the previous user's cached data but keeps the ['auth', 'me'] query itself.
  // Removing that query (e.g. with qc.clear()) detaches this provider's observer, so the
  // new value set below would never reach the UI and login would bounce back to /login.
  const dropOtherUsersData = useCallback(() => qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' }), [qc]);

  // Without these, signing out on a record page and letting someone else sign in sent the
  // second user to the first user's page, often "You do not have access" (fixed 2026-11-30).
  const signedOut = useRef(false);
  const previousUser = useRef(null);
  useEffect(() => {
    if (me.data) previousUser.current = me.data.username;
  }, [me.data]);
  const sessionEnd = useCallback(() => ({ signedOut: signedOut.current, previousUser: previousUser.current }), []);

  const login = useCallback(
    async (username, password) => {
      const { user } = await api.post('/auth/login', { username, password });
      dropOtherUsersData();
      signedOut.current = false;
      qc.setQueryData(['auth', 'me'], user);
      return user;
    },
    [qc, dropOtherUsersData],
  );

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined);
    dropOtherUsersData();
    signedOut.current = true;
    qc.setQueryData(['auth', 'me'], null);
  }, [qc, dropOtherUsersData]);

  const value = useMemo(() => {
    const user = me.data ?? null;
    return {
      user,
      loading: me.isLoading,
      can: (p) => !!user?.permissions.includes(p),
      login,
      logout,
      sessionEnd,
    };
  }, [me.data, me.isLoading, login, logout, sessionEnd]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
