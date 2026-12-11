// Searchable list of Surat areas — used by the location picker screen and the
// signup area modal. Calls onSelect with the "<Area>, Surat" label.

import React, { useMemo, useState } from "react";
import { FlatList, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { areaLabel, searchSuratAreas } from "@/src/lib/suratAreas";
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
  const results = useMemo(() => searchSuratAreas(q), [q]);
  const keyboardHeight = useKeyboardHeight();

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

      <AppText variant="caption" color={colors.muted} style={{ paddingHorizontal: 20, marginTop: 8 }}>
        Olo currently serves Surat only.
      </AppText>

      <FlatList
        data={results}
        keyExtractor={(a) => a.name}
        contentContainerStyle={{ padding: 16, paddingBottom: 16 + keyboardHeight, gap: 8 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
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
  row: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  rowActive: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
});
