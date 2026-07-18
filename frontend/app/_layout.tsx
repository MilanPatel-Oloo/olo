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

  if ((!iconLoaded && !iconError) || !appFontsReady) return null;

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
