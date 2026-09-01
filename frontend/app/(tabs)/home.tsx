// Home feed — hero header + search + promo banner carousel + category shortcuts + featured + main 2-col grid.

import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList, Image, RefreshControl, StyleSheet, TouchableOpacity, View, ScrollView,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { bannersApi, categoriesApi, listingsApi, notificationsApi, savedApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import type { Category, Listing, PromoBanner } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { ListingCard } from "@/src/components/ListingCard";
import { PromoCarousel } from "@/src/components/PromoCarousel";
import { colors, fonts, radius, shadow, space } from "@/src/theme/tokens";

const GAP = 12;

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [cats, setCats] = useState<Category[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [featured, setFeatured] = useState<Listing[]>([]);
  const [banners, setBanners] = useState<PromoBanner[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    const [c, l, s, b] = await Promise.all([
      categoriesApi.list(),
      listingsApi.list({ sort: "newest" }),
      user ? savedApi.list(user.id) : Promise.resolve([]),
      bannersApi.list(),
    ]);
    setCats(c);
    setListings(l);
    // Admin-ranked listings (lower featuredOrder = shows first) come first;
    // featured listings with no rank set fall back after those, newest-first.
    const featuredSorted = l
      .filter((x) => x.isFeatured)
      .sort((a, b) => {
        const aRanked = a.featuredOrder != null;
        const bRanked = b.featuredOrder != null;
        if (aRanked && bRanked) return a.featuredOrder! - b.featuredOrder!;
        if (aRanked && !bRanked) return -1;
        if (!aRanked && bRanked) return 1;
        return a.createdAt < b.createdAt ? 1 : -1;
      });
    setFeatured(featuredSorted.slice(0, 6));
    setSaved(new Set(s.map((x) => x.listingId)));
    setBanners(b);
    if (user) setUnread(await notificationsApi.unreadCount(user.id));
  }, [user]);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const toggleSave = async (id: string) => {
    if (!user) { router.push("/auth/login"); return; }
    const nowSaved = await savedApi.toggle(user.id, id);
    setSaved((prev) => {
      const n = new Set(prev);
      if (nowSaved) n.add(id); else n.delete(id);
      return n;
    });
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={styles.container} testID="home-screen">
      {/* Sticky header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity
            testID="home-location-row"
            onPress={() => router.push("/location-picker")}
            style={styles.locationRow}
            hitSlop={8}
          >
            <Ionicons name="location" size={14} color={colors.secondary} />
            <AppText variant="caption" color={colors.background} style={{ opacity: 0.85 }}>{t("home.deliverTo")}</AppText>
            <AppText variant="bodyMed" color={colors.background}>{user?.city || t("home.setYourCity")}</AppText>
            <Ionicons name="chevron-down" size={14} color={colors.background} />
          </TouchableOpacity>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity
              testID="header-map"
              onPress={() => router.push("/map")}
              style={styles.bellBtn}
              hitSlop={8}
            >
              <Ionicons name="map" size={20} color={colors.background} />
            </TouchableOpacity>
            <TouchableOpacity
              testID="header-notifications"
              onPress={() => router.push("/notifications")}
              style={styles.bellBtn}
              hitSlop={8}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.background} />
              {unread > 0 && (
                <View style={styles.dot}>
                  <AppText variant="caption" color={colors.background} style={{ fontSize: 9, fontWeight: "700" }}>
                    {unread > 9 ? "9+" : unread}
                  </AppText>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          testID="home-search-bar"
          onPress={() => router.push("/search")}
          activeOpacity={0.85}
          style={styles.searchBar}
        >
          <Ionicons name="search" size={18} color={colors.muted} />
          <AppText variant="body" color={colors.muted}>{t("home.searchPlaceholder")}</AppText>
        </TouchableOpacity>
      </View>

      <FlatList
        data={listings}
        keyExtractor={(it) => it.id}
        numColumns={2}
        contentContainerStyle={{ padding: GAP, paddingBottom: 32 }}
        columnWrapperStyle={{ gap: GAP }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View>
            {/* Promo banner carousel — sits right below the sticky header/search
                bar, above Categories, so it's the first thing seen on every
                app open without pushing real listings further down. */}
            <PromoCarousel banners={banners} />

            {/* Categories */}
            <View style={styles.sectionRow}>
              <AppText variant="title">{t("home.categories")}</AppText>
              <TouchableOpacity onPress={() => router.push("/(tabs)/categories")} testID="see-all-categories">
                <AppText variant="bodyMed" color={colors.primary}>{t("home.seeAll")}</AppText>
              </TouchableOpacity>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
            >
              {cats.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  testID={`home-cat-${c.id}`}
                  onPress={() => router.push(`/category/${c.id}`)}
                  activeOpacity={0.85}
                  style={styles.catTile}
                >
                  <View style={[styles.catIcon, { backgroundColor: c.color }]}>
                    <Ionicons name={c.icon as any} size={22} color={colors.primary} />
                  </View>
                  {/* Category names themselves (from seedData.ts, e.g.
                      "Embroidery Machine") are NOT translated here — they're
                      client data, not app UI chrome, so translating them
                      would need a separate per-category translation
                      approach, not this static UI-text i18n setup. */}
                  <AppText variant="caption" style={{ textAlign: "center" }} numberOfLines={2}>{c.name}</AppText>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Featured */}
            {featured.length > 0 && (
              <>
                <View style={styles.sectionRow}>
                  <AppText variant="title">{t("home.featuredNearYou")}</AppText>
                  <View style={styles.hotChip}>
                    <Ionicons name="flame" size={12} color={colors.secondary} />
                    <AppText variant="caption" color={colors.background} style={{ fontWeight: "700" }}>HOT</AppText>
                  </View>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
                >
                  {featured.map((l) => (
                    <TouchableOpacity
                      key={l.id}
                      onPress={() => router.push(`/listing/${l.id}`)}
                      style={styles.featuredCard}
                      testID={`featured-${l.id}`}
                    >
                      <Image source={{ uri: l.photos[0] }} style={styles.featuredImage} />
                      <View style={styles.featuredMeta}>
                        <AppText variant="bodyMed" color={colors.background} numberOfLines={1}>{l.title}</AppText>
                        <AppText variant="caption" color={colors.background} style={{ opacity: 0.8 }}>{l.city}</AppText>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            <View style={[styles.sectionRow, { marginTop: 20 }]}>
              <AppText variant="title">{t("home.freshListings")}</AppText>
              <AppText variant="caption">{listings.length} {t("home.items")}</AppText>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={{ flex: 1 }}>
            <ListingCard
              listing={item}
              onToggleSave={() => toggleSave(item.id)}
              saved={saved.has(item.id)}
            />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={{ height: GAP }} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16, paddingBottom: 14,
    borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
    ...shadow.card,
  },
  headerTop: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
  },
  locationRow: {
    flexDirection: "row", alignItems: "center", gap: 6,
  },
  bellBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center", justifyContent: "center",
  },
  dot: {
    position: "absolute", top: 2, right: 2,
    minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3,
    backgroundColor: colors.danger, alignItems: "center", justifyContent: "center",
  },
  searchBar: {
    marginTop: 12,
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: colors.background, borderRadius: radius.pill,
    paddingHorizontal: 16, height: 46,
  },
  sectionRow: {
    marginTop: 20, marginBottom: 12,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
  },
  catTile: { width: 76, alignItems: "center", gap: 8 },
  catIcon: {
    width: 56, height: 56, borderRadius: 14,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: colors.border,
  },
  featuredCard: {
    width: 220, borderRadius: radius.md, overflow: "hidden", backgroundColor: colors.primary,
    ...shadow.card,
  },
  featuredImage: { width: "100%", height: 130 },
  featuredMeta: { padding: 10 },
  hotChip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: colors.primaryDark, borderRadius: radius.pill,
    paddingHorizontal: 8, paddingVertical: 3,
  },
});
