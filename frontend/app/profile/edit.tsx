// Edit profile.

import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, TouchableOpacity, View, Image } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { profilesApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { Button, Header, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function EditProfile() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const { show } = useToast();

  const [name, setName] = useState(user?.name ?? "");
  const [city, setCity] = useState(user?.city ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [photoUrl, setPhotoUrl] = useState(user?.photoUrl);
  const [saving, setSaving] = useState(false);

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { show("Photo permission needed", "error"); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] as any, quality: 0.6, base64: true, allowsEditing: true, aspect: [1, 1] });
    if (res.canceled) return;
    const a = res.assets[0];
    setPhotoUrl(a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri);
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await profilesApi.update(user.id, { name, city, email, phone, photoUrl });
      await refresh();
      show("Profile updated", "success");
      router.back();
    } finally { setSaving(false); }
  };

  if (!user) return null;

  return (
    <ScreenContainer>
      <Header title="Edit profile" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={pickPhoto} style={styles.avatarWrap} testID="edit-avatar">
            {photoUrl ? (
              <Image source={{ uri: photoUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }]}>
                <AppText style={{ fontFamily: fonts.display, fontSize: 40, color: colors.primaryDark }}>
                  {name.slice(0, 1).toUpperCase()}
                </AppText>
              </View>
            )}
            <View style={styles.editBadge}><Ionicons name="camera" size={16} color={colors.background} /></View>
          </TouchableOpacity>

          <Field label="Full name" value={name} onChangeText={setName} testID="edit-name" />
          <Field label="City" value={city} onChangeText={setCity} testID="edit-city" />
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" testID="edit-email" />
          <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" testID="edit-phone" />

          <Button title="Save changes" onPress={save} loading={saving} fullWidth size="lg" style={{ marginTop: 24 }} testID="edit-save" />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

function Field({ label, testID, ...rest }: any) {
  return (
    <View style={{ marginTop: 16 }}>
      <AppText variant="caption" style={{ marginBottom: 6 }}>{label}</AppText>
      <TextInput testID={testID} placeholderTextColor={colors.muted} style={styles.input} {...rest} />
    </View>
  );
}

const styles = StyleSheet.create({
  avatarWrap: { alignSelf: "center", position: "relative" },
  avatar: { width: 100, height: 100, borderRadius: 50 },
  editBadge: {
    position: "absolute", right: 0, bottom: 0,
    width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary,
    alignItems: "center", justifyContent: "center",
    borderWidth: 3, borderColor: colors.background,
  },
  input: {
    height: 48, paddingHorizontal: 14, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    fontFamily: fonts.body, fontSize: 15, color: colors.ink,
  },
});
