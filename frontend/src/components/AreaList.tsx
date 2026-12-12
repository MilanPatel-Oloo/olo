// Searchable list of Surat areas — used by the location picker screen and the
// signup area modal. Calls onSelect with the "<Area>, Surat" label.

import React, { useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import { areaLabel, nearestSuratArea, searchSuratAreas } from "@/src/lib/suratAreas";
import { AppText } from "./AppText";
import { colors, fonts, radius, space } from "@/src/theme/tokens";
import { useKeyboardHeight } from "@/src/hooks/useKeyboardHeight";

export function AreaList({
  selected, onSelect, busy, autoFocus,
}: {
  selected?: string;
  onSelect: (label: string) => void;
  busy?: string | null; // label currently being saved
  autoFocus?: boolean;
}) {
  const [q, setQ] = useState("");
  // Areas are listed only once the user types a search; until then the screen
  // shows just the "Use my current location" button.
  const results = useMemo(() => (q.trim() ? searchSuratAreas(q) : []), [q]);
  const keyboardHeight = useKeyboardHeight();
  const [locating, setLocating] = useState(false);

  // Reads the phone's GPS and picks the nearest Surat area; anyone outside
  // Surat gets an error instead.
  const useCurrentLocation = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Location permission needed", "Allow location access to use your current location.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const area = nearestSuratArea(pos.coords.latitude, pos.coords.longitude);
      if (!area) {
        Alert.alert("You are not in Surat", "Olo currently serves Surat only. Your current location is outside Surat.");
        return;
      }
      onSelect(areaLabel(area));
    } catch (e: any) {
      Alert.alert("Location not found", e?.message || "Could not get your location. Turn on GPS and try again.");
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          testID="area-search"
          value={q}
          onChangeText={setQ}
          placeholder="Search area, e.g. Adajan, Varachha…"
          placeholderTextColor={colors.muted}
          style={styles.input}
          autoFocus={autoFocus}
        />
        {q.length > 0 && (
          <TouchableOpacity onPress={() => setQ("")} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>

      <TouchableOpacity
        testID="area-current-location"
        onPress={useCurrentLocation}
        disabled={locating || busy != null}
        style={styles.currentRow}
      >
        {locating
          ? <ActivityIndicator size="small" color={colors.primary} />
          : <Ionicons name="locate" size={18} color={colors.primary} />}
        <AppText variant="bodyMed" color={colors.primary} style={{ flex: 1 }}>
          {locating ? "Finding your location…" : "Use my current location"}
        </AppText>
      </TouchableOpacity>

      <AppText variant="caption" color={colors.muted} style={{ paddingHorizontal: 20, marginTop: 8 }}>
        Olo currently serves Surat only.
      </AppText>

      <FlatList
        data={results}
        keyExtractor={(a) => a.name}
        contentContainerStyle={{ padding: 16, paddingBottom: 16 + keyboardHeight, gap: 8 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={q.trim() === "" ? undefined :
          <AppText variant="body" color={colors.muted} style={{ textAlign: "center", padding: 24 }}>
            No Surat area matches "{q}".
          </AppText>
        }
        renderItem={({ item }) => {
          const label = areaLabel(item);
          const active = selected === label;
          return (
            <TouchableOpacity
              testID={`area-${item.name}`}
              onPress={() => onSelect(label)}
              disabled={busy != null}
              style={[styles.row, active && styles.rowActive]}
            >
              <Ionicons name="location-outline" size={18} color={active ? colors.primary : colors.muted} />
              <View style={{ flex: 1 }}>
                <AppText variant="bodyMed">{item.name}</AppText>
                <AppText variant="caption" color={colors.muted}>{item.zone}</AppText>
              </View>
              {active && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
              {busy === label && <AppText variant="caption" color={colors.muted}>Saving…</AppText>}
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    marginHorizontal: 16, marginTop: 12,
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: colors.surface, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 16, height: 48,
  },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.ink },
  currentRow: {
    marginHorizontal: 16, marginTop: 10,
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: space.md, backgroundColor: colors.primaryTint,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary,
  },
  row: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  rowActive: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
});
