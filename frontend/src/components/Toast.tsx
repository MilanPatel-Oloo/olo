// A simple in-app toast for success/error/info messages.
// Mounted at root so it renders above tabs + modals.

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, radius, shadow } from "@/src/theme/tokens";
import { AppText } from "./AppText";

type ToastKind = "success" | "error" | "info";
type Toast = { id: number; kind: ToastKind; message: string };

const Ctx = createContext<{ show: (m: string, k?: ToastKind) => void }>({ show: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const show = useCallback((message: string, kind: ToastKind = "info") => {
    const id = nextId.current++;
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  }, []);

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      <View pointerEvents="none" style={styles.stack} testID="toast-stack">
        {toasts.map((t) => <ToastItem key={t.id} toast={t} />)}
      </View>
    </Ctx.Provider>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translate = useRef(new Animated.Value(-16)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(translate, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start();
  }, [opacity, translate]);

  const bg = toast.kind === "success" ? colors.accent : toast.kind === "error" ? colors.danger : colors.primary;
  const icon = toast.kind === "success" ? "checkmark-circle" : toast.kind === "error" ? "alert-circle" : "information-circle";

  return (
    <Animated.View style={[styles.toast, { backgroundColor: bg, opacity, transform: [{ translateY: translate }] }]}>
      <Ionicons name={icon} size={18} color={colors.background} />
      <AppText variant="bodyMed" color={colors.background} style={{ flex: 1 }}>{toast.message}</AppText>
    </Animated.View>
  );
}

export const useToast = () => useContext(Ctx);

const styles = StyleSheet.create({
  stack: {
    position: "absolute", top: 60, left: 12, right: 12, gap: 8, zIndex: 999,
  },
  toast: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 12, borderRadius: radius.md,
    ...shadow.floating,
  },
});
