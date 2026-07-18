// Notifications screen.

import React, { useCallback, useState } from "react";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { notificationsApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import type { Notification } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { EmptyState, Header, ScreenContainer } from "@/src/components/ui";
import { colors, fonts, radius } from "@/src/theme/tokens";

const ICONS: Record<Notification["type"], keyof typeof import("@expo/vector-icons").Ionicons.glyphMap> = {
  message: "chatbubble-ellipses",
  view_milestone: "trending-up",
  expiring: "time",
  verification: "shield-checkmark",
  report_update: "flag",
};

export default function Notifications() {
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<Notification[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    const list = await notificationsApi.list(user.id);
    setItems(list);
  }, [user]);

  useFocusEffect(useCallback(() => {
    load();
    if (user) notificationsApi.markAllRead(user.id);
  }, [load, user]));

  return (
    <ScreenContainer>
      <Header title="Notifications" />
      {items.length === 0 ? (
        <EmptyState icon="notifications-outline" title="All caught up" message="You'll see messages, ad updates, and verification results here." />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(n) => n.id}
          contentContainerStyle={{ padding: 12, gap: 8 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`notification-${item.id}`}
              onPress={() => {
                if (item.type === "message" && item.relatedId) router.push(`/chat/${item.relatedId}`);
              }}
              style={[styles.row, !item.isRead && { backgroundColor: colors.primaryTint }]}
            >
              <View style={styles.iconWrap}>
                <Ionicons name={ICONS[item.type]} size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyMed">{item.title}</AppText>
                <AppText variant="caption" color={colors.muted} style={{ marginTop: 2 }} numberOfLines={2}>{item.body}</AppText>
                <AppText variant="caption" style={{ marginTop: 4, fontFamily: fonts.mono }}>
                  {new Date(item.createdAt).toLocaleString()}
                </AppText>
              </View>
              {!item.isRead && <View style={styles.unreadDot} />}
            </TouchableOpacity>
          )}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row", gap: 12, padding: 12,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
    alignItems: "center",
  },
  iconWrap: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryTint,
    alignItems: "center", justifyContent: "center",
  },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger },
});
