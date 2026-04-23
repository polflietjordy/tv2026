import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Credentials } from "./types";

const STORAGE_KEY = "iptv.creds.v1";

interface AuthCtx {
  creds: Credentials | null;
  setCreds: (c: Credentials | null) => void;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | undefined>(undefined);

function loadCreds(): Credentials | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.host === "string" && typeof parsed.username === "string" && typeof parsed.password === "string") {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [creds, setCredsState] = useState<Credentials | null>(() => loadCreds());

  const setCreds = useCallback((c: Credentials | null) => {
    setCredsState(c);
    if (c) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const logout = useCallback(() => setCreds(null), [setCreds]);

  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setCredsState(loadCreds());
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const value = useMemo(() => ({ creds, setCreds, logout }), [creds, setCreds, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}
