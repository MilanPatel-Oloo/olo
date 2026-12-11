// Shared UI primitives: Button, ChipRow, EmptyState, LoadError(Screen), LoaderScreen, Header, Divider, ScreenContainer.

import React from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View, ViewStyle } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { usePathname, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { goBack } from "@/src/lib/navigation";
import { colors, fonts, radius, space } from "@/src/theme/tokens";
import { AppText } from "./AppText";
import { Loader } from "./Loader";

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
  // A full-width label gets the whole button to draw in, so it can't be clipped
  // even if its text was measured slightly too narrow.
  const wideLabel = !!fullWidth && !icon;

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
        <Loader compact size="small" color={palette.fg} testID={testID ? `${testID}-loading` : undefined} />
      ) : (
        <View style={[styles.btnRow, wideLabel && { alignSelf: "stretch" }]}>
          {icon && <Ionicons name={icon} size={size === "sm" ? 16 : 18} color={palette.fg} />}
          <AppText
            variant="bodyMed"
            color={palette.fg}
            style={[{ fontFamily: fonts.bodyBold }, wideLabel && { flex: 1, textAlign: "center" }]}
          >
            {title}
          </AppText>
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
  // true = chips flow onto the next line instead of scrolling sideways.
  wrap?: boolean;
};

export function ChipRow({ items, selected, onSelect, paddingHorizontal = 16, testIDPrefix = "chip", wrap = false }: ChipRowProps) {
  const chips = items.map((it) => {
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
  });

  if (wrap) {
    return (
      <View style={[styles.chipRow, styles.chipWrap, { paddingHorizontal }]}>
        {chips}
      </View>
    );
  }
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal, gap: 8, alignItems: "center" }}
      style={styles.chipRow}
    >
      {chips}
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

// -------- LOAD ERROR --------
// Banner shown above a list when its data couldn't be loaded (see useLoad).
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.loadError} testID="load-error">
      <Ionicons name="cloud-offline-outline" size={20} color={colors.danger} />
      <AppText variant="bodyMed" style={{ flex: 1 }}>Couldn&apos;t load. Check your connection.</AppText>
      <Button title="Retry" size="sm" variant="outline" onPress={onRetry} testID="load-error-retry" />
    </View>
  );
}

// Whole screen for detail pages that have nothing to show without their data.
export function LoadErrorScreen({ title, onRetry }: { title?: string; onRetry: () => void }) {
  return (
    <ScreenContainer>
      <Header title={title} />
      <EmptyState
        icon="cloud-offline-outline"
        title="Couldn't load"
        message="Check your internet connection and try again."
        action={{ label: "Retry", onPress: onRetry }}
      />
    </ScreenContainer>
  );
}

// Whole screen shown while a detail page loads its data, keeping the header
// (and its back button) so the user isn't stuck on a blank page.
export function LoaderScreen({ title, label, showBack = true }: { title?: string; label?: string; showBack?: boolean }) {
  return (
    <ScreenContainer>
      <Header title={title} showBack={showBack} />
      <Loader fill label={label} />
    </ScreenContainer>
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
  const pathname = usePathname();
  const fallback = pathname.startsWith("/admin") ? "/admin/dashboard" : "/(tabs)/home";
  return (
    <View style={[styles.header, transparent && { backgroundColor: "transparent", borderBottomColor: "transparent" }]}>
      <View style={{ minWidth: 44, alignItems: "flex-start" }}>
        {showBack && (
          <TouchableOpacity
            testID="header-back"
            onPress={onBackPress ?? (() => goBack(router, fallback))}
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
      <View style={{ minWidth: 44, alignItems: "flex-end" }}>{right}</View>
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
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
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
  loadError: {
    flexDirection: "row", alignItems: "center", gap: 10,
    margin: 12, padding: 12, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger,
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
