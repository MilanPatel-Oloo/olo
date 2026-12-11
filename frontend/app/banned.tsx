// Shown instead of the app while the signed-in account is banned or suspended
// (AuthGate sends them here and won't let them leave). Only Log out, plus
// "Check again" for a suspension that may have ended.

import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAuth } from "@/src/lib/authContext";
import { accountRestriction } from "@/src/lib/authShared";
import { AppText } from "@/src/components/AppText";
import { Button, ScreenContainer } from "@/src/components/ui";
import { colors, radius } from "@/src/theme/tokens";

export default function Banned() {
  const router = useRouter();
  const { user, refresh, signOut } = useAuth();
  const [checking, setChecking] = useState(false);
  const restriction = accountRestriction(user);
  const suspended = restriction?.kind === "suspended";

  const logout = async () => {
    await signOut();
    router.replace("/auth/login");
  };

  const checkAgain = async () => {
    setChecking(true);
    try { await refresh(); } finally { setChecking(false); }
  };

  return (
    <ScreenContainer>
      <View style={styles.body} testID="banned-screen">
        <View style={styles.icon}>
          <Ionicons name={suspended ? "time-outline" : "ban"} size={40} color={colors.danger} />
        </View>
        <AppText variant="display" style={styles.center}>
          {suspended ? "Account suspended" : "Account banned"}
        </AppText>
        <AppText variant="body" color={colors.muted} style={[styles.center, { marginTop: 10 }]}>
          {suspended
            ? `Your account has been suspended by Olo until ${new Date(restriction.until).toLocaleString()}. You can't browse, post ads or chat until then.`
            : "Your account has been banned by Olo for breaking the rules. You can't browse, post ads or chat with this account."}
        </AppText>
        <AppText variant="caption" color={colors.muted} style={[styles.center, { marginTop: 10 }]}>
          If you think this is a mistake, contact Olo support.
        </AppText>

        <View style={styles.actions}>
          {suspended && (
            <Button title="Check again" variant="outline" fullWidth loading={checking} onPress={checkAgain} testID="banned-check" />
          )}
          <Button title="Log out" variant="danger" fullWidth icon="log-out-outline" onPress={logout} testID="banned-logout" />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  icon: {
    width: 80, height: 80, borderRadius: radius.pill, marginBottom: 20,
    alignItems: "center", justifyContent: "center", backgroundColor: colors.danger + "18",
  },
  center: { textAlign: "center" },
  actions: { alignSelf: "stretch", gap: 12, marginTop: 28 },
});
