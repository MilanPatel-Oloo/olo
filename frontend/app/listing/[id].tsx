// Listing detail — hero image carousel + slanted price tag + seller + CTAs.

import React, { useCallback, useEffect, useState } from "react";
import {
  Dimensions, FlatList, Image, Linking, ScrollView, StyleSheet, TouchableOpacity, View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  categoriesApi, chatsApi, listingsApi, profilesApi, savedApi,
} from "@/src/lib/api";
import { normalizePhone } from "@/src/lib/authShared";
import { useAuth } from "@/src/lib/authContext";
import { useLocalize } from "@/src/lib/localize";
import type { Category, Listing, Profile } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, EmptyState, Header, LoadErrorScreen, LoaderScreen, ScreenContainer, useBottomPad } from "@/src/components/ui";
import { PriceTag } from "@/src/components/PriceTag";
import { VerifiedStamp } from "@/src/components/VerifiedStamp";
import { ListingCard } from "@/src/components/ListingCard";
import { useToast } from "@/src/components/Toast";
import { goBack } from "@/src/lib/navigation";
import { chargedPerText, formatFieldValue, hasCondition, isFieldVisible, priceKind } from "@/src/lib/categoryFields";
import { colors, fonts, radius, shadow, space } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

export default function ListingDetail() {
  const loc = useLocalize();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomPad = useBottomPad(96);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { show } = useToast();

  const [listing, setListing] = useState<Listing | null>(null);
  const [seller, setSeller] = useState<Profile | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [similar, setSimilar] = useState<Listing[]>([]);
  const [imgIdx, setImgIdx] = useState(0);
  // The carousel's real width — on desktop web the app sits in a narrow
  // column, so the window width would make every photo huge and cropped.
  const [width, setWidth] = useState(Dimensions.get("window").width);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const l = await listingsApi.get(id);
    if (!l) return;
    setListing(l);
    listingsApi.incrementView(l.id);
    const [s, cat, sim] = await Promise.all([
      profilesApi.get(l.sellerId),
      categoriesApi.get(l.categoryId),
      listingsApi.list({ categoryId: l.categoryId }).then((rs) => rs.filter((x) => x.id !== l.id).slice(0, 6)),
    ]);
    setSeller(s);
    setCategory(cat);
    setSimilar(sim);
    if (user) setSaved(await savedApi.isSaved(user.id, l.id));
  }, [id, user]);
  const { reload, loadError, loading } = useLoad(load, id ?? "");

  useEffect(() => { reload(); }, [reload]);

  const toggleSave = async () => {
    if (!user) { router.push("/auth/login"); return; }
    if (!listing) return;
    const now = await savedApi.toggle(user.id, listing.id);
    setSaved(now);
    show(now ? "Saved to favorites" : "Removed from favorites", now ? "success" : "info");
  };

  const startChat = async () => {
    if (!user) { router.push("/auth/login"); return; }
    if (!listing) return;
    if (user.id === listing.sellerId) { show("You can't chat with yourself", "info"); return; }
    try {
      const chat = await chatsApi.getOrCreate(listing.id, user.id, listing.sellerId);
      router.push(`/chat/${chat.id}`);
    } catch (e: any) {
      show(e?.message || "Could not start chat", "error");
    }
  };

  // Opens the phone's dialer with the seller's number.
  const callSeller = async () => {
    if (!user) { router.push("/auth/login"); return; }
    if (!listing) return;
    if (user.id === listing.sellerId) { show("This is your own ad", "info"); return; }
    try {
      const phone = await listingsApi.sellerPhone(listing.id);
      if (!phone) { show("The seller's number isn't available. Try chat instead.", "info"); return; }
      await Linking.openURL(`tel:${normalizePhone(phone)}`);
    } catch (e: any) {
      show(e?.message || "Could not open the dialer", "error");
    }
  };

  if (!listing) {
    if (loadError) return <LoadErrorScreen onRetry={reload} />;
    if (loading) return <LoaderScreen />;
    return (
      <ScreenContainer>
        <Header />
        <EmptyState icon="alert-circle-outline" title="Ad not available" message="It may have been sold or removed." />
      </ScreenContainer>
    );
  }

  // Category fields first (admin order, labels + units), then any leftover
  // values whose field was since removed from the category.
  // Only this ad's subcategory's fields (Services subcategories each have their own).
  const sub = category?.subcategories.find((s) => s.id === listing.subcategoryId);
  const fieldDefs = (category?.filterFields ?? []).filter((f) => isFieldVisible(f, listing.customFields, listing.subcategoryId));
  const kind = priceKind(category ?? undefined, sub);
  const chargedPer = chargedPerText(category ?? undefined, listing.subcategoryId, listing.customFields);
  const specs = [
    ...fieldDefs.map((f) => ({
      key: f.key, label: loc.field(f), value: formatFieldValue(f, listing.customFields[f.key], (v) => loc.option(f, v)),
    })),
    ...Object.entries(listing.customFields)
      .filter(([k]) => !fieldDefs.some((f) => f.key === k))
      .map(([k, v]) => ({ key: k, label: k, value: formatFieldValue(undefined, v) })),
  ].filter((s) => s.value);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }} testID="listing-detail">
      {/* Floating back + heart + share */}
      <View style={[styles.floatTop, { top: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => goBack(router)} style={styles.circleBtn} testID="header-back">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
        </TouchableOpacity>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TouchableOpacity onPress={toggleSave} style={styles.circleBtn} testID="detail-save">
            <Ionicons name={saved ? "heart" : "heart-outline"} size={20} color={saved ? colors.danger : colors.ink} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push({ pathname: "/report", params: { targetType: "listing", targetId: listing.id } })}
            style={styles.circleBtn}
            testID="detail-report"
          >
            <Ionicons name="flag-outline" size={20} color={colors.ink} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: bottomPad }}>
        {/* Photo carousel */}
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {listing.photos.length === 0 && (
            <View style={[styles.noPhoto, { height: Math.max(160, width * 0.45) }]}>
              <Ionicons name={(category?.icon as any) || "construct-outline"} size={48} color={colors.primary} />
            </View>
          )}
          <FlatList
            data={listing.photos}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u, i) => `${i}-${u}`}
            extraData={width}
            onMomentumScrollEnd={(e) => setImgIdx(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => <Image source={{ uri: item }} style={{ width, height: width * 0.9 }} />}
          />
          {listing.photos.length > 1 && (
            <View style={styles.pageDots}>
              {listing.photos.map((_, i) => (
                <View key={i} style={[styles.pageDot, { backgroundColor: i === imgIdx ? colors.background : "rgba(255,255,255,0.5)" }]} />
              ))}
            </View>
          )}
          <PriceTag price={listing.price} size="lg" style={styles.priceTagFloating} />
        </View>

        {/* Title + meta */}
        <View style={{ padding: 20 }}>
          {kind !== "price" && (
            <AppText variant="caption" color={colors.muted} style={{ marginTop: 4, marginBottom: 6 }}>
              {kind === "salary"
                ? `Expected salary per month: ₹${listing.price.toLocaleString("en-IN")}`
                : `Charges: ₹${listing.price.toLocaleString("en-IN")}${chargedPer ? ` ${chargedPer}` : ""}`}
            </AppText>
          )}
          <AppText variant="displaySmall">{loc.listingTitle(listing)}</AppText>
          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <Ionicons name="location" size={12} color={colors.muted} />
              <AppText variant="caption">{listing.city}</AppText>
            </View>
            <View style={styles.metaChip}>
              <Ionicons name="pricetag" size={12} color={colors.muted} />
              <AppText variant="caption">{category ? loc.category(category) : ""}</AppText>
            </View>
            <View style={styles.metaChip}>
              <Ionicons name="time" size={12} color={colors.muted} />
              <AppText variant="caption">{new Date(listing.createdAt).toDateString()}</AppText>
            </View>
          </View>

          <View style={styles.statBar}>
            <StatCell icon="eye" value={listing.viewCount} label="views" />
            <StatCell icon="heart" value={listing.favoriteCount} label="saves" />
            <StatCell icon="chatbubble" value={listing.chatCount} label="chats" />
            {hasCondition(category ?? undefined, sub) && (
              <StatCell icon="checkmark-circle" value={listing.condition.toUpperCase()} label="cond." />
            )}
          </View>

          <AppText variant="title" style={{ marginTop: 24 }}>Description</AppText>
          <AppText variant="body" color={colors.muted} style={{ marginTop: 8, lineHeight: 22 }}>
            {loc.listingDescription(listing)}
          </AppText>

          {/* Custom fields */}
          {specs.length > 0 && (
            <>
              <AppText variant="title" style={{ marginTop: 24 }}>Details</AppText>
              <View style={styles.attrGrid}>
                {specs.map((s) => (
                  <View key={s.key} style={styles.attrCell}>
                    <AppText variant="caption" style={{ textTransform: "uppercase" }}>{s.label}</AppText>
                    <AppText variant="bodyMed" style={{ marginTop: 2 }}>{s.value}</AppText>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Seller card */}
          {seller && (
            <TouchableOpacity
              onPress={() => router.push(`/seller/${seller.id}`)}
              activeOpacity={0.85}
              style={styles.sellerCard}
              testID="seller-card"
            >
              {seller.photoUrl ? (
                <Image source={{ uri: seller.photoUrl }} style={styles.sellerAvatar} />
              ) : (
                <View style={[styles.sellerAvatar, { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }]}>
                  <AppText style={{ fontFamily: fonts.display, color: colors.background, fontSize: 20 }}>
                    {seller.name.slice(0, 1)}
                  </AppText>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <AppText variant="bodyMed">{seller.name}</AppText>
                  {seller.isVerified && <VerifiedStamp compact />}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                  <Ionicons name="star" size={12} color={colors.secondary} />
                  <AppText variant="caption">{seller.rating.toFixed(1)} ({seller.ratingCount} reviews)</AppText>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </TouchableOpacity>
          )}

          {/* Similar */}
          {similar.length > 0 && (
            <>
              <AppText variant="title" style={{ marginTop: 24 }}>Similar ads</AppText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, marginTop: 12 }}>
                {similar.map((l) => (
                  <View key={l.id} style={{ width: 180 }}>
                    <ListingCard listing={l} />
                  </View>
                ))}
              </ScrollView>
            </>
          )}
        </View>
      </ScrollView>

      {/* Sticky bottom CTA */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <TouchableOpacity
          onPress={callSeller}
          style={styles.callBtn}
          testID="detail-call"
        >
          <Ionicons name="call" size={18} color={colors.primary} />
          <AppText variant="bodyMed" color={colors.primary}>Call</AppText>
        </TouchableOpacity>
        <Button title="Chat with seller" onPress={startChat} icon="chatbubble" style={{ flex: 1 }} testID="detail-chat" />
      </View>
    </View>
  );
}

function StatCell({ icon, value, label }: { icon: keyof typeof Ionicons.glyphMap; value: number | string; label: string }) {
  return (
    <View style={styles.statCell}>
      <Ionicons name={icon} size={14} color={colors.primary} />
      <AppText variant="monoBold">{value}</AppText>
      <AppText variant="caption">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  noPhoto: { alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryTint },
  floatTop: {
    position: "absolute", left: 12, right: 12, zIndex: 5,
    flexDirection: "row", justifyContent: "space-between",
  },
  circleBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.94)",
    alignItems: "center", justifyContent: "center",
  },
  pageDots: {
    position: "absolute", bottom: 20, alignSelf: "center",
    flexDirection: "row", gap: 6,
  },
  pageDot: { width: 6, height: 6, borderRadius: 3 },
  priceTagFloating: { position: "absolute", bottom: -14, left: 20 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  metaChip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: colors.surface, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  statBar: {
    marginTop: 20, flexDirection: "row",
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    padding: 12,
  },
  statCell: { flex: 1, alignItems: "center", gap: 4 },
  attrGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 12, gap: 8 },
  attrCell: {
    width: "48%", backgroundColor: colors.surface, borderRadius: radius.sm,
    padding: 10, borderWidth: 1, borderColor: colors.border,
  },
  sellerCard: {
    marginTop: 24, flexDirection: "row", alignItems: "center", gap: 12,
    padding: space.md, backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, ...shadow.card,
  },
  sellerAvatar: { width: 48, height: 48, borderRadius: 24 },
  bottomBar: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    flexDirection: "row", gap: 10, padding: 12,
    backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.border,
  },
  callBtn: {
    height: 48, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: colors.primary,
    flexDirection: "row", alignItems: "center", gap: 6,
  },
});
