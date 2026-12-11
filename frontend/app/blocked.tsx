// Blocked users list.

import React, { useCallback, useState } from "react";
import { FlatList, StyleSheet, View, Image } from "react-native";
import { useFocusEffect } from "expo-router";
import { blockedApi, profilesApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import type { Profile } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, EmptyState, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

export default function Blocked() {
  const { user } = useAuth();
  const { show } = useToast();
  const [rows, setRows] = useState<Profile[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    const list = await blockedApi.list(user.id);
    const profs = await Promise.all(list.map((b) => profilesApi.get(b.blockedId)));
    setRows(profs.filter(Boolean) as Profile[]);
  }, [user]);
  const { reload, loadError, loading } = useLoad(load);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const unblock = async (id: string) => {
    if (!user) return;
    await blockedApi.unblock(user.id, id);
    show("Unblocked", "success");
    reload();
  };

  return (
    <ScreenContainer>
      <Header title="Blocked users" />
      {loadError && <LoadError onRetry={reload} />}
      {loading ? (
        <Loader />
      ) : rows.length === 0 ? (
        <EmptyState icon="ban" title="No blocked users" message="Blocked users can't message you or see your listings." />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: 12, gap: 8 }}
          renderItem={({ item }) => (
            <View style={styles.row}>
              {item.photoUrl ? (
                <Image source={{ uri: item.photoUrl }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }]}>
                  <AppText style={{ fontFamily: fonts.display, color: colors.background }}>{item.name.slice(0, 1)}</AppText>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <AppText variant="bodyMed">{item.name}</AppText>
                <AppText variant="caption">{item.city}</AppText>
              </View>
              <Button size="sm" variant="outline" title="Unblock" onPress={() => unblock(item.id)} testID={`unblock-${item.id}`} />
            </View>
          )}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: 12,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
  },
  avatar: { width: 44, height: 44, borderRadius: 22 },
});
