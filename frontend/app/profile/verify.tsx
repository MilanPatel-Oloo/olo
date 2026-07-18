// Get verified — upload ID + selfie.

import React, { useState } from "react";
import { Image, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { verificationsApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { Button, Header, ScreenContainer } from "@/src/components/ui";
import { VerifiedStamp } from "@/src/components/VerifiedStamp";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function Verify() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const { show } = useToast();
  const [idPhoto, setIdPhoto] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const pick = async (setter: (uri: string) => void) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { show("Permission required", "error"); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"] as any, quality: 0.5, base64: true });
    if (res.canceled) return;
    const a = res.assets[0];
    setter(a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri);
  };

  const submit = async () => {
    if (!user || !idPhoto || !selfie) { show("Upload both photos", "error"); return; }
    setSubmitting(true);
    try {
      await verificationsApi.submit(user.id, idPhoto, selfie);
      await refresh();
      show("Verification submitted. We'll notify you within 24 hours.", "success");
      router.back();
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

        <Slot label="Government ID" photo={idPhoto} onPress={() => pick(setIdPhoto)} testID="verify-id" />
        <Slot label="Selfie holding your ID" photo={selfie} onPress={() => pick(setSelfie)} testID="verify-selfie" />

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
