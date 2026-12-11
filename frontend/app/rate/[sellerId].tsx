// Rate a seller — overall stars + payment/behavior sub-ratings + GST + comment.

import React, { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { reviewsApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { AppText } from "@/src/components/AppText";
import { Button, Header, ScreenContainer } from "@/src/components/ui";
import { KeyboardAwareScrollView, KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";
import { useToast } from "@/src/components/Toast";
import { goBack } from "@/src/lib/navigation";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function Rate() {
  const router = useRouter();
  const { user } = useAuth();
  const { show } = useToast();
  const { sellerId } = useLocalSearchParams<{ sellerId: string }>();
  const [rating, setRating] = useState(5);
  // STEP 8 — additional trader-review fields per client request. Both
  // sub-ratings default to the overall rating (adjustable), since most
  // reviewers won't bother changing them and this keeps the default
  // submission sensible rather than silently sending 0/5.
  const [paymentRating, setPaymentRating] = useState(5);
  const [behaviorRating, setBehaviorRating] = useState(5);
  const [gstNumber, setGstNumber] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!user || !sellerId) return;
    if (comment.trim().length < 3) { show("Add a short comment", "error"); return; }
    setSubmitting(true);
    try {
      await reviewsApi.create({
        sellerId, buyerId: user.id, rating, comment: comment.trim(),
        paymentRating, behaviorRating,
        gstNumber: gstNumber.trim() || undefined,
      });
      show("Thanks for the review!", "success");
      goBack(router);
    } finally { setSubmitting(false); }
  };

  return (
    <ScreenContainer>
      <Header title="Leave a review" />
      <KeyboardAwareScrollView contentContainerStyle={styles.wrap}>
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

          <StarSubRating
            label="Payment behavior"
            value={paymentRating}
            onChange={setPaymentRating}
            testIDPrefix="payment-star"
          />
          <StarSubRating
            label="General conduct"
            value={behaviorRating}
            onChange={setBehaviorRating}
            testIDPrefix="behavior-star"
          />

          <AppText variant="caption" style={{ marginTop: 20, marginBottom: 6 }}>
            GST NUMBER (OPTIONAL — helps verify this is a real business transaction)
          </AppText>
          <KeyboardAwareTextInput
            testID="rate-gst"
            value={gstNumber}
            onChangeText={setGstNumber}
            placeholder="e.g. 24AAAAA0000A1Z5"
            placeholderTextColor={colors.muted}
            autoCapitalize="characters"
            style={styles.gstInput}
          />

          <AppText variant="caption" style={{ marginTop: 20, marginBottom: 6 }}>YOUR COMMENT</AppText>
          <KeyboardAwareTextInput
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
      </KeyboardAwareScrollView>
    </ScreenContainer>
  );
}

function StarSubRating({
  label, value, onChange, testIDPrefix,
}: {
  label: string; value: number; onChange: (n: number) => void; testIDPrefix: string;
}) {
  return (
    <View style={{ marginTop: 20 }}>
      <AppText variant="caption" style={{ marginBottom: 6 }}>{label.toUpperCase()}</AppText>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <TouchableOpacity key={n} onPress={() => onChange(n)} testID={`${testIDPrefix}-${n}`} hitSlop={6}>
            <Ionicons
              name={n <= value ? "star" : "star-outline"}
              size={22}
              color={colors.secondary}
            />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, padding: 20 },
  hero: { alignItems: "center" },
  iconWrap: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.secondaryTint,
    alignItems: "center", justifyContent: "center",
  },
  starsRow: { flexDirection: "row", justifyContent: "center", gap: 10, marginTop: 24 },
  gstInput: {
    height: 48, paddingHorizontal: space.md, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    fontFamily: fonts.mono, fontSize: 14, color: colors.ink,
  },
  input: {
    minHeight: 120, padding: space.md, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    fontFamily: fonts.body, fontSize: 15, color: colors.ink, textAlignVertical: "top",
  },
});
