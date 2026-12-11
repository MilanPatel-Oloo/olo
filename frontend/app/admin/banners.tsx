// Admin: manage home screen promo banners (add, toggle active, reorder, remove).

import React, { useCallback, useEffect, useState } from "react";
import { FlatList, Image, StyleSheet, TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { bannersApi } from "@/src/lib/api";
import { compressPhoto, PHOTO_PRESETS } from "@/src/lib/imageCompress";
import type { PromoBanner, Translations } from "@/src/lib/types";
import { cleanTranslations } from "@/src/lib/localize";
import { TranslationInputs } from "@/src/components/TranslationInputs";
import { AppText } from "@/src/components/AppText";
import { Button, ChipRow, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";
import { useLoad } from "@/src/hooks/useLoad";
import { KeyboardAwareScrollView, KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";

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
  const [picking, setPicking] = useState(false);

  // New banner form state
  const [imageUrl, setImageUrl] = useState("");
  const [title, setTitle] = useState("");
  const [titleI18n, setTitleI18n] = useState<Translations>({});
  const [linkType, setLinkType] = useState<typeof LINK_TYPES[number]["id"]>("none");
  const [linkTarget, setLinkTarget] = useState("");
  const [order, setOrder] = useState("");

  const load = useCallback(async () => setBanners(await bannersApi.listAll()), []);
  const { reload, loadError, loading } = useLoad(load);
  useEffect(() => { reload(); }, [reload]);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"] as any,
      allowsEditing: true,
      aspect: [16, 7], // same shape as the home carousel slide
      quality: 1, // compressPhoto does the (single) compression
    });
    if (res.canceled || !res.assets?.[0]) return;
    setPicking(true);
    try {
      setImageUrl(await compressPhoto(res.assets[0], PHOTO_PRESETS.banner));
    } catch (e: any) {
      show(e?.message || "Could not read that photo. Please choose another.", "error");
    } finally {
      setPicking(false);
    }
  };

  const resetForm = () => {
    setImageUrl(""); setTitle(""); setTitleI18n({}); setLinkType("none"); setLinkTarget(""); setOrder("");
  };

  const submit = async () => {
    if (!imageUrl.trim()) { show("Choose a photo or paste an image URL", "error"); return; }
    setSaving(true);
    try {
      await bannersApi.create({
        imageUrl: imageUrl.trim(),
        title: title.trim() || undefined,
        titleI18n: title.trim() ? cleanTranslations(titleI18n) : undefined,
        linkType,
        linkTarget: linkType === "none" ? undefined : linkTarget.trim() || undefined,
        order: order.trim() ? Number(order) : banners.length + 1,
        isActive: true,
      });
      show("Banner added", "success");
      resetForm();
      setShowForm(false);
      reload();
    } catch (e: any) {
      show(e?.message || "Failed to add banner", "error");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (id: string) => {
    await bannersApi.toggleActive(id);
    show("Banner updated", "success");
    reload();
  };

  const remove = async (id: string) => {
    await bannersApi.remove(id);
    show("Banner removed", "success");
    reload();
  };

  return (
    <ScreenContainer>
      <Header title="Manage Banners" />

      {/* While adding a banner the form takes the whole screen, so every field can be scrolled to. */}
      <KeyboardAwareScrollView
        style={showForm ? { flex: 1 } : { flexGrow: 0 }}
        contentContainerStyle={{ padding: 16 }}
        scrollEnabled={showForm}
      >
        {!showForm ? (
          <Button title="Add Banner" icon="add" onPress={() => setShowForm(true)} testID="banner-add-open" />
        ) : (
          <View style={styles.form}>
            <AppText variant="title">New Banner</AppText>

            <Label text="Banner image (wide, about 16:7)" />
            {!!imageUrl && (
              <Image source={{ uri: imageUrl }} style={styles.preview} testID="banner-image-preview" />
            )}
            <Button
              title={picking ? "Preparing photo…" : imageUrl ? "Change photo" : "Choose from gallery"}
              icon="image-outline"
              variant="outline"
              loading={picking}
              onPress={pickImage}
              testID="banner-pick-image"
            />

            <Label text="…or paste an image URL" />
            <KeyboardAwareTextInput
              testID="banner-image-url"
              value={imageUrl.startsWith("data:") ? "" : imageUrl}
              onChangeText={setImageUrl}
              placeholder={imageUrl.startsWith("data:") ? "Using the photo picked above" : "https://…"}
              placeholderTextColor={colors.muted}
              style={styles.textInput}
              autoCapitalize="none"
            />

            <Label text="Title (optional)" />
            <KeyboardAwareTextInput
              testID="banner-title"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Explore Embroidery Machines"
              placeholderTextColor={colors.muted}
              style={styles.textInput}
            />
            <TranslationInputs value={titleI18n} onChange={setTitleI18n} testID="banner-title" />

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
                <KeyboardAwareTextInput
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
            <KeyboardAwareTextInput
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
      </KeyboardAwareScrollView>

      {loadError && <LoadError onRetry={reload} />}
      {!showForm && <FlatList
        data={banners}
        keyExtractor={(b) => b.id}
        contentContainerStyle={{ padding: 12, paddingTop: 0, gap: 10 }}
        ListEmptyComponent={loading ? <Loader /> : (
          <AppText variant="body" color={colors.muted} style={{ padding: 16, textAlign: "center" }}>
            No banners yet. Add one above to start the home screen carousel.
          </AppText>
        )}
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
      />}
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
  preview: {
    width: "100%", aspectRatio: 16 / 7, borderRadius: radius.md,
    backgroundColor: colors.primaryTint, marginBottom: 10,
  },
  thumb: { width: 72, height: 48, borderRadius: radius.sm, backgroundColor: colors.primaryTint },
  toggle: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, flexDirection: "row", alignItems: "center", justifyContent: "center" },
});