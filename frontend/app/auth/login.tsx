// Login screen — email or mobile number + password.

import React, { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { auth } from "@/src/lib/api";
import { isValidEmail, isValidIndianMobile } from "@/src/lib/authShared";
import { useAuth } from "@/src/lib/authContext";
import * as WebBrowser from "expo-web-browser";
import { PRIVACY_POLICY_URL, TERMS_URL } from "@/src/lib/constants";
import { SHOW_ADMIN_ENTRY } from "@/src/lib/features";
import { AppText } from "@/src/components/AppText";
import { Button, ScreenContainer } from "@/src/components/ui";
import { KeyboardAwareScrollView, KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function Login() {
  const router = useRouter();
  const { refresh } = useAuth();
  const { show } = useToast();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const signIn = async () => {
    const value = identifier.trim();
    if (!value || !password) {
      show("Enter your email or mobile number and password", "error");
      return;
    }
    if (value.includes("@") ? !isValidEmail(value) : !isValidIndianMobile(value)) {
      show("Enter a valid email or 10-digit mobile number", "error");
      return;
    }
    setLoading(true);
    try {
      await auth.signIn(value, password);
      await refresh();
      router.replace("/(tabs)/home");
    } catch (e: any) {
      show(e?.message || "Could not log in", "error");
    } finally { setLoading(false); }
  };

  return (
    <ScreenContainer>
      <KeyboardAwareScrollView contentContainerStyle={styles.content}>
          <View style={styles.logoRow}>
            <AppText style={styles.brand}>Olo</AppText>
          </View>

          <AppText variant="display" style={{ marginTop: 32 }}>Welcome back</AppText>
          <AppText variant="body" color={colors.muted} style={{ marginTop: 8 }}>
            Log in with your email or mobile number and password.
          </AppText>

          <View style={styles.field}>
            <AppText variant="caption" style={{ marginBottom: 6 }}>Email or mobile number</AppText>
            <View style={styles.inputWrap}>
              <Ionicons name="person-outline" size={18} color={colors.muted} />
              <KeyboardAwareTextInput
                testID="login-identifier-input"
                value={identifier}
                onChangeText={setIdentifier}
                placeholder="you@example.com or 98765 43210"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                returnKeyType="next"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.field}>
            <AppText variant="caption" style={{ marginBottom: 6 }}>Password</AppText>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-closed-outline" size={18} color={colors.muted} />
              <KeyboardAwareTextInput
                testID="login-password-input"
                value={password}
                onChangeText={setPassword}
                placeholder="Your password"
                placeholderTextColor={colors.muted}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
                onSubmitEditing={signIn}
                style={styles.input}
              />
              <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={8} testID="login-toggle-password">
                <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={18} color={colors.muted} />
              </TouchableOpacity>
            </View>
          </View>

          <Button
            testID="login-submit"
            title="Log in"
            size="lg"
            fullWidth
            loading={loading}
            onPress={signIn}
            style={{ marginTop: 24 }}
          />

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <AppText variant="caption">or</AppText>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity testID="go-signup" onPress={() => router.push("/auth/signup")}>
            <AppText variant="bodyMed" color={colors.primary} style={{ textAlign: "center" }}>
              New to Olo? Create an account
            </AppText>
          </TouchableOpacity>

          <AppText variant="caption" style={{ marginTop: 32, textAlign: "center" }}>
            By continuing, you agree to the Olo{" "}
            <AppText
              variant="caption" color={colors.primary} style={{ textDecorationLine: "underline" }}
              onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)} testID="login-terms"
            >
              Terms of Use
            </AppText>{" "}
            and{" "}
            <AppText
              variant="caption" color={colors.primary} style={{ textDecorationLine: "underline" }}
              onPress={() => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)} testID="login-privacy"
            >
              Privacy Policy
            </AppText>.
          </AppText>

          {/* Low-key admin entry point — development builds only (see features.ts). */}
          {SHOW_ADMIN_ENTRY && (
            <TouchableOpacity
              testID="go-admin-login"
              onPress={() => router.push("/admin/login")}
              hitSlop={8}
              style={{ marginTop: 24, alignSelf: "center" }}
            >
              <AppText variant="caption" color={colors.muted} style={{ textAlign: "center", opacity: 0.6 }}>
                Admin sign in
              </AppText>
            </TouchableOpacity>
          )}
      </KeyboardAwareScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, flexGrow: 1 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  brand: { fontFamily: fonts.display, fontSize: 34, color: colors.primary, letterSpacing: -1 },
  field: { marginTop: 24 },
  inputWrap: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: space.md, height: 52, backgroundColor: colors.surface,
  },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  divider: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 20 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
});
