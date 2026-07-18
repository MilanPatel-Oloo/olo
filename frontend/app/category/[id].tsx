// Category browse — subcategory chip row + filtered listings grid.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { categoriesApi, listingsApi, savedApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import type { Category, Listing } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { ChipRow, EmptyState, Header, ScreenContainer } from "@/src/components/ui";
import { ListingCard } from "@/src/components/ListingCard";
import { colors } from "@/src/theme/tokens";

export default function CategoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [cat, setCat] = useState<Category | null>(null);
  const [sub, setSub] = useState<string>("all");
  const [items, setItems] = useState<Listing[]>([]);
  const [saved, setSaved] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!id) return;
    const c = await categoriesApi.get(id);
    setCat(c);
    const list = await listingsApi.list({ categoryId: id, subcategoryId: sub === "all" ? undefined : sub });
    setItems(list);
    if (user) {
      const s = await savedApi.list(user.id);
      setSaved(new Set(s.map((x) => x.listingId)));
    }
  }, [id, sub, user]);

  useEffect(() => { load(); }, [load]);

  const chips = useMemo(() => {
    if (!cat) return [];
    return [{ id: "all", label: "All" }, ...cat.subcategories.map((s) => ({ id: s.id, label: s.name }))];
  }, [cat]);

  return (
    <ScreenContainer>
      <Header title={cat?.name ?? "Category"} />
      {chips.length > 0 && (
        <ChipRow items={chips} selected={sub} onSelect={setSub} testIDPrefix={`sub-${id}`} />
      )}
      {items.length === 0 ? (
        <EmptyState
          icon="cube-outline"
          title="Nothing here yet"
          message="No active listings in this section. Try a different subcategory."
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
});
