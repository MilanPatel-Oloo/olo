// Listing card used in home feed, category, search results, saved, my-listings.

import React from "react";
import { Image, StyleSheet, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { colors, radius, shadow, space } from "@/src/theme/tokens";
import type { Listing } from "@/src/lib/types";
import { AppText } from "./AppText";
import { PriceTag } from "./PriceTag";

type Props = {
  listing: Listing;
  variant?: "grid" | "row";
  onPress?: () => void;
  onToggleSave?: () => void;
  saved?: boolean;
};

export function ListingCard({ listing, variant = "grid", onPress, onToggleSave, saved }: Props) {
  const router = useRouter();
  const go = onPress ?? (() => router.push(`/listing/${listing.id}`));

  if (variant === "row") {
    return (
      <TouchableOpacity
        testID={`listing-card-${listing.id}`}
        onPress={go}
        activeOpacity={0.85}
        style={styles.row}
      >
        <Image source={{ uri: listing.photos[0] }} style={styles.rowImage} />
        <View style={styles.rowBody}>
          <AppText variant="subtitle" numberOfLines={2}>{listing.title}</AppText>
          <AppText variant="caption" style={{ marginTop: 4 }} numberOfLines={1}>
            {listing.city} • {relativeDate(listing.createdAt)}
          </AppText>
          <View style={{ marginTop: 8 }}>
            <PriceTag price={listing.price} size="sm" />
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      testID={`listing-card-${listing.id}`}
      onPress={go}
      activeOpacity={0.85}
      style={styles.card}
    >
      <View style={styles.imageWrap}>
        <Image source={{ uri: listing.photos[0] }} style={styles.image} />
        {listing.isFeatured && (
          <View style={styles.featured}>
            <Ionicons name="flame" size={12} color={colors.secondary} />
            <AppText variant="caption" color={colors.background} style={{ fontFamily: undefined, fontWeight: "700" }}>
              FEATURED
            </AppText>
          </View>
        )}
        {onToggleSave && (
          <TouchableOpacity
            testID={`save-btn-${listing.id}`}
            onPress={onToggleSave}
            style={styles.heart}
            hitSlop={8}
          >
            <Ionicons name={saved ? "heart" : "heart-outline"} size={18} color={saved ? colors.danger : colors.ink} />
          </TouchableOpacity>
        )}
        <PriceTag price={listing.price} size="sm" style={styles.priceOnImage} />
      </View>
      <View style={styles.body}>
        <AppText variant="bodyMed" numberOfLines={2}>{listing.title}</AppText>
        <View style={styles.meta}>
          <Ionicons name="location-outline" size={12} color={colors.muted} />
          <AppText variant="caption" numberOfLines={1} style={{ flex: 1 }}>
            {listing.city}
          </AppText>
          <AppText variant="caption">{relativeDate(listing.createdAt)}</AppText>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function relativeDate(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d <= 0) return "today";
  if (d === 1) return "1d ago";
  if (d < 7) return `${d}d ago`;
  const w = Math.floor(d / 7);
  return `${w}w ago`;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    ...shadow.card,
  },
  imageWrap: { position: "relative", width: "100%", aspectRatio: 1, backgroundColor: colors.primaryTint },
  image: { width: "100%", height: "100%" },
  featured: {
    position: "absolute", top: 8, left: 8,
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: radius.pill, backgroundColor: colors.primaryDark,
  },
  heart: {
    position: "absolute", top: 8, right: 8,
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center", justifyContent: "center",
  },
  priceOnImage: { position: "absolute", bottom: 8, left: 6 },
  body: { padding: space.md },
  meta: { marginTop: 6, flexDirection: "row", alignItems: "center", gap: 4 },
  row: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.sm,
    gap: space.md,
    ...shadow.card,
  },
  rowImage: { width: 96, height: 96, borderRadius: radius.sm, backgroundColor: colors.primaryTint },
  rowBody: { flex: 1, justifyContent: "space-between" },
});
