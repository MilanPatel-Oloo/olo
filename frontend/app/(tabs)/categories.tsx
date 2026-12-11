// All-categories screen — 2-column cards with live ad counts and a
// subcategory preview, plus a search shortcut and pull-to-refresh.

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { categoriesApi, listingsApi } from "@/src/lib/api";
import { useLocalize } from "@/src/lib/localize";
import type { Category } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { EmptyState, LoadError } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { colors, fonts, radius, shadow } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

const SPACER = { id: "__spacer__" } as Category;

export default function Categories() {
  const loc = useLocalize();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [cats, setCats] = useState<Category[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, listings] = await Promise.all([categoriesApi.list(), listingsApi.list()]);
      const byCat: Record<string, number> = {};
      for (const l of listings) byCat[l.categoryId] = (byCat[l.categoryId] ?? 0) + 1;
      setCats(c);
      setCounts(byCat);
    } finally {
      setLoading(false);
    }
  }, []);
  const { reload, loadError } = useLoad(load);

  useEffect(() => { reload(); }, [reload]);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const totalAds = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <AppText style={styles.title}>Browse categories</AppText>
        <AppText variant="body" color={colors.background} style={{ opacity: 0.75, marginTop: 4 }}>
          {cats.length > 0 ? `${cats.length} categories · ${totalAds} active ads` : "Everything, sorted for you"}
        </AppText>
        <TouchableOpacity
          testID="categories-search"
          onPress={() => router.push("/search")}
          activeOpacity={0.9}
          style={styles.searchBar}
        >
          <Ionicons name="search" size={18} color={colors.muted} />
          <AppText variant="body" color={colors.muted}>Search machines, property, services…</AppText>
        </TouchableOpacity>
      </View>

      {loadError && <LoadError onRetry={reload} />}
      <FlatList
        // Odd count → pad with a spacer so the last card keeps half width.
        data={loading ? [] : cats.length % 2 ? [...cats, SPACER] : cats}
        keyExtractor={(c) => c.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={loading ? <Loader label="Loading categories…" /> : <EmptyState icon="grid-outline" title="No categories yet" />}
        renderItem={({ item: c }) => {
          if (c.id === SPACER.id) return <View style={{ flex: 1 }} />;
          const count = counts[c.id] ?? 0;
          const subs = c.subcategories.map(loc.subcategory);
          return (
            <TouchableOpacity
              testID={`category-tile-${c.id}`}
              onPress={() => router.push(`/category/${c.id}`)}
              activeOpacity={0.85}
              style={styles.tile}
            >
              <View style={styles.tileTop}>
                <View style={[styles.iconWrap, { backgroundColor: c.color }]}>
                  <Ionicons name={c.icon as any} size={24} color={colors.primary} />
                </View>
                <View style={[styles.countPill, count === 0 && { backgroundColor: colors.background }]}>
                  <AppText style={[styles.countText, count === 0 && { color: colors.muted }]}>
                    {count} {count === 1 ? "ad" : "ads"}
                  </AppText>
                </View>
              </View>

              <AppText variant="bodyMed" style={styles.name} numberOfLines={2}>
                {loc.category(c)}
              </AppText>

              <AppText variant="caption" numberOfLines={1} style={{ marginTop: 4 }}>
                {subs.length > 0 ? subs.join(" · ") : "All listings"}
              </AppText>

              <View style={styles.tileFooter}>
                <AppText variant="caption" color={colors.primary} style={{ fontFamily: fonts.bodyMed }}>
                  Explore
                </AppText>
                <Ionicons name="arrow-forward" size={14} color={colors.primary} />
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}


const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20, paddingBottom: 20,
    borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
  },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.background, letterSpacing: -0.5 },
  searchBar: {
    flexDirection: "row", alignItems: "center", gap: 10,
    marginTop: 16, height: 46, paddingHorizontal: 16,
    backgroundColor: colors.surface, borderRadius: radius.pill,
  },
  grid: { padding: 16, gap: 12 },
  tile: {
    flex: 1,
    minHeight: 168,
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
    ...shadow.card,
  },
  tileTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  iconWrap: {
    width: 48, height: 48, borderRadius: 14,
    alignItems: "center", justifyContent: "center",
  },
  countPill: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill,
    backgroundColor: colors.secondaryTint,
  },
  countText: { fontFamily: fonts.monoBold, fontSize: 11, color: colors.primaryDark },
  name: { marginTop: 12, lineHeight: 20 },
  tileFooter: {
    flexDirection: "row", alignItems: "center", gap: 4,
    marginTop: "auto", paddingTop: 10,
  },
  skeleton: { flexBasis: "47%", flexGrow: 1, backgroundColor: colors.primaryTint, borderColor: colors.primaryTint },
});
