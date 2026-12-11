import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { LogBox, StatusBar, Text, TouchableOpacity, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { useAppFonts } from "@/src/theme/fonts";
import { AuthProvider } from "@/src/lib/authContext";
import { AuthGate } from "@/src/components/AuthGate";
import { NotificationBanner } from "@/src/components/NotificationBanner";
import { PushNotifications } from "@/src/components/PushNotifications";
import { ToastProvider } from "@/src/components/Toast";
import { colors } from "@/src/theme/tokens";
// Importing this runs i18n.ts's top-level i18n.use(...).init(...) call, so
// translations are ready before any screen renders. loadSavedLanguage()
// then applies the user's previously chosen language, if any.
import { loadSavedLanguage } from "@/src/lib/i18n";

LogBox.ignoreAllLogs(true);

// Shown instead of the app when a screen crashes while rendering (Expo Router
// calls this for errors below the root layout). It renders outside the app's
// providers, so it only uses plain React Native views.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  if (__DEV__) console.warn("[ErrorBoundary]", error);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, backgroundColor: colors.background }}>
      <Text style={{ fontSize: 20, fontWeight: "700", color: colors.ink, textAlign: "center" }}>
        Something went wrong
      </Text>
      <Text style={{ fontSize: 15, color: colors.muted, textAlign: "center", marginTop: 8 }}>
        Please try again. If it keeps happening, restart the app.
      </Text>
      <TouchableOpacity
        onPress={retry}
        style={{ marginTop: 24, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12, backgroundColor: colors.primary }}
        testID="error-retry"
      >
        <Text style={{ color: colors.background, fontWeight: "700", fontSize: 16 }}>Try again</Text>
      </TouchableOpacity>
    </View>
  );
}

// Keep the native splash visible until icon fonts register (prewarm).
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [iconLoaded, iconError] = useIconFonts();
  const { ready: appFontsReady } = useAppFonts();

  useEffect(() => {
    if ((iconLoaded || iconError) && appFontsReady) {
      SplashScreen.hideAsync();
    }
  }, [iconLoaded, iconError, appFontsReady]);

  // Fire-and-forget: applies a saved language preference (if any) once
  // storage has been read. Not awaited/blocking — the app already defaults
  // to English via i18n.ts's `lng: "en"`, so there's nothing to gate
  // rendering on here. Deliberately NOT wrapped in a "return null while
  // loading" pattern, since that's exactly what caused the earlier
  // "Attempted to navigate before mounting the Root Layout" crash.
  useEffect(() => {
    loadSavedLanguage();
  }, []);

  // IMPORTANT: do NOT return null here while fonts are loading. Expo Router
  // requires the root layout to mount a navigator (<Stack> below) on the
  // very first render — the native splash screen already covers the
  // loading period visually, so there's no flash of unstyled content from
  // mounting the tree immediately instead of waiting.

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <ToastProvider>
            <StatusBar barStyle="dark-content" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: "slide_from_right",
              }}
            />
            <AuthGate />
            <NotificationBanner />
            <PushNotifications />
          </ToastProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}