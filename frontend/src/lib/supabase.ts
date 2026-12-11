// The Supabase client (keys from env.ts).

import "react-native-url-polyfill/auto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, Platform } from "react-native";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./env";

// A dropped connection makes fetch reject ("Failed to fetch" on web, "Network
// request failed" on native). Reads are retried once after a short pause;
// writes are not, since the first attempt may have reached the server.
const fetchWithRetry: typeof fetch = async (input, init) => {
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  try {
    return await fetch(input, init);
  } catch (e) {
    if (method !== "GET" && method !== "HEAD") throw e;
    await new Promise((r) => setTimeout(r, 800));
    return fetch(input, init);
  }
};

// A 401 from the database, storage or an edge function means the saved JWT
// was rejected (revoked session, deleted user, bad signature). Drop the
// session locally; the SIGNED_OUT event sends the user to the login screen
// (see AuthProvider). Auth endpoints are skipped so a wrong password at
// login never signs anyone out.
let droppingSession = false;
const fetchWithSessionCheck: typeof fetch = async (input, init) => {
  const res = await fetchWithRetry(input, init);
  const url = typeof input === "string" ? input : "url" in input ? input.url : input.href;
  if (res.status === 401 && !url.includes("/auth/v1/") && !droppingSession) {
    droppingSession = true;
    supabase.auth.signOut({ scope: "local" }).finally(() => { droppingSession = false; });
  }
  return res;
};

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage as any,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { fetch: fetchWithSessionCheck },
});

// On native, the token refresh timer only runs while the app is in the
// foreground (the browser handles this itself on web). Returning to the app
// refreshes straight away; if the refresh token has expired or been revoked,
// supabase-js signs out and the user lands on the login screen.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
