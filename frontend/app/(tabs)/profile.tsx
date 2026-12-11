// Profile tab.

import React, { useCallback } from "react";
import { Image, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { listingsApi, savedApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { formatPhone } from "@/src/lib/authShared";
import { AppText } from "@/src/components/AppText";
import { VerifiedStamp } from "@/src/components/VerifiedStamp";
import { colors, fonts, radius, space } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";
import { useCachedState } from "@/src/hooks/useCachedState";
import { LoadError } from "@/src/components/ui";

export default function ProfileTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const userId = user?.id;
  const [stats, setStats] = useCachedState(
    userId ? `profileStats:${userId}` : null,
    { active: 0, sold: 0, saved: 0 },
  );

  const load = useCallback(async () => {
    if (!userId) return;
    const [active, sold, saved] = await Promise.all([
      listingsApi.list({ sellerId: userId, status: "active" }),
      listingsApi.list({ sellerId: userId, status: "sold" }),
      savedApi.list(userId),
    ]);
    setStats({ active: active.length, sold: sold.length, saved: saved.length });
  }, [userId, setStats]);
  const { reload, loadError } = useLoad(load);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const logout = async () => {
    await signOut();
    router.replace("/auth/login");
  };

  if (!user) return null;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 40 }}>
      {loadError && <LoadError onRetry={reload} />}
      <View style={[styles.hero, { paddingTop: insets.top + 20 }]}>
        <View style={styles.avatarRow}>
          <View style={styles.avatarWrap}>
            {user.photoUrl ? (
              <Image source={{ uri: user.photoUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }]}>
                <AppText style={{ fontFamily: fonts.display, fontSize: 30, color: colors.primaryDark }}>
                  {user.name.slice(0, 1).toUpperCase()}
                </AppText>
              </View>
            )}
            {user.isVerified && (
              <VerifiedStamp size={40} style={styles.stampOnAvatar} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="displaySmall" color={colors.background}>{user.name}</AppText>
            <AppText variant="body" color={colors.background} style={{ opacity: 0.8, marginTop: 2 }}>
              {user.phone ? formatPhone(user.phone) : user.email} • {user.city}
            </AppText>
            <View style={styles.rating}>
              <Ionicons name="star" size={14} color={colors.secondary} />
              <AppText variant="mono" color={colors.background}>
                {user.rating.toFixed(1)} ({user.ratingCount})
              </AppText>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          <Stat label="Active" value={stats.active} testID="stat-active" onPress={() => router.push("/my-listings")} />
          <Stat label="Sold" value={stats.sold} testID="stat-sold" onPress={() => router.push("/my-listings")} />
          <Stat label="Saved" value={stats.saved} testID="stat-saved" onPress={() => router.push("/saved")} />
        </View>
      </View>

      <View style={styles.menu}>
        <MenuRow icon="pricetags" label="My listings" onPress={() => router.push("/my-listings")} testID="menu-my-listings" />
        <MenuRow icon="heart" label="Saved ads" onPress={() => router.push("/saved")} testID="menu-saved" />
        <MenuRow icon="business" label="Trader reports (GST check)" onPress={() => router.push("/trader-reports")} testID="menu-trader-reports" />
        <MenuRow icon="shield-checkmark" label="Get verified" onPress={() => router.push("/profile/verify")} testID="menu-verify" badge={user.verificationStatus === "pending" ? "Pending" : undefined} />
        <MenuRow icon="notifications" label="Notifications" onPress={() => router.push("/notifications")} testID="menu-notifications" />
        <MenuRow icon="ban" label="Blocked users" onPress={() => router.push("/blocked")} testID="menu-blocked" />
        <MenuRow icon="create" label="Edit profile" onPress={() => router.push("/profile/edit")} testID="menu-edit-profile" />
        <MenuRow icon="settings" label="Settings" onPress={() => router.push("/settings")} testID="menu-settings" />
        <MenuRow icon="help-circle" label="Help & support" onPress={() => router.push("/help")} testID="menu-help" />
        <MenuRow icon="log-out" label="Log out" onPress={logout} danger testID="menu-logout" />
      </View>
    </ScrollView>
  );
}

function Stat({ label, value, onPress, testID }: { label: string; value: number; onPress?: () => void; testID?: string }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={styles.stat} testID={testID}>
      <AppText style={{ fontFamily: fonts.display, fontSize: 22, color: colors.background }}>{value}</AppText>
      <AppText variant="caption" color={colors.background} style={{ opacity: 0.75 }}>{label}</AppText>
    </TouchableOpacity>
  );
}

function MenuRow({ icon, label, onPress, danger, badge, testID }: {
  icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean; badge?: string; testID?: string;
}) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={styles.row} testID={testID}>
      <View style={[styles.rowIcon, { backgroundColor: danger ? colors.dangerTint : colors.primaryTint }]}>
        <Ionicons name={icon} size={18} color={danger ? colors.danger : colors.primary} />
      </View>
      <AppText variant="bodyMed" style={{ flex: 1 }} color={danger ? colors.danger : colors.ink}>{label}</AppText>
      {badge && (
        <View style={styles.badge}>
          <AppText variant="caption" color={colors.background} style={{ fontWeight: "700" }}>{badge}</AppText>
        </View>
      )}
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primary, paddingHorizontal: 20, paddingBottom: 20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatarWrap: { position: "relative" },
  avatar: { width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: colors.background },
  stampOnAvatar: { position: "absolute", bottom: -6, right: -6 },
  rating: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  statsRow: {
    flexDirection: "row", marginTop: 20, gap: 12, padding: 12,
    backgroundColor: "rgba(255,255,255,0.08)", borderRadius: radius.md,
  },
  stat: { flex: 1, alignItems: "center" },
  menu: { padding: 16, gap: 8 },
  row: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  rowIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.secondary },
});
