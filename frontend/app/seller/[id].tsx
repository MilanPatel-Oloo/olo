// Public seller profile — shows profile, listings, reviews, "Rate seller" CTA.

import React, { useCallback, useState } from "react";
import { Image, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { blockedApi, listingsApi, profilesApi, reviewsApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import type { Listing, Profile, Review } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, EmptyState, Header, LoadErrorScreen, LoaderScreen, ScreenContainer } from "@/src/components/ui";
import { ListingCard } from "@/src/components/ListingCard";
import { VerifiedStamp } from "@/src/components/VerifiedStamp";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

export default function SellerProfile() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [seller, setSeller] = useState<Profile | null>(null);
  const [listings, setListings] = useState<Listing[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [tab, setTab] = useState<"listings" | "reviews">("listings");
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const { show } = useToast();

  const load = useCallback(async () => {
    if (!id) return;
    const [s, l, r] = await Promise.all([
      profilesApi.get(id),
      listingsApi.list({ sellerId: id, status: "active" }),
      reviewsApi.listForSeller(id),
    ]);
    setSeller(s); setListings(l); setReviews(r);
    if (user && user.id !== id) {
      const [reviewed, blocked] = await Promise.all([
        reviewsApi.hasReviewed(user.id, id),
        blockedApi.list(user.id),
      ]);
      setAlreadyReviewed(reviewed);
      setIsBlocked(blocked.some((b) => b.blockedId === id));
    }
  }, [id, user]);
  const { reload, loadError, loading } = useLoad(load, id ?? "");

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  if (!seller) {
    if (loadError) return <LoadErrorScreen title="Seller profile" onRetry={reload} />;
    if (loading) return <LoaderScreen title="Seller profile" />;
    return (
      <ScreenContainer>
        <Header title="Seller profile" />
        <EmptyState icon="person-outline" title="Seller not found" />
      </ScreenContainer>
    );
  }

  const isSelf = user?.id === seller.id;

  // Block / unblock. Blocking needs a second tap to confirm.
  const toggleBlock = async () => {
    if (!user) return;
    if (!isBlocked && !confirmBlock) { setConfirmBlock(true); return; }
    setBlocking(true);
    try {
      if (isBlocked) {
        await blockedApi.unblock(user.id, seller.id);
        setIsBlocked(false);
        show(`Unblocked ${seller.name}`, "success");
      } else {
        await blockedApi.block(user.id, seller.id);
        setIsBlocked(true);
        show(`Blocked ${seller.name}. They can't message you any more.`, "success");
      }
    } catch (e: any) {
      show(e?.message || "Could not update block", "error");
    } finally {
      setBlocking(false);
      setConfirmBlock(false);
    }
  };

  return (
    <ScreenContainer>
      <Header title="Seller profile" />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={styles.hero}>
          {seller.photoUrl ? (
            <Image source={{ uri: seller.photoUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }]}>
              <AppText style={{ fontFamily: fonts.display, fontSize: 40, color: colors.primaryDark }}>
                {seller.name.slice(0, 1)}
              </AppText>
            </View>
          )}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 }}>
            <AppText variant="display">{seller.name}</AppText>
            {seller.isVerified && <VerifiedStamp compact />}
          </View>

          {/* STEP 8 — flagged-trader warning badge. Visible but non-blocking:
              the profile, listings, and chat/report actions all still work
              normally, this is purely informational for the buyer. */}
          {seller.isFlagged && (
            <View style={styles.flagBadge} testID="seller-flagged-badge">
              <Ionicons name="warning" size={14} color={colors.danger} />
              <AppText variant="caption" color={colors.danger} style={{ fontWeight: "700" }}>
                Multiple buyers have reported issues with this trader
              </AppText>
            </View>
          )}

          <AppText variant="body" color={colors.muted} style={{ marginTop: 4 }}>
            {seller.city} · Joined {new Date(seller.createdAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })}
          </AppText>
          <View style={styles.statsRow}>
            <Stat label="Rating" value={`★ ${seller.rating.toFixed(1)}`} />
            <Stat label="Reviews" value={`${seller.ratingCount}`} />
            <Stat label="Active ads" value={`${listings.length}`} />
          </View>
          {!isSelf && user && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
              <Button
                title={alreadyReviewed ? "Update rating" : "Rate seller"}
                icon="star"
                variant="secondary"
                onPress={() => router.push(`/rate/${seller.id}`)}
                testID="rate-seller-btn"
              />
              <Button
                title="Report"
                icon="flag"
                variant="ghost"
                onPress={() => router.push({ pathname: "/report", params: { targetType: "user", targetId: seller.id } })}
                testID="report-seller-btn"
              />
              <Button
                title={isBlocked ? "Unblock" : confirmBlock ? "Tap to confirm" : "Block"}
                icon="ban"
                variant={isBlocked ? "outline" : "danger"}
                loading={blocking}
                onPress={toggleBlock}
                testID="block-seller-btn"
              />
            </View>
          )}
        </View>

        <View style={styles.tabs}>
          {(["listings", "reviews"] as const).map((t) => (
            <TouchableOpacity
              key={t}
              testID={`seller-tab-${t}`}
              onPress={() => setTab(t)}
              style={styles.tab}
            >
              <AppText variant="bodyMed" color={tab === t ? colors.ink : colors.muted}>
                {t === "listings" ? `Listings (${listings.length})` : `Reviews (${reviews.length})`}
              </AppText>
              <View style={[styles.tabBar, { backgroundColor: tab === t ? colors.secondary : "transparent" }]} />
            </TouchableOpacity>
          ))}
        </View>

        {tab === "listings" ? (
          <View style={styles.grid}>
            {listings.length === 0 && (
              <AppText variant="caption" style={{ textAlign: "center", padding: 24 }}>No active listings.</AppText>
            )}
            {listings.map((l) => (
              <View key={l.id} style={{ width: "48%" }}>
                <ListingCard listing={l} />
              </View>
            ))}
          </View>
        ) : (
          <View style={{ padding: 16, gap: 10 }}>
            {reviews.length === 0 && (
              <AppText variant="caption" style={{ textAlign: "center", padding: 24 }}>No reviews yet.</AppText>
            )}
            {reviews.map((r) => (
              <View key={r.id} style={styles.review}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Ionicons key={n} name={n <= r.rating ? "star" : "star-outline"} size={14} color={colors.secondary} />
                  ))}
                  <AppText variant="caption" style={{ marginLeft: 6, fontFamily: fonts.mono }}>
                    {new Date(r.createdAt).toLocaleDateString()}
                  </AppText>
                </View>
                <AppText variant="body" style={{ marginTop: 8 }}>{r.comment}</AppText>

                {/* STEP 8 — payment/behavior sub-ratings and GST number,
                    shown only when a review actually includes them (older
                    reviews without these fields just show the line above,
                    unchanged). */}
                {(r.paymentRating != null || r.behaviorRating != null || r.gstNumber) && (
                  <View style={styles.subRatingRow}>
                    {r.paymentRating != null && (
                      <AppText variant="caption" color={colors.muted}>
                        Payment: {r.paymentRating}/5
                      </AppText>
                    )}
                    {r.behaviorRating != null && (
                      <AppText variant="caption" color={colors.muted}>
                        Behavior: {r.behaviorRating}/5
                      </AppText>
                    )}
                    {r.gstNumber && (
                      <AppText variant="caption" color={colors.muted}>
                        GST: {r.gstNumber}
                      </AppText>
                    )}
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <AppText style={{ fontFamily: fonts.display, fontSize: 22 }}>{value}</AppText>
      <AppText variant="caption">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border },
  avatar: { width: 96, height: 96, borderRadius: 48 },
  flagBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: colors.dangerTint, borderRadius: radius.pill,
    paddingHorizontal: 12, paddingVertical: 6, marginTop: 10,
  },
  statsRow: {
    marginTop: 20, flexDirection: "row", padding: 12, gap: 10,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, alignSelf: "stretch",
  },
  tabs: { flexDirection: "row", paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12, gap: 6 },
  tabBar: { height: 3, width: 32, borderRadius: 2 },
  grid: { padding: 16, flexDirection: "row", flexWrap: "wrap", gap: 12 },
  review: {
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  subRatingRow: {
    flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8,
    paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border,
  },
});
