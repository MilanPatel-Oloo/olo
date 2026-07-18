// Rate a seller — 1-5 stars + comment.

import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { reviewsApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { Button, Header, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function Rate() {
  const router = useRouter();
  const { user } = useAuth();
  const { show } = useToast();
  const { sellerId } = useLocalSearchParams<{ sellerId: string }>();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!user || !sellerId) return;
    if (comment.trim().length < 3) { show("Add a short comment", "error"); return; }
    setSubmitting(true);
    try {
      await reviewsApi.create({
        sellerId, buyerId: user.id, rating, comment: comment.trim(),
      });
      show("Thanks for the review!", "success");
      router.back();
    } finally { setSubmitting(false); }
  };

  return (
    <ScreenContainer>
      <Header title="Leave a review" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={styles.wrap}>
          <View style={styles.hero}>
            <View style={styles.iconWrap}><Ionicons name="star" size={26} color={colors.secondary} /></View>
            <AppText variant="title" style={{ marginTop: 12 }}>How was your experience?</AppText>
            <AppText variant="body" color={colors.muted} style={{ marginTop: 6, textAlign: "center" }}>
              Your review helps buyers make better decisions.
            </AppText>
          </View>

          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((n) => (
              <TouchableOpacity
                key={n}
                onPress={() => setRating(n)}
                testID={`star-${n}`}
                hitSlop={8}
              >
                <Ionicons
                  name={n <= rating ? "star" : "star-outline"}
                  size={40}
                  color={colors.secondary}
                />
              </TouchableOpacity>
            ))}
          </View>
          <AppText variant="caption" style={{ textAlign: "center", marginTop: 4 }}>
            {["", "Poor", "Fair", "Good", "Great", "Excellent"][rating]}
          </AppText>

          <AppText variant="caption" style={{ marginTop: 24, marginBottom: 6 }}>YOUR COMMENT</AppText>
          <TextInput
            testID="rate-comment"
            value={comment} onChangeText={setComment}
            placeholder="Share how the transaction went…"
            placeholderTextColor={colors.muted}
            multiline
            style={styles.input}
          />

          <Button
            testID="rate-submit"
            title="Submit review" size="lg" fullWidth
            variant="secondary" icon="send"
            onPress={submit} loading={submitting}
            style={{ marginTop: 24 }}
          />
        </View>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 20 },
  hero: { alignItems: "center" },
  iconWrap: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.secondaryTint,
    alignItems: "center", justifyContent: "center",
  },
  starsRow: { flexDirection: "row", justifyContent: "center", gap: 10, marginTop: 24 },
  input: {
    minHeight: 120, padding: space.md, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    fontFamily: fonts.body, fontSize: 15, color: colors.ink, textAlignVertical: "top",
  },
});
