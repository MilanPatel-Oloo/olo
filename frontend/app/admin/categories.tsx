// Admin: category list — create new categories, open one to edit its fields,
// and toggle active / hidden.

import React, { useCallback, useState } from "react";
import { FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { adminApi, categoriesApi } from "@/src/lib/api";
import type { Category } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { useToast } from "@/src/components/Toast";
import { colors, radius, space } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

export default function AdminCategories() {
  const router = useRouter();
  const { show } = useToast();
  const [cats, setCats] = useState<Category[]>([]);

  const load = useCallback(async () => setCats(await categoriesApi.list({ includeHidden: true })), []);
  const { reload, loadError, loading } = useLoad(load);
  // Reload on focus so changes made in the editor show up on return.
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const toggle = async (id: string) => {
    await adminApi.toggleCategoryActive(id);
    show("Category updated", "success");
    reload();
  };

  return (
    <ScreenContainer>
      <Header title="Categories" />
      {loadError && <LoadError onRetry={reload} />}
      <FlatList
        data={cats}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: 12, gap: 10 }}
        ListEmptyComponent={loading ? <Loader /> : undefined}
        ListHeaderComponent={
          <Button
            title="New category" icon="add" fullWidth
            onPress={() => router.push({ pathname: "/admin/category/[id]", params: { id: "new" } })}
            testID="admin-cat-new"
          />
        }
        renderItem={({ item }) => {
          const active = item.isActive !== false;
          return (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push({ pathname: "/admin/category/[id]", params: { id: item.id } })}
              style={styles.card}
              testID={`admin-cat-${item.id}`}
            >
              <View style={styles.row}>
                <View style={[styles.icon, { backgroundColor: item.color }]}>
                  <Ionicons name={item.icon as any} size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMed">{item.name}</AppText>
                  <AppText variant="caption" color={colors.muted}>
                    {item.subcategories.length} subcategories · {item.filterFields.length} fields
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
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </View>
              {item.filterFields.length > 0 && (
                <View style={styles.subs}>
                  {item.filterFields.map((f) => (
                    <View key={f.key} style={styles.subChip}>
                      <AppText variant="caption">{f.label}</AppText>
                    </View>
                  ))}
                </View>
              )}
            </TouchableOpacity>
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
