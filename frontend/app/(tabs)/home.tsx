// Home feed — hero header + search + promo banner carousel + category shortcuts + featured
// + main 2-col grid, paged PAGE_SIZE at a time.
// Shared sections and every visited page go through cachedQuery (src/lib/cache.ts), so
// switching tabs or going back to an earlier page doesn't query the database again until
// the cache expires, the data is changed from this device, or the user pulls to refresh.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList, Image, RefreshControl, StyleSheet, TouchableOpacity, View, ScrollView,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { bannersApi, categoriesApi, listingsApi, notificationsApi, profilesApi, savedApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { useLocalize } from "@/src/lib/localize";
import { cachedQuery, peekQuery } from "@/src/lib/cache";
import { QK } from "@/src/lib/liveApi";
import type { Category, Listing, Profile, PromoBanner } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { LoadError } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { ListingCard, ListingImage } from "@/src/components/ListingCard";
import { PriceTag } from "@/src/components/PriceTag";
import { PromoCarousel } from "@/src/components/PromoCarousel";
import { Pagination } from "@/src/components/Pagination";
import { VerifiedStamp } from "@/src/components/VerifiedStamp";
import { colors, fonts, radius, shadow } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

const GAP = 12;
const PAGE_SIZE = 10;
const FEATURED_LIMIT = 6;
const TRENDING_LIMIT = 10;
const TOP_SELLERS_LIMIT = 10;
// Categories change rarely; everything else uses the default TTL.
const CATEGORIES_TTL_MS = 30 * 60 * 1000;

type ListingPage = { rows: Listing[]; total: number };

const KEYS = {
  categories: `${QK.categories}active`,
  banners: `${QK.banners}active`,
  featured: `${QK.listings}featured:${FEATURED_LIMIT}`,
  trending: `${QK.listings}trending:${TRENDING_LIMIT}`,
  topSellers: `${QK.sellers}top:${TOP_SELLERS_LIMIT}`,
  page: (n: number) => `${QK.listings}page:${PAGE_SIZE}:${n}`,
};

// The catch-all "Other Machine" category goes at the end of the Home row;
// the rest keep the admin's order.
const isOtherCategory = (c: Category) => /^others?\b/i.test(c.name) || /^others?\b/i.test(c.slug);
const otherCategoriesLast = (list: Category[]) =>
  [...list.filter((c) => !isOtherCategory(c)), ...list.filter(isOtherCategory)];

const fetchPage = (n: number, force: boolean) =>
  cachedQuery(KEYS.page(n), () => listingsApi.page(n, PAGE_SIZE), { force });

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { t } = useTranslation();
  const loc = useLocalize();
  const [cats, setCats] = useState<Category[]>(
    () => otherCategoriesLast(peekQuery<Category[]>(KEYS.categories, CATEGORIES_TTL_MS) ?? []),
  );
  const [featured, setFeatured] = useState<Listing[]>(() => peekQuery(KEYS.featured) ?? []);
  const [trending, setTrending] = useState<Listing[]>(() => peekQuery(KEYS.trending) ?? []);
  const [topSellers, setTopSellers] = useState<Profile[]>(() => peekQuery(KEYS.topSellers) ?? []);
  const [banners, setBanners] = useState<PromoBanner[]>(() => peekQuery(KEYS.banners) ?? []);
  const [page, setPage] = useState(1);
  // The page currently on screen; null until page 1 first arrives.
  const [shown, setShown] = useState<(ListingPage & { page: number }) | null>(() => {
    const p1 = peekQuery<ListingPage>(KEYS.page(1));
    return p1 ? { ...p1, page: 1 } : null;
  });
  const [pageLoading, setPageLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [unread, setUnread] = useState(0);
  const listRef = useRef<FlatList<Listing>>(null);
  const freshY = useRef(0);
  // Latest requested page, so a slow response for an older page is ignored.
  const wantedPage = useRef(1);

  const loadPage = useCallback(async (n: number, force = false): Promise<void> => {
    wantedPage.current = n;
    const cached = force ? undefined : peekQuery<ListingPage>(KEYS.page(n));
    if (cached) { setShown({ ...cached, page: n }); setPageLoading(false); return; }
    setPageLoading(true);
    let target = n;
    try {
      let res = await fetchPage(target, force);
      if (wantedPage.current !== target) return;
      const lastPage = Math.max(1, Math.ceil(res.total / PAGE_SIZE));
      // Listings were removed since this page number was picked: show the last page instead.
      if (target > lastPage) {
        target = lastPage;
        wantedPage.current = target;
        setPage(target);
        res = await fetchPage(target, force);
        if (wantedPage.current !== target) return;
      }
      setShown({ ...res, page: target });
    } finally {
      if (wantedPage.current === target) setPageLoading(false);
    }
  }, []);

  const loadAll = useCallback(async (force: boolean) => {
    // Signed out: AuthGate is about to send them to login, and every table
    // needs a logged-in user, so don't query (it would fail with "permission denied").
    if (!user) return;
    const opts = { force };
    const [c, b, f, pop, top, s, n] = await Promise.all([
      cachedQuery(KEYS.categories, () => categoriesApi.list(), { ...opts, ttlMs: CATEGORIES_TTL_MS }),
      cachedQuery(KEYS.banners, () => bannersApi.list(), opts),
      cachedQuery(KEYS.featured, () => listingsApi.featured(FEATURED_LIMIT), opts),
      cachedQuery(KEYS.trending, () => listingsApi.list({ sort: "popular", limit: TRENDING_LIMIT }), opts),
      cachedQuery(KEYS.topSellers, () => profilesApi.listTop(TOP_SELLERS_LIMIT), opts),
      // Per-user and cheap, and changed from other screens: always fresh.
      savedApi.list(user.id),
      notificationsApi.unreadCount(user.id),
      loadPage(wantedPage.current, force),
    ]);
    setCats(otherCategoriesLast(c));
    setBanners(b);
    setFeatured(f);
    // Trending: most views first (already sorted by the query), any city.
    setTrending(pop.filter((x) => x.viewCount > 0));
    setTopSellers(top);
    setSaved(new Set(s.map((x) => x.listingId)));
    setUnread(n);
  }, [user, loadPage]);

  const load = useCallback(() => loadAll(false), [loadAll]);
  const { reload, loadError } = useLoad(load);
  // Runs on first focus too, so there's no separate mount effect (that loaded everything twice).
  useFocusEffect(useCallback(() => { reload(); }, [reload]));
  // Bump the bell badge as notifications arrive.
  useEffect(() => {
    if (!user) return;
    return notificationsApi.subscribe(user.id, () => setUnread((u) => u + 1));
  }, [user]);

  const goToPage = (n: number) => {
    setPage(n);
    listRef.current?.scrollToOffset({ offset: Math.max(0, freshY.current), animated: true });
    // On failure the page stays empty with the bar still there; the next focus or pull retries.
    loadPage(n).catch((e) => { if (__DEV__) console.warn("[home] page load failed", e); });
  };

  const toggleSave = async (id: string) => {
    if (!user) { router.push("/auth/login"); return; }
    const nowSaved = await savedApi.toggle(user.id, id);
    setSaved((prev) => {
      const n = new Set(prev);
      if (nowSaved) n.add(id); else n.delete(id);
      return n;
    });
  };

  // Pull-to-refresh skips the cache, so the newest ads and banners show.
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadAll(true);
    } catch (e) {
      if (__DEV__) console.warn("[home] refresh failed", e);
    } finally {
      setRefreshing(false);
    }
  };

  const rows = shown && shown.page === page ? shown.rows : [];
  const total = shown?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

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
              style={styles.nearbyBtn}
              hitSlop={8}
            >
              <Ionicons name="navigate" size={15} color={colors.secondary} />
              <AppText variant="caption" color={colors.background} style={{ fontWeight: "700" }}>
                {t("home.nearby")}
              </AppText>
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

      {loadError && <LoadError onRetry={reload} />}
      <FlatList
        ref={listRef}
        data={rows}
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

            {/* Trader Reports — check a company by GST before dealing */}
            <TouchableOpacity
              testID="home-trader-reports"
              onPress={() => router.push("/trader-reports")}
              activeOpacity={0.85}
              style={styles.traderCard}
            >
              <View style={styles.traderIcon}>
                <Ionicons name="shield-checkmark" size={22} color={colors.secondary} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="bodyMed" color={colors.background}>{t("home.traderCardTitle")}</AppText>
                <AppText variant="caption" color={colors.background} style={{ opacity: 0.8 }}>
                  {t("home.traderCardSubtitle")}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.background} />
            </TouchableOpacity>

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
                  <AppText variant="caption" style={{ textAlign: "center" }} numberOfLines={2}>{loc.category(c)}</AppText>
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
                      <ListingImage listing={l} style={styles.featuredImage} iconSize={32} />
                      <View style={styles.featuredMeta}>
                        <AppText variant="bodyMed" color={colors.background} numberOfLines={1}>{loc.listingTitle(l)}</AppText>
                        <AppText variant="caption" color={colors.background} style={{ opacity: 0.8 }}>{l.city}</AppText>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            {/* Trending this week — most viewed, then most saved */}
            {trending.length > 0 && (
              <>
                <View style={styles.sectionRow}>
                  <View style={styles.titleWithIcon}>
                    <Ionicons name="trending-up" size={20} color={colors.accent} />
                    <AppText variant="title">{t("home.trendingThisWeek")}</AppText>
                  </View>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
                  {trending.map((l, i) => (
                    <TouchableOpacity
                      key={l.id}
                      onPress={() => router.push(`/listing/${l.id}`)}
                      activeOpacity={0.85}
                      style={styles.trendCard}
                      testID={`trending-${l.id}`}
                    >
                      <View>
                        <ListingImage listing={l} style={styles.trendImage} iconSize={28} compact />
                        <View style={styles.rankBadge}>
                          <AppText style={styles.rankText}>#{i + 1}</AppText>
                        </View>
                      </View>
                      <View style={{ padding: 10 }}>
                        <AppText variant="bodyMed" numberOfLines={1}>{loc.listingTitle(l)}</AppText>
                        <View style={{ alignSelf: "flex-start", marginTop: 6 }}>
                          <PriceTag price={l.price} size="sm" />
                        </View>
                        <View style={styles.trendStats}>
                          <Ionicons name="eye-outline" size={12} color={colors.muted} />
                          <AppText variant="caption">{l.viewCount}</AppText>
                          <Ionicons name="heart-outline" size={12} color={colors.muted} style={{ marginLeft: 8 }} />
                          <AppText variant="caption">{l.favoriteCount}</AppText>
                        </View>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            {/* Top rated verified sellers */}
            {topSellers.length > 0 && (
              <>
                <View style={styles.sectionRow}>
                  <View style={styles.titleWithIcon}>
                    <Ionicons name="shield-checkmark" size={20} color={colors.accent} />
                    <AppText variant="title">{t("home.topSellers")}</AppText>
                  </View>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 4 }}>
                  {topSellers.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      onPress={() => router.push(`/seller/${p.id}`)}
                      activeOpacity={0.85}
                      style={styles.sellerCard}
                      testID={`top-seller-${p.id}`}
                    >
                      {p.photoUrl ? (
                        <Image source={{ uri: p.photoUrl }} style={styles.sellerAvatar} />
                      ) : (
                        <View style={[styles.sellerAvatar, styles.sellerInitial]}>
                          <AppText style={styles.sellerInitialText}>{p.name.slice(0, 1).toUpperCase()}</AppText>
                        </View>
                      )}
                      <AppText variant="bodyMed" numberOfLines={1} style={{ marginTop: 10, textAlign: "center" }}>
                        {p.name}
                      </AppText>
                      <AppText variant="caption" numberOfLines={1} style={{ textAlign: "center" }}>
                        {p.city.split(",")[0] || "Surat"}
                      </AppText>
                      <View style={styles.ratingRow}>
                        <Ionicons name="star" size={12} color={colors.secondary} />
                        <AppText style={styles.ratingText}>{p.rating.toFixed(1)}</AppText>
                        <AppText variant="caption">({p.ratingCount})</AppText>
                      </View>
                      <VerifiedStamp compact style={{ marginTop: 8 }} />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}

            <View
              style={[styles.sectionRow, { marginTop: 20 }]}
              onLayout={(e) => { freshY.current = e.nativeEvent.layout.y; }}
            >
              <AppText variant="title">{t("home.freshListings")}</AppText>
              <AppText variant="caption">{total} {t("home.items")}</AppText>
            </View>
          </View>
        }
        ListEmptyComponent={
          pageLoading || !shown
            ? <Loader label="Loading listings…" />
            : undefined
        }
        ListFooterComponent={
          <Pagination page={page} totalPages={totalPages} onChange={goToPage} disabled={refreshing} />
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
  traderCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    marginTop: 16, padding: 14, borderRadius: 12, backgroundColor: colors.primary,
  },
  traderIcon: {
    width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
  },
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
  nearbyBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    height: 36, paddingHorizontal: 12, borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  titleWithIcon: { flexDirection: "row", alignItems: "center", gap: 8 },
  trendCard: {
    width: 170, borderRadius: radius.md, overflow: "hidden",
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    ...shadow.card,
  },
  trendImage: { width: "100%", height: 110, backgroundColor: colors.primaryTint },
  rankBadge: {
    position: "absolute", top: 8, left: 8,
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill,
    backgroundColor: colors.primaryDark,
  },
  rankText: { fontFamily: fonts.monoBold, fontSize: 11, color: colors.secondary },
  trendStats: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 8 },
  sellerCard: {
    width: 140, padding: 14, alignItems: "center",
    borderRadius: radius.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
    ...shadow.card,
  },
  sellerAvatar: { width: 60, height: 60, borderRadius: 30 },
  sellerInitial: { backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  sellerInitialText: { fontFamily: fonts.display, fontSize: 24, color: colors.primaryDark },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 6 },
  ratingText: { fontFamily: fonts.monoBold, fontSize: 12, color: colors.ink },
  hotChip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: colors.primaryDark, borderRadius: radius.pill,
    paddingHorizontal: 8, paddingVertical: 3,
  },
});
