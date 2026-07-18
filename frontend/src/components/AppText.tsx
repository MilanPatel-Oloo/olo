// Themed <Text> using the loaded font families.

import React from "react";
import { StyleSheet, Text, TextProps, TextStyle } from "react-native";
import { colors, fonts } from "@/src/theme/tokens";

type Variant =
  | "display"       // Archivo Black, headline
  | "displaySmall"  // Archivo Black smaller
  | "title"         // Inter Bold 20
  | "subtitle"      // Inter SemiBold 16
  | "body"          // Inter 15
  | "bodyMed"       // Inter Medium 15
  | "caption"       // Inter 12 muted
  | "mono"          // JetBrainsMono 13
  | "monoBold";     // JetBrainsMono Bold 14

const styles = StyleSheet.create<Record<Variant, TextStyle>>({
  display:      { fontFamily: fonts.display, fontSize: 32, color: colors.ink, letterSpacing: -0.5 },
  displaySmall: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  title:        { fontFamily: fonts.bodyBold, fontSize: 20, color: colors.ink },
  subtitle:     { fontFamily: fonts.bodyMed, fontSize: 16, color: colors.ink },
  body:         { fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  bodyMed:      { fontFamily: fonts.bodyMed, fontSize: 15, color: colors.ink },
  caption:      { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  mono:         { fontFamily: fonts.mono, fontSize: 13, color: colors.ink },
  monoBold:     { fontFamily: fonts.monoBold, fontSize: 14, color: colors.ink },
});

export function AppText({
  variant = "body",
  style,
  color,
  ...rest
}: TextProps & { variant?: Variant; color?: string }) {
  return <Text {...rest} style={[styles[variant], color ? { color } : null, style]} />;
}
