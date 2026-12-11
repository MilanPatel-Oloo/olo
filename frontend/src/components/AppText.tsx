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

// Each font file has one weight, so fontWeight makes Android fake the bold after
// measuring the text. The faked letters are wider and the last one gets clipped
// ("Nex"), so bold text uses the real bold file instead.
const BOLD_FONT: Partial<Record<string, string>> = {
  [fonts.body]: fonts.bodyBold,
  [fonts.bodyMed]: fonts.bodyBold,
  [fonts.bodyBold]: fonts.bodyBold,
  [fonts.mono]: fonts.monoBold,
  [fonts.monoBold]: fonts.monoBold,
};

function withRealBold(style: TextStyle): TextStyle {
  const { fontWeight } = style;
  if (fontWeight !== "bold" && !(Number(fontWeight) >= 600)) return style;
  const boldFont = style.fontFamily ? BOLD_FONT[style.fontFamily] : undefined;
  return boldFont ? { ...style, fontFamily: boldFont, fontWeight: undefined } : style;
}

export function AppText({
  variant = "body",
  style,
  color,
  ...rest
}: TextProps & { variant?: Variant; color?: string }) {
  const flat = StyleSheet.flatten([styles[variant], color ? { color } : null, style]) as TextStyle;
  return <Text {...rest} style={withRealBold(flat)} />;
}
