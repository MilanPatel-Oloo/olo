// Location picker — searchable Indian city list. Tapping a city saves it to
// the user's profile and returns to whichever screen opened this (typically
// Home's "Deliver to" chevron).

import React, { useMemo, useState } from "react";
import { FlatList, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { profilesApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { searchIndianCities } from "@/src/lib/indianCities";
import { AppText } from "@/src/components/AppText";
import { Header, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

export default function LocationPicker() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const { show } = useToast();
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  const results = useMemo(() => searchIndianCities(q), [q]);

  const selectCity = async (cityName: string) => {
    if (!user) { router.back(); return; }
    setSaving(cityName);
    try {
      await profilesApi.update(user.id, { city: cityName });
      // Refresh the in-memory auth user so Home's "Deliver to" label updates
      // immediately without needing a full app restart. If useAuth doesn't
      // expose a refreshUser() function, this line needs adjusting to
      // whatever your AuthProvider actually calls its refresh method —
      // check src/lib/authContext.tsx if this throws.
      await refresh();
      show(`Location set to ${cityName}`, "success");
      router.back();
    } catch (e: any) {
      show(e?.message || "Failed to update location", "error");
    } finally {
      setSaving(null);
    }
  };

  return (
    <ScreenContainer>
      <Header title="Choose your city" />
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          testID="location-search"
          value={q}
          onChangeText={setQ}
          placeholder="Search city or state…"
          placeholderTextColor={colors.muted}
          style={styles.input}
          autoFocus
        />
        {q.length > 0 && (
          <TouchableOpacity onPress={() => setQ("")} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>

      <AppText variant="caption" color={colors.muted} style={{ paddingHorizontal: 20, marginTop: 8 }}>
        Currently showing Indian cities only.
      </AppText>

      <FlatList
        data={results}
        keyExtractor={(c) => c.name}
        contentContainerStyle={{ padding: 16, gap: 8 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <AppText variant="body" color={colors.muted} style={{ textAlign: "center", padding: 24 }}>
            No cities match "{q}".
          </AppText>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            testID={`location-city-${item.name}`}
            onPress={() => selectCity(item.name)}
            disabled={saving != null}
            style={[styles.row, user?.city === item.name && styles.rowActive]}
          >
            <View style={{ flex: 1 }}>
              <AppText variant="bodyMed">{item.name}</AppText>
              <AppText variant="caption" color={colors.muted}>{item.state}</AppText>
            </View>
            {user?.city === item.name && (
              <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
            )}
            {saving === item.name && (
              <AppText variant="caption" color={colors.muted}>Saving…</AppText>
            )}
          </TouchableOpacity>
        )}
      />
    </ScreenContainer>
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
