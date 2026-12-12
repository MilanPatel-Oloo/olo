// Sign-up in two steps:
//   1. email, mobile, password, confirm password (duplicates checked here)
//   2. profile photo, username + Surat area → account is created
// Nothing is created on the server until step 2 is submitted, so an
// abandoned signup never leaves a half-made account behind.

import React, { useEffect, useState } from "react";
import {
  Alert, BackHandler, Image, Modal, StyleSheet, TextInput, TextInputProps, TouchableOpacity, View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import Ionicons from "@expo/vector-icons/Ionicons";
import { auth } from "@/src/lib/api";
import { isValidEmail, isValidIndianMobile } from "@/src/lib/authShared";
import { compressPhoto, PHOTO_PRESETS } from "@/src/lib/imageCompress";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { Button, Header, ScreenContainer } from "@/src/components/ui";
import { AreaList } from "@/src/components/AreaList";
import { KeyboardAwareScrollView, useKeyboardAwareFocus } from "@/src/components/KeyboardAwareScrollView";
import { useToast } from "@/src/components/Toast";
import { PRIVACY_POLICY_URL, TERMS_URL } from "@/src/lib/constants";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function Signup() {
  const router = useRouter();
  const { refresh } = useAuth();
  const { show } = useToast();
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [checking, setChecking] = useState(false);

  // Step 2
  const [username, setUsername] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [area, setArea] = useState("");
  const [areaOpen, setAreaOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Android hardware back on step 2 returns to step 1 instead of leaving signup.
  useEffect(() => {
    if (step !== 2) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setStep(1);
      return true;
    });
    return () => sub.remove();
  }, [step]);

  const next = async () => {
    if (!email.trim() || !phone || !password || !confirmPassword) {
      show("Fill in email, mobile number, password and confirm password", "error");
      return;
    }
    if (!isValidEmail(email)) { show("Enter a valid email address", "error"); return; }
    if (!isValidIndianMobile(phone)) { show("Enter a valid 10-digit mobile number", "error"); return; }
    if (password.length < 8 || password.length > 72) {
      show("Password must be 8–72 characters", "error");
      return;
    }
    if (password !== confirmPassword) { show("Passwords do not match", "error"); return; }

    setChecking(true);
    try {
      const { emailTaken, phoneTaken } = await auth.checkSignupAvailability(email, phone);
      if (emailTaken && phoneTaken) {
        show("This email and mobile number are already registered. Please log in.", "error");
      } else if (emailTaken) {
        show("This email is already registered. Use another email or log in.", "error");
      } else if (phoneTaken) {
        show("This mobile number is already registered. Use another number or log in.", "error");
      } else {
        setStep(2);
      }
    } catch (e: any) {
      show(e?.message || "Could not check your details", "error");
    } finally { setChecking(false); }
  };

  // Asks whether to take a live photo with the camera or choose one from the gallery.
  const pickAvatar = () => {
    Alert.alert("Profile photo", "Take a new photo or choose one from your gallery.", [
      { text: "Take photo", onPress: () => loadAvatar("camera") },
      { text: "Choose from gallery", onPress: () => loadAvatar("gallery") },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const loadAvatar = async (source: "camera" | "gallery") => {
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"] as any,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1, // compressPhoto does the (single) compression
    };
    let res: ImagePicker.ImagePickerResult;
    if (source === "camera") {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) { show("Allow camera access to take a photo", "error"); return; }
      res = await ImagePicker.launchCameraAsync({ ...options, cameraType: ImagePicker.CameraType.front });
    } else {
      // No permission needed: Android's system photo picker (and the document
      // picker on Android 10) hands over only the chosen photo.
      res = await ImagePicker.launchImageLibraryAsync(options);
    }
    if (res.canceled) return;
    try {
      setAvatar(await compressPhoto(res.assets[0], PHOTO_PRESETS.avatar));
    } catch (e: any) {
      show(e?.message || "Could not read that photo. Please choose another.", "error");
    }
  };

  const submit = async () => {
    const name = username.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 40) { show("Username must be 2–40 characters", "error"); return; }
    if (!avatar) { show("Upload a profile photo", "error"); return; }
    if (!area) { show("Choose your area in Surat", "error"); return; }
    setLoading(true);
    try {
      await auth.signUp({ name, email, phone, password, city: area, photoUrl: avatar });
      await refresh();
      show("Account created", "success");
      router.replace("/(tabs)/home");
    } catch (e: any) {
      show(e?.message || "Could not create your account", "error");
    } finally { setLoading(false); }
  };

  return (
    <ScreenContainer>
      <Header title="Create account" onBackPress={step === 2 ? () => setStep(1) : undefined} />
      <KeyboardAwareScrollView contentContainerStyle={styles.content}>
          <View style={styles.stepBars}>
            <View style={[styles.stepBar, styles.stepBarActive]} />
            <View style={[styles.stepBar, step === 2 && styles.stepBarActive]} />
          </View>
          <AppText variant="caption" style={{ marginTop: 8 }}>Step {step} of 2</AppText>

          {step === 1 ? (
            <>
              <AppText variant="subtitle" style={{ marginTop: 16 }}>Account details</AppText>
              <AppText variant="body" color={colors.muted} style={{ marginTop: 4 }}>
                You&apos;ll log in with your email or mobile number and this password.
              </AppText>

              <Label text="Email" />
              <Input
                icon="mail-outline" testID="signup-email" value={email} onChangeText={setEmail}
                placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
              />

              <Label text="Mobile number" />
              <Input
                left={
                  <>
                    <AppText variant="bodyMed" style={styles.prefix}>+91</AppText>
                    <View style={styles.prefixDivider} />
                  </>
                }
                testID="signup-phone" value={phone}
                onChangeText={(v) => setPhone(v.replace(/\D/g, "").slice(0, 10))}
                placeholder="98765 43210" keyboardType="number-pad" maxLength={10}
                style={[styles.input, styles.mono]}
              />

              <Label text="Password" />
              <Input
                icon="lock-closed-outline" testID="signup-password" value={password} onChangeText={setPassword}
                placeholder="At least 8 characters" secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false}
                right={
                  <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={8} testID="signup-toggle-password">
                    <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={18} color={colors.muted} />
                  </TouchableOpacity>
                }
              />

              <Label text="Confirm password" />
              <Input
                icon="lock-closed-outline" testID="signup-confirm-password" value={confirmPassword}
                onChangeText={setConfirmPassword} placeholder="Re-enter your password"
                secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false}
                returnKeyType="next" onSubmitEditing={next}
              />

              <Button
                testID="signup-next"
                title="Next"
                size="lg"
                fullWidth
                loading={checking}
                onPress={next}
                style={{ marginTop: 28 }}
              />

              <TouchableOpacity onPress={() => router.replace("/auth/login")} style={{ marginTop: 20 }} testID="signup-go-login">
                <AppText variant="bodyMed" color={colors.primary} style={{ textAlign: "center" }}>
                  Already have an account? Log in
                </AppText>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <AppText variant="subtitle" style={{ marginTop: 16 }}>Set up your profile</AppText>
              <AppText variant="body" color={colors.muted} style={{ marginTop: 4 }}>
                Add a profile photo, pick a username and choose your area.
              </AppText>

              {/* Avatar */}
              <View style={styles.avatarRow}>
                <TouchableOpacity onPress={pickAvatar} activeOpacity={0.85} testID="signup-avatar">
                  {avatar ? (
                    <Image source={{ uri: avatar }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarEmpty]}>
                      <Ionicons name="person" size={40} color={colors.primary} />
                    </View>
                  )}
                  <View style={styles.cameraBadge}>
                    <Ionicons name="camera" size={14} color={colors.primaryDark} />
                  </View>
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMed">Profile photo</AppText>
                  <AppText variant="caption" style={{ marginTop: 2 }}>
                    A clear photo helps buyers trust you.
                  </AppText>
                  <TouchableOpacity onPress={pickAvatar} hitSlop={8}>
                    <AppText variant="caption" color={colors.primary} style={{ marginTop: 6, fontWeight: "700" }}>
                      {avatar ? "Change photo" : "Upload photo"}
                    </AppText>
                  </TouchableOpacity>
                </View>
              </View>

              <Label text="Username" />
              <Input
                icon="person-outline" testID="signup-username" value={username} onChangeText={setUsername}
                placeholder="Name shown on your listings" autoCapitalize="words" autoCorrect={false}
                maxLength={40} returnKeyType="done"
              />

              {/* Area */}
              <Label text="Area in Surat" />
              <TouchableOpacity onPress={() => setAreaOpen(true)} activeOpacity={0.85} style={styles.inputWrap} testID="signup-area">
                <Ionicons name="location-outline" size={18} color={colors.muted} />
                <AppText variant="body" color={area ? colors.ink : colors.muted} style={{ flex: 1 }}>
                  {area || "Choose your area"}
                </AppText>
                <Ionicons name="chevron-down" size={18} color={colors.muted} />
              </TouchableOpacity>

              <Button
                testID="signup-submit"
                title="Create account"
                size="lg"
                fullWidth
                loading={loading}
                onPress={submit}
                style={{ marginTop: 28 }}
              />

              <AppText variant="caption" style={{ marginTop: 16, textAlign: "center" }} testID="signup-agreement">
                By creating an account, you agree to the Olo{" "}
                <AppText
                  variant="caption" color={colors.primary} style={{ textDecorationLine: "underline" }}
                  onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)} testID="signup-terms"
                >
                  Terms of Use
                </AppText>
                {" "}(no illegal or objectionable content, scams or prohibited items) and{" "}
                <AppText
                  variant="caption" color={colors.primary} style={{ textDecorationLine: "underline" }}
                  onPress={() => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)} testID="signup-privacy"
                >
                  Privacy Policy
                </AppText>.
              </AppText>
            </>
          )}
      </KeyboardAwareScrollView>

      <Modal visible={areaOpen} animationType="slide" onRequestClose={() => setAreaOpen(false)}>
        <ScreenContainer>
          <Header title="Choose your area" onBackPress={() => setAreaOpen(false)} />
          <AreaList
            selected={area}
            onSelect={(label) => { setArea(label); setAreaOpen(false); }}
            autoFocus
          />
        </ScreenContainer>
      </Modal>
    </ScreenContainer>
  );
}

function Label({ text }: { text: string }) {
  return <AppText variant="caption" style={{ marginTop: 20, marginBottom: 6 }}>{text}</AppText>;
}

function Input({
  icon, left, right, onFocus, ...rest
}: { icon?: keyof typeof Ionicons.glyphMap; left?: React.ReactNode; right?: React.ReactNode } & TextInputProps) {
  const revealOnFocus = useKeyboardAwareFocus();
  return (
    <View style={styles.inputWrap}>
      {icon ? <Ionicons name={icon} size={18} color={colors.muted} /> : left}
      <TextInput
        placeholderTextColor={colors.muted} style={styles.input} {...rest}
        onFocus={(e) => { revealOnFocus(); onFocus?.(e); }}
      />
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, paddingBottom: 40 },
  stepBars: { flexDirection: "row", gap: 8 },
  stepBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  stepBarActive: { backgroundColor: colors.primary },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 20 },
  avatar: { width: 84, height: 84, borderRadius: 42 },
  avatarEmpty: {
    backgroundColor: colors.primaryTint, alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderStyle: "dashed", borderColor: colors.primary,
  },
  cameraBadge: {
    position: "absolute", right: 0, bottom: 0, width: 28, height: 28, borderRadius: 14,
    backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: colors.background,
  },
  inputWrap: {
    flexDirection: "row", alignItems: "center", gap: 10,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: space.md, height: 52, backgroundColor: colors.surface,
  },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  mono: { fontFamily: fonts.mono, fontSize: 16, letterSpacing: 1 },
  prefix: { fontFamily: fonts.mono, color: colors.ink },
  prefixDivider: { width: 1, height: 24, backgroundColor: colors.border },
});
