// Search + filters (inline sticky filter panel).

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList, KeyboardAvoidingView, Platform, StyleSheet, TextInput, TouchableOpacity, View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { categoriesApi, listingsApi } from "@/src/lib/api";
import type { Category, Listing } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, ChipRow, EmptyState, Header } from "@/src/components/ui";
import { ListingCard } from "@/src/components/ListingCard";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

type Sort = "newest" | "price_asc" | "price_desc";

export default function Search() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [cats, setCats] = useState<Category[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [cond, setCond] = useState<"any" | "new" | "used">("any");
  const [sort, setSort] = useState<Sort>("newest");
  const [showFilters, setShowFilters] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [items, setItems] = useState<Listing[]>([]);

  useEffect(() => { categoriesApi.list().then(setCats); }, []);

  const load = useCallback(async () => {
    const list = await listingsApi.list({
      q: q || undefined,
      categoryId: selectedCat === "all" ? undefined : selectedCat,
      condition: cond === "any" ? undefined : cond,
      sort,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
    });
    setItems(list);
  }, [q, selectedCat, cond, sort, minPrice, maxPrice]);

  useEffect(() => { load(); }, [load]);

  const catChips = useMemo(
    () => [{ id: "all", label: "All" }, ...cats.map((c) => ({ id: c.id, label: c.name }))],
    [cats],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }} testID="search-screen">
      <Header title="Search" />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            testID="search-input"
            value={q}
            onChangeText={setQ}
            placeholder="Search anything…"
            placeholderTextColor={colors.muted}
            style={styles.input}
            returnKeyType="search"
            autoFocus
          />
          {q.length > 0 && (
            <TouchableOpacity onPress={() => setQ("")} testID="search-clear">
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setShowFilters((v) => !v)}
            style={[styles.filterBtn, showFilters && { backgroundColor: colors.primary }]}
            testID="search-filter-toggle"
          >
            <Ionicons name="options" size={18} color={showFilters ? colors.background : colors.primary} />
          </TouchableOpacity>
        </View>

        <ChipRow items={catChips} selected={selectedCat} onSelect={setSelectedCat} testIDPrefix="search-cat" />

        {showFilters && (
          <View style={styles.filterPanel} testID="filter-panel">
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={styles.priceCell}>
                <AppText variant="caption">Min $</AppText>
                <TextInput
                  testID="filter-min-price"
                  keyboardType="number-pad" value={minPrice} onChangeText={setMinPrice}
                  style={styles.priceInput} placeholder="0" placeholderTextColor={colors.muted}
                />
              </View>
              <View style={styles.priceCell}>
                <AppText variant="caption">Max $</AppText>
                <TextInput
                  testID="filter-max-price"
                  keyboardType="number-pad" value={maxPrice} onChangeText={setMaxPrice}
                  style={styles.priceInput} placeholder="∞" placeholderTextColor={colors.muted}
                />
              </View>
            </View>

            <AppText variant="caption" style={{ marginTop: 12 }}>Condition</AppText>
            <ChipRow
              items={[{ id: "any", label: "Any" }, { id: "new", label: "New" }, { id: "used", label: "Used" }]}
              selected={cond}
              onSelect={(v) => setCond(v as any)}
              paddingHorizontal={0}
              testIDPrefix="cond"
            />

            <AppText variant="caption" style={{ marginTop: 4 }}>Sort by</AppText>
            <ChipRow
              items={[
                { id: "newest", label: "Newest" },
                { id: "price_asc", label: "Price ↑" },
                { id: "price_desc", label: "Price ↓" },
              ]}
              selected={sort}
              onSelect={(v) => setSort(v as Sort)}
              paddingHorizontal={0}
              testIDPrefix="sort"
            />

            <Button
              title="Reset filters" variant="ghost" size="sm"
              onPress={() => { setMinPrice(""); setMaxPrice(""); setCond("any"); setSort("newest"); setSelectedCat("all"); }}
              style={{ marginTop: 8, alignSelf: "flex-start" }}
              testID="filter-reset"
            />
          </View>
        )}

        {items.length === 0 ? (
          <EmptyState icon="search-outline" title="No results" message="Try a different keyword or filter." />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(l) => l.id}
            numColumns={2}
            contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 32 }}
            columnWrapperStyle={{ gap: 12 }}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            renderItem={({ item }) => (
              <View style={{ flex: 1 }}>
                <ListingCard listing={item} />
              </View>
            )}
          />
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    flexDirection: "row", alignItems: "center", gap: 10,
    marginHorizontal: 16, marginTop: 12,
    backgroundColor: colors.surface, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border,
    paddingLeft: 16, paddingRight: 6, height: 48,
  },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  filterBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryTint,
    alignItems: "center", justifyContent: "center",
  },
  filterPanel: {
    margin: 16, padding: 12,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  priceCell: {
    flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  priceInput: { fontFamily: fonts.mono, fontSize: 15, color: colors.ink, height: 24, padding: 0 },
});
