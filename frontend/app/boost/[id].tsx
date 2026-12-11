// Boost purchase — 3 plans with mock payment sheet.

import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { BOOST_ENABLED } from "@/src/lib/features";
import Ionicons from "@expo/vector-icons/Ionicons";
import { boostsApi, listingsApi } from "@/src/lib/api";
import { useLocalize } from "@/src/lib/localize";
import { useAuth } from "@/src/lib/authContext";
import type { Boost, Listing } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, Header, LoadErrorScreen, LoaderScreen, ScreenContainer } from "@/src/components/ui";
import { useLoad } from "@/src/hooks/useLoad";
import { PriceTag } from "@/src/components/PriceTag";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, shadow, space } from "@/src/theme/tokens";

const PLAN_DETAILS: { id: Boost["plan"]; label: string; days: number; price: number; perks: string[] }[] = [
  { id: "3d", label: "Kickstart", days: 3, price: 2, perks: ["Featured on home", "Higher search rank"] },
  { id: "7d", label: "Weekend Boost", days: 7, price: 4, perks: ["Featured 7 days", "Higher search rank", "Notification badge"] },
  { id: "14d", label: "Max Reach", days: 14, price: 7, perks: ["Featured 2 weeks", "Top of category", "5x avg visibility"] },
];

function BoostScreen() {
  const loc = useLocalize();
  const router = useRouter();
  const { user } = useAuth();
  const { show } = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [listing, setListing] = useState<Listing | null>(null);
  const [plan, setPlan] = useState<Boost["plan"]>("7d");
  const [step, setStep] = useState<"choose" | "pay" | "done">("choose");
  const [processing, setProcessing] = useState(false);

  const load = useCallback(async () => { if (id) setListing(await listingsApi.get(id)); }, [id]);
  const { reload, loadError, loading } = useLoad(load, id ?? "");
  useEffect(() => { reload(); }, [reload]);

  const chosen = PLAN_DETAILS.find((p) => p.id === plan)!;

  const purchase = useCallback(async () => {
    if (!user || !listing) return;
    setProcessing(true);
    // Simulate payment: 1.5s delay, then success.
    setTimeout(async () => {
      await boostsApi.purchase(listing.id, user.id, plan);
      setProcessing(false);
      setStep("done");
      show("Boost activated!", "success");
    }, 1500);
  }, [listing, plan, user, show]);

  if (!listing) {
    return loading && !loadError
      ? <LoaderScreen title="Boost this ad" />
      : <LoadErrorScreen title="Boost this ad" onRetry={reload} />;
  }

  return (
    <ScreenContainer>
      <Header title="Boost this ad" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        {/* Listing preview */}
        <View style={styles.listingCard}>
          <View style={{ flex: 1 }}>
            <AppText variant="bodyMed" numberOfLines={2}>{loc.listingTitle(listing)}</AppText>
            <View style={{ marginTop: 6, alignSelf: "flex-start" }}>
              <PriceTag price={listing.price} size="sm" />
            </View>
          </View>
          <View style={styles.thumb}>
            <Ionicons name="flame" size={26} color={colors.secondary} />
          </View>
        </View>

        {step === "choose" && (
          <>
            <AppText variant="title" style={{ marginTop: 24 }}>Pick a plan</AppText>
            <AppText variant="body" color={colors.muted} style={{ marginTop: 6 }}>
              Featured listings get 5× more views on average.
            </AppText>
            <View style={{ marginTop: 16, gap: 12 }}>
              {PLAN_DETAILS.map((p) => {
                const active = plan === p.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    testID={`boost-plan-${p.id}`}
                    onPress={() => setPlan(p.id)}
                    activeOpacity={0.85}
                    style={[styles.plan, active && { borderColor: colors.primary, borderWidth: 2 }]}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <View>
                        <AppText variant="subtitle">{p.label}</AppText>
                        <AppText variant="caption" color={colors.muted}>{p.days} days featured</AppText>
                      </View>
                      <View style={styles.priceCircle}>
                        <AppText style={{ fontFamily: fonts.display, fontSize: 22, color: colors.primaryDark }}>${p.price}</AppText>
                      </View>
                    </View>
                    <View style={{ marginTop: 10, gap: 6 }}>
                      {p.perks.map((perk) => (
                        <View key={perk} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Ionicons name="checkmark-circle" size={14} color={colors.accent} />
                          <AppText variant="caption">{perk}</AppText>
                        </View>
                      ))}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Button
              testID="boost-continue"
              title={`Continue with $${chosen.price}`}
              icon="arrow-forward"
              onPress={() => setStep("pay")}
              fullWidth size="lg"
              style={{ marginTop: 24 }}
            />
          </>
        )}

        {step === "pay" && (
          <View style={{ marginTop: 24 }}>
            <AppText variant="title">Confirm payment</AppText>
            <View style={styles.receipt}>
              <ReceiptRow label="Plan" value={`${chosen.label} · ${chosen.days} days`} />
              <ReceiptRow label="Listing" value={loc.listingTitle(listing)} />
              <View style={styles.divider} />
              <ReceiptRow label="Total" value={`$${chosen.price}.00`} big />
            </View>
            <View style={styles.card}>
              <AppText variant="caption" style={{ marginBottom: 8 }}>PAYMENT METHOD (MOCKED)</AppText>
              <View style={styles.cardRow}>
                <View style={styles.brandDot}>
                  <AppText style={{ fontFamily: fonts.display, color: colors.background }}>V</AppText>
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMed" style={{ fontFamily: fonts.mono }}>•••• •••• •••• 4242</AppText>
                  <AppText variant="caption">Expires 12/28</AppText>
                </View>
                <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
              </View>
            </View>
            <Button
              testID="boost-pay"
              title={`Pay $${chosen.price}.00`}
              variant="secondary"
              icon="card"
              onPress={purchase} loading={processing}
              fullWidth size="lg"
              style={{ marginTop: 20 }}
            />
            <AppText variant="caption" style={{ marginTop: 12, textAlign: "center" }}>
              MOCKED payment sheet — plug Stripe in Phase 3 for live charges.
            </AppText>
          </View>
        )}

        {step === "done" && (
          <View style={styles.successWrap}>
            <View style={styles.successBadge}>
              <Ionicons name="flame" size={44} color={colors.secondary} />
            </View>
            <AppText variant="display" style={{ marginTop: 24, textAlign: "center" }}>You're boosted!</AppText>
            <AppText variant="body" color={colors.muted} style={{ marginTop: 8, textAlign: "center" }}>
              Your ad will be featured for {chosen.days} days. Expect ~5× more views.
            </AppText>
            <View style={{ marginTop: 24, gap: 10, width: "100%" }}>
              <Button title="See my ad" onPress={() => router.replace(`/listing/${listing.id}`)} fullWidth size="lg" testID="boost-see-ad" />
              <Button title="View stats" variant="outline" onPress={() => router.replace(`/ad-performance/${listing.id}`)} fullWidth />
            </View>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

function ReceiptRow({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <AppText variant={big ? "subtitle" : "caption"} color={big ? colors.ink : colors.muted}>{label}</AppText>
      <AppText variant={big ? "title" : "bodyMed"} numberOfLines={1} style={{ maxWidth: "60%", textAlign: "right" }}>{value}</AppText>
    </View>
  );
}

// Release builds: Boost is hidden (no real payments yet) — a direct link lands on My listings.
export default function BoostRoute() {
  if (!BOOST_ENABLED) return <Redirect href="/my-listings" />;
  return <BoostScreen />;
}

const styles = StyleSheet.create({
  listingCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    ...shadow.card,
  },
  thumb: {
    width: 56, height: 56, borderRadius: 12,
    backgroundColor: colors.primaryDark,
    alignItems: "center", justifyContent: "center",
  },
  plan: {
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  priceCircle: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: colors.secondary,
    alignItems: "center", justifyContent: "center",
  },
  receipt: {
    marginTop: 16, padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    gap: 12,
  },
  divider: { height: 1, backgroundColor: colors.border },
  card: {
    marginTop: 16, padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  brandDot: {
    width: 40, height: 40, borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: "center", justifyContent: "center",
  },
  successWrap: { alignItems: "center", paddingTop: 40 },
  successBadge: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: colors.primaryDark,
    alignItems: "center", justifyContent: "center",
    ...shadow.floating,
  },
});
