// Admin login (separate from user auth).

import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { adminApi } from "@/src/lib/api";
import { AppText } from "@/src/components/AppText";
import { Button, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius } from "@/src/theme/tokens";

export default function AdminLogin() {
  const router = useRouter();
  const { show } = useToast();
  const [email, setEmail] = useState("admin@oloo.plus");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      await adminApi.login(email.trim(), password);
      show("Signed in as admin", "success");
      router.replace("/admin/dashboard");
    } catch (e: any) {
      show(e?.message ?? "Invalid credentials", "error");
    } finally { setLoading(false); }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={styles.wrap}>
          <View style={styles.hero}>
            <View style={styles.badge}>
              <Ionicons name="shield-checkmark" size={26} color={colors.background} />
            </View>
            <AppText variant="display" style={{ marginTop: 20 }}>Admin Console</AppText>
            <AppText variant="body" color={colors.muted} style={{ marginTop: 6 }}>
              Manage listings, reports, users & verifications for Oloo+.
            </AppText>
          </View>

          <View style={{ marginTop: 32, gap: 16 }}>
            <View>
              <AppText variant="caption" style={{ marginBottom: 6 }}>Email</AppText>
              <TextInput
                testID="admin-email"
                value={email} onChangeText={setEmail}
                placeholder="admin@oloo.plus" placeholderTextColor={colors.muted}
                autoCapitalize="none" keyboardType="email-address"
                style={styles.input}
              />
            </View>
            <View>
              <AppText variant="caption" style={{ marginBottom: 6 }}>Password</AppText>
              <TextInput
                testID="admin-password"
                value={password} onChangeText={setPassword}
                placeholder="admin123" placeholderTextColor={colors.muted}
                secureTextEntry
                style={styles.input}
              />
            </View>
          </View>

          <Button
            testID="admin-login-btn"
            title="Sign in" size="lg" fullWidth
            onPress={submit} loading={loading} icon="log-in"
            style={{ marginTop: 24 }}
          />

          <AppText variant="caption" style={{ marginTop: 20, textAlign: "center" }}>
            Preview: admin@oloo.plus / admin123
          </AppText>
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 24, justifyContent: "center" },
  hero: { alignItems: "center" },
  badge: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primary,
    alignItems: "center", justifyContent: "center",
  },
  input: {
    height: 50, borderRadius: radius.md, paddingHorizontal: 14,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    fontFamily: fonts.body, fontSize: 15, color: colors.ink,
  },
});
