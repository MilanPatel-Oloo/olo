// Admin: manage home screen promo banners (add, toggle active, reorder, remove).

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Image, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { bannersApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import type { PromoBanner } from "@/src/lib/types";
import { AppText } from "@/src/components/AppText";
import { Button, ChipRow, Header, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

const LINK_TYPES = [
  { id: "listing", label: "Listing" },
  { id: "category", label: "Category" },
  { id: "external", label: "External URL" },
  { id: "none", label: "None" },
] as const;

export default function AdminBanners() {
  const { show } = useToast();
  const [banners, setBanners] = useState<PromoBanner[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  // New banner form state
  const [imageUrl, setImageUrl] = useState("");
  const [title, setTitle] = useState("");
  const [linkType, setLinkType] = useState<typeof LINK_TYPES[number]["id"]>("none");
  const [linkTarget, setLinkTarget] = useState("");
  const [order, setOrder] = useState("");

  const load = useCallback(async () => setBanners(await bannersApi.listAll()), []);
  useEffect(() => { load(); }, [load]);

  const resetForm = () => {
    setImageUrl(""); setTitle(""); setLinkType("none"); setLinkTarget(""); setOrder("");
  };

  const submit = async () => {
    if (!imageUrl.trim()) { show("Image URL is required", "error"); return; }
    setSaving(true);
    try {
      await bannersApi.create({
        imageUrl: imageUrl.trim(),
        title: title.trim() || undefined,
        linkType,
        linkTarget: linkType === "none" ? undefined : linkTarget.trim() || undefined,
        order: order.trim() ? Number(order) : banners.length + 1,
        isActive: true,
        createdBy: "admin-1", // TODO: replace with the currently logged-in admin's id once real admin auth context is wired here
      });
      show("Banner added", "success");
      resetForm();
      setShowForm(false);
      load();
    } catch (e: any) {
      show(e?.message || "Failed to add banner", "error");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (id: string) => {
    await bannersApi.toggleActive(id);
    show("Banner updated", "success");
    load();
  };

  const remove = async (id: string) => {
    await bannersApi.remove(id);
    show("Banner removed", "success");
    load();
  };

  return (
    <ScreenContainer>
      <Header title="Manage Banners" />

      <View style={{ padding: 16 }}>
        {!showForm ? (
          <Button title="Add Banner" icon="add" onPress={() => setShowForm(true)} testID="banner-add-open" />
        ) : (
          <View style={styles.form}>
            <AppText variant="title">New Banner</AppText>

            <Label text="Image URL" />
            <TextInput
              testID="banner-image-url"
              value={imageUrl}
              onChangeText={setImageUrl}
              placeholder="https://…"
              placeholderTextColor={colors.muted}
              style={styles.textInput}
              autoCapitalize="none"
            />

            <Label text="Title (optional)" />
            <TextInput
              testID="banner-title"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Explore Embroidery Machines"
              placeholderTextColor={colors.muted}
              style={styles.textInput}
            />

            <Label text="Tapping this banner opens…" />
            <ChipRow
              items={LINK_TYPES as unknown as { id: string; label: string }[]}
              selected={linkType}
              onSelect={(v) => setLinkType(v as typeof linkType)}
              paddingHorizontal={0}
              testIDPrefix="banner-linktype"
            />

            {linkType !== "none" && (
              <>
                <Label
                  text={
                    linkType === "listing" ? "Listing ID" :
                    linkType === "category" ? "Category ID" :
                    "Full URL (https://…)"
                  }
                />
                <TextInput
                  testID="banner-link-target"
                  value={linkTarget}
                  onChangeText={setLinkTarget}
                  placeholder={
                    linkType === "listing" ? "e.g. l15" :
                    linkType === "category" ? "e.g. embroidery-machine" :
                    "https://…"
                  }
                  placeholderTextColor={colors.muted}
                  style={styles.textInput}
                  autoCapitalize="none"
                />
              </>
            )}

            <Label text="Display order (lower shows first)" />
            <TextInput
              testID="banner-order"
              value={order}
              onChangeText={(v) => setOrder(v.replace(/[^0-9]/g, ""))}
              keyboardType="number-pad"
              placeholder={`${banners.length + 1}`}
              placeholderTextColor={colors.muted}
              style={styles.textInput}
            />

            <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
              <Button
                title="Cancel"
                variant="ghost"
                onPress={() => { resetForm(); setShowForm(false); }}
                style={{ flex: 1 }}
                testID="banner-cancel"
              />
              <Button
                title="Save Banner"
                variant="secondary"
                loading={saving}
                onPress={submit}
                style={{ flex: 1 }}
                testID="banner-save"
              />
            </View>
          </View>
        )}
      </View>

      <FlatList
        data={banners}
        keyExtractor={(b) => b.id}
        contentContainerStyle={{ padding: 12, paddingTop: 0, gap: 10 }}
        ListEmptyComponent={
          <AppText variant="body" color={colors.muted} style={{ padding: 16, textAlign: "center" }}>
            No banners yet. Add one above to start the home screen carousel.
          </AppText>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Image source={{ uri: item.imageUrl }} style={styles.thumb} />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyMed" numberOfLines={1}>{item.title || "(no title)"}</AppText>
              <AppText variant="caption" color={colors.muted}>
                Order {item.order} · {item.linkType === "none" ? "No link" : `${item.linkType}: ${item.linkTarget}`}
              </AppText>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                <TouchableOpacity
                  testID={`banner-toggle-${item.id}`}
                  onPress={() => toggle(item.id)}
                  style={[styles.toggle, { backgroundColor: item.isActive ? colors.accent + "22" : colors.dangerTint }]}
                >
                  <AppText variant="caption" color={item.isActive ? colors.accent : colors.danger} style={{ fontWeight: "700" }}>
                    {item.isActive ? "ACTIVE" : "HIDDEN"}
                  </AppText>
                </TouchableOpacity>
                <TouchableOpacity
                  testID={`banner-remove-${item.id}`}
                  onPress={() => remove(item.id)}
                  style={[styles.toggle, { backgroundColor: colors.dangerTint }]}
                >
                  <Ionicons name="trash-outline" size={14} color={colors.danger} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      />
    </ScreenContainer>
  );
}

function Label({ text }: { text: string }) {
  return <AppText variant="caption" style={{ marginTop: 14, marginBottom: 6 }}>{text}</AppText>;
}

const styles = StyleSheet.create({
  form: {
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  textInput: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 14, height: 48, fontFamily: fonts.body, fontSize: 15,
    color: colors.ink, backgroundColor: colors.surface,
  },
  card: {
    flexDirection: "row", gap: 12,
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  thumb: { width: 72, height: 48, borderRadius: radius.sm, backgroundColor: colors.primaryTint },
  toggle: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, flexDirection: "row", alignItems: "center", justifyContent: "center" },
});