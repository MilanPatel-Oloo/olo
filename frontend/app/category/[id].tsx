// Category browse — subcategory chip row + spec-field filters + filtered listings grid.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { categoriesApi, listingsApi, savedApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { useLocalize } from "@/src/lib/localize";
import type { Category, Listing } from "@/src/lib/types";
import { activeFilterCount, type FieldFilters } from "@/src/lib/categoryFields";
import { AppText } from "@/src/components/AppText";
import { Button, ChipRow, EmptyState, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { ListingCard } from "@/src/components/ListingCard";
import { FieldFilterControls, filterableFields } from "@/src/components/FieldFilters";
import { colors, radius } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";
import { KeyboardAwareScrollView } from "@/src/components/KeyboardAwareScrollView";

export default function CategoryScreen() {
  const loc = useLocalize();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [cat, setCat] = useState<Category | null>(null);
  const [sub, setSub] = useState<string>("all");
  const [items, setItems] = useState<Listing[]>([]);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [fieldFilters, setFieldFilters] = useState<FieldFilters>({});

  const load = useCallback(async () => {
    if (!id) return;
    const c = await categoriesApi.get(id);
    setCat(c);
    const list = await listingsApi.list({
      categoryId: id, subcategoryId: sub === "all" ? undefined : sub, fields: fieldFilters,
    });
    setItems(list);
    if (user) {
      const s = await savedApi.list(user.id);
      setSaved(new Set(s.map((x) => x.listingId)));
    }
  }, [id, sub, user, fieldFilters]);
  const { reload, loadError, loading } = useLoad(load, `${id}|${sub}|${JSON.stringify(fieldFilters)}`);

  useEffect(() => { reload(); }, [reload]);

  const chips = useMemo(() => {
    if (!cat) return [];
    return [{ id: "all", label: "All" }, ...cat.subcategories.map((s) => ({ id: s.id, label: loc.subcategory(s) }))];
  }, [cat, loc]);

  // A subcategory's own fields (Services) appear only while it's picked.
  const fields = useMemo(() => filterableFields(cat?.filterFields, sub === "all" ? undefined : sub), [cat, sub]);
  const activeCount = activeFilterCount(fieldFilters);

  return (
    <ScreenContainer>
      <Header
        title={cat ? loc.category(cat) : "Category"}
        right={fields.length > 0 ? (
          <TouchableOpacity
            onPress={() => setShowFilters((v) => !v)}
            style={[styles.filterBtn, showFilters && { backgroundColor: colors.primary }]}
            testID="category-filter-toggle"
          >
            <Ionicons name="options" size={18} color={showFilters ? colors.background : colors.primary} />
            {activeCount > 0 && (
              <View style={styles.badge}>
                <AppText variant="caption" color={colors.primaryDark} style={{ fontSize: 10, fontWeight: "700" }}>
                  {activeCount}
                </AppText>
              </View>
            )}
          </TouchableOpacity>
        ) : undefined}
      />
      {chips.length > 0 && (
        <ChipRow
          wrap items={chips} selected={sub}
          onSelect={(v) => { setSub(v); setFieldFilters({}); }}
          testIDPrefix={`sub-${id}`}
        />
      )}
      {showFilters && fields.length > 0 && (
        <KeyboardAwareScrollView style={styles.filterPanel} contentContainerStyle={{ padding: 12 }} testID="category-filter-panel">
          <FieldFilterControls fields={fields} value={fieldFilters} onChange={setFieldFilters} />
          <Button
            title="Clear filters" variant="ghost" size="sm"
            onPress={() => setFieldFilters({})}
            style={{ marginTop: 8, alignSelf: "flex-start" }}
            testID="category-filter-reset"
          />
        </KeyboardAwareScrollView>
      )}
      {loadError && <LoadError onRetry={reload} />}
      {loading ? (
        <Loader />
      ) : items.length === 0 ? (
        <EmptyState
          icon="cube-outline"
          title="Nothing here yet"
          message={activeCount > 0
            ? "No listings match these filters. Try clearing some."
            : "No active listings in this section. Try a different subcategory."}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(l) => l.id}
          numColumns={2}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={{ gap: 12 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => (
            <View style={{ flex: 1 }}>
              <ListingCard
                listing={item}
                saved={saved.has(item.id)}
                onToggleSave={async () => {
                  if (!user) { router.push("/auth/login"); return; }
                  const now = await savedApi.toggle(user.id, item.id);
                  setSaved((p) => {
                    const n = new Set(p);
                    if (now) n.add(item.id); else n.delete(item.id);
                    return n;
                  });
                }}
              />
            </View>
          )}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  grid: { padding: 12 },
  filterBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryTint,
    alignItems: "center", justifyContent: "center",
  },
  badge: {
    position: "absolute", top: -2, right: -2, minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center", paddingHorizontal: 3,
  },
  filterPanel: {
    marginHorizontal: 16, marginBottom: 8, maxHeight: 360, flexGrow: 0,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
});
