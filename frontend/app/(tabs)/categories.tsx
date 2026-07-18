// All-categories grid (3-column).

import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { categoriesApi } from "@/src/lib/api";
import type { Category } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { colors, fonts, radius, shadow } from "@/src/theme/tokens";

export default function Categories() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [cats, setCats] = useState<Category[]>([]);

  useEffect(() => { categoriesApi.list().then(setCats); }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <AppText style={styles.title}>Browse categories</AppText>
        <AppText variant="body" color={colors.background} style={{ opacity: 0.75, marginTop: 4 }}>
          Everything, sorted for you
        </AppText>
      </View>

      <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
        {cats.map((c) => (
          <TouchableOpacity
            key={c.id}
            testID={`category-tile-${c.id}`}
            onPress={() => router.push(`/category/${c.id}`)}
            activeOpacity={0.85}
            style={styles.tile}
          >
            <View style={[styles.iconWrap, { backgroundColor: c.color }]}>
              <Ionicons name={c.icon as any} size={26} color={colors.primary} />
            </View>
            <AppText variant="bodyMed" style={{ marginTop: 10, textAlign: "center" }} numberOfLines={2}>
              {c.name}
            </AppText>
            <AppText variant="caption" style={{ textAlign: "center" }}>
              {c.subcategories.length} sub
            </AppText>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20, paddingBottom: 20,
    borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
  },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.background, letterSpacing: -0.5 },
  grid: {
    padding: 16, flexDirection: "row", flexWrap: "wrap", gap: 12,
  },
  tile: {
    width: "31%",
    aspectRatio: 0.95,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border,
    alignItems: "center", justifyContent: "center",
    padding: 10,
    ...shadow.card,
  },
  iconWrap: {
    width: 56, height: 56, borderRadius: 14,
    alignItems: "center", justifyContent: "center",
  },
});
