import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../api";
import { normalizePhone } from "../utils/phone";

const TOKEN_KEY = "ck_token";
const USER_KEY = "ck_user";
const AuthContext = createContext(null);

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY)) || null;
  } catch {
    return null;
  }
}

function decodeToken(token) {
  try {
    const middle = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(escape(atob(middle))));
  } catch {
    return {};
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(readStoredUser);
  const [ready, setReady] = useState(false);

  const saveSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setReady(true);
  }, []);

  const login = useCallback(async (phone, password) => {
    const cleanPhone = normalizePhone(phone);
    const result = await api.post("/api/auth/login", { phone: cleanPhone, password });
    const claims = decodeToken(result.token);
    let nextUser = { id: claims.id, role: claims.role, phone: cleanPhone };
    try {
      const me = await api.get("/api/auth/me", { token: result.token });
      nextUser = { ...nextUser, ...(me?.user || me || {}) };
    } catch (error) {
      if (error.status !== 0) throw error;
    }
    saveSession(result.token, nextUser);
    return nextUser;
  }, [saveSession]);

  const register = useCallback(async ({ name, phone, password, role }) => {
    const cleanPhone = normalizePhone(phone);
    await api.post("/api/auth/register", { name: name.trim(), phone: cleanPhone, password, role });
    const nextUser = await login(cleanPhone, password);
    const withName = { ...nextUser, name: name.trim() };
    saveSession(localStorage.getItem(TOKEN_KEY), withName);
    return withName;
  }, [login, saveSession]);

  useEffect(() => {
    let active = true;
    async function restore() {
      if (!token) {
        if (active) setReady(true);
        return;
      }
      const claims = decodeToken(token);
      if (claims.exp && claims.exp * 1000 <= Date.now()) {
        logout();
        return;
      }
      try {
        const me = await api.get("/api/auth/me", { token });
        if (!active) return;
        const nextUser = { ...(user || {}), ...(me?.user || me || {}), id: claims.id ?? me?.user?.id, role: claims.role ?? me?.user?.role };
        localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
        setUser(nextUser);
      } catch (error) {
        if (active && error.status === 401) logout();
      } finally {
        if (active) setReady(true);
      }
    }
    restore();
    return () => { active = false; };
    // Session restoration intentionally runs only when the token changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, logout]);

  useEffect(() => {
    if (!token) return undefined;
    const { exp } = decodeToken(token);
    if (!exp) return undefined;
    const delay = Math.max(0, exp * 1000 - Date.now());
    const timer = window.setTimeout(logout, delay);
    return () => window.clearTimeout(timer);
  }, [token, logout]);

  useEffect(() => {
    const onUnauthorized = () => logout();
    const onStorage = (event) => {
      if (![TOKEN_KEY, USER_KEY].includes(event.key)) return;
      const nextToken = localStorage.getItem(TOKEN_KEY);
      setToken(nextToken);
      setUser(readStoredUser());
      if (!nextToken) setReady(true);
    };
    window.addEventListener("ck:unauthorized", onUnauthorized);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("ck:unauthorized", onUnauthorized);
      window.removeEventListener("storage", onStorage);
    };
  }, [logout]);

  const value = useMemo(() => ({ user, token, ready, login, register, logout }), [user, token, ready, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
