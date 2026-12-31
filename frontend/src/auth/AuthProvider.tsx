import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError, LOGGED_OUT_EVENT } from "../api/client";

export type Me = { id: number; username: string; display_name: string };

type AuthState = {
  status: "checking" | "in" | "out";
  me: Me | null;
  login: (username: string, password: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<AuthState["status"]>("checking");

  useEffect(() => {
    let alive = true;
    api<Me>("/auth/me")
      .then((m) => alive && (setMe(m), setStatus("in")))
      .catch(() => alive && setStatus("out"));
    const onLoggedOut = () => (setMe(null), setStatus("out"));
    window.addEventListener(LOGGED_OUT_EVENT, onLoggedOut);
    return () => {
      alive = false;
      window.removeEventListener(LOGGED_OUT_EVENT, onLoggedOut);
    };
  }, []);

  const login = useCallback(async (username: string, password: string, code: string) => {
    const m = await api<Me>("/auth/login", { method: "POST", body: JSON.stringify({ username, password, code }) });
    setMe(m);
    setStatus("in");
  }, []);

  const logout = useCallback(async () => {
    try {
      await api<void>("/auth/logout", { method: "POST" });
    } catch (e) {
      // Already logged out on the server is fine; anything else still ends the session here.
      if (!(e instanceof ApiError)) throw e;
    }
    setMe(null);
    setStatus("out");
  }, []);

  const value = useMemo(() => ({ status, me, login, logout }), [status, me, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
