// 3-slide onboarding carousel with Get Started CTA.

import React, { useRef, useState } from "react";
import { Dimensions, FlatList, Image, StyleSheet, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { storage } from "@/src/utils/storage";
import { AppText } from "@/src/components/AppText";
import { Button, ScreenContainer } from "@/src/components/ui";
import { colors, fonts, space } from "@/src/theme/tokens";

const { width } = Dimensions.get("window");

const SLIDES = [
  {
    title: "Discover nearby",
    body: "Browse listings for embroidery, hot fix and stitching machines, property, operators, and services — right in your city.",
    image: "https://images.pexels.com/photos/6069112/pexels-photo-6069112.jpeg",
  },
  {
    title: "Sell in minutes",
    body: "Snap a few photos, tap your category, set your price — your ad goes live instantly.",
    image: "https://images.pexels.com/photos/6169056/pexels-photo-6169056.jpeg",
  },
  {
    title: "Chat safely",
    body: "Real-time messaging with buyers and sellers. Report, block, and verified badges keep you protected.",
    image: "https://images.pexels.com/photos/10500054/pexels-photo-10500054.jpeg",
  },
];

export default function Onboarding() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList>(null);

  const finish = async () => {
    await storage.setItem("oloo.onboarded", true);
    router.replace("/auth/login");
  };

  const next = () => {
    if (index >= SLIDES.length - 1) return finish();
    const nextIdx = index + 1;
    setIndex(nextIdx);
    listRef.current?.scrollToIndex({ index: nextIdx, animated: true });
  };

  return (
    <ScreenContainer edges={["top", "bottom"]}>
      <View style={styles.topRow}>
        <View style={styles.logoRow}>
          <AppText style={styles.brand}>Oloo</AppText>
          <View style={styles.plus}><AppText style={styles.plusText}>+</AppText></View>
        </View>
        <TouchableOpacity testID="onboarding-skip" onPress={finish} hitSlop={8}>
          <AppText variant="bodyMed" color={colors.muted}>Skip</AppText>
        </TouchableOpacity>
      </View>

      <FlatList
        ref={listRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(_, i) => `${i}`}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={{ width, paddingHorizontal: 24 }}>
            <View style={styles.imageWrap}>
              <Image source={{ uri: item.image }} style={styles.image} />
            </View>
            <AppText variant="display" style={{ marginTop: 24 }}>{item.title}</AppText>
            <AppText variant="body" color={colors.muted} style={{ marginTop: 12, lineHeight: 22 }}>
              {item.body}
            </AppText>
          </View>
        )}
      />

      <View style={styles.dots}>
        {SLIDES.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, { width: i === index ? 24 : 8, backgroundColor: i === index ? colors.primary : colors.border }]}
          />
        ))}
      </View>

      <View style={styles.footer}>
        <Button
          testID="onboarding-next"
          title={index === SLIDES.length - 1 ? "Get Started" : "Next"}
          variant="primary"
          size="lg"
          fullWidth
          onPress={next}
          icon={index === SLIDES.length - 1 ? "arrow-forward" : undefined}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 24, paddingTop: space.md, paddingBottom: space.sm,
  },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  brand: { fontFamily: fonts.display, fontSize: 26, color: colors.primary, letterSpacing: -1 },
  plus: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center", marginTop: 4 },
  plusText: { fontFamily: fonts.display, fontSize: 16, color: colors.primaryDark, lineHeight: 18 },
  imageWrap: {
    marginTop: 24, width: "100%", aspectRatio: 1.1, borderRadius: 24, overflow: "hidden",
    backgroundColor: colors.primaryTint,
  },
  image: { width: "100%", height: "100%" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 16 },
  dot: { height: 8, borderRadius: 4 },
  footer: { padding: 24 },
});