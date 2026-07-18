// Shared UI primitives: Button, ChipRow, EmptyState, Header, Divider, ScreenContainer.

import React from "react";
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radius, space } from "@/src/theme/tokens";
import { AppText } from "./AppText";

// -------- BUTTON --------
type BtnProps = {
  title: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
  testID?: string;
};

export function Button({
  title, onPress, variant = "primary", size = "md", icon, loading, disabled, fullWidth, style, testID,
}: BtnProps) {
  const palette = {
    primary: { bg: colors.primary, fg: colors.background, border: colors.primary },
    secondary: { bg: colors.secondary, fg: colors.primaryDark, border: colors.secondary },
    outline: { bg: "transparent", fg: colors.primary, border: colors.primary },
    ghost: { bg: "transparent", fg: colors.primary, border: "transparent" },
    danger: { bg: colors.danger, fg: colors.background, border: colors.danger },
  }[variant];

  const h = size === "sm" ? 36 : size === "lg" ? 56 : 48;

  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      activeOpacity={0.85}
      disabled={disabled || loading}
      style={[
        styles.btn,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          height: h,
          opacity: disabled ? 0.5 : 1,
          alignSelf: fullWidth ? "stretch" : "center",
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <View style={styles.btnRow}>
          {icon && <Ionicons name={icon} size={size === "sm" ? 16 : 18} color={palette.fg} />}
          <AppText variant="bodyMed" color={palette.fg} style={{ fontWeight: "700" }}>{title}</AppText>
        </View>
      )}
    </TouchableOpacity>
  );
}

// -------- CHIP ROW --------
type ChipRowProps = {
  items: { id: string; label: string; icon?: keyof typeof Ionicons.glyphMap }[];
  selected: string | null;
  onSelect: (id: string) => void;
  paddingHorizontal?: number;
  testIDPrefix?: string;
};

export function ChipRow({ items, selected, onSelect, paddingHorizontal = 16, testIDPrefix = "chip" }: ChipRowProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal, gap: 8, alignItems: "center" }}
      style={styles.chipRow}
    >
      {items.map((it) => {
        const active = selected === it.id;
        return (
          <TouchableOpacity
            key={it.id}
            testID={`${testIDPrefix}-${it.id}`}
            onPress={() => onSelect(it.id)}
            activeOpacity={0.8}
            style={[
              styles.chip,
              { backgroundColor: active ? colors.primary : colors.surface, borderColor: active ? colors.primary : colors.border },
            ]}
          >
            {it.icon && (
              <Ionicons name={it.icon} size={14} color={active ? colors.background : colors.primary} />
            )}
            <AppText
              variant="caption"
              color={active ? colors.background : colors.ink}
              style={{ fontWeight: "600" }}
            >
              {it.label}
            </AppText>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

// -------- EMPTY STATE --------
export function EmptyState({
  icon = "cube-outline",
  title,
  message,
  action,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={36} color={colors.primary} />
      </View>
      <AppText variant="title" style={{ marginTop: 16, textAlign: "center" }}>{title}</AppText>
      {message && (
        <AppText variant="body" color={colors.muted} style={{ marginTop: 8, textAlign: "center", paddingHorizontal: 24 }}>
          {message}
        </AppText>
      )}
      {action && <View style={{ marginTop: 16 }}><Button title={action.label} onPress={action.onPress} /></View>}
    </View>
  );
}

// -------- HEADER --------
export function Header({
  title,
  showBack = true,
  right,
  onBackPress,
  transparent,
}: {
  title?: string;
  showBack?: boolean;
  right?: React.ReactNode;
  onBackPress?: () => void;
  transparent?: boolean;
}) {
  const router = useRouter();
  return (
    <View style={[styles.header, transparent && { backgroundColor: "transparent", borderBottomColor: "transparent" }]}>
      <View style={{ width: 44, alignItems: "flex-start" }}>
        {showBack && (
          <TouchableOpacity
            testID="header-back"
            onPress={onBackPress ?? (() => router.back())}
            hitSlop={12}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={22} color={colors.ink} />
          </TouchableOpacity>
        )}
      </View>
      <AppText variant="subtitle" numberOfLines={1} style={{ flex: 1, textAlign: "center" }}>
        {title}
      </AppText>
      <View style={{ width: 44, alignItems: "flex-end" }}>{right}</View>
    </View>
  );
}

// -------- SCREEN CONTAINER --------
export function ScreenContainer({
  children,
  edges = ["top", "bottom"],
  style,
}: {
  children: React.ReactNode;
  edges?: ("top" | "bottom" | "left" | "right")[];
  style?: ViewStyle;
}) {
  return (
    <SafeAreaView edges={edges} style={[{ flex: 1, backgroundColor: colors.background }, style]}>
      {children}
    </SafeAreaView>
  );
}

// -------- DIVIDER --------
export function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.md }} />;
}

// -------- INSETS HELPER --------
export function useBottomPad(extra = 0) {
  const insets = useSafeAreaInsets();
  return insets.bottom + extra;
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    justifyContent: "center",
    alignItems: "center",
    minWidth: 96,
  },
  btnRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  chipRow: { paddingVertical: 12 },
  chip: {
    height: 36,
    flexShrink: 0,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  emptyIcon: {
    width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.primaryTint,
  },
  header: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: "center", justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
  },
});
