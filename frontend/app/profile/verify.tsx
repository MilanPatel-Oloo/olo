// Get verified — upload ID + selfie.

import React, { useState } from "react";
import { Alert, Image, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { compressPhoto, PHOTO_PRESETS } from "@/src/lib/imageCompress";
import { verificationsApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { Button, Header, ScreenContainer } from "@/src/components/ui";
import { VerifiedStamp } from "@/src/components/VerifiedStamp";
import { useToast } from "@/src/components/Toast";
import { goBack } from "@/src/lib/navigation";
import { colors, radius } from "@/src/theme/tokens";

export default function Verify() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const { show } = useToast();
  const [idPhoto, setIdPhoto] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Asks whether to take a live photo with the camera or choose one from the gallery.
  // The selfie opens the front camera; the ID opens the back camera.
  const pick = (setter: (uri: string) => void, camera: "front" | "back") => {
    Alert.alert("Add photo", "Take a new photo or choose one from your gallery.", [
      { text: "Take photo", onPress: () => loadPhoto(setter, "camera", camera) },
      { text: "Choose from gallery", onPress: () => loadPhoto(setter, "gallery", camera) },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const loadPhoto = async (setter: (uri: string) => void, source: "camera" | "gallery", camera: "front" | "back") => {
    let res: ImagePicker.ImagePickerResult;
    if (source === "camera") {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) { show("Allow camera access to take a photo", "error"); return; }
      res = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"] as any, quality: 1,
        cameraType: camera === "front" ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
      });
    } else {
      // No permission needed: Android's system photo picker (and the document
      // picker on Android 10) hands over only the chosen photo.
      res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] as any, quality: 1 });
    }
    if (res.canceled) return;
    try {
      setter(await compressPhoto(res.assets[0], PHOTO_PRESETS.document));
    } catch (e: any) {
      show(e?.message || "Could not read that photo. Please choose another.", "error");
    }
  };

  const submit = async () => {
    if (!user || !idPhoto || !selfie) { show("Upload both photos", "error"); return; }
    setSubmitting(true);
    try {
      await verificationsApi.submit(user.id, idPhoto, selfie);
      await refresh();
      show("Verification submitted. We'll notify you within 24 hours.", "success");
      goBack(router);
    } finally { setSubmitting(false); }
  };

  if (!user) return null;

  if (user.isVerified) {
    return (
      <ScreenContainer>
        <Header title="Get verified" />
        <View style={styles.approved}>
          <VerifiedStamp size={100} />
          <AppText variant="display" style={{ marginTop: 24, textAlign: "center" }}>You're verified!</AppText>
          <AppText variant="body" color={colors.muted} style={{ marginTop: 8, textAlign: "center" }}>
            Buyers trust verified sellers 4x more. Your badge appears on every listing.
          </AppText>
        </View>
      </ScreenContainer>
    );
  }

  if (user.verificationStatus === "pending") {
    return (
      <ScreenContainer>
        <Header title="Get verified" />
        <View style={styles.pending}>
          <View style={styles.pendingIcon}>
            <Ionicons name="hourglass" size={36} color={colors.secondary} />
          </View>
          <AppText variant="title" style={{ marginTop: 16, textAlign: "center" }}>Under review</AppText>
          <AppText variant="body" color={colors.muted} style={{ marginTop: 8, textAlign: "center" }}>
            We're checking your documents. You'll get a notification within 24 hours.
          </AppText>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <Header title="Get verified" />
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <View style={styles.hero}>
          <VerifiedStamp size={72} />
          <AppText variant="title" style={{ marginTop: 16 }}>Boost buyer trust</AppText>
          <AppText variant="body" color={colors.muted} style={{ marginTop: 8, textAlign: "center" }}>
            Upload a photo of your ID and a selfie. It stays private and is reviewed by our team.
          </AppText>
        </View>

        <Slot label="Government ID" photo={idPhoto} onPress={() => pick(setIdPhoto, "back")} testID="verify-id" />
        <Slot label="Selfie holding your ID" photo={selfie} onPress={() => pick(setSelfie, "front")} testID="verify-selfie" />

        {Platform.OS === "web" && (!idPhoto || !selfie) && (
          <TouchableOpacity
            testID="verify-web-samples"
            onPress={() => {
              setIdPhoto("https://images.pexels.com/photos/22711217/pexels-photo-22711217.jpeg");
              setSelfie("https://images.pexels.com/photos/10500054/pexels-photo-10500054.jpeg");
            }}
            style={{
              marginTop: 12, padding: 10, borderRadius: radius.sm,
              backgroundColor: colors.primaryTint, alignSelf: "flex-start",
            }}
          >
            <AppText variant="caption" color={colors.primary}>
              Web preview: tap to use sample documents
            </AppText>
          </TouchableOpacity>
        )}

        <Button
          title="Submit for review"
          onPress={submit}
          fullWidth
          size="lg"
          disabled={!idPhoto || !selfie}
          loading={submitting}
          style={{ marginTop: 20 }}
          testID="verify-submit"
        />
      </ScrollView>
    </ScreenContainer>
  );
}

function Slot({ label, photo, onPress, testID }: any) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.slot} testID={testID}>
      {photo ? (
        <Image source={{ uri: photo }} style={styles.slotImg} />
      ) : (
        <View style={styles.slotEmpty}>
          <Ionicons name="cloud-upload" size={28} color={colors.primary} />
          <AppText variant="bodyMed" color={colors.primary} style={{ marginTop: 8 }}>Tap to upload</AppText>
        </View>
      )}
      <AppText variant="caption" style={{ marginTop: 8 }}>{label}</AppText>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", padding: 16 },
  slot: { marginTop: 20 },
  slotEmpty: {
    height: 160, borderRadius: radius.md, borderWidth: 2, borderStyle: "dashed",
    borderColor: colors.primary, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.primaryTint,
  },
  slotImg: { height: 200, borderRadius: radius.md, backgroundColor: colors.primaryTint },
  approved: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  pending: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  pendingIcon: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: colors.secondaryTint, alignItems: "center", justifyContent: "center",
  },
});
