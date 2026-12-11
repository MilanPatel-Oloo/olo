// Admin-managed promo banner carousel for the Home screen. Auto-rotates
// every 5 seconds, shows dot indicators, and supports manual swipe.
// Tapping a slide navigates based on its linkType (listing / category /
// external URL) or does nothing if linkType is "none".

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Dimensions, FlatList, Image, Linking, StyleSheet, TouchableOpacity, View,
} from "react-native";
import { useRouter } from "expo-router";
import type { PromoBanner } from "@/src/lib/types";
import { useLocalize } from "@/src/lib/localize";
import { AppText } from "./AppText";
import { colors } from "@/src/theme/tokens";

const AUTO_ROTATE_MS = 5000;

type Props = {
  banners: PromoBanner[];
};

export function PromoCarousel({ banners }: Props) {
  const loc = useLocalize();
  const router = useRouter();
  const listRef = useRef<FlatList>(null);
  const [index, setIndex] = useState(0);
  // Measured from the wrapper (the window width is wrong on desktop web, where
  // the app sits in a narrow column). Starts at the full window width.
  const [slideWidth, setSlideWidth] = useState(Dimensions.get("window").width);
  const indexRef = useRef(0); // mirrors `index` so the interval closure always reads the latest value

  useEffect(() => { indexRef.current = index; }, [index]);

  useEffect(() => {
    if (banners.length <= 1) return; // nothing to rotate with 0 or 1 slide
    const timer = setInterval(() => {
      const next = (indexRef.current + 1) % banners.length;
      listRef.current?.scrollToIndex({ index: next, animated: true });
      setIndex(next);
    }, AUTO_ROTATE_MS);
    return () => clearInterval(timer);
  }, [banners.length]);

  const onMomentumScrollEnd = useCallback((e: any) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / slideWidth);
    setIndex(i);
  }, [slideWidth]);

  const handlePress = (banner: PromoBanner) => {
    switch (banner.linkType) {
      case "listing":
        if (banner.linkTarget) router.push(`/listing/${banner.linkTarget}`);
        break;
      case "category":
        if (banner.linkTarget) router.push(`/category/${banner.linkTarget}`);
        break;
      case "external":
        if (banner.linkTarget) Linking.openURL(banner.linkTarget).catch(() => {});
        break;
      case "none":
      default:
        break;
    }
  };

  if (banners.length === 0) return null;

  return (
    <View style={styles.wrap} onLayout={(e) => setSlideWidth(e.nativeEvent.layout.width)}>
      <FlatList
        ref={listRef}
        data={banners}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(b) => b.id}
        extraData={slideWidth}
        onMomentumScrollEnd={onMomentumScrollEnd}
        getItemLayout={(_, i) => ({ length: slideWidth, offset: slideWidth * i, index: i })}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={item.linkType === "none" ? 1 : 0.9}
            onPress={() => handlePress(item)}
            style={{ width: slideWidth }}
            testID={`promo-banner-${item.id}`}
          >
            <Image source={{ uri: item.imageUrl }} style={styles.image} />
            {!!item.title && (
              <View style={styles.titleOverlay}>
                <AppText variant="bodyMed" color={colors.background} numberOfLines={1}>
                  {loc.banner(item)}
                </AppText>
              </View>
            )}
          </TouchableOpacity>
        )}
      />
      {banners.length > 1 && (
        <View style={styles.dots}>
          {banners.map((b, i) => (
            <View
              key={b.id}
              style={[
                styles.dot,
                { width: i === index ? 16 : 6, backgroundColor: i === index ? colors.secondary : colors.border },
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Edge to edge: the negative margin cancels Home's 12px list padding
  // (GAP in home.tsx), so the banner uses the full screen width.
  wrap: { marginTop: 16, marginHorizontal: -12 },
  image: {
    width: "100%",
    aspectRatio: 16 / 7,
    backgroundColor: colors.primaryTint,
  },
  titleOverlay: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingVertical: 10, paddingHorizontal: 16,
    backgroundColor: "rgba(14,25,48,0.55)", // colors.primaryDark at reduced opacity
  },
  dots: {
    flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 8,
  },
  dot: { height: 6, borderRadius: 3 },
});