// Admin: all listings — search + remove + feature/rank.

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { adminApi, listingsApi } from "@/src/lib/api";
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
  // Local text state for each listing's order input, keyed by listing id, so
  // typing doesn't fire an update on every keystroke — only on blur/confirm.
  const [orderDrafts, setOrderDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setItems(await adminApi.listAllListings(q, status));
  }, [q, status]);

  useEffect(() => { load(); }, [load]);

  const remove = async (id: string) => {
    await adminApi.removeListing(id);
    show("Listing removed", "success");
    load();
  };

  const toggleFeatured = async (item: Listing) => {
    if (item.isFeatured) {
      await listingsApi.setFeatured(item.id, false);
      show("Removed from featured", "success");
    } else {
      // Default new featured listings to the back of the line (highest
      // existing order + 1) so admin doesn't have to think about numbering
      // unless they actually want to reorder something.
      const maxOrder = items.reduce((m, l) => (l.featuredOrder != null && l.featuredOrder > m ? l.featuredOrder : m), 0);
      await listingsApi.setFeatured(item.id, true, maxOrder + 1);
      show("Marked as featured", "success");
    }
    load();
  };

  const commitOrder = async (item: Listing) => {
    const raw = orderDrafts[item.id];
    if (raw == null) return;
    const n = Number(raw);
    if (!raw.trim() || isNaN(n)) { show("Enter a valid number", "error"); return; }
    await listingsApi.setFeatured(item.id, true, n);
    setOrderDrafts((d) => { const next = { ...d }; delete next[item.id]; return next; });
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

            {/* Feature + home-page ranking controls. Featured listings show
                on Home's "Featured near you" row and get sorted ahead of
                everything else in the main feed, ordered by this number
                (lower = shows first). */}
            <View style={styles.featureRow}>
              <TouchableOpacity
                testID={`admin-feature-toggle-${item.id}`}
                onPress={() => toggleFeatured(item)}
                style={[
                  styles.toggle,
                  { backgroundColor: item.isFeatured ? colors.secondary + "22" : colors.primaryTint },
                ]}
              >
                <Ionicons name={item.isFeatured ? "star" : "star-outline"} size={14} color={item.isFeatured ? colors.secondary : colors.muted} />
                <AppText variant="caption" color={item.isFeatured ? colors.secondary : colors.muted} style={{ fontWeight: "700" }}>
                  {item.isFeatured ? "Featured" : "Feature this"}
                </AppText>
              </TouchableOpacity>

              {item.isFeatured && (
                <View style={styles.orderCell}>
                  <AppText variant="caption" color={colors.muted}>Position</AppText>
                  <TextInput
                    testID={`admin-feature-order-${item.id}`}
                    value={orderDrafts[item.id] ?? (item.featuredOrder != null ? String(item.featuredOrder) : "")}
                    onChangeText={(v) => setOrderDrafts((d) => ({ ...d, [item.id]: v.replace(/[^0-9]/g, "") }))}
                    onBlur={() => commitOrder(item)}
                    keyboardType="number-pad"
                    style={styles.orderInput}
                  />
                </View>
              )}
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
  featureRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border,
  },
  toggle: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill,
  },
  orderCell: { flexDirection: "row", alignItems: "center", gap: 8 },
  orderInput: {
    width: 48, height: 32, borderRadius: radius.sm, textAlign: "center",
    backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border,
    fontFamily: fonts.mono, fontSize: 13, color: colors.ink,
  },
});