// Admin dashboard — top-level stats + quick tiles to sub-screens.

import React, { useCallback, useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { adminApi } from "@/src/lib/api";
import { AppText } from "@/src/components/AppText";
import { Header, LoadError, LoadErrorScreen, LoaderScreen, ScreenContainer } from "@/src/components/ui";
import { colors, fonts, radius, shadow } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

type Stats = Awaited<ReturnType<typeof adminApi.dashboardStats>>;

export default function AdminDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);

  const load = useCallback(async () => {
    setStats(await adminApi.dashboardStats());
  }, []);
  const { reload, loadError } = useLoad(load);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const logout = async () => {
    await adminApi.logout();
    router.replace("/admin/login");
  };

  if (!stats) {
    return loadError
      ? <LoadErrorScreen title="Admin console" onRetry={reload} />
      : <LoaderScreen title="Admin console" showBack={false} />;
  }

  const tiles = [
    { icon: "people", label: "Users", value: stats.totalUsers, sub: `${stats.verifiedUsers} verified`, color: colors.primary, route: "/admin/users" },
    { icon: "pricetags", label: "Active listings", value: stats.totalListings, sub: `${stats.soldListings} sold`, color: colors.accent, route: "/admin/listings" },
    { icon: "flag", label: "Pending reports", value: stats.pendingReports, sub: `${stats.totalReports} total`, color: colors.danger, route: "/admin/reports" },
    { icon: "shield-checkmark", label: "Verifications", value: stats.pendingVerifications, sub: "awaiting review", color: colors.secondary, route: "/admin/verifications" },
  ];

  const links = [
    { icon: "images", label: "Manage banners", route: "/admin/banners", desc: "Home screen carousel images — add, hide, remove" },
    { icon: "grid", label: "Manage categories", route: "/admin/categories", desc: "Add / edit / remove categories & subcategories" },
    { icon: "list", label: "All listings", route: "/admin/listings", desc: "Search, filter, remove any listing" },
    { icon: "person-remove", label: "All users", route: "/admin/users", desc: "Suspend or ban misbehaving users" },
    { icon: "log-out", label: "Log out", route: "logout", desc: "End admin session" },
  ];

  return (
    <ScreenContainer>
      <Header title="Admin console" showBack={false} right={
        <TouchableOpacity onPress={logout} testID="admin-logout"><Ionicons name="log-out" size={20} color={colors.danger} /></TouchableOpacity>
      } />
      {loadError && <LoadError onRetry={reload} />}
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <AppText variant="displaySmall">Overview</AppText>
        <AppText variant="body" color={colors.muted} style={{ marginTop: 4 }}>Real-time platform health</AppText>

        <View style={styles.grid}>
          {tiles.map((t) => (
            <TouchableOpacity
              key={t.label}
              testID={`admin-tile-${t.label.replace(/\s+/g, "-").toLowerCase()}`}
              onPress={() => router.push(t.route as any)}
              activeOpacity={0.85}
              style={styles.tile}
            >
              <View style={[styles.tileIcon, { backgroundColor: t.color + "20" }]}>
                <Ionicons name={t.icon as any} size={20} color={t.color} />
              </View>
              <AppText style={{ fontFamily: fonts.display, fontSize: 32, marginTop: 12 }}>{t.value}</AppText>
              <AppText variant="bodyMed">{t.label}</AppText>
              <AppText variant="caption" color={colors.muted} style={{ marginTop: 2 }}>{t.sub}</AppText>
            </TouchableOpacity>
          ))}
        </View>

        <AppText variant="title" style={{ marginTop: 28 }}>Manage</AppText>
        <View style={{ marginTop: 12, gap: 8 }}>
          {links.map((l) => (
            <TouchableOpacity
              key={l.label}
              testID={`admin-link-${l.route.replace(/\W+/g, "-")}`}
              onPress={() => l.route === "logout" ? logout() : router.push(l.route as any)}
              style={styles.linkRow}
            >
              <View style={styles.linkIcon}><Ionicons name={l.icon as any} size={18} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyMed">{l.label}</AppText>
                <AppText variant="caption" color={colors.muted}>{l.desc}</AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16 },
  tile: {
    width: "48%",
    padding: 16, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    ...shadow.card,
  },
  tileIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  linkRow: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: 14,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
  },
  linkIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.primaryTint, alignItems: "center", justifyContent: "center" },
});
