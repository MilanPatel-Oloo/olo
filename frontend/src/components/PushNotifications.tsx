// Connects phone notifications to the signed-in user: registers the device
// after login and opens the right screen when a notification is tapped.
// Mounted once in the root layout; renders nothing.

import { useEffect, useRef, useState } from "react";
import { usePathname, useRootNavigationState, useRouter, type Href } from "expo-router";
import { useAuth } from "@/src/lib/authContext";
import { registerForPush, subscribePushTaps } from "@/src/lib/push";

export function PushNotifications() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const navReady = !!useRootNavigationState()?.key;
  const pendingRoute = useRef<Href | null>(null);
  const [tapCount, setTapCount] = useState(0);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    registerForPush().catch((e) => console.warn("[push] could not register this device", e));
  }, [userId]);

  useEffect(() => subscribePushTaps((route) => {
    pendingRoute.current = route;
    setTapCount((n) => n + 1);
  }), []);

  useEffect(() => {
    const route = pendingRoute.current;
    if (!route || loading || !navReady) return;
    if (!userId) { // signed out: the screen wouldn't open, and AuthGate shows login
      pendingRoute.current = null;
      return;
    }
    // On launch the entry gate (app/index.tsx) is about to router.replace,
    // which would throw away a screen opened now. Wait until it has moved on.
    if (pathname === "/") return;
    pendingRoute.current = null;
    router.push(route);
  }, [tapCount, loading, navReady, userId, pathname, router]);

  return null;
}
