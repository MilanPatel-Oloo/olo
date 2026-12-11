// Saved / favorites screen.

import React, { useCallback, useState } from "react";
import { FlatList, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { listingsApi, savedApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import type { Listing } from "@/src/lib/types";
import { EmptyState, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { ListingCard } from "@/src/components/ListingCard";
import { useLoad } from "@/src/hooks/useLoad";

export default function Saved() {
  const { user } = useAuth();
  const [items, setItems] = useState<Listing[]>([]);
  const [savedSet, setSavedSet] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!user) return;
    const s = await savedApi.list(user.id);
    const ids = s.map((x) => x.listingId);
    setSavedSet(new Set(ids));
    const all = await Promise.all(ids.map((id) => listingsApi.get(id)));
    setItems(all.filter(Boolean) as Listing[]);
  }, [user]);
  const { reload, loadError, loading } = useLoad(load);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  return (
    <ScreenContainer>
      <Header title="Saved ads" />
      {loadError && <LoadError onRetry={reload} />}
      {loading ? (
        <Loader />
      ) : items.length === 0 ? (
        <EmptyState icon="heart-outline" title="No saved ads" message="Tap the heart on any listing to save it." />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(l) => l.id}
          numColumns={2}
          contentContainerStyle={{ padding: 12 }}
          columnWrapperStyle={{ gap: 12 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => (
            <View style={{ flex: 1 }}>
              <ListingCard
                listing={item}
                saved={savedSet.has(item.id)}
                onToggleSave={async () => {
                  if (!user) return;
                  await savedApi.toggle(user.id, item.id);
                  reload();
                }}
              />
            </View>
          )}
        />
      )}
    </ScreenContainer>
  );
}
