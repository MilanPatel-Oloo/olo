// Admin: manage categories (toggle active + rename subcategories via prompt).

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { adminApi, categoriesApi } from "@/src/lib/api";
import type { Category } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Header, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, radius, space } from "@/src/theme/tokens";

export default function AdminCategories() {
  const { show } = useToast();
  const [cats, setCats] = useState<Category[]>([]);

  const load = useCallback(async () => setCats(await categoriesApi.list()), []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (id: string) => {
    await adminApi.toggleCategoryActive(id);
    show("Category updated", "success");
    load();
  };

  return (
    <ScreenContainer>
      <Header title="Categories" />
      <FlatList
        data={cats}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        renderItem={({ item }) => {
          const active = (item as any).isActive !== false;
          return (
            <View style={styles.card}>
              <View style={styles.row}>
                <View style={[styles.icon, { backgroundColor: item.color }]}>
                  <Ionicons name={item.icon as any} size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMed">{item.name}</AppText>
                  <AppText variant="caption" color={colors.muted}>
                    {item.subcategories.length} subcategories · {item.filterFields.length} filter fields
                  </AppText>
                </View>
                <TouchableOpacity
                  testID={`admin-cat-toggle-${item.id}`}
                  onPress={() => toggle(item.id)}
                  style={[styles.toggle, { backgroundColor: active ? colors.accent + "22" : colors.dangerTint }]}
                >
                  <AppText variant="caption" color={active ? colors.accent : colors.danger} style={{ fontWeight: "700" }}>
                    {active ? "ACTIVE" : "HIDDEN"}
                  </AppText>
                </TouchableOpacity>
              </View>
              <View style={styles.subs}>
                {item.subcategories.map((s) => (
                  <View key={s.id} style={styles.subChip}>
                    <AppText variant="caption">{s.name}</AppText>
                  </View>
                ))}
              </View>
            </View>
          );
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  toggle: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  subs: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  subChip: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill,
    backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border,
  },
});
