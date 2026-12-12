// Post ad multi-step wizard: category → photos → details → price → location → review → publish.

import React, { useEffect, useState } from "react";
import {
  Alert, Image, Platform, StyleSheet, TouchableOpacity, View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { compressPhoto, PHOTO_PRESETS } from "@/src/lib/imageCompress";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { categoriesApi, listingsApi } from "@/src/lib/api";
import { useLocalize } from "@/src/lib/localize";
import { useAuth } from "@/src/lib/authContext";
import type { Category, FilterField, Listing } from "@/src/lib/types";
import { BOOLEAN_OPTIONS, fieldLabel, formatFieldValue, missingRequiredFields } from "@/src/lib/categoryFields";
import { AppText } from "@/src/components/AppText";
import { Button, ChipRow, Header, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { KeyboardAwareScrollView, KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";
import { PriceTag } from "@/src/components/PriceTag";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius } from "@/src/theme/tokens";

const STEPS = ["Category", "Photos", "Details", "Price", "Location", "Review"] as const;

// Stable sort that moves "other" / "Other …" entries to the end, keeping
// the admin-set order for everything else.
const isOther = (x: { id: string; name: string }) => /^other\b/i.test(x.id) || /^other\b/i.test(x.name.trim());
function otherLast<T extends { id: string; name: string }>(items: T[]): T[] {
  return [...items.filter((x) => !isOther(x)), ...items.filter(isOther)];
}
const CUSTOM_CHIP_ID = "__custom__";
const MAX_PHOTOS = 8;
// Fields that need a "Width x Height" two-box custom input instead of a
// single free-text box. Keyed by filterField.key. Currently only Beam Size,
// but any future field with the same shape can just be added here.
const WIDTH_HEIGHT_CUSTOM_FIELDS = new Set(["beamSize"]);

const MIN_TITLE_LENGTH = 4;
const MIN_DESCRIPTION_LENGTH = 10;

export default function PostNew() {
  const loc = useLocalize();
  const router = useRouter();
  const { user } = useAuth();
  const { show } = useToast();

  const [step, setStep] = useState(0);
  const [cats, setCats] = useState<Category[]>([]);
  const [catId, setCatId] = useState<string>("");
  const [subId, setSubId] = useState<string>("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [condition, setCondition] = useState<"new" | "used">("used");
  const [price, setPrice] = useState("");
  const [city, setCity] = useState(user?.city ?? "");
  const [publishing, setPublishing] = useState(false);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  // Tracks which dropdown fields currently have "Custom" selected, so the
  // free-text box stays visible even while its value is still empty (a plain
  // value-based check couldn't distinguish "custom, not yet typed" from
  // "no dropdown option chosen yet").
  const [customMode, setCustomMode] = useState<Record<string, boolean>>({});
  // Separate width/height text state for width-x-height custom fields (e.g.
  // Beam Size), keyed by field key. Combined into "WIDTHxHEIGHT" and written
  // into customFields on every keystroke.
  const [customDims, setCustomDims] = useState<Record<string, { width: string; height: string }>>({});

  // "Other Machine" (and any "Other…" subcategory) goes to the end of the
  // picker so the specific machine types come first. Matched by id or the
  // English name, since admins can create categories with their own ids.
  useEffect(() => {
    categoriesApi.list().then((list) => setCats(
      otherLast(list).map((c) => ({ ...c, subcategories: otherLast(c.subcategories) })),
    ));
  }, []);

  // Reset custom fields whenever the selected category changes, so stale
  // values from a previously-selected category (e.g. Embroidery Machine's
  // "Head") don't leak into a differently-shaped category (e.g. Property).
  useEffect(() => { setCustomFields({}); setCustomMode({}); setCustomDims({}); }, [catId]);

  const currentCat = cats.find((c) => c.id === catId);

  const setCustomField = (key: string, value: string) => {
    setCustomFields((f) => ({ ...f, [key]: value }));
  };

  const selectDropdownOption = (field: FilterField, optionId: string) => {
    if (optionId === CUSTOM_CHIP_ID) {
      setCustomMode((m) => ({ ...m, [field.key]: true }));
      if (WIDTH_HEIGHT_CUSTOM_FIELDS.has(field.key)) {
        setCustomDims((d) => ({ ...d, [field.key]: { width: "", height: "" } }));
      }
      setCustomField(field.key, "");
    } else {
      setCustomMode((m) => ({ ...m, [field.key]: false }));
      setCustomField(field.key, optionId);
    }
  };

  const setCustomDimPart = (key: string, part: "width" | "height", value: string) => {
    setCustomDims((d) => {
      const current = d[key] ?? { width: "", height: "" };
      const next = { ...current, [part]: value };
      setCustomField(key, next.width && next.height ? `${next.width}x${next.height}` : (next.width || next.height));
      return { ...d, [key]: next };
    });
  };

  // What's still stopping the seller from continuing this step, null when nothing is.
  const stepIssue = (): string | null => {
    switch (step) {
      case 0:
        if (!currentCat) return "Choose a category to continue";
        if (currentCat.subcategories.length > 0 && !subId) return "Choose a subcategory to continue";
        return null;
      case 1:
        if (addingPhotos) return "Adding your photos…";
        return photos.length === 0 ? "Add at least 1 photo to continue" : null;
      case 2: {
        if (title.trim().length < MIN_TITLE_LENGTH) return `Title needs at least ${MIN_TITLE_LENGTH} characters`;
        if (description.trim().length < MIN_DESCRIPTION_LENGTH) return `Description needs at least ${MIN_DESCRIPTION_LENGTH} characters`;
        const missing = missingRequiredFields(currentCat?.filterFields ?? [], customFields).map((f) => loc.field(f));
        if (missing.length === 0) return null;
        const more = missing.length > 3 ? ` +${missing.length - 3} more` : "";
        return `Still required: ${missing.slice(0, 3).join(", ")}${more}`;
      }
      case 3: return price ? null : "Enter a price to continue";
      case 4: return city.trim() ? null : "Enter your city to continue";
      default: return null;
    }
  };
  const issue = stepIssue();

  // Asks whether to take a live photo with the camera or choose from the gallery.
  const pickPhotos = () => {
    if (photos.length >= MAX_PHOTOS) { show(`Max ${MAX_PHOTOS} photos`, "error"); return; }
    Alert.alert("Add photos", "Take a new photo or choose from your gallery.", [
      { text: "Take photo", onPress: () => addPhotos("camera") },
      { text: "Choose from gallery", onPress: () => addPhotos("gallery") },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const addPhotos = async (source: "camera" | "gallery") => {
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) { show(`Max ${MAX_PHOTOS} photos`, "error"); return; }
    let res: ImagePicker.ImagePickerResult;
    if (source === "camera") {
      const { granted } = await ImagePicker.requestCameraPermissionsAsync();
      if (!granted) { show("Allow camera access to take a photo", "error"); return; }
      res = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"] as any,
        quality: 1, // compressPhoto does the (single) compression
      });
    } else {
      // No permission needed: Android's system photo picker (and the document
      // picker on Android 10) hands over only the chosen photos.
      res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"] as any,
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        orderedSelection: true,
        quality: 1, // compressPhoto does the (single) compression
      });
    }
    if (res.canceled) return;

    // Older Android pickers ignore selectionLimit, so the extras are dropped here.
    const assets = res.assets.slice(0, remaining);
    const skipped = res.assets.length - assets.length;
    const added: string[] = [];
    let failed = 0;
    setAddingPhotos(true);
    // One at a time: each photo is decoded at full size while it's compressed.
    for (const asset of assets) {
      try {
        added.push(await compressPhoto(asset, PHOTO_PRESETS.listing));
      } catch {
        failed += 1;
      }
    }
    setPhotos((p) => [...p, ...added].slice(0, MAX_PHOTOS));
    setAddingPhotos(false);

    if (failed > 0) show(`Could not read ${failed} of those photos. Please choose others.`, "error");
    else if (skipped > 0) show(`Only the first ${remaining} were added (max ${MAX_PHOTOS} photos)`, "error");
  };

  const publish = async () => {
    if (!user) return;
    setPublishing(true);
    try {
      const l: Omit<Listing, "id" | "viewCount" | "favoriteCount" | "chatCount" | "createdAt" | "expiresAt"> = {
        sellerId: user.id, categoryId: catId, subcategoryId: subId,
        title: title.trim(), description: description.trim(),
        price: Number(price), currency: "INR", condition,
        photos, city: city.trim(),
        status: "active", customFields,
        isFeatured: false,
      } as any;
      const created = await listingsApi.create(l as any);
      show("Your ad is live!", "success");
      router.replace(`/listing/${created.id}`);
    } catch (e: any) {
      show(e?.message || "Failed to publish", "error");
    } finally { setPublishing(false); }
  };

  return (
    <ScreenContainer>
      <Header title="Post an ad" />
      {/* Step tracker */}
      <View style={styles.tracker}>
        {STEPS.map((s, i) => (
          <View key={s} style={styles.trackerCell}>
            <View style={[styles.trackerDot, { backgroundColor: i <= step ? colors.secondary : colors.border }]}>
              {i < step ? <Ionicons name="checkmark" size={12} color={colors.primaryDark} /> : (
                <AppText style={{ fontFamily: fonts.display, fontSize: 12, color: i <= step ? colors.primaryDark : colors.muted }}>
                  {i + 1}
                </AppText>
              )}
            </View>
            <AppText variant="caption" numberOfLines={1}>{s}</AppText>
          </View>
        ))}
      </View>

      <KeyboardAwareScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        footer={
          <View style={styles.footer}>
            {issue && (
              <View style={styles.issueRow} testID="post-step-issue">
                <Ionicons name="information-circle-outline" size={16} color={colors.danger} />
                <AppText variant="caption" color={colors.danger} style={{ flex: 1 }}>{issue}</AppText>
              </View>
            )}
            <View style={styles.footerButtons}>
              {step > 0 && (
                <Button title="Back" variant="ghost" onPress={() => setStep((s) => s - 1)} testID="post-back" />
              )}
              <View style={{ flex: 1 }} />
              {step < STEPS.length - 1 ? (
                <Button
                  title="Continue"
                  onPress={() => setStep((s) => s + 1)}
                  disabled={issue != null}
                  testID="post-next"
                />
              ) : (
                <Button
                  title="Publish"
                  variant="secondary"
                  loading={publishing}
                  onPress={publish}
                  icon="rocket"
                  testID="post-publish"
                />
              )}
            </View>
          </View>
        }
      >
          {step === 0 && (
            <View>
              <AppText variant="title">Pick a category</AppText>
              <View style={styles.catGrid}>
                {cats.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    testID={`pick-cat-${c.id}`}
                    onPress={() => { setCatId(c.id); setSubId(""); }}
                    style={[styles.catCell, catId === c.id && { borderColor: colors.primary, backgroundColor: colors.primaryTint }]}
                  >
                    <Ionicons name={c.icon as any} size={22} color={colors.primary} />
                    <AppText variant="bodyMed" numberOfLines={2} style={{ flex: 1 }}>{loc.category(c)}</AppText>
                  </TouchableOpacity>
                ))}
              </View>
              {currentCat && currentCat.subcategories.length > 0 && (
                <>
                  <AppText variant="title" style={{ marginTop: 20 }}>Subcategory</AppText>
                  <ChipRow
                    items={currentCat.subcategories.map((s) => ({ id: s.id, label: loc.subcategory(s) }))}
                    selected={subId}
                    onSelect={setSubId}
                    paddingHorizontal={0}
                    testIDPrefix="pick-sub"
                  />
                </>
              )}
            </View>
          )}

          {step === 1 && (
            <View>
              <AppText variant="title">Add photos (1-{MAX_PHOTOS})</AppText>
              <AppText variant="body" color={colors.muted} style={{ marginTop: 6 }}>
                Clear, well-lit photos sell faster. You can select several at once.
              </AppText>
              {Platform.OS === "web" && (
                <TouchableOpacity
                  testID="add-sample-photo"
                  onPress={() =>
                    setPhotos((p) => [
                      ...p,
                      "https://images.pexels.com/photos/30094119/pexels-photo-30094119.jpeg",
                    ])
                  }
                  style={{
                    marginTop: 12, padding: 10, borderRadius: radius.sm,
                    backgroundColor: colors.primaryTint, alignSelf: "flex-start",
                  }}
                >
                  <AppText variant="caption" color={colors.primary}>
                    Web preview: tap to add a sample photo
                  </AppText>
                </TouchableOpacity>
              )}
              <View style={styles.photoGrid}>
                {photos.map((uri, i) => (
                  <View key={i} style={styles.photoCell}>
                    <Image source={{ uri }} style={{ width: "100%", height: "100%" }} />
                    <TouchableOpacity
                      testID={`remove-photo-${i}`}
                      onPress={() => setPhotos((p) => p.filter((_, idx) => idx !== i))}
                      style={styles.photoRemove}
                    >
                      <Ionicons name="close" size={14} color={colors.background} />
                    </TouchableOpacity>
                  </View>
                ))}
                {photos.length < MAX_PHOTOS && (
                  <TouchableOpacity
                    onPress={pickPhotos}
                    disabled={addingPhotos}
                    style={[styles.photoCell, styles.photoAdd]}
                    testID="add-photo"
                  >
                    {addingPhotos
                      ? <Loader compact size="small" />
                      : <Ionicons name="camera" size={22} color={colors.primary} />}
                    <AppText variant="caption">{addingPhotos ? "Adding…" : "Add"}</AppText>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}

          {step === 2 && (
            <View>
              <AppText variant="title">Details</AppText>
              <Label text="Title" />
              <KeyboardAwareTextInput testID="post-title" value={title} onChangeText={setTitle} placeholder="e.g. Multi-Head Embroidery Machine" placeholderTextColor={colors.muted} style={styles.textInput} />
              <MinLengthHint length={title.trim().length} min={MIN_TITLE_LENGTH} />
              <Label text="Condition" />
              <ChipRow
                items={[{ id: "new", label: "Brand new" }, { id: "used", label: "Used" }]}
                selected={condition}
                onSelect={(v) => setCondition(v as any)}
                paddingHorizontal={0}
                testIDPrefix="cond"
              />

              {/* Category-specific spec fields (e.g. Embroidery Machine's
                  Head, Area, Needle, etc.) — rendered dynamically from
                  currentCat.filterFields so each category shows only its
                  own relevant fields. Dropdown fields render as chips (plus
                  a "Custom" chip when allowCustom is set); text/number
                  fields render as a plain input, same as before. Fields
                  listed in WIDTH_HEIGHT_CUSTOM_FIELDS (e.g. Beam Size) get
                  two side-by-side boxes instead of one when Custom is picked. */}
              {currentCat && currentCat.filterFields.length > 0 && (
                <View style={{ marginTop: 24 }}>
                  <AppText variant="title">{loc.category(currentCat)} details</AppText>
                  <AppText variant="caption" color={colors.muted} style={{ marginTop: 4, marginBottom: 4 }}>
                    These extra details help buyers compare listings in this category.
                    {currentCat.filterFields.some((f) => f.required) ? " Fields marked * are required." : ""}
                  </AppText>
                  {currentCat.filterFields.map((field) => {
                    if (field.type === "boolean") {
                      return (
                        <View key={field.key}>
                          <Label text={fieldLabel(field)} />
                          <ChipRow
                            items={BOOLEAN_OPTIONS.map((o) => ({ id: o, label: o }))}
                            selected={customFields[field.key] ?? ""}
                            onSelect={(v) => setCustomField(field.key, v)}
                            paddingHorizontal={0}
                            testIDPrefix={`post-custom-${field.key}`}
                          />
                        </View>
                      );
                    }
                    if (field.type === "dropdown") {
                      const inCustomMode = !!customMode[field.key];
                      const isWidthHeight = WIDTH_HEIGHT_CUSTOM_FIELDS.has(field.key);
                      const chipItems = [
                        ...(field.options ?? []).map((o) => ({ id: o, label: loc.option(field, o) })),
                        ...(field.allowCustom ? [{ id: CUSTOM_CHIP_ID, label: "Custom" }] : []),
                      ];
                      const selectedChip = inCustomMode
                        ? CUSTOM_CHIP_ID
                        : (field.options ?? []).includes(customFields[field.key] ?? "")
                          ? customFields[field.key]
                          : "";
                      const dims = customDims[field.key] ?? { width: "", height: "" };
                      return (
                        <View key={field.key}>
                          <Label text={fieldLabel(field)} />
                          <ChipRow
                            items={chipItems}
                            selected={selectedChip}
                            onSelect={(v) => selectDropdownOption(field, v)}
                            paddingHorizontal={0}
                            testIDPrefix={`post-custom-${field.key}`}
                          />
                          {inCustomMode && isWidthHeight && (
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
                              <KeyboardAwareTextInput
                                testID={`post-custom-${field.key}-width`}
                                value={dims.width}
                                onChangeText={(v) => setCustomDimPart(field.key, "width", v.replace(/[^0-9]/g, ""))}
                                keyboardType="number-pad"
                                placeholder="Width"
                                placeholderTextColor={colors.muted}
                                style={[styles.textInput, { flex: 1 }]}
                              />
                              <AppText variant="bodyMed" color={colors.muted}>x</AppText>
                              <KeyboardAwareTextInput
                                testID={`post-custom-${field.key}-height`}
                                value={dims.height}
                                onChangeText={(v) => setCustomDimPart(field.key, "height", v.replace(/[^0-9]/g, ""))}
                                keyboardType="number-pad"
                                placeholder="Height"
                                placeholderTextColor={colors.muted}
                                style={[styles.textInput, { flex: 1 }]}
                              />
                            </View>
                          )}
                          {inCustomMode && !isWidthHeight && (
                            <KeyboardAwareTextInput
                              testID={`post-custom-${field.key}-input`}
                              value={customFields[field.key] ?? ""}
                              onChangeText={(v) => setCustomField(field.key, v)}
                              placeholder={`Enter custom ${loc.field(field).toLowerCase()}`}
                              placeholderTextColor={colors.muted}
                              style={[styles.textInput, { marginTop: 8 }]}
                            />
                          )}
                        </View>
                      );
                    }
                    return (
                      <View key={field.key}>
                        <Label text={fieldLabel(field)} />
                        <KeyboardAwareTextInput
                          testID={`post-custom-${field.key}`}
                          value={customFields[field.key] ?? ""}
                          onChangeText={(v) => setCustomField(field.key, field.type === "number" ? v.replace(/[^0-9.]/g, "") : v)}
                          placeholder={field.unit ? `${loc.field(field)} in ${field.unit}` : loc.field(field)}
                          placeholderTextColor={colors.muted}
                          keyboardType={field.type === "number" ? "number-pad" : "default"}
                          style={styles.textInput}
                        />
                      </View>
                    );
                  })}
                </View>
              )}

              {/* Description comes last on this step, after the category details. */}
              <Label text="Description" />
              <KeyboardAwareTextInput
                testID="post-description"
                value={description} onChangeText={setDescription}
                placeholder="Describe your item — condition, features, why you're selling…"
                placeholderTextColor={colors.muted}
                multiline
                style={[styles.textInput, { height: 120, textAlignVertical: "top", paddingTop: 12 }]}
              />
              <MinLengthHint length={description.trim().length} min={MIN_DESCRIPTION_LENGTH} />
            </View>
          )}

          {step === 3 && (
            <View>
              <AppText variant="title">Set your price</AppText>
              <Label text="Price (₹)" />
              <KeyboardAwareTextInput
                testID="post-price"
                value={price}
                onChangeText={(v) => setPrice(v.replace(/[^0-9]/g, ""))}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={colors.muted}
                style={[styles.textInput, { fontFamily: fonts.mono, fontSize: 24 }]}
              />
              {price && (
                <View style={{ alignSelf: "flex-start", marginTop: 20 }}>
                  <PriceTag price={Number(price)} size="lg" />
                </View>
              )}
              <AppText variant="caption" color={colors.muted} style={{ marginTop: 16 }}>
                Tip: Competitive prices sell 3x faster in your city.
              </AppText>
            </View>
          )}

          {step === 4 && (
            <View>
              <AppText variant="title">Location</AppText>
              <Label text="City" />
              <KeyboardAwareTextInput testID="post-city" value={city} onChangeText={setCity} placeholder="Lagos" placeholderTextColor={colors.muted} style={styles.textInput} />
              <AppText variant="caption" color={colors.muted} style={{ marginTop: 8 }}>
                Buyers see this on the listing. Full pin location isn't shared publicly.
              </AppText>
            </View>
          )}

          {step === 5 && (
            <View>
              <AppText variant="title">Review & publish</AppText>
              {photos[0] && <Image source={{ uri: photos[0] }} style={{ width: "100%", aspectRatio: 1.3, borderRadius: radius.md, marginTop: 12 }} />}
              <AppText variant="displaySmall" style={{ marginTop: 12 }}>{title}</AppText>
              <View style={{ alignSelf: "flex-start", marginTop: 8 }}>
                <PriceTag price={Number(price || 0)} size="md" />
              </View>
              <AppText variant="body" color={colors.muted} style={{ marginTop: 12 }}>{description}</AppText>
              <View style={styles.summaryRow}>
                <SummaryLine label="Category" value={currentCat ? loc.category(currentCat) : ""} />
                <SummaryLine label="Condition" value={condition === "new" ? "Brand new" : "Used"} />
                <SummaryLine label="City" value={city} />
                <SummaryLine label="Photos" value={`${photos.length}`} />
              </View>

              {currentCat && currentCat.filterFields.length > 0 && (
                <View style={[styles.summaryRow, { marginTop: 12 }]}>
                  {currentCat.filterFields.map((field) => (
                    <SummaryLine
                      key={field.key}
                      label={loc.field(field)}
                      value={formatFieldValue(field, customFields[field.key], (v) => loc.option(field, v)) || "—"}
                    />
                  ))}
                </View>
              )}
            </View>
          )}
      </KeyboardAwareScrollView>
    </ScreenContainer>
  );
}

function Label({ text }: { text: string }) {
  return <AppText variant="caption" style={{ marginTop: 16, marginBottom: 6 }}>{text}</AppText>;
}
// Live count under a field with a minimum length; turns green once it's met.
function MinLengthHint({ length, min }: { length: number; min: number }) {
  const met = length >= min;
  return (
    <AppText variant="caption" color={met ? colors.accent : colors.muted} style={{ marginTop: 6 }}>
      {met ? `${length} characters` : `Minimum ${min} characters (${length}/${min})`}
    </AppText>
  );
}
function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.sumRow}>
      <AppText variant="caption">{label}</AppText>
      <AppText variant="bodyMed">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  tracker: {
    flexDirection: "row", justifyContent: "space-between",
    paddingHorizontal: 20, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface,
  },
  trackerCell: { alignItems: "center", gap: 4, flex: 1 },
  trackerDot: {
    width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center",
  },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  catCell: {
    width: "48%", minHeight: 64, flexDirection: "row", alignItems: "center", gap: 10,
    padding: 12, backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
  },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
  photoCell: {
    width: "31%", aspectRatio: 1, borderRadius: radius.sm, overflow: "hidden",
    backgroundColor: colors.primaryTint,
  },
  photoAdd: {
    borderWidth: 2, borderStyle: "dashed", borderColor: colors.primary,
    alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: colors.surface,
  },
  photoRemove: {
    position: "absolute", top: 4, right: 4,
    width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center", justifyContent: "center",
  },
  textInput: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 14, height: 48, fontFamily: fonts.body, fontSize: 15,
    color: colors.ink, backgroundColor: colors.surface,
  },
  summaryRow: {
    marginTop: 20, padding: 12, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 10,
  },
  sumRow: { flexDirection: "row", justifyContent: "space-between" },
  footer: {
    padding: 12, paddingBottom: 20, borderTopWidth: 1, borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  footerButtons: { flexDirection: "row", alignItems: "center", gap: 12 },
  issueRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 },
});
