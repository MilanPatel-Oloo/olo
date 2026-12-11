import { Stack, usePathname, useRootNavigationState, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Loader } from "@/src/components/Loader";
import { adminApi, auth } from "@/src/lib/api";
import { colors } from "@/src/theme/tokens";

export default function AdminLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const rootNavigationState = useRootNavigationState();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!rootNavigationState?.key) return; // navigator not ready yet — wait

    (async () => {
      const admin = await adminApi.current();
      if (!admin) {
        // Only redirect if we're not already on the login screen itself —
        // otherwise tapping "Admin sign in" triggers this layout mounting
        // for the first time (since login.tsx lives inside this same
        // admin/ group), which immediately fires a second, redundant
        // navigation to the exact route already being navigated to. That
        // near-simultaneous double-navigation, while the admin route
        // segment is still mounting, was the actual cause of "Attempted to
        // navigate before mounting the Root Layout component."
        if (pathname !== "/admin/login") {
          router.replace("/admin/login");
        }
      }
      setChecking(false);
    })();
  }, [rootNavigationState?.key, router, pathname]);

  // Session ended while in the admin area (expired/rejected JWT or logout).
  const onLoginScreen = pathname === "/admin/login";
  useEffect(() => {
    if (onLoginScreen) return;
    return auth.onSignedOut(() => router.replace("/admin/login"));
  }, [onLoginScreen, router]);

  if (checking) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Loader fill />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
