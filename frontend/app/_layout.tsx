import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { LogBox, StatusBar } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { useAppFonts } from "@/src/theme/fonts";
import { AuthProvider } from "@/src/lib/authContext";
import { ToastProvider } from "@/src/components/Toast";
import { colors } from "@/src/theme/tokens";

LogBox.ignoreAllLogs(true);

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

  // IMPORTANT: do NOT return null here while fonts are loading. Expo Router
  // requires the root layout to mount a navigator (<Stack> below) on the
  // very first render — returning null instead skips that entirely, which
  // is what caused "Attempted to navigate before mounting the Root Layout
  // component" whenever any nested layout (e.g. admin/_layout.tsx) tried to
  // navigate while this component was still returning null. The native
  // splash screen (SplashScreen.preventAutoHideAsync() above) already
  // covers the loading period visually, so there's no flash of unstyled
  // content from mounting the tree immediately instead of waiting.

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <ToastProvider>
            <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: "slide_from_right",
              }}
            />
          </ToastProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
