// The one loading spinner used across the app. Pick the shape with props:
//   <Loader />                     centered block with breathing room (list/section loading)
//   <Loader label="Loading chats" /> same, with a caption under the spinner
//   <Loader fill />                takes the remaining space and centers itself (whole-area loading)
//   <Loader compact size="small" color={fg} />  bare spinner, e.g. inside a button
// Whole screens that need a back button while loading use <LoaderScreen /> from ui.tsx.

import React from "react";
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { AppText } from "./AppText";
import { colors } from "@/src/theme/tokens";

type Props = {
  size?: "small" | "large";
  color?: string;
  label?: string;
  // Fill the parent (flex: 1) and center the spinner in it.
  fill?: boolean;
  // No padding: just the spinner, for buttons and inline spots.
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Loader({
  size = "large", color = colors.primary, label, fill, compact, style, testID = "loader",
}: Props) {
  return (
    <View
      style={[styles.base, !compact && styles.padded, fill && styles.fill, style]}
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? "Loading"}
    >
      <ActivityIndicator size={size} color={color} />
      {!!label && (
        <AppText variant="caption" color={colors.muted} style={styles.label}>{label}</AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center" },
  padded: { paddingVertical: 40 },
  fill: { flex: 1 },
  label: { marginTop: 10, textAlign: "center" },
});
