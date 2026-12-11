// OpenStreetMap nearby view — Leaflet embedded via WebView (iOS/Android) or iframe (web).
// Pins are drawn from active listings that have lat/lng. Includes a city
// search (from our static Indian city list) that recenters the map.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, TextInput, TouchableOpacity, View, FlatList } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { WebView } from "react-native-webview";
import { listingsApi } from "@/src/lib/api";
import { useLocalize } from "@/src/lib/localize";
import type { Listing } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Header, ScreenContainer } from "@/src/components/ui";
import { colors, fonts, radius, shadow } from "@/src/theme/tokens";
import { INDIA_CENTER, searchIndianCities, type IndianCity } from "@/src/lib/indianCities";

function buildLeafletHtml(
  listings: Listing[], center: { lat: number; lng: number }, zoom: number, titleOf: (l: Listing) => string,
) {
  const withCoords = listings.filter((l) => l.lat != null && l.lng != null);
  // Titles and cities are typed by users and end up inside the map's HTML
  // (popup and pin), so they are escaped as text.
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const markers = withCoords.map((l) => ({
    id: l.id, lat: l.lat, lng: l.lng,
    title: esc(titleOf(l)),
    price: esc(`₹${l.price}`),
    city: esc(l.city ?? ""),
  }));
  // "<" is written as < so no value can close the <script> tag early.
  const markersJson = JSON.stringify(markers).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    body,html,#map{margin:0;padding:0;height:100%;width:100%;background:#FCFAF5;}
    .pin{background:#E4A227;color:#0E1930;padding:5px 10px;border-radius:14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-weight:800;font-size:12px;border:2px solid #FCFAF5;box-shadow:0 2px 6px rgba(0,0,0,.25);white-space:nowrap;}
    .leaflet-popup-content{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:13px;line-height:1.4;margin:8px 12px;}
    .leaflet-popup-content b{color:#182B4D;}
  </style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  const map = L.map('map', { zoomControl: true }).setView([${center.lat}, ${center.lng}], ${zoom});
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  }).addTo(map);
  const markers = ${markersJson};
  const group = L.featureGroup();
  markers.forEach(m => {
    const icon = L.divIcon({ html: '<div class="pin">'+m.price+'</div>', className:'', iconSize:[60,26], iconAnchor:[30,26] });
    const marker = L.marker([m.lat, m.lng], { icon }).bindPopup('<b>'+m.title+'</b><br/>'+m.city);
    marker.on('click', () => {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type:'pin', id: m.id }));
      } else {
        window.parent && window.parent.postMessage({ type:'pin', id: m.id }, '*');
      }
    });
    marker.addTo(map);
    group.addLayer(marker);
  });
  // Only auto-fit to markers when we weren't given an explicit city search
  // center (zoom === 5 is our "just showing everything" default). Once the
  // user searches a specific city, we want the map to actually stay on
  // that city, not immediately re-fit back out to every listing.
  if (markers.length > 0 && ${zoom} <= 5) {
    try { map.fitBounds(group.getBounds().pad(0.2)); } catch (e) {}
  }
</script>
</body>
</html>`;
}

export default function MapScreen() {
  const loc = useLocalize();
  const router = useRouter();
  const [listings, setListings] = useState<Listing[]>([]);
  const [mapCenter, setMapCenter] = useState(INDIA_CENTER);
  const [mapZoom, setMapZoom] = useState(5);
  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const webRef = useRef<React.ComponentRef<typeof WebView> | null>(null);

  useEffect(() => { listingsApi.list({ sort: "newest" }).then(setListings); }, []);

  const searchResults = useMemo(
    () => (searchQuery.trim() ? searchIndianCities(searchQuery).slice(0, 8) : []),
    [searchQuery],
  );

  const selectCity = (city: IndianCity) => {
    setMapCenter({ lat: city.lat, lng: city.lng });
    setMapZoom(11);
    setSearchQuery(city.name);
    setShowResults(false);
  };

  // Rebuilds the whole map (full WebView/iframe reload) whenever center/zoom
  // changes. Simpler and more reliable across both web (iframe) and native
  // (WebView) than trying to message an already-mounted map instance —
  // costs a brief reload flash, worth it for the reliability.
  const html = useMemo(
    () => buildLeafletHtml(listings, mapCenter, mapZoom, loc.listingTitle),
    [listings, mapCenter, mapZoom, loc],
  );

  const handlePin = useCallback((id: string) => {
    router.push(`/listing/${id}`);
  }, [router]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onMsg = (e: MessageEvent) => {
      const data = e.data;
      if (data && data.type === "pin" && data.id) handlePin(data.id);
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [handlePin]);

  return (
    <ScreenContainer edges={["top"]}>
      <Header title="Nearby" />

      {/* City search — recenters the map to one of our known Indian cities.
          NOTE: this is city-level search from a fixed list, not full
          address/pincode lookup (that needs the Google Geocoding API,
          which requires a billing-enabled Google Cloud account — a later
          upgrade). */}
      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color={colors.muted} />
          <TextInput
            testID="map-city-search"
            value={searchQuery}
            onChangeText={(v) => { setSearchQuery(v); setShowResults(true); }}
            onFocus={() => setShowResults(true)}
            placeholder="Search Indian city…"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => { setSearchQuery(""); setShowResults(false); }} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={colors.muted} />
            </TouchableOpacity>
          )}
        </View>
        {showResults && searchResults.length > 0 && (
          <View style={styles.searchDropdown}>
            <FlatList
              data={searchResults}
              keyExtractor={(c) => c.name}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity
                  testID={`map-city-result-${item.name}`}
                  onPress={() => selectCity(item)}
                  style={styles.searchResultRow}
                >
                  <AppText variant="bodyMed">{item.name}</AppText>
                  <AppText variant="caption" color={colors.muted}>{item.state}</AppText>
                </TouchableOpacity>
              )}
            />
          </View>
        )}
      </View>

      <View style={styles.mapWrap} testID="map-screen">
        {Platform.OS === "web" ? (
          <iframe
            title="oloo-osm"
            srcDoc={html}
            style={{ width: "100%", height: "100%", border: 0 }}
          />
        ) : (
          <WebView
            ref={(r) => { webRef.current = r; }}
            originWhitelist={["*"]}
            source={{ html }}
            style={{ flex: 1, backgroundColor: colors.background }}
            onMessage={(e) => {
              try {
                const data = JSON.parse(e.nativeEvent.data);
                if (data.type === "pin" && data.id) handlePin(data.id);
              } catch { /* ignore */ }
            }}
          />
        )}

        <View style={styles.legend}>
          <View style={styles.legendPin}>
            <AppText variant="caption" color={colors.primaryDark} style={{ fontWeight: "800" }}>₹</AppText>
          </View>
          <AppText variant="caption" color={colors.muted}>
            {listings.filter((l) => l.lat != null).length} nearby · Tap a pin
          </AppText>
        </View>

        <TouchableOpacity
          testID="map-close-list"
          onPress={() => router.push("/(tabs)/home")}
          style={styles.floatBtn}
        >
          <Ionicons name="list" size={18} color={colors.background} />
          <AppText variant="bodyMed" color={colors.background} style={{ fontWeight: "700" }}>List view</AppText>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  searchWrap: { paddingHorizontal: 16, paddingTop: 8, zIndex: 10 },
  searchBar: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: colors.surface, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 14, height: 42,
  },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.ink },
  searchDropdown: {
    marginTop: 4, maxHeight: 220,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
    ...shadow.card,
  },
  searchResultRow: {
    padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  mapWrap: { flex: 1, position: "relative" },
  legend: {
    position: "absolute", left: 12, top: 12,
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6,
    ...shadow.card,
  },
  legendPin: {
    width: 20, height: 20, borderRadius: 10, backgroundColor: colors.secondary,
    alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: colors.background,
  },
  floatBtn: {
    position: "absolute", bottom: 16, alignSelf: "center",
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: colors.primary, borderRadius: radius.pill,
    paddingHorizontal: 16, paddingVertical: 10,
    ...shadow.floating,
  },
});
