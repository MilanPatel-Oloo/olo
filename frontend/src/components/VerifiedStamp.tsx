// Stamp-style dashed circular "VERIFIED" badge.

import React from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, fonts } from "@/src/theme/tokens";
import { AppText } from "./AppText";

type Props = { size?: number; style?: ViewStyle; compact?: boolean };

export function VerifiedStamp({ size = 44, style, compact = false }: Props) {
  if (compact) {
    return (
      <View style={[styles.compact, style]} testID="verified-stamp">
        <Ionicons name="checkmark-circle" size={14} color={colors.accent} />
        <AppText variant="caption" color={colors.accent} style={{ fontFamily: fonts.bodyBold }}>
          VERIFIED
        </AppText>
      </View>
    );
  }
  return (
    <View
      testID="verified-stamp"
      style={[
        styles.stamp,
        { width: size, height: size, borderRadius: size / 2, transform: [{ rotate: "-8deg" }] },
        style,
      ]}
    >
      <AppText style={{ fontFamily: fonts.display, fontSize: size * 0.24, color: colors.accent, letterSpacing: 0.5 }}>
        VERIFIED
      </AppText>
      <Ionicons name="checkmark" size={size * 0.28} color={colors.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  stamp: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colors.accent,
    backgroundColor: "rgba(47,143,126,0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  compact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "rgba(47,143,126,0.12)",
  },
});
