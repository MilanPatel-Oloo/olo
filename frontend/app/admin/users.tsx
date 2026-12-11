// Admin: all users — search + suspend/ban.

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Image, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { adminApi } from "@/src/lib/api";
import type { Profile } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { VerifiedStamp } from "@/src/components/VerifiedStamp";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";
import { useKeyboardHeight } from "@/src/hooks/useKeyboardHeight";

export default function AdminUsers() {
  const router = useRouter();
  const { show } = useToast();
  const keyboardHeight = useKeyboardHeight();
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<Profile[]>([]);

  const load = useCallback(async () => setUsers(await adminApi.listAllUsers(q)), [q]);
  const { reload, loadError, loading } = useLoad(load);
  useEffect(() => { reload(); }, [reload]);

  const toggleBan = async (u: Profile) => {
    await adminApi.setUserBanned(u.id, !u.isBanned);
    show(u.isBanned ? "Unbanned" : "Banned", "success");
    reload();
  };
  const suspend7 = async (u: Profile) => {
    await adminApi.suspendUser(u.id, 7);
    show("Suspended 7 days", "success");
    reload();
  };

  return (
    <ScreenContainer>
      <Header title="All users" />
      <View style={styles.search}>
        <Ionicons name="search" size={16} color={colors.muted} />
        <TextInput
          testID="admin-users-search"
          value={q} onChangeText={setQ}
          placeholder="Name, phone or email…" placeholderTextColor={colors.muted}
          style={styles.input}
        />
      </View>

      {loadError && <LoadError onRetry={reload} />}
      <FlatList
        data={users}
        keyExtractor={(u) => u.id}
        contentContainerStyle={{ padding: 12, paddingBottom: 12 + keyboardHeight, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={loading ? <Loader /> : (
          <AppText variant="caption" style={{ textAlign: "center", padding: 24 }}>No users found.</AppText>
        )}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <TouchableOpacity
              onPress={() => router.push(`/seller/${item.id}`)}
              style={styles.userRow}
              testID={`admin-user-${item.id}`}
            >
              {item.photoUrl ? (
                <Image source={{ uri: item.photoUrl }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }]}>
                  <AppText style={{ fontFamily: fonts.display, color: colors.background }}>
                    {item.name.slice(0, 1)}
                  </AppText>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <AppText variant="bodyMed">{item.name}</AppText>
                  {item.isVerified && <VerifiedStamp compact />}
                </View>
                <AppText variant="caption" color={colors.muted}>
                  {item.city} · ★ {item.rating.toFixed(1)} ({item.ratingCount})
                </AppText>
                <AppText variant="caption" style={{ fontFamily: fonts.mono, marginTop: 2 }}>
                  {item.phone || item.email}
                </AppText>
              </View>
              {item.isBanned && (
                <View style={styles.bannedTag}>
                  <AppText variant="caption" color={colors.background} style={{ fontWeight: "700" }}>BANNED</AppText>
                </View>
              )}
            </TouchableOpacity>
            <View style={styles.actions}>
              <Button size="sm" variant="ghost" title="Suspend 7d" icon="pause"
                onPress={() => suspend7(item)} testID={`admin-suspend-${item.id}`} />
              <Button size="sm" variant={item.isBanned ? "outline" : "danger"}
                title={item.isBanned ? "Unban" : "Ban"} icon={item.isBanned ? "refresh" : "ban"}
                onPress={() => toggleBan(item)} testID={`admin-ban-${item.id}`} />
            </View>
          </View>
        )}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  search: {
    marginHorizontal: 16, marginTop: 12,
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 12, height: 42, borderRadius: radius.pill,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.ink },
  card: {
    padding: space.sm, gap: 8,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
  },
  userRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 4 },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  bannedTag: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill,
    backgroundColor: colors.danger,
  },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
});
