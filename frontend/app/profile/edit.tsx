// Edit profile.

import React, { useState } from "react";
import { Alert, StyleSheet, TouchableOpacity, View, Image } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { compressPhoto, PHOTO_PRESETS } from "@/src/lib/imageCompress";
import { profilesApi } from "@/src/lib/api";
import { formatPhone } from "@/src/lib/authShared";
import type { Profile } from "@/src/lib/types";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { Button, Header, ScreenContainer } from "@/src/components/ui";
import { KeyboardAwareScrollView, KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";
import { useToast } from "@/src/components/Toast";
import { goBack } from "@/src/lib/navigation";
import { colors, fonts, radius } from "@/src/theme/tokens";

export default function EditProfile() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const { show } = useToast();

  const [name, setName] = useState(user?.name ?? "");
  const [city, setCity] = useState(user?.city ?? "");
  const [photoUrl, setPhotoUrl] = useState(user?.photoUrl);
  const [saving, setSaving] = useState(false);

  // Asks whether to take a live photo with the camera or choose one from the gallery.
  const pickPhoto = () => {
    Alert.alert("Profile photo", "Take a new photo or choose one from your gallery.", [
      { text: "Take photo", onPress: () => loadPhoto("camera") },
      { text: "Choose from gallery", onPress: () => loadPhoto("gallery") },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const loadPhoto = async (source: "camera" | "gallery") => {
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"] as any, quality: 1, allowsEditing: true, aspect: [1, 1],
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
      setPhotoUrl(await compressPhoto(res.assets[0], PHOTO_PRESETS.avatar));
    } catch (e: any) {
      show(e?.message || "Could not read that photo. Please choose another.", "error");
    }
  };

  const save = async () => {
    if (!user) return;
    const cleanName = name.trim().replace(/\s+/g, " ");
    if (cleanName.length < 2 || cleanName.length > 40) { show("Username must be 2–40 characters", "error"); return; }
    // Only send what changed.
    const patch: Partial<Profile> = {};
    if (cleanName !== user.name) patch.name = cleanName;
    if (city.trim() !== user.city) patch.city = city.trim();
    if (photoUrl !== user.photoUrl) patch.photoUrl = photoUrl;
    if (!Object.keys(patch).length) { goBack(router); return; }

    setSaving(true);
    try {
      await profilesApi.update(user.id, patch);
      await refresh();
      show("Profile updated", "success");
      goBack(router);
    } catch (e: any) {
      show(e?.message || "Could not save your profile", "error");
    } finally { setSaving(false); }
  };

  if (!user) return null;

  return (
    <ScreenContainer>
      <Header title="Edit profile" />
      <KeyboardAwareScrollView contentContainerStyle={{ padding: 20 }}>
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

          <Field label="Username" value={name} onChangeText={setName} maxLength={40} testID="edit-name" />
          <Field label="City" value={city} onChangeText={setCity} testID="edit-city" />
          {/* Email and mobile are the login — changing them here wouldn't change how you log in. */}
          <Field label="Email" value={user.email ?? ""} editable={false} style={[styles.input, styles.readOnly]} testID="edit-email" />
          <Field label="Mobile number" value={formatPhone(user.phone)} editable={false} style={[styles.input, styles.readOnly]} testID="edit-phone" />
          <AppText variant="caption" color={colors.muted} style={{ marginTop: 6 }}>
            Email and mobile number are used to log in and can&apos;t be changed here.
          </AppText>

          <Button title="Save changes" onPress={save} loading={saving} fullWidth size="lg" style={{ marginTop: 24 }} testID="edit-save" />
      </KeyboardAwareScrollView>
    </ScreenContainer>
  );
}

function Field({ label, testID, ...rest }: any) {
  return (
    <View style={{ marginTop: 16 }}>
      <AppText variant="caption" style={{ marginBottom: 6 }}>{label}</AppText>
      <KeyboardAwareTextInput testID={testID} placeholderTextColor={colors.muted} style={styles.input} {...rest} />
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
  readOnly: { backgroundColor: colors.background, color: colors.muted },
  input: {
    height: 48, paddingHorizontal: 14, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    fontFamily: fonts.body, fontSize: 15, color: colors.ink,
  },
});
