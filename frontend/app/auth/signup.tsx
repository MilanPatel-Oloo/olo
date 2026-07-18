// Sign-up: name, phone, city → OTP.

import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { auth } from "@/src/lib/api";
import { AppText } from "@/src/components/AppText";
import { Button, Header, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function Signup() {
  const router = useRouter();
  const { show } = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(false);

  const send = async () => {
    if (!name.trim() || !phone.trim() || !city.trim()) {
      show("Fill in all fields", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await auth.sendOtp({ name, phone, city });
      show(res.hint, "info");
      router.push({ pathname: "/auth/otp", params: { phone } });
    } finally { setLoading(false); }
  };

  return (
    <ScreenContainer>
      <Header title="Create account" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AppText variant="body" color={colors.muted}>
            Sign up in seconds. We'll send a 6-digit OTP to verify your number.
          </AppText>

          <Field label="Full name" icon="person" value={name} onChangeText={setName} placeholder="Your name" testID="signup-name" />
          <Field label="Phone number" icon="call" value={phone} onChangeText={setPhone} placeholder="+234 800 000 0000" keyboardType="phone-pad" testID="signup-phone" />
          <Field label="City" icon="location" value={city} onChangeText={setCity} placeholder="Lagos, Nairobi, etc." testID="signup-city" />

          <Button
            testID="signup-submit"
            title="Continue"
            size="lg"
            fullWidth
            loading={loading}
            onPress={send}
            style={{ marginTop: 24 }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

function Field({ label, icon, testID, ...rest }: any) {
  return (
    <View style={{ marginTop: 20 }}>
      <AppText variant="caption" style={{ marginBottom: 6 }}>{label}</AppText>
      <View style={styles.inputWrap}>
        <Ionicons name={icon} size={18} color={colors.muted} />
        <TextInput
          testID={testID}
          placeholderTextColor={colors.muted}
          style={styles.input}
          {...rest}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24 },
  inputWrap: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: space.md, height: 52, backgroundColor: colors.surface,
  },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
});
