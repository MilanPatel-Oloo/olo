// Report ad / user — takes params { targetType, targetId }.

import React, { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { reportsApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { Button, Header, ScreenContainer } from "@/src/components/ui";
import { KeyboardAwareScrollView, KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";
import { useToast } from "@/src/components/Toast";
import { goBack } from "@/src/lib/navigation";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

const REASONS = [
  "Fraud or scam",
  "Fake listing",
  "Prohibited item",
  "Offensive content",
  "Duplicate listing",
  "Wrong category",
  "Other",
];

export default function Report() {
  const router = useRouter();
  const { user } = useAuth();
  const { show } = useToast();
  const { targetType, targetId } = useLocalSearchParams<{ targetType: string; targetId: string }>();
  const [reason, setReason] = useState<string>("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!user || !targetType || !targetId) return;
    if (!reason) { show("Pick a reason", "error"); return; }
    setSubmitting(true);
    try {
      await reportsApi.create({
        reportedBy: user.id,
        targetType: targetType as any,
        targetId,
        reason,
        note: note || undefined,
      });
      show("Report submitted. Our team will review it.", "success");
      goBack(router);
    } finally { setSubmitting(false); }
  };

  const title = targetType === "user" ? "Report user" : "Report listing";

  return (
    <ScreenContainer>
      <Header title={title} />
      <KeyboardAwareScrollView contentContainerStyle={{ padding: 20 }}>
          <View style={styles.hero}>
            <View style={styles.icon}>
              <Ionicons name="flag" size={22} color={colors.danger} />
            </View>
            <AppText variant="body" color={colors.muted} style={{ marginTop: 8 }}>
              Help keep Olo safe. Reports are anonymous and reviewed within 24 hours.
            </AppText>
          </View>

          <AppText variant="caption" style={{ marginTop: 20, marginBottom: 8 }}>SELECT A REASON</AppText>
          <View style={{ gap: 8 }}>
            {REASONS.map((r) => (
              <TouchableOpacity
                key={r}
                testID={`report-reason-${r.replace(/\s+/g, "-")}`}
                onPress={() => setReason(r)}
                style={[styles.reasonRow, reason === r && { borderColor: colors.primary, backgroundColor: colors.primaryTint }]}
              >
                <View style={[styles.radio, reason === r && { borderColor: colors.primary }]}>
                  {reason === r && <View style={styles.radioDot} />}
                </View>
                <AppText variant="bodyMed" style={{ flex: 1 }}>{r}</AppText>
              </TouchableOpacity>
            ))}
          </View>

          <AppText variant="caption" style={{ marginTop: 20, marginBottom: 8 }}>ADDITIONAL DETAILS (OPTIONAL)</AppText>
          <KeyboardAwareTextInput
            testID="report-note"
            value={note} onChangeText={setNote}
            placeholder="Tell us more…"
            placeholderTextColor={colors.muted}
            multiline
            style={styles.note}
          />

          <Button
            title="Submit report" variant="danger" size="lg" fullWidth
            onPress={submit} loading={submitting}
            style={{ marginTop: 24 }} icon="send"
            testID="report-submit"
          />
      </KeyboardAwareScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center" },
  icon: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: colors.dangerTint,
    alignItems: "center", justifyContent: "center",
  },
  reasonRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  radio: {
    width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border,
    alignItems: "center", justifyContent: "center",
  },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  note: {
    minHeight: 100, padding: space.md, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    fontFamily: fonts.body, fontSize: 15, color: colors.ink, textAlignVertical: "top",
  },
});
