// My listings — tabs Active / Sold / Expired / Draft.

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { listingsApi } from "@/src/lib/api";
import { BOOST_ENABLED } from "@/src/lib/features";
import { useAuth } from "@/src/lib/authContext";
import type { Listing } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, EmptyState, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { ListingCard } from "@/src/components/ListingCard";
import { useToast } from "@/src/components/Toast";
import { colors, radius, space } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

const TABS: { id: Listing["status"]; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "sold", label: "Sold" },
  { id: "expired", label: "Expired" },
  { id: "draft", label: "Draft" },
];

export default function MyListings() {
  const router = useRouter();
  const { user } = useAuth();
  const { show } = useToast();
  const [tab, setTab] = useState<Listing["status"]>("active");
  const [items, setItems] = useState<Listing[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    const list = await listingsApi.list({ sellerId: user.id, status: tab });
    setItems(list);
  }, [user, tab]);
  const { reload, loadError, loading } = useLoad(load, tab);

  useEffect(() => { reload(); }, [reload]);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const mark = async (id: string, status: Listing["status"]) => {
    await listingsApi.update(id, { status });
    show(status === "sold" ? "Marked as sold" : `Moved to ${status}`, "success");
    reload();
  };

  return (
    <ScreenContainer>
      <Header
        title="My listings"
        right={
          <TouchableOpacity onPress={() => router.push("/post/new")} testID="header-new-listing">
            <Ionicons name="add-circle" size={26} color={colors.primary} />
          </TouchableOpacity>
        }
      />

      <View style={styles.tabs}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.id}
            testID={`my-listings-tab-${t.id}`}
            onPress={() => setTab(t.id)}
            style={styles.tab}
          >
            <AppText variant="bodyMed" color={tab === t.id ? colors.ink : colors.muted}>
              {t.label}
            </AppText>
            <View style={[styles.tabBar, { backgroundColor: tab === t.id ? colors.secondary : "transparent" }]} />
          </TouchableOpacity>
        ))}
      </View>

      {loadError && <LoadError onRetry={reload} />}
      {loading ? (
        <Loader />
      ) : items.length === 0 ? (
        <EmptyState
          icon="pricetags-outline"
          title="Nothing here yet"
          message={tab === "active" ? "Post your first ad in a minute." : `You have no ${tab} listings.`}
          action={tab === "active" ? { label: "Post an ad", onPress: () => router.push("/post/new") } : undefined}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(l) => l.id}
          contentContainerStyle={{ padding: 12 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <ListingCard listing={item} variant="row" />
              <View style={styles.actions}>
                {tab === "active" && (
                  <>
                    {BOOST_ENABLED && (
                      <Button size="sm" variant="secondary" title="Boost" icon="flame" onPress={() => router.push(`/boost/${item.id}`)} testID={`boost-${item.id}`} />
                    )}
                    <Button size="sm" variant="outline" title="Sold" icon="checkmark-circle" onPress={() => mark(item.id, "sold")} testID={`mark-sold-${item.id}`} />
                    <Button size="sm" variant="ghost" title="Stats" icon="bar-chart" onPress={() => router.push(`/ad-performance/${item.id}`)} testID={`view-stats-${item.id}`} />
                  </>
                )}
                {(tab === "sold" || tab === "expired" || tab === "draft") && (
                  <Button size="sm" variant="secondary" title="Renew" icon="refresh" onPress={() => mark(item.id, "active")} testID={`renew-${item.id}`} />
                )}
                <Button size="sm" variant="ghost" title="Delete" icon="trash" onPress={() => mark(item.id, "removed")} testID={`delete-${item.id}`} />
              </View>
            </View>
          )}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: "row",
    paddingHorizontal: 20,
    borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.background,
  },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12, gap: 6 },
  tabBar: { height: 3, width: 24, borderRadius: 2 },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    padding: space.sm, gap: 10,
  },
  actions: { flexDirection: "row", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" },
});
