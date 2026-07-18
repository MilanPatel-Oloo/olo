// Chat thread — realtime messages via mockDb pub/sub (matches Supabase Realtime API shape).

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList, Image, KeyboardAvoidingView, Platform, StyleSheet, TextInput, TouchableOpacity, View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { chatsApi, listingsApi, messagesApi, profilesApi, blockedApi, reportsApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import type { Chat, Listing, Message, Profile } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Header, ScreenContainer, useBottomPad } from "@/src/components/ui";
import { PriceTag } from "@/src/components/PriceTag";
import { VerifiedStamp } from "@/src/components/VerifiedStamp";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function ChatThread() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { show } = useToast();
  const listRef = useRef<FlatList<Message>>(null);
  const bottomPad = useBottomPad(0);

  const [chat, setChat] = useState<Chat | null>(null);
  const [other, setOther] = useState<Profile | null>(null);
  const [listing, setListing] = useState<Listing | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [menu, setMenu] = useState(false);

  const load = useCallback(async () => {
    if (!id || !user) return;
    const c = await chatsApi.get(id);
    if (!c) return;
    setChat(c);
    const otherId = c.participants.find((p) => p !== user.id);
    const [o, l, msgs] = await Promise.all([
      otherId ? profilesApi.get(otherId) : Promise.resolve(null),
      listingsApi.get(c.listingId),
      messagesApi.listForChat(c.id),
    ]);
    setOther(o); setListing(l); setMessages(msgs);
    await chatsApi.markRead(c.id, user.id);
  }, [id, user]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!id) return;
    const unsub = messagesApi.subscribeToChat(id, (m) => {
      setMessages((prev) => [...prev, m]);
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
      if (user) chatsApi.markRead(id, user.id);
    });
    return unsub;
  }, [id, user]);

  const send = async () => {
    if (!user || !chat || !text.trim()) return;
    const body = text.trim();
    setText("");
    await messagesApi.send(chat.id, user.id, body);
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

  if (!user || !chat) return null;

  return (
    <ScreenContainer edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12} style={styles.backBtn} testID="chat-back">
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
            <AppText variant="bodyMed" numberOfLines={1}>{listing.title}</AppText>
            <PriceTag price={listing.price} size="sm" />
          </View>
        </TouchableOpacity>
      )}

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={0} style={{ flex: 1 }}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 12, paddingBottom: 12 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.senderId === user.id;
            return (
              <View style={[styles.bubbleWrap, { alignSelf: mine ? "flex-end" : "flex-start" }]}>
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <AppText variant="body" color={mine ? colors.background : colors.ink}>{item.text}</AppText>
                </View>
                <AppText variant="caption" style={{ marginTop: 2, textAlign: mine ? "right" : "left" }}>
                  {new Date(item.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </AppText>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ padding: 32, alignItems: "center" }}>
              <Ionicons name="chatbubble-ellipses-outline" size={40} color={colors.muted} />
              <AppText variant="body" color={colors.muted} style={{ marginTop: 8, textAlign: "center" }}>
                Say hello — messages are end-to-end via realtime.
              </AppText>
            </View>
          }
        />

        <View style={[styles.inputBar, { paddingBottom: 12 + bottomPad }]}>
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
      </KeyboardAvoidingView>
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
