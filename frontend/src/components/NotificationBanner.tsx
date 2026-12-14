// In-app pop-up for new notifications (e.g. "Rahul has added a new … listing")
// while the app is open. Slides in at the top, tap to open, hides after 5s.
// Mounted once in the root layout; listens for the signed-in user only.

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { notificationsApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { notificationRoute } from "@/src/lib/navigation";
import type { Notification } from "@/src/lib/types";
import { colors, radius, shadow } from "@/src/theme/tokens";
import { AppText } from "./AppText";
import { NotificationAvatar, chatParts } from "./NotificationAvatar";

const VISIBLE_MS = 5000;

export function NotificationBanner() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<Notification | null>(null);
  const [slide] = useState(() => new Animated.Value(-160));
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pathRef = useRef(pathname);
  useEffect(() => { pathRef.current = pathname; }, [pathname]);

  const hide = useCallback(() => {
    clearTimeout(hideTimer.current);
    Animated.timing(slide, { toValue: -160, duration: 200, useNativeDriver: true }).start(() => setCurrent(null));
  }, [slide]);

  useEffect(() => {
    if (!user) return;
    return notificationsApi.subscribe(user.id, (n) => {
      // Already looking at that chat — the message is on screen.
      if (n.type === "message" && pathRef.current === `/chat/${n.relatedId}`) return;
      setCurrent(n);
      slide.setValue(-160);
      Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start();
      clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(hide, VISIBLE_MS);
    });
  }, [user, slide, hide]);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  if (!current) return null;

  const open = () => {
    hide();
    router.push(notificationRoute(current.type, current.relatedId));
  };

  return (
    <Animated.View
      style={[styles.wrap, { top: insets.top + 8, transform: [{ translateY: slide }] }]}
      testID="notification-banner"
    >
      <TouchableOpacity activeOpacity={0.9} onPress={open} style={styles.card}>
        <NotificationAvatar n={current} size={40} />
        <View style={{ flex: 1 }}>
          <AppText variant="bodyMed" numberOfLines={2}>{current.title}</AppText>
          {current.type === "message"
            ? chatParts(current).lines.slice(-3).map((l, i) => (
              <AppText key={i} variant="caption" numberOfLines={1} style={{ marginTop: 2 }}>{l}</AppText>
            ))
            : !!current.body && (
              <AppText variant="caption" numberOfLines={1} style={{ marginTop: 2 }}>{current.body}</AppText>
            )}
        </View>
        <TouchableOpacity onPress={hide} hitSlop={10}>
          <Ionicons name="close" size={18} color={colors.muted} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 12, right: 12, zIndex: 1000 },
  card: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: 12, borderRadius: radius.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    ...shadow.card,
  },
});
