// Ad performance stats screen.

import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { listingsApi } from "@/src/lib/api";
import { useLocalize } from "@/src/lib/localize";
import type { Listing } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Header, LoadErrorScreen, LoaderScreen, ScreenContainer } from "@/src/components/ui";
import { useLoad } from "@/src/hooks/useLoad";
import { PriceTag } from "@/src/components/PriceTag";
import { colors, fonts, radius, shadow, space } from "@/src/theme/tokens";

export default function AdPerformance() {
  const loc = useLocalize();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [l, setL] = useState<Listing | null>(null);

  const load = useCallback(async () => { if (id) setL(await listingsApi.get(id)); }, [id]);
  const { reload, loadError, loading } = useLoad(load, id ?? "");
  useEffect(() => { reload(); }, [reload]);

  if (!l) {
    return loading && !loadError
      ? <LoaderScreen title="Ad performance" />
      : <LoadErrorScreen title="Ad performance" onRetry={reload} />;
  }

  const stats = [
    { icon: "eye", label: "Views", value: l.viewCount, color: colors.primary },
    { icon: "heart", label: "Saves", value: l.favoriteCount, color: colors.danger },
    { icon: "chatbubbles", label: "Chats", value: l.chatCount, color: colors.accent },
    { icon: "flame", label: "Featured", value: l.isFeatured ? "Yes" : "No", color: colors.secondary },
  ];

  const daysLeft = Math.max(0, Math.ceil((new Date(l.expiresAt).getTime() - Date.now()) / 86400000));

  return (
    <ScreenContainer>
      <Header title="Ad performance" />
      <View style={{ padding: 20 }}>
        <AppText variant="displaySmall" numberOfLines={2}>{loc.listingTitle(l)}</AppText>
        <View style={{ alignSelf: "flex-start", marginTop: 12 }}>
          <PriceTag price={l.price} size="md" />
        </View>

        <View style={styles.grid}>
          {stats.map((s) => (
            <View key={s.label} style={styles.stat}>
              <View style={[styles.icon, { backgroundColor: s.color + "20" }]}>
                <Ionicons name={s.icon as any} size={20} color={s.color} />
              </View>
              <AppText style={{ fontFamily: fonts.display, fontSize: 26 }}>{s.value}</AppText>
              <AppText variant="caption">{s.label}</AppText>
            </View>
          ))}
        </View>

        <View style={styles.info}>
          <View style={styles.infoRow}>
            <AppText variant="caption">STATUS</AppText>
            <AppText variant="bodyMed" style={{ textTransform: "capitalize" }}>{l.status}</AppText>
          </View>
          <View style={styles.infoRow}>
            <AppText variant="caption">EXPIRES</AppText>
            <AppText variant="bodyMed">{daysLeft} days left</AppText>
          </View>
          <View style={styles.infoRow}>
            <AppText variant="caption">POSTED</AppText>
            <AppText variant="bodyMed">{new Date(l.createdAt).toDateString()}</AppText>
          </View>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  grid: {
    marginTop: 24, flexDirection: "row", flexWrap: "wrap", gap: 12,
  },
  stat: {
    width: "48%", padding: 16,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    gap: 8, ...shadow.card,
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  info: {
    marginTop: 24, backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, padding: space.md, gap: 10,
  },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
});
