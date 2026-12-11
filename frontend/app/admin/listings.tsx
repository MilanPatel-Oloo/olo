// Admin: all listings — search + remove / restore / delete forever + feature/rank.

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { adminApi, listingsApi } from "@/src/lib/api";
import type { Listing } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, ChipRow, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { useToast } from "@/src/components/Toast";
import { ListingCard } from "@/src/components/ListingCard";
import { colors, fonts, radius } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";
import { useKeyboardHeight } from "@/src/hooks/useKeyboardHeight";

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "sold", label: "Sold" },
  { id: "removed", label: "Removed" },
];

export default function AdminListings() {
  const router = useRouter();
  const { show } = useToast();
  const keyboardHeight = useKeyboardHeight();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [items, setItems] = useState<Listing[]>([]);
  // Local text state for each listing's order input, keyed by listing id, so
  // typing doesn't fire an update on every keystroke — only on blur/confirm.
  const [orderDrafts, setOrderDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setItems(await adminApi.listAllListings(q, status));
  }, [q, status]);
  const { reload, loadError, loading } = useLoad(load, status);

  useEffect(() => { reload(); }, [reload]);

  // Listings posted before auto-translation existed have none; translate a
  // batch at a time (the free translation API has a daily limit).
  const [translating, setTranslating] = useState(false);
  const translateOld = async () => {
    setTranslating(true);
    try {
      const { translated, remaining } = await adminApi.translateMissingListings();
      show(
        remaining > 0 ? `Translated ${translated}. ${remaining} left — tap again.` : `Translated ${translated}. All done.`,
        "success",
      );
      reload();
    } catch (e: any) {
      show(e?.message || "Could not translate listings", "error");
    } finally {
      setTranslating(false);
    }
  };

  // Which listing has an action running, and which one is waiting for its
  // delete to be confirmed by a second tap (works on web too, unlike Alert).
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const run = async (id: string, action: () => Promise<void>, done: string) => {
    setBusyId(id);
    try {
      await action();
      show(done, "success");
      reload();
    } catch (e: any) {
      show(e?.message || "Something went wrong", "error");
    } finally {
      setBusyId(null);
    }
  };

  const remove = (id: string) => run(id, () => adminApi.removeListing(id), "Listing removed. Find it under Removed to restore it.");
  const restore = (id: string) => run(id, () => adminApi.restoreListing(id), "Listing restored");
  const deleteForever = (id: string) => {
    if (confirmDeleteId !== id) { setConfirmDeleteId(id); return; }
    setConfirmDeleteId(null);
    run(id, () => adminApi.deleteListing(id), "Listing deleted permanently");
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
    reload();
  };

  const commitOrder = async (item: Listing) => {
    const raw = orderDrafts[item.id];
    if (raw == null) return;
    const n = Number(raw);
    if (!raw.trim() || isNaN(n)) { show("Enter a valid number", "error"); return; }
    await listingsApi.setFeatured(item.id, true, n);
    setOrderDrafts((d) => { const next = { ...d }; delete next[item.id]; return next; });
    reload();
  };

  return (
    <ScreenContainer>
      <Header
        title="All listings"
        right={
          <Button
            title="Translate old" size="sm" variant="outline" icon="language"
            loading={translating} onPress={translateOld} testID="admin-translate-old"
          />
        }
      />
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

      {loadError && <LoadError onRetry={reload} />}
      <FlatList
        data={loading ? [] : items}
        keyExtractor={(l) => l.id}
        contentContainerStyle={{ padding: 12, paddingBottom: 12 + keyboardHeight, gap: 10 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={loading ? <Loader /> : (
          <AppText variant="caption" style={{ textAlign: "center", padding: 24 }}>No listings match.</AppText>
        )}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <ListingCard listing={item} variant="row" onPress={() => router.push(`/listing/${item.id}`)} />
            <View style={styles.actionRow}>
              <View style={styles.statusPill}>
                <AppText variant="caption" style={{ fontWeight: "700", textTransform: "uppercase" }}>
                  {item.status}
                </AppText>
              </View>
              <View style={styles.actionButtons}>
                {item.status === "removed" ? (
                  <Button
                    size="sm" variant="outline" title="Restore" icon="refresh"
                    disabled={busyId === item.id} onPress={() => restore(item.id)}
                    testID={`admin-restore-${item.id}`}
                  />
                ) : (
                  <Button
                    size="sm" variant="outline" title="Remove" icon="eye-off-outline"
                    disabled={busyId === item.id} onPress={() => remove(item.id)}
                    testID={`admin-remove-${item.id}`}
                  />
                )}
                <Button
                  size="sm" variant="danger" icon="trash"
                  title={confirmDeleteId === item.id ? "Tap to confirm" : "Delete"}
                  loading={busyId === item.id}
                  onPress={() => deleteForever(item.id)}
                  testID={`admin-delete-${item.id}`}
                />
              </View>
            </View>
            {confirmDeleteId === item.id && (
              <AppText variant="caption" color={colors.danger}>
                Deletes this ad permanently, with its chats and saves. This can&apos;t be undone.
              </AppText>
            )}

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
  // Wraps on narrow phones when "Tap to confirm" makes the delete button wider.
  actionRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  actionButtons: { flexDirection: "row", alignItems: "center", gap: 8 },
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