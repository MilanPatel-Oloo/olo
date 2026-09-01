// Login screen — phone entry → OTP.

import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "@/src/lib/api";
import { AppText } from "@/src/components/AppText";
import { Button, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function Login() {
  const router = useRouter();
  const { show } = useToast();
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);

  const sendCode = async () => {
    if (!phone || phone.replace(/\D/g, "").length < 6) {
      show("Enter a valid phone number", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await auth.sendOtp({ phone });
      show(res.hint, "info");
      router.push({ pathname: "/auth/otp", params: { phone } });
    } finally { setLoading(false); }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.logoRow}>
            <AppText style={styles.brand}>Oloo</AppText>
            <View style={styles.plus}><AppText style={styles.plusText}>+</AppText></View>
          </View>

          <AppText variant="display" style={{ marginTop: 32 }}>Welcome back</AppText>
          <AppText variant="body" color={colors.muted} style={{ marginTop: 8 }}>
            Enter your phone number to receive an OTP. New here? We'll create your account automatically.
          </AppText>

          <View style={styles.field}>
            <AppText variant="caption" style={{ marginBottom: 6 }}>Phone number</AppText>
            <View style={styles.inputWrap}>
              <Ionicons name="call" size={18} color={colors.muted} />
              <TextInput
                testID="login-phone-input"
                value={phone}
                onChangeText={setPhone}
                placeholder="+234 800 000 0000"
                placeholderTextColor={colors.muted}
                keyboardType="phone-pad"
                style={styles.input}
              />
            </View>
          </View>

          <Button
            testID="login-send-otp"
            title="Send OTP"
            size="lg"
            fullWidth
            loading={loading}
            onPress={sendCode}
            style={{ marginTop: 24 }}
          />

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <AppText variant="caption">or</AppText>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity testID="go-signup" onPress={() => router.push("/auth/signup")}>
            <AppText variant="bodyMed" color={colors.primary} style={{ textAlign: "center" }}>
              Create an account
            </AppText>
          </TouchableOpacity>

          <AppText variant="caption" style={{ marginTop: 32, textAlign: "center" }}>
            By continuing, you agree to Oloo+ Terms & Privacy Policy.
          </AppText>

          {/* Low-key admin entry point — small, muted, placed well below the
              main flow so regular buyers/sellers aren't drawn to it, but
              your client (or you) can always find it here without needing
              to remember or type a raw URL. */}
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
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, flexGrow: 1 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  brand: { fontFamily: fonts.display, fontSize: 34, color: colors.primary, letterSpacing: -1 },
  plus: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center", marginTop: 4 },
  plusText: { fontFamily: fonts.display, fontSize: 20, color: colors.primaryDark, lineHeight: 22 },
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
