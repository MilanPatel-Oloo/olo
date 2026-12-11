// Admin: manage reported listings + users (tabbed).

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { adminApi, listingsApi, profilesApi, reportsApi } from "@/src/lib/api";
import type { Listing, Profile, Report } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, EmptyState, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

type Enriched = { report: Report; target: Listing | Profile | null };

export default function AdminReports() {
  const router = useRouter();
  const { show } = useToast();
  const [tab, setTab] = useState<"listing" | "user">("listing");
  const [rows, setRows] = useState<Enriched[]>([]);

  const load = useCallback(async () => {
    const reps = await reportsApi.list("pending", tab);
    const enriched: Enriched[] = await Promise.all(reps.map(async (r) => {
      const target = tab === "listing" ? await listingsApi.get(r.targetId) : await profilesApi.get(r.targetId);
      return { report: r, target };
    }));
    setRows(enriched);
  }, [tab]);
  const { reload, loadError, loading } = useLoad(load, tab);

  useEffect(() => { reload(); }, [reload]);

  const act = async (report: Report, action: "remove" | "warn" | "dismiss") => {
    const adminId = (await adminApi.current())?.id ?? "";
    if (action === "remove" && report.targetType === "listing") {
      await adminApi.removeListing(report.targetId);
      show("Listing removed", "success");
    } else if (action === "remove" && report.targetType === "user") {
      await adminApi.setUserBanned(report.targetId, true);
      show("User banned", "success");
    } else if (action === "warn") {
      const target = report.targetType === "listing"
        ? (await listingsApi.get(report.targetId))?.sellerId
        : report.targetId;
      if (target) {
        await adminApi.warnSeller(target, `Your ${report.targetType} was reported for "${report.reason}".`);
        show("Seller warned", "success");
      }
    }
    await reportsApi.setStatus(report.id, action === "dismiss" ? "dismissed" : "action_taken", adminId);
    reload();
  };

  return (
    <ScreenContainer>
      <Header title="Reports queue" />
      <View style={styles.tabs}>
        {(["listing", "user"] as const).map((t) => (
          <TouchableOpacity
            key={t}
            testID={`admin-reports-tab-${t}`}
            onPress={() => setTab(t)}
            style={styles.tab}
          >
            <AppText variant="bodyMed" color={tab === t ? colors.ink : colors.muted}>
              {t === "listing" ? "Listings" : "Users"}
            </AppText>
            <View style={[styles.tabBar, { backgroundColor: tab === t ? colors.secondary : "transparent" }]} />
          </TouchableOpacity>
        ))}
      </View>

      {loadError && <LoadError onRetry={reload} />}
      {loading ? (
        <Loader />
      ) : rows.length === 0 ? (
        <EmptyState icon="checkmark-done" title="Queue empty" message="No pending reports right now." />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.report.id}
          contentContainerStyle={{ padding: 12, gap: 10 }}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.topRow}>
                <View style={styles.tagRed}>
                  <Ionicons name="flag" size={12} color={colors.background} />
                  <AppText variant="caption" color={colors.background} style={{ fontWeight: "700" }}>
                    {item.report.reason.toUpperCase()}
                  </AppText>
                </View>
                <AppText variant="caption">{new Date(item.report.createdAt).toLocaleDateString()}</AppText>
              </View>
              {item.target ? (
                <TouchableOpacity
                  onPress={() => tab === "listing"
                    ? router.push(`/listing/${item.report.targetId}`)
                    : router.push(`/seller/${item.report.targetId}`)}
                  style={{ marginTop: 8 }}
                >
                  <AppText variant="subtitle" numberOfLines={2}>
                    {"title" in item.target ? item.target.title : item.target.name}
                  </AppText>
                  <AppText variant="caption" color={colors.muted} style={{ marginTop: 2 }}>
                    {tab === "listing" ? "Tap to review listing" : "Tap to open profile"}
                  </AppText>
                </TouchableOpacity>
              ) : (
                <AppText variant="caption" style={{ marginTop: 8 }} color={colors.muted}>Target deleted</AppText>
              )}
              {item.report.note && (
                <AppText variant="body" color={colors.muted} style={{ marginTop: 8, fontFamily: fonts.mono }}>
                  “{item.report.note}”
                </AppText>
              )}
              <View style={styles.actions}>
                <Button size="sm" variant="danger" title={tab === "listing" ? "Remove" : "Ban"} icon="trash"
                  onPress={() => act(item.report, "remove")} testID={`report-remove-${item.report.id}`} />
                <Button size="sm" variant="outline" title="Warn" icon="warning"
                  onPress={() => act(item.report, "warn")} testID={`report-warn-${item.report.id}`} />
                <Button size="sm" variant="ghost" title="Dismiss"
                  onPress={() => act(item.report, "dismiss")} testID={`report-dismiss-${item.report.id}`} />
              </View>
            </View>
          )}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12, gap: 6 },
  tabBar: { height: 3, width: 24, borderRadius: 2 },
  card: {
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  tagRed: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: colors.danger, borderRadius: radius.pill,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  actions: { flexDirection: "row", gap: 8, marginTop: 12, flexWrap: "wrap", justifyContent: "flex-end" },
});
