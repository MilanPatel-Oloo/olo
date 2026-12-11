// Help & FAQ.

import React, { useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText } from "@/src/components/AppText";
import { Header, ScreenContainer } from "@/src/components/ui";
import { colors, radius, space } from "@/src/theme/tokens";

const FAQ = [
  { q: "How do I post an ad?", a: "Tap the yellow + button in the bottom bar, then follow the 6-step wizard: category, photos, details, price, location, review." },
  { q: "How does verification work?", a: "Go to Profile → Get verified. Upload your government ID and a selfie holding it. Our team reviews within 24 hours. Verified sellers get a dashed 'VERIFIED' stamp on all listings." },
  { q: "Is Olo free to use?", a: "Yes — browsing, posting, and chatting are all free." },
  { q: "How do I report a bad seller?", a: "Open the listing or chat, tap the flag icon or the menu, choose a reason, and submit. The seller is not told who reported them." },
  { q: "Can I change or remove my ad?", a: "Profile → My listings. Tap Sold when the item is sold, or Delete to remove the ad. To change an ad's details, delete it and post it again." },
  { q: "How do I delete my account?", a: "Profile → Settings → Delete account, then tap it again to confirm. Your account, ads, chats and photos are deleted straight away." },
  { q: "Do you support real-time chat?", a: "Yes. All messages are delivered instantly via realtime channels." },
  { q: "How do I keep my location private?", a: "We only share the city on the listing. Precise coordinates are never shown publicly." },
];

export default function Help() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ScreenContainer>
      <Header title="Help & FAQ" />
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <View style={styles.hero}>
          <View style={styles.icon}><Ionicons name="help-circle" size={26} color={colors.primary} /></View>
          <AppText variant="title" style={{ marginTop: 12 }}>How can we help?</AppText>
          <AppText variant="body" color={colors.muted} style={{ marginTop: 6, textAlign: "center" }}>
            Answers to the most common Olo questions.
          </AppText>
        </View>

        <View style={{ gap: 8, marginTop: 20 }}>
          {FAQ.map((f, i) => (
            <View key={i} style={styles.card}>
              <TouchableOpacity
                testID={`faq-toggle-${i}`}
                onPress={() => setOpen(open === i ? null : i)}
                style={styles.qRow}
              >
                <AppText variant="bodyMed" style={{ flex: 1 }}>{f.q}</AppText>
                <Ionicons name={open === i ? "chevron-up" : "chevron-down"} size={18} color={colors.primary} />
              </TouchableOpacity>
              {open === i && (
                <AppText variant="body" color={colors.muted} style={{ marginTop: 10, lineHeight: 22 }}>
                  {f.a}
                </AppText>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center" },
  icon: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.primaryTint, alignItems: "center", justifyContent: "center",
  },
  card: {
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  qRow: { flexDirection: "row", alignItems: "center", gap: 10 },
});
