import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, SESSION_EXPIRED, TOKEN_KEY, unwrap } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));
  const [loadFailed, setLoadFailed] = useState(false);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  /** Store the result of /auth/login or /auth/verify-email. */
  const startSession = useCallback((payload) => {
    localStorage.setItem(TOKEN_KEY, payload.access_token);
    setUser(payload.user);
    return payload.user;
  }, []);

  const refreshMe = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) { setLoading(false); return; }
    setLoading(true);
    setLoadFailed(false);
    try { setUser(unwrap(await api.get('/auth/me'))); }
    // A 401 clears the session through SESSION_EXPIRED. Any other failure must not log the user out.
    catch (error) { if (error.response?.status !== 401) setLoadFailed(true); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { refreshMe(); }, [refreshMe]);

  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED, clearSession);
    return () => window.removeEventListener(SESSION_EXPIRED, clearSession);
  }, [clearSession]);

  const login = useCallback(
    async (email, password) => startSession(unwrap(await api.post('/auth/login', { email, password }))),
    [startSession],
  );

  /** Ends the session on screen at once. The server cancels the token in the background. */
  const logout = useCallback(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    clearSession();
    if (token) api.post('/auth/logout', null, { headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, loading, loadFailed, login, logout, startSession, clearSession, setUser, refreshMe }),
    [user, loading, loadFailed, login, logout, startSession, clearSession, refreshMe],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
