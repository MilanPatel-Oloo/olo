// Entry gate: check onboarding + auth state, then route.

import { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { storage } from "@/src/utils/storage";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { Loader } from "@/src/components/Loader";
import { useAppFonts } from "@/src/theme/fonts";
import { colors } from "@/src/theme/tokens";

const ONBOARDED_KEY = "oloo.onboarded";

export default function Index() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { ready: fontsReady } = useAppFonts();

  useEffect(() => {
    if (loading) return;
    (async () => {
      const onboarded = await storage.getItem<boolean>(ONBOARDED_KEY, false);
      if (!onboarded) {
        router.replace("/onboarding");
        return;
      }
      if (!user) {
        router.replace("/auth/login");
        return;
      }
      router.replace("/(tabs)/home");
    })();
  }, [loading, user, router]);

  return (
    <View style={styles.splash} testID="splash-screen">
      {/* Same image, size and centre as the native splash (app.json:
          splash-image.png at imageWidth 200 on white), so the hand-off
          doesn't jump. */}
      <Image source={require("@/assets/images/splash-image.png")} style={styles.logo} />
      <View style={styles.below}>
        {/* This screen mounts while the fonts are still downloading. Text sized
            for the fallback font gets clipped on Android once the wider real
            font applies, so it waits for the fonts. */}
        {fontsReady && (
          <AppText variant="caption" color={colors.muted}>
            Buy. Sell. Nearby.
          </AppText>
        )}
        <Loader compact color={colors.primary} style={{ marginTop: 20 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  logo: { width: 200, height: 200 },
  // Below the centred logo (its artwork ends ~70dp under the centre), without
  // pushing it off centre.
  below: { position: "absolute", top: "50%", marginTop: 80, alignItems: "center" },
});
