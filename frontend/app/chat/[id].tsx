// Chat thread — realtime messages via Supabase Realtime.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList, Image, Platform, StyleSheet, TextInput, TouchableOpacity, View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { chatsApi, listingsApi, messagesApi, notificationsApi, profilesApi, blockedApi } from "@/src/lib/api";
import { useLocalize } from "@/src/lib/localize";
import { useAuth } from "@/src/lib/authContext";
import type { Chat, Listing, Message, Profile } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { LoadError, ScreenContainer, useBottomPad } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { PriceTag } from "@/src/components/PriceTag";
import { VerifiedStamp } from "@/src/components/VerifiedStamp";
import { useToast } from "@/src/components/Toast";
import { goBack } from "@/src/lib/navigation";
import { colors, fonts, radius } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";
import { useKeyboardHeight } from "@/src/hooks/useKeyboardHeight";
import { useCachedState } from "@/src/hooks/useCachedState";

type Thread = { chat: Chat; other: Profile | null; listing: Listing | null };

// A message on screen before the server has confirmed it. The server's own copy
// replaces it once it's saved.
type ChatMessage = Message & { localStatus?: "sending" | "failed" };

const MESSAGES_KEPT_OFFLINE = 50;

// Unsent text is kept so a failed message isn't lost. A message still sending is
// left out, because it may already be on the server by the next visit.
const messagesToSave = (messages: ChatMessage[]) =>
  messages.filter((m) => m.localStatus !== "sending").slice(-MESSAGES_KEPT_OFFLINE);

export default function ChatThread() {
  const loc = useLocalize();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { show } = useToast();
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const bottomPad = useBottomPad(0);
  const keyboardHeight = useKeyboardHeight();
  // Keeps the input bar above the keyboard, or above the navigation bar when it's closed.
  const inputBarPad = Platform.OS === "ios" ? Math.max(bottomPad, keyboardHeight) : bottomPad + keyboardHeight;

  const userId = user?.id;
  const cacheKey = id && userId ? `${userId}:${id}` : null;
  const [thread, setThread] = useCachedState<Thread | null>(cacheKey && `chat:${cacheKey}`, null);
  const [messages, setMessages, messagesReady] = useCachedState<ChatMessage[]>(
    cacheKey && `messages:${cacheKey}`, [], messagesToSave,
  );
  const [missing, setMissing] = useState(false);
  const [text, setText] = useState("");
  const [menu, setMenu] = useState(false);
  const { other, listing } = thread ?? { other: null, listing: null };

  const load = useCallback(async () => {
    if (!id || !userId) return;
    const [c, msgs] = await Promise.all([chatsApi.get(id), messagesApi.listForChat(id)]);
    if (!c) {
      setThread(null); setMessages([]); setMissing(true);
      return;
    }
    setMissing(false);
    // Messages show first; the name and listing card fill in behind them.
    setMessages((prev) => [...msgs, ...prev.filter((m) => m.localStatus)]);
    chatsApi.markRead(c.id, userId);
    notificationsApi.markChatRead(userId, c.id).catch(() => {});
    const otherId = c.participants.find((p) => p !== userId);
    const [o, l] = await Promise.all([
      otherId ? profilesApi.get(otherId) : Promise.resolve(null),
      listingsApi.get(c.listingId),
    ]);
    setThread({ chat: c, other: o, listing: l });
  }, [id, userId, setThread, setMessages]);
  const { reload, loadError } = useLoad(load);

  useEffect(() => { reload(); }, [reload]);

  useEffect(() => {
    if (!id) return;
    const unsub = messagesApi.subscribeToChat(id, (m) => {
      setMessages((prev) => {
        if (prev.some((x) => x.id === m.id)) return prev;
        // Our own message coming back takes over the bubble already on screen.
        const waiting = m.senderId === userId
          ? prev.findIndex((x) => x.localStatus === "sending" && x.text === m.text)
          : -1;
        if (waiting < 0) return [...prev, m];
        const next = [...prev];
        next[waiting] = m;
        return next;
      });
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
      if (userId && m.senderId !== userId) {
        chatsApi.markRead(id, userId);
        notificationsApi.markChatRead(userId, id).catch(() => {});
      }
    });
    return unsub;
  }, [id, userId, setMessages]);

  const deliver = async (localId: string, body: string) => {
    if (!id || !userId) return;
    try {
      const saved = await messagesApi.send(id, userId, body);
      setMessages((prev) => (prev.some((m) => m.id === saved.id)
        ? prev.filter((m) => m.id !== localId)
        : prev.map((m) => (m.id === localId ? saved : m))));
    } catch (e: any) {
      if (__DEV__) console.warn("[chat] send failed", e?.message ?? e);
      setMessages((prev) => prev.map((m) => (m.id === localId ? { ...m, localStatus: "failed" } : m)));
    }
  };

  // The message shows at once; saving it carries on behind.
  const send = () => {
    const body = text.trim();
    if (!id || !userId || !body) return;
    const localId = `local-${Date.now()}-${Math.random()}`;
    setText("");
    setMessages((prev) => [...prev, {
      id: localId, chatId: id, senderId: userId, text: body,
      sentAt: new Date().toISOString(), isRead: false, localStatus: "sending",
    }]);
    deliver(localId, body);
  };

  const retry = (m: ChatMessage) => {
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, localStatus: "sending" } : x)));
    deliver(m.id, m.text);
  };

  const block = async () => {
    if (!user || !other) return;
    await blockedApi.block(user.id, other.id);
    show(`Blocked ${other.name}`, "success");
    setMenu(false);
  };

  const report = () => {
    setMenu(false);
    if (other) router.push({ pathname: "/report", params: { targetType: "user", targetId: other.id } });
  };

  if (!user) return null;

  return (
    <ScreenContainer edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => goBack(router)} hitSlop={12} style={styles.backBtn} testID="chat-back">
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </TouchableOpacity>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}>
          {other?.photoUrl ? (
            <Image source={{ uri: other.photoUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }]}>
              <AppText style={{ fontFamily: fonts.display, color: colors.background }}>{(other?.name ?? "U").slice(0, 1)}</AppText>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <AppText variant="bodyMed" numberOfLines={1}>{other?.name ?? "User"}</AppText>
              {other?.isVerified && <VerifiedStamp compact />}
            </View>
            <AppText variant="caption" numberOfLines={1}>{listing?.city}</AppText>
          </View>
        </View>
        <TouchableOpacity onPress={() => setMenu((v) => !v)} hitSlop={12} testID="chat-menu">
          <Ionicons name="ellipsis-vertical" size={22} color={colors.ink} />
        </TouchableOpacity>
        {menu && (
          <View style={styles.menu}>
            <TouchableOpacity
              onPress={() => { setMenu(false); if (other) router.push(`/rate/${other.id}`); }}
              style={styles.menuRow} testID="chat-menu-rate"
            >
              <Ionicons name="star" size={16} color={colors.secondary} />
              <AppText variant="bodyMed">Rate seller</AppText>
            </TouchableOpacity>
            <TouchableOpacity onPress={report} style={styles.menuRow} testID="chat-menu-report">
              <Ionicons name="flag" size={16} color={colors.danger} />
              <AppText variant="bodyMed" color={colors.danger}>Report user</AppText>
            </TouchableOpacity>
            <TouchableOpacity onPress={block} style={styles.menuRow} testID="chat-menu-block">
              <Ionicons name="ban" size={16} color={colors.danger} />
              <AppText variant="bodyMed" color={colors.danger}>Block user</AppText>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Listing preview */}
      {listing && (
        <TouchableOpacity onPress={() => router.push(`/listing/${listing.id}`)} style={styles.listingCard} testID="chat-listing-preview">
          <Image source={{ uri: listing.photos[0] }} style={styles.listingImg} />
          <View style={{ flex: 1, gap: 4 }}>
            <AppText variant="bodyMed" numberOfLines={1}>{loc.listingTitle(listing)}</AppText>
            <PriceTag price={listing.price} size="sm" />
          </View>
        </TouchableOpacity>
      )}

      <View style={{ flex: 1 }}>
        {loadError && <LoadError onRetry={reload} />}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 12, paddingBottom: 12 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          // The keyboard shrinks the list: keep the latest message in view.
          onLayout={() => { if (keyboardHeight > 0) listRef.current?.scrollToEnd({ animated: false }); }}
          renderItem={({ item }) => {
            const mine = item.senderId === user.id;
            const failed = item.localStatus === "failed";
            return (
              <TouchableOpacity
                disabled={!failed}
                onPress={() => retry(item)}
                activeOpacity={0.7}
                style={[styles.bubbleWrap, { alignSelf: mine ? "flex-end" : "flex-start" }]}
                testID={failed ? `chat-retry-${item.id}` : undefined}
              >
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs, failed && { opacity: 0.6 }]}>
                  <AppText variant="body" color={mine ? colors.background : colors.ink}>{item.text}</AppText>
                </View>
                <AppText
                  variant="caption"
                  color={failed ? colors.danger : undefined}
                  style={{ marginTop: 2, textAlign: mine ? "right" : "left" }}
                >
                  {failed
                    ? "Not sent. Tap to try again"
                    : item.localStatus === "sending"
                      ? "Sending…"
                      : new Date(item.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </AppText>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            !messagesReady && !loadError && !missing ? (
              <Loader label="Loading messages…" />
            ) : (
              <View style={{ padding: 32, alignItems: "center" }}>
                <Ionicons name="chatbubble-ellipses-outline" size={40} color={colors.muted} />
                <AppText variant="body" color={colors.muted} style={{ marginTop: 8, textAlign: "center" }}>
                  {missing ? "This chat is no longer available." : "Say hello to start the conversation."}
                </AppText>
              </View>
            )
          }
        />

        <View style={[styles.inputBar, { paddingBottom: 12 + inputBarPad }]}>
          <TextInput
            testID="chat-text-input"
            value={text}
            onChangeText={setText}
            placeholder="Type a message"
            placeholderTextColor={colors.muted}
            style={styles.textInput}
            multiline
          />
          <TouchableOpacity onPress={send} disabled={!text.trim()} style={styles.sendBtn} testID="chat-send">
            <Ionicons name="paper-plane" size={18} color={text.trim() ? colors.background : colors.muted} />
          </TouchableOpacity>
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingHorizontal: 8, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: "center", justifyContent: "center",
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  avatar: { width: 38, height: 38, borderRadius: 19 },
  menu: {
    position: "absolute", top: 52, right: 8, zIndex: 10,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    padding: 6, minWidth: 180,
  },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 8, padding: 10 },
  listingCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    margin: 12, padding: 8,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
  },
  listingImg: { width: 52, height: 52, borderRadius: 8 },
  bubbleWrap: { maxWidth: "80%", marginBottom: 12 },
  bubble: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18 },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleTheirs: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 4,
  },
  inputBar: {
    flexDirection: "row", alignItems: "flex-end", gap: 10,
    padding: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background,
  },
  textInput: {
    flex: 1, minHeight: 40, maxHeight: 120, paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: radius.lg, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
    fontFamily: fonts.body, fontSize: 15, color: colors.ink,
  },
  sendBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary,
    alignItems: "center", justifyContent: "center",
  },
});
