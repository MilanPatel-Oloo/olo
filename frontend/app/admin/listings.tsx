// Admin: all listings — search + remove.

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { adminApi } from "@/src/lib/api";
import type { Listing } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, ChipRow, Header, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { ListingCard } from "@/src/components/ListingCard";
import { colors, fonts, radius } from "@/src/theme/tokens";

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "sold", label: "Sold" },
  { id: "removed", label: "Removed" },
];

export default function AdminListings() {
  const router = useRouter();
  const { show } = useToast();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [items, setItems] = useState<Listing[]>([]);

  const load = useCallback(async () => {
    setItems(await adminApi.listAllListings(q, status));
  }, [q, status]);

  useEffect(() => { load(); }, [load]);

  const remove = async (id: string) => {
    await adminApi.removeListing(id);
    show("Listing removed", "success");
    load();
  };

  return (
    <ScreenContainer>
      <Header title="All listings" />
      <View style={styles.search}>
        <Ionicons name="search" size={16} color={colors.muted} />
        <TextInput
          testID="admin-listings-search"
          value={q} onChangeText={setQ}
          placeholder="Title or description…" placeholderTextColor={colors.muted}
          style={styles.input}
        />
        {q.length > 0 && (
          <TouchableOpacity onPress={() => setQ("")}>
            <Ionicons name="close-circle" size={16} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>
      <ChipRow items={STATUS_TABS} selected={status} onSelect={setStatus} testIDPrefix="admin-list-status" />

      <FlatList
        data={items}
        keyExtractor={(l) => l.id}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        ListEmptyComponent={
          <AppText variant="caption" style={{ textAlign: "center", padding: 24 }}>No listings match.</AppText>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <ListingCard listing={item} variant="row" onPress={() => router.push(`/listing/${item.id}`)} />
            <View style={styles.actionRow}>
              <View style={styles.statusPill}>
                <AppText variant="caption" style={{ fontWeight: "700", textTransform: "uppercase" }}>
                  {item.status}
                </AppText>
              </View>
              <Button size="sm" variant="danger" title="Remove" icon="trash" onPress={() => remove(item.id)} testID={`admin-remove-${item.id}`} />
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
  row: {
    padding: 10, gap: 8,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  actionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statusPill: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill,
    backgroundColor: colors.primaryTint,
  },
});
