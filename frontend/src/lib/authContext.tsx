// Auth context — gates app-level routes, exposes current user + refresh.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { auth } from "./api";
import { clearCache, readCache, writeCache } from "./cache";
import { unregisterFromPush } from "./push";
import type { Profile } from "./types";

type AuthState = {
  user: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const CURRENT_USER_KEY = "currentUser";

const Ctx = createContext<AuthState>({
  user: null, loading: true, refresh: async () => {}, signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const userId = useRef<string | null>(null);
  useEffect(() => { userId.current = user?.id ?? null; }, [user]);

  const refresh = useCallback(async () => {
    // On failure (offline, server hiccup) keep whoever is signed in rather
    // than bouncing them to the login screen.
    const u = await auth.currentUser().catch((e) => {
      console.warn("[auth] could not load the current user", e);
      return undefined;
    });
    if (u !== undefined) {
      // Same data keeps the same object, so screens don't all reload for nothing
      // when the fresh copy replaces the cached one.
      setUser((prev) => (JSON.stringify(prev) === JSON.stringify(u) ? prev : u));
      if (u) writeCache(CURRENT_USER_KEY, u);
      else clearCache();
    }
    setLoading(false);
  }, []);

  // Always clears the local user, even if the server sign-out call fails
  // (e.g. offline). Screens navigate to /auth/login afterwards.
  const signOut = useCallback(async () => {
    await unregisterFromPush();
    try {
      await auth.signOut();
    } catch (e) {
      console.warn("[auth] sign out failed", e);
    } finally {
      setUser(null);
      clearCache();
    }
  }, []);

  // Open with the last signed-in user straight away, then check with the server.
  useEffect(() => {
    (async () => {
      const cached = await readCache<Profile>(CURRENT_USER_KEY);
      if (cached) {
        setUser(cached);
        setLoading(false);
      }
      await refresh();
    })();
  }, [refresh]);

  // Session ended (expired/revoked JWT, 401 from the API, or logout): clear
  // the user so AuthGate sends them to the login screen.
  useEffect(() => auth.onSignedOut(() => {
    setUser(null);
    clearCache();
  }), []);

  // Another account signed in on this device (e.g. the admin console): load
  // that account, otherwise screens would act as the old user and the server
  // would reject it (RLS checks auth.uid()).
  useEffect(() => auth.onSignedIn((id) => {
    if (id !== userId.current) refresh();
  }), [refresh]);

  // Re-check the account whenever the app comes back to the foreground, so a
  // ban or suspension made while it was open takes effect (AuthGate).
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && userId.current) refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const value = useMemo(() => ({ user, loading, refresh, signOut }), [user, loading, refresh, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
