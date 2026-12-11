// Chat inbox — list of ongoing chats for current user.

import React, { useCallback } from "react";
import { FlatList, Image, StyleSheet, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { chatsApi, listingsApi, profilesApi } from "@/src/lib/api";
import { useLocalize } from "@/src/lib/localize";
import { useAuth } from "@/src/lib/authContext";
import type { Chat, Listing, Profile } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { EmptyState, LoadError } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { colors, fonts, radius, shadow, space } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";
import { useCachedState } from "@/src/hooks/useCachedState";

type Row = { chat: Chat; other: Profile | null; listing: Listing | null };

export default function ChatsInbox() {
  const loc = useLocalize();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const userId = user?.id;
  const [rows, setRows, ready] = useCachedState<Row[]>(userId ? `inbox:${userId}` : null, []);

  // One request each for all the people and listings, not one per chat.
  const load = useCallback(async () => {
    if (!userId) return;
    const list = await chatsApi.listForUser(userId);
    const otherIdOf = (chat: Chat) => chat.participants.find((p) => p !== userId);
    const [others, listings] = await Promise.all([
      profilesApi.getMany([...new Set(list.map(otherIdOf).filter((id): id is string => !!id))]),
      listingsApi.getMany([...new Set(list.map((chat) => chat.listingId))]),
    ]);
    setRows(list.map((chat) => ({
      chat,
      other: others.find((p) => p.id === otherIdOf(chat)) ?? null,
      listing: listings.find((l) => l.id === chat.listingId) ?? null,
    })));
  }, [userId, setRows]);
  const { reload, loadError } = useLoad(load);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }} testID="chats-screen">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <AppText style={styles.title}>Messages</AppText>
      </View>

      {loadError && <LoadError onRetry={reload} />}
      {!ready && !loadError ? (
        <Loader label="Loading chats…" />
      ) : rows.length === 0 ? (
        <EmptyState
          icon="chatbubble-outline"
          title="No conversations yet"
          message="Start chatting with a seller from any listing detail page."
          action={{ label: "Browse listings", onPress: () => router.push("/(tabs)/home") }}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.chat.id}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          renderItem={({ item }) => {
            const unread = user ? (item.chat.unread[user.id] ?? 0) : 0;
            return (
              <TouchableOpacity
                testID={`chat-row-${item.chat.id}`}
                onPress={() => router.push(`/chat/${item.chat.id}`)}
                activeOpacity={0.85}
                style={styles.row}
              >
                {item.listing?.photos[0] ? (
                  <Image source={{ uri: item.listing.photos[0] }} style={styles.thumb} />
                ) : (
                  <View style={[styles.thumb, { backgroundColor: colors.primaryTint, alignItems: "center", justifyContent: "center" }]}>
                    <Ionicons name="pricetag" size={22} color={colors.primary} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <View style={styles.topLine}>
                    <AppText variant="bodyMed" numberOfLines={1} style={{ flex: 1 }}>
                      {item.other?.name ?? "User"}
                    </AppText>
                    <AppText variant="caption" style={{ fontFamily: fonts.mono }}>
                      {new Date(item.chat.lastMessageAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                    </AppText>
                  </View>
                  <AppText variant="caption" numberOfLines={1} style={{ marginTop: 2 }}>
                    {item.listing ? loc.listingTitle(item.listing) : "Listing"}
                  </AppText>
                  <View style={styles.msgLine}>
                    <AppText variant="body" numberOfLines={1} style={{ flex: 1 }} color={colors.muted}>
                      {item.chat.lastMessage || "Start a conversation…"}
                    </AppText>
                    {unread > 0 && (
                      <View style={styles.badge}>
                        <AppText variant="caption" color={colors.background} style={{ fontWeight: "700" }}>
                          {unread}
                        </AppText>
                      </View>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.primary, paddingHorizontal: 20, paddingBottom: 16,
    borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
  },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.background, letterSpacing: -0.5 },
  row: {
    flexDirection: "row", gap: 12,
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    ...shadow.card,
  },
  thumb: { width: 56, height: 56, borderRadius: 12 },
  topLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  msgLine: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  badge: {
    minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6,
    backgroundColor: colors.danger, alignItems: "center", justifyContent: "center",
  },
});
