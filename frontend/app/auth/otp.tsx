// OTP verification screen.

import React, { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { Button, Header, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function OtpScreen() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  const { refresh } = useAuth();
  const { show } = useToast();

  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const inputs = useRef<Array<TextInput | null>>([]);
  const [seconds, setSeconds] = useState(30);

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setInterval(() => setSeconds((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [seconds]);

  const handleChange = (i: number, v: string) => {
    const clean = v.replace(/\D/g, "").slice(-1);
    const next = [...code];
    next[i] = clean;
    setCode(next);
    if (clean && i < 5) inputs.current[i + 1]?.focus();
    if (!clean && i > 0) inputs.current[i - 1]?.focus();
  };

  const submit = async () => {
    const c = code.join("");
    if (c.length !== 6) { show("Enter the 6-digit code", "error"); return; }
    setLoading(true);
    try {
      await auth.verifyOtp(c);
      await refresh();
      show("Welcome to Oloo+!", "success");
      router.replace("/(tabs)/home");
    } catch (e: any) {
      show(e?.message || "Verification failed", "error");
    } finally { setLoading(false); }
  };

  const resend = async () => {
    if (seconds > 0) return;
    await auth.sendOtp({ phone: (phone as string) || "" });
    setSeconds(30);
    show("Code resent. Use 123456 for preview.", "info");
  };

  return (
    <ScreenContainer>
      <Header title="Verify phone" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={styles.content}>
          <View style={styles.mailWrap}>
            <Ionicons name="shield-checkmark" size={28} color={colors.primary} />
          </View>
          <AppText variant="title" style={{ marginTop: 16 }}>Enter the 6-digit code</AppText>
          <AppText variant="body" color={colors.muted} style={{ marginTop: 8 }}>
            We sent an OTP to {phone || "your phone"}. Use <AppText variant="monoBold">123456</AppText> for preview.
          </AppText>

          <View style={styles.otpRow} testID="otp-row">
            {code.map((c, i) => (
              <TextInput
                key={i}
                ref={(el) => { inputs.current[i] = el; }}
                testID={`otp-input-${i}`}
                value={c}
                onChangeText={(v) => handleChange(i, v)}
                keyboardType="number-pad"
                maxLength={1}
                style={styles.otpBox}
              />
            ))}
          </View>

          <Button
            testID="otp-verify-btn"
            title="Verify"
            size="lg"
            fullWidth
            loading={loading}
            onPress={submit}
            style={{ marginTop: 24 }}
          />

          <View style={styles.resendRow}>
            <AppText variant="caption">Didn't get a code?</AppText>
            <TouchableOpacity onPress={resend} disabled={seconds > 0} testID="otp-resend">
              <AppText variant="bodyMed" color={seconds > 0 ? colors.muted : colors.primary}>
                {seconds > 0 ? `Resend in ${seconds}s` : "Resend"}
              </AppText>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, padding: 24 },
  mailWrap: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primaryTint,
    alignItems: "center", justifyContent: "center",
  },
  otpRow: { flexDirection: "row", gap: 6, marginTop: 32, justifyContent: "space-between" },
  otpBox: {
    flex: 1, height: 56, minWidth: 40, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    textAlign: "center", fontFamily: fonts.mono, fontSize: 22, color: colors.ink, backgroundColor: colors.surface,
  },
  resendRow: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 20 },
});
