// Route guard: every screen except the splash, onboarding and auth screens
// needs a signed-in user. Covers deep links / web URLs that skip the splash
// gate, and sessions that end while the app is open (expired or rejected JWT).
// Banned or suspended users are held on the /banned screen.
// The admin area has its own guard in app/admin/_layout.tsx.

import { useEffect } from "react";
import { useRootNavigationState, useRouter, useSegments } from "expo-router";
import { useAuth } from "@/src/lib/authContext";
import { accountRestriction } from "@/src/lib/authShared";

const PUBLIC_AREAS = new Set<string>(["", "onboarding", "auth", "admin"]);

export function AuthGate() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const navReady = !!useRootNavigationState()?.key;
  const area = segments[0] ?? "";

  useEffect(() => {
    if (loading || !navReady) return; // don't navigate before the root navigator mounts
    if (!user) {
      if (!PUBLIC_AREAS.has(area)) router.replace("/auth/login");
      return;
    }
    const restricted = !!accountRestriction(user);
    if (restricted && area !== "banned" && area !== "admin") router.replace("/banned");
    else if (!restricted && area === "banned") router.replace("/(tabs)/home");
  }, [user, loading, navReady, area, router]);

  return null;
}
