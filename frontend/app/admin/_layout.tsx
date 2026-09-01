import { Stack, useRootNavigationState, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { View, ActivityIndicator } from "react-native";
import { adminApi } from "@/src/lib/api";
import { colors } from "@/src/theme/tokens";

export default function AdminLayout() {
  const router = useRouter();
  // Waiting on this before navigating is the actual fix: calling
  // router.replace() before the root navigator has finished mounting
  // throws "Attempted to navigate before mounting the Root Layout
  // component," and the resulting retry/error cycle is what was showing up
  // as the separate "Maximum update depth exceeded" crash right alongside
  // it. rootNavigationState.key is only set once the navigator is ready.
  const rootNavigationState = useRootNavigationState();
  const [checking, setChecking] = useState(true);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    if (!rootNavigationState?.key) return; // navigator not ready yet — wait

    (async () => {
      const admin = await adminApi.current();
      if (!admin) {
        router.replace("/admin/login");
        setOk(false);
      } else {
        setOk(true);
      }
      setChecking(false);
    })();
  }, [rootNavigationState?.key, router]);

  if (checking) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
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
