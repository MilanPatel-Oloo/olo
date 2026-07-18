// OpenStreetMap nearby view — Leaflet embedded via WebView (iOS/Android) or iframe (web).
// Pins are drawn from active listings that have lat/lng.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { WebView } from "react-native-webview";
import { listingsApi } from "@/src/lib/api";
import type { Listing } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Header, ScreenContainer } from "@/src/components/ui";
import { colors, radius, shadow } from "@/src/theme/tokens";

function buildLeafletHtml(listings: Listing[]) {
  const withCoords = listings.filter((l) => l.lat != null && l.lng != null);
  const center = withCoords[0] ? [withCoords[0].lat, withCoords[0].lng] : [6.5244, 3.3792]; // Lagos default
  const markers = withCoords.map((l) => ({
    id: l.id, lat: l.lat, lng: l.lng,
    title: l.title.replace(/"/g, ""),
    price: `$${l.price}`,
    city: l.city.replace(/"/g, ""),
  }));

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
  const map = L.map('map', { zoomControl: true }).setView([${center[0]}, ${center[1]}], 5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  }).addTo(map);
  const markers = ${JSON.stringify(markers)};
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
  if (markers.length > 0) {
    try { map.fitBounds(group.getBounds().pad(0.2)); } catch (e) {}
  }
</script>
</body>
</html>`;
}

export default function MapScreen() {
  const router = useRouter();
  const [listings, setListings] = useState<Listing[]>([]);
  const webRef = useRef<WebView | null>(null);

  useEffect(() => { listingsApi.list({ sort: "newest" }).then(setListings); }, []);

  const html = useMemo(() => buildLeafletHtml(listings), [listings]);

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
            <AppText variant="caption" color={colors.primaryDark} style={{ fontWeight: "800" }}>$</AppText>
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
