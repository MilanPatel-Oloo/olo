// Signature slightly-rotated price tag chip with a punched hole on the left edge.

import React from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import { colors, fonts, radius } from "@/src/theme/tokens";
import { AppText } from "./AppText";

type Props = {
  price: number;
  currency?: string;
  variant?: "primary" | "mustard";
  size?: "sm" | "md" | "lg";
  style?: ViewStyle;
};

function formatPrice(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  return `${n}`;
}

export function PriceTag({ price, currency = "₹", variant = "mustard", size = "md", style }: Props) {
  const bg = variant === "mustard" ? colors.secondary : colors.primary;
  const fg = variant === "mustard" ? colors.primaryDark : colors.background;
  const paddingV = size === "sm" ? 4 : size === "lg" ? 10 : 6;
  const paddingH = size === "sm" ? 10 : size === "lg" ? 18 : 14;
  const fontSize = size === "sm" ? 12 : size === "lg" ? 18 : 14;
  const holeSize = size === "sm" ? 6 : size === "lg" ? 10 : 8;

  return (
    <View style={[styles.wrap, { transform: [{ rotate: "-4deg" }] }, style]}>
      <View style={[styles.tag, { backgroundColor: bg, paddingVertical: paddingV, paddingHorizontal: paddingH, paddingLeft: paddingH + holeSize + 4 }]}>
        <View style={[styles.hole, { width: holeSize, height: holeSize, borderRadius: holeSize / 2, left: 6, backgroundColor: colors.background }]} />
        <AppText style={{ fontFamily: fonts.display, color: fg, fontSize }}>
          {currency}{formatPrice(price)}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: "flex-start" },
  tag: {
    borderRadius: radius.sm,
    flexDirection: "row",
    alignItems: "center",
  },
  hole: {
    position: "absolute",
    top: "50%",
    marginTop: -4,
  },
});
