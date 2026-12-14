// Left-hand picture of a notification: the sender's photo for chat messages
// (WhatsApp style), their initial when they have no photo, otherwise the
// notification type's icon.

import React, { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { Notification } from "@/src/lib/types";
import { colors } from "@/src/theme/tokens";
import { AppText } from "./AppText";

const ICONS: Record<Notification["type"], keyof typeof Ionicons.glyphMap> = {
  message: "chatbubble-ellipses",
  new_listing: "pricetag",
  view_milestone: "trending-up",
  expiring: "time",
  verification: "shield-checkmark",
  report_update: "flag",
};

export function NotificationAvatar({ n, size = 44 }: { n: Notification; size?: number }) {
  const [failed, setFailed] = useState(false);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (n.type === "message" && n.imageUrl && !failed) {
    return <Image source={{ uri: n.imageUrl }} style={[round, styles.photo]} onError={() => setFailed(true)} />;
  }
  if (n.type === "message") {
    // "Ahmed (3 messages)" → "A"
    const initial = n.title.trim().charAt(0).toUpperCase() || "?";
    return (
      <View style={[round, styles.fallback]}>
        <AppText style={{ fontSize: size * 0.42, fontWeight: "700" }} color={colors.primaryDark}>{initial}</AppText>
      </View>
    );
  }
  return (
    <View style={[round, styles.fallback]}>
      <Ionicons name={ICONS[n.type] ?? "notifications"} size={size * 0.45} color={colors.primary} />
    </View>
  );
}

// Splits a grouped chat notification into its sender name and message lines.
export function chatParts(n: Notification): { name: string; count: number; lines: string[] } {
  const name = n.title.replace(/\s*\(\d+ messages\)$/, "");
  const lines = n.body.split("\n").filter((l) => l.trim());
  return { name, count: n.messageCount ?? lines.length, lines };
}

const styles = StyleSheet.create({
  photo: { backgroundColor: colors.primaryTint },
  fallback: { backgroundColor: colors.primaryTint, alignItems: "center", justifyContent: "center" },
});
