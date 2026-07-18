// Entry gate: check onboarding + auth state, then route.

import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { storage } from "@/src/utils/storage";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { colors, fonts } from "@/src/theme/tokens";

const ONBOARDED_KEY = "oloo.onboarded";

export default function Index() {
  const router = useRouter();
  const { user, loading } = useAuth();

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
      <View style={styles.logoRow}>
        <AppText style={styles.brand}>Oloo</AppText>
        <View style={styles.plus}>
          <AppText style={styles.plusText}>+</AppText>
        </View>
      </View>
      <AppText variant="caption" color={colors.background} style={{ marginTop: 12, opacity: 0.65 }}>
        Buy. Sell. Nearby.
      </AppText>
      <ActivityIndicator color={colors.secondary} style={{ marginTop: 32 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  brand: {
    fontFamily: fonts.display,
    fontSize: 64,
    color: colors.secondary,
    letterSpacing: -2,
  },
  plus: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: colors.secondary,
    alignItems: "center", justifyContent: "center",
    marginLeft: 4, marginTop: 6,
  },
  plusText: {
    fontFamily: fonts.display,
    fontSize: 34, color: colors.primaryDark, lineHeight: 38,
  },
});
