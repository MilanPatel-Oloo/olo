// Notifications screen.

import React, { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { chatsApi, notificationsApi, profilesApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import type { Notification } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { EmptyState, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { NotificationAvatar, chatParts } from "@/src/components/NotificationAvatar";
import { colors, fonts, radius } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

type Sender = { name: string; photoUrl?: string };

// WhatsApp style: all message notifications of one chat become one card (at
// the newest one's place) with the sender's name, photo, message count and
// last 5 messages. Done here too, not only in the database
// (chat-notification-grouping.sql), so notifications from before that, and
// rows without the sender's name or photo, show the same way.
function groupChats(items: Notification[], senders: Record<string, Sender>): Notification[] {
  const out: Notification[] = [];
  const byChat = new Map<string, { n: Notification; lines: string[]; count: number }>();
  for (const n of items) { // newest first
    if (n.type !== "message" || !n.relatedId) { out.push(n); continue; }
    const lines = n.body.split("\n").filter((l) => l.trim());
    const count = n.messageCount ?? Math.max(1, lines.length);
    const g = byChat.get(n.relatedId);
    if (g) {
      g.lines = [...lines, ...g.lines]; // older messages go above
      g.count += count;
      g.n = { ...g.n, isRead: g.n.isRead && n.isRead, imageUrl: g.n.imageUrl ?? n.imageUrl };
      continue;
    }
    const entry = { n, lines, count };
    byChat.set(n.relatedId, entry);
    out.push(n);
  }
  return out.map((n) => {
    const g = n.type === "message" && n.relatedId ? byChat.get(n.relatedId) : undefined;
    if (!g) return n;
    const sender = senders[n.relatedId!];
    const name = sender?.name ?? chatParts(g.n).name;
    return {
      ...g.n,
      title: `${name}${g.count > 1 ? ` (${g.count} messages)` : ""}`,
      body: g.lines.slice(-5).join("\n"),
      messageCount: g.count,
      imageUrl: g.n.imageUrl ?? sender?.photoUrl,
    };
  });
}

export default function Notifications() {
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<Notification[]>([]);
  // Sender of each chat (by chat id), for notifications saved without one.
  const [senders, setSenders] = useState<Record<string, Sender>>({});

  const load = useCallback(async () => {
    if (!user) return;
    const list = await notificationsApi.list(user.id);
    setItems(list);
    const chatIds = [...new Set(list
      .filter((n) => n.type === "message" && n.relatedId && (!n.imageUrl || /^new message/i.test(n.title)))
      .map((n) => n.relatedId!))];
    const found = await Promise.all(chatIds.map(async (chatId) => {
      try {
        const chat = await chatsApi.get(chatId);
        const otherId = chat?.participants.find((p) => p !== user.id);
        const p = otherId ? await profilesApi.get(otherId) : null;
        return p ? [chatId, { name: p.name, photoUrl: p.photoUrl }] as const : null;
      } catch {
        return null; // chat deleted or blocked: the card keeps its own title
      }
    }));
    setSenders(Object.fromEntries(found.filter((x): x is NonNullable<typeof x> => !!x)));
  }, [user]);
  const rows = useMemo(() => groupChats(items, senders), [items, senders]);
  const { reload, loadError, loading } = useLoad(load);

  useFocusEffect(useCallback(() => {
    reload();
    if (user) notificationsApi.markAllRead(user.id).catch(() => {}); // retried on next visit
  }, [reload, user]));

  return (
    <ScreenContainer>
      <Header title="Notifications" />
      {loadError && <LoadError onRetry={reload} />}
      {loading ? (
        <Loader />
      ) : rows.length === 0 ? (
        <EmptyState icon="notifications-outline" title="All caught up" message="You'll see messages, new listings, ad updates, and verification results here." />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(n) => n.id}
          contentContainerStyle={{ padding: 12, gap: 8 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`notification-${item.id}`}
              onPress={() => {
                if (item.type === "message" && item.relatedId) router.push(`/chat/${item.relatedId}`);
                if (item.type === "new_listing" && item.relatedId) router.push(`/listing/${item.relatedId}`);
              }}
              style={[styles.row, !item.isRead && { backgroundColor: colors.primaryTint }]}
            >
              <NotificationAvatar n={item} />
              <View style={{ flex: 1 }}>
                {item.type === "message" ? <ChatLines n={item} /> : (
                  <>
                    <AppText variant="bodyMed">{item.title}</AppText>
                    <AppText variant="caption" color={colors.muted} style={{ marginTop: 2 }} numberOfLines={2}>{item.body}</AppText>
                  </>
                )}
                <AppText variant="caption" style={{ marginTop: 4, fontFamily: fonts.mono }}>
                  {new Date(item.createdAt).toLocaleString()}
                </AppText>
              </View>
              {!item.isRead && <View style={styles.unreadDot} />}
            </TouchableOpacity>
          )}
        />
      )}
    </ScreenContainer>
  );
}

// WhatsApp style: sender name with a message count, then the last messages.
function ChatLines({ n }: { n: Notification }) {
  const { name, count, lines } = chatParts(n);
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <AppText variant="bodyMed" numberOfLines={1} style={{ flexShrink: 1 }}>{name}</AppText>
        {count > 1 && (
          <View style={styles.countPill}>
            <AppText variant="caption" color={colors.background} style={{ fontWeight: "700" }}>{count}</AppText>
          </View>
        )}
      </View>
      {lines.map((l, i) => (
        <AppText key={i} variant="caption" color={colors.muted} numberOfLines={1} style={{ marginTop: 2 }}>{l}</AppText>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  countPill: {
    minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6,
    backgroundColor: colors.accent, alignItems: "center", justifyContent: "center",
  },
  row: {
    flexDirection: "row", gap: 12, padding: 12,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
    alignItems: "center",
  },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger },
});
