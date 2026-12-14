// Listing card used in home feed, category, search results, saved, my-listings.

import React, { useState } from "react";
import { Image, StyleSheet, TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";
import { colors, radius, shadow, space } from "@/src/theme/tokens";
import type { Listing } from "@/src/lib/types";
import { useLocalize } from "@/src/lib/localize";
import { formatExperience } from "@/src/lib/categoryFields";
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
  const loc = useLocalize();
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
        <ListingImage listing={listing} style={styles.rowImage} iconSize={28} compact />
        <View style={styles.rowBody}>
          <AppText variant="subtitle" numberOfLines={2}>{loc.listingTitle(listing)}</AppText>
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
        <ListingImage listing={listing} style={styles.image} iconSize={40} />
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
        <AppText variant="bodyMed" numberOfLines={2}>{loc.listingTitle(listing)}</AppText>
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

// First photo. Ads posted without photos (Operator / Labour, Services) get a
// text panel instead: a karigar's work type and experience, or the ad title.
// Also used by Home's Featured and Trending rows.
export function ListingImage({ listing, style, iconSize, compact }: {
  listing: Listing; style: any; iconSize: number; compact?: boolean;
}) {
  const loc = useLocalize();
  const uri = listing.photos[0];
  const [failed, setFailed] = useState(false);
  if (!uri) {
    const f = listing.customFields ?? {};
    const work = (f.workType ?? "").trim();
    const emb = work === "Embroidery Machine" ? (f.embroideryType ?? "").trim() : "";
    const expKey = Object.keys(f).find((k) => /experi/i.test(k));
    const exp = expKey ? formatExperience(f[expKey]) : "";
    const heading = work ? [emb, work].filter(Boolean).join(" · ") : loc.listingTitle(listing);
    return (
      <View style={[style, styles.textPanel]}>
        <Ionicons name={work ? "person-circle-outline" : "briefcase-outline"} size={iconSize} color={colors.primary} />
        <AppText variant="bodyMed" color={colors.primaryDark} numberOfLines={compact ? 2 : 3} style={styles.textPanelTitle}>
          {heading}
        </AppText>
        {!compact && exp ? (
          <AppText variant="caption" color={colors.primary}>{exp} experience</AppText>
        ) : null}
      </View>
    );
  }
  if (failed) {
    return (
      <View style={[style, styles.placeholder]}>
        <Ionicons name="image-outline" size={iconSize} color={colors.muted} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={style}
      onError={(e) => {
        if (__DEV__) console.warn("[ListingCard] photo failed", listing.id, uri.slice(0, 200), e.nativeEvent?.error);
        setFailed(true);
      }}
    />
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
  placeholder: { alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryTint },
  textPanel: {
    alignItems: "center", justifyContent: "center", gap: 6, padding: 10,
    backgroundColor: colors.primaryTint,
  },
  textPanelTitle: { textAlign: "center" },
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
