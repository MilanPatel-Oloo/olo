// Admin: manage verification requests.

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Image, StyleSheet, View } from "react-native";
import { adminApi, profilesApi, verificationsApi } from "@/src/lib/api";
import type { Profile, Verification } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, EmptyState, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";

type Row = { v: Verification; user: Profile | null };

export default function AdminVerifications() {
  const { show } = useToast();
  const [rows, setRows] = useState<Row[]>([]);

  const load = useCallback(async () => {
    const list = await verificationsApi.list("pending");
    const enriched = await Promise.all(list.map(async (v) => ({ v, user: await profilesApi.get(v.userId) })));
    setRows(enriched);
  }, []);
  const { reload, loadError, loading } = useLoad(load);

  useEffect(() => { reload(); }, [reload]);

  const decide = async (id: string, status: "approved" | "rejected") => {
    const adminId = (await adminApi.current())?.id ?? "";
    await verificationsApi.setStatus(id, status, adminId);
    show(status === "approved" ? "User verified" : "Rejected", status === "approved" ? "success" : "info");
    reload();
  };

  return (
    <ScreenContainer>
      <Header title="Verifications" />
      {loadError && <LoadError onRetry={reload} />}
      {loading ? (
        <Loader />
      ) : rows.length === 0 ? (
        <EmptyState icon="shield-checkmark" title="No pending verifications" />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.v.id}
          contentContainerStyle={{ padding: 12, gap: 12 }}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.top}>
                <AppText variant="subtitle">{item.user?.name ?? "Unknown"}</AppText>
                <AppText variant="caption" style={{ fontFamily: fonts.mono }}>
                  {new Date(item.v.submittedAt).toLocaleDateString()}
                </AppText>
              </View>
              <AppText variant="caption" color={colors.muted} style={{ marginTop: 2 }}>
                {item.user?.phone} • {item.user?.city}
              </AppText>
              <View style={styles.photoRow}>
                <View style={styles.photoCol}>
                  <AppText variant="caption" style={{ marginBottom: 4 }}>Government ID</AppText>
                  <Image source={{ uri: item.v.idPhotoUrl }} style={styles.photo} />
                </View>
                <View style={styles.photoCol}>
                  <AppText variant="caption" style={{ marginBottom: 4 }}>Selfie</AppText>
                  <Image source={{ uri: item.v.selfieUrl }} style={styles.photo} />
                </View>
              </View>
              <View style={styles.actions}>
                <Button size="sm" variant="outline" title="Reject" icon="close"
                  onPress={() => decide(item.v.id, "rejected")} testID={`verify-reject-${item.v.id}`} />
                <Button size="sm" variant="secondary" title="Approve" icon="checkmark"
                  onPress={() => decide(item.v.id, "approved")} testID={`verify-approve-${item.v.id}`} />
              </View>
            </View>
          )}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  photoRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  photoCol: { flex: 1 },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.sm, backgroundColor: colors.primaryTint },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 12 },
});
