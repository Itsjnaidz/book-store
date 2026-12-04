import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "../api/endpoints.js";
import { setUnauthorizedHandler, tokenStore } from "../api/client.js";

const AuthContext = createContext(null);
const USER_KEY = "bookstore_user"; // untrusted cache, only for offline display

const readCachedUser = () => {
  try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
};
const writeCachedUser = (u) => {
  try { u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY); } catch { /* ignore */ }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (tokenStore.get() ? readCachedUser() : null));
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    writeCachedUser(null);
    setUser(null);
  }, []);

  // Verify the stored token with the server on startup (the server is the source of truth).
  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) { setLoading(false); return undefined; }
    const controller = new AbortController();
    authApi
      .me(controller.signal)
      .then(({ data }) => { setUser(data); writeCachedUser(data); })
      .catch((err) => {
        if (err.name === "AbortError") return;
        if (err.status === 401) logout();
        // network error: keep the cached user so offline browsing still works
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [logout]);

  const applySession = useCallback(({ token, user: u }) => {
    tokenStore.set(token);
    writeCachedUser(u);
    setUser(u);
    return u;
  }, []);

  const login = useCallback(async (credentials) => applySession((await authApi.login(credentials)).data), [applySession]);
  const register = useCallback(async (payload) => applySession((await authApi.register(payload)).data), [applySession]);

  const value = useMemo(
    () => ({ user, loading, isAuthenticated: Boolean(user), isAdmin: user?.role === "admin", login, register, logout }),
    [user, loading, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
