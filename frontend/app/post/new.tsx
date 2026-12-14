// Post ad multi-step wizard: category → photos → details → price → location → review → publish.

import React, { useEffect, useState } from "react";
import {
  Alert, BackHandler, Image, Modal, Platform, StyleSheet, TouchableOpacity, View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { compressPhoto, PHOTO_PRESETS } from "@/src/lib/imageCompress";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { categoriesApi, listingsApi } from "@/src/lib/api";
import { useLocalize } from "@/src/lib/localize";
import { useAuth } from "@/src/lib/authContext";
import type { Category, FilterField, Listing } from "@/src/lib/types";
import {
  BOOLEAN_OPTIONS, buildAutoTitle, fieldLabel, hasAutoTitle, chargedPerText, hasCondition, joinYearsMonths, priceKind, needsPhotos, subcategoryAfterPhotos, formatFieldValue, isFieldVisible, missingRequiredFields, titleFieldKeys,
} from "@/src/lib/categoryFields";
import { AppText } from "@/src/components/AppText";
import { Button, ChipRow, Header, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { AreaList } from "@/src/components/AreaList";
import { KeyboardAwareScrollView, KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";
import { PriceTag } from "@/src/components/PriceTag";
import { useToast } from "@/src/components/Toast";
import { goBack as leaveScreen } from "@/src/lib/navigation";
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

// Embroidery Machine ads have no Title box: the title is built from the
// category, subcategory and head count instead (see autoTitle below).

export default function PostNew() {
  const loc = useLocalize();
  const router = useRouter();
  const { user } = useAuth();
  const { show } = useToast();

  const [step, setStep] = useState(0);
  const [cats, setCats] = useState<Category[]>([]);
  const [catId, setCatId] = useState<string>("");
  const [subId, setSubId] = useState<string>("");
  // Step 0 shows the subcategory list (instead of the category grid) after a
  // category with subcategories is tapped.
  const [showSubs, setShowSubs] = useState(false);
  const [areaOpen, setAreaOpen] = useState(false);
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
  // Years / Months boxes of "yearsMonths" fields (karigar experience), by field key.
  const [durations, setDurations] = useState<Record<string, { years: string; months: string }>>({});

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
  useEffect(() => { setCustomFields({}); setCustomMode({}); setCustomDims({}); setDurations({}); }, [catId]);

  const currentCat = cats.find((c) => c.id === catId);
  const currentSub = currentCat?.subcategories.find((s) => s.id === subId);
  // Embroidery Machine (Machine Type, Sequence Device) and Operator / Labour
  // (Work Type, Embroidery Type) show their type fields where the Title box
  // is and get an automatic title; the other spec fields stay below.
  const noTitle = hasAutoTitle(currentCat);
  // Fields hidden by showIf (e.g. Embroidery Type unless Work Type is
  // Embroidery Machine) aren't shown, required or saved.
  // Fields of another Services subcategory (forSubs) are hidden the same way.
  const allFields = (currentCat?.filterFields ?? []).filter((f) => isFieldVisible(f, customFields, subId));
  const topKeys = titleFieldKeys(currentCat);
  const topFields = allFields.filter((f) => topKeys.has(f.key));
  const detailFields = allFields.filter((f) => !topFields.includes(f));

  // Stored in English like a typed title; listings are auto-translated after posting.
  const finalTitle = noTitle && currentCat
    ? buildAutoTitle(currentCat, currentSub?.name, customFields)
    : title.trim();

  // Labour ads ask for an expected monthly salary, Services jobs (Crane,
  // Engineer…) for their charges, everything else for a price.
  const kind = priceKind(currentCat, currentSub);
  const salary = kind === "salary";
  const charges = kind === "charges";
  const chargedPer = chargedPerText(currentCat, subId, customFields);

  // Services ads have no photos: the Photos step is skipped.
  const withPhotos = needsPhotos(currentCat);
  const visibleSteps = STEPS.map((name, i) => ({ name, i })).filter((s) => withPhotos || s.i !== 1);

  // No Brand new / Used for Property, Labour and most Services.
  const showCondition = hasCondition(currentCat, currentSub);

  // Subcategory list: right after the category (step 0), or for Stitching /
  // Weaving Machine after the photos (step 1), replacing that step's content.
  const hasSubs = (currentCat?.subcategories.length ?? 0) > 0;
  const subStep = subcategoryAfterPhotos(currentCat) ? 1 : 0;
  const pickingSub = showSubs && hasSubs && step === subStep;

  // Tapping a category moves straight on: to its subcategory list when it
  // has one (and it comes first), otherwise to Photos. No Continue button here.
  const pickCategory = (c: Category) => {
    if (c.id !== catId) { setCatId(c.id); setSubId(""); }
    if (c.subcategories.length > 0 && !subcategoryAfterPhotos(c)) setShowSubs(true);
    else { setShowSubs(false); setStep(needsPhotos(c) ? 1 : 2); }
  };
  const pickSubcategory = (id: string) => {
    setSubId(id);
    setShowSubs(false);
    setStep(subStep === 0 && !withPhotos ? 2 : subStep + 1);
  };
  // Continue: on Stitching / Weaving's Photos step it opens the subcategory list first.
  const goNext = () => {
    if (step === subStep && subStep > 0 && hasSubs) setShowSubs(true);
    else setStep((s) => s + 1);
  };
  // Back (header arrow, footer button, Android back) moves one screen back
  // inside the wizard and only leaves it from the category list:
  //   subcategory list → category list (or → Photos for Stitching / Weaving)
  //   Details → subcategory list (or Photos), skipping Photos for Services / Labour
  //   Photos → subcategory list, or category list
  const stepBack = () => {
    if (pickingSub) { setShowSubs(false); return; }
    if (step === 0) { leaveScreen(router); return; }
    const prev = step === 2 && !withPhotos ? 0 : step - 1;
    setStep(prev);
    // Land on the subcategory list when it sits on the step we go back to.
    setShowSubs(hasSubs && prev === subStep);
  };

  // Android's back button does the same as the header arrow. Not while the
  // area picker is open: its own Modal handles back.
  useEffect(() => {
    if (areaOpen) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step === 0 && !pickingSub) return false; // leave the screen as usual
      stepBack();
      return true;
    });
    return () => sub.remove();
  });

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
        if (!noTitle && title.trim().length < MIN_TITLE_LENGTH) return `Title needs at least ${MIN_TITLE_LENGTH} characters`;
        if (description.trim().length < MIN_DESCRIPTION_LENGTH) return `Description needs at least ${MIN_DESCRIPTION_LENGTH} characters`;
        const missing = missingRequiredFields(currentCat?.filterFields ?? [], customFields, subId).map((f) => loc.field(f));
        if (missing.length === 0) return null;
        const more = missing.length > 3 ? ` +${missing.length - 3} more` : "";
        return `Still required: ${missing.slice(0, 3).join(", ")}${more}`;
      }
      case 3: return price ? null : `Enter ${salary ? "the expected salary" : charges ? "your charges" : "a price"} to continue`;
      case 4: return city.trim() ? null : "Choose your location to continue";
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
        title: finalTitle, description: description.trim(),
        price: Number(price), currency: "INR", condition,
        photos: withPhotos ? photos : [], city: city.trim(),
        status: "active",
        customFields: Object.fromEntries(
          Object.entries(customFields).filter(([k]) => allFields.some((f) => f.key === k)),
        ),
        isFeatured: false,
      } as any;
      const created = await listingsApi.create(l as any);
      show("Your ad is live!", "success");
      router.replace(`/listing/${created.id}`);
    } catch (e: any) {
      show(e?.message || "Failed to publish", "error");
    } finally { setPublishing(false); }
  };

  // One spec field (dropdown chips, Yes/No chips, or a text/number box).
  const renderField = (field: FilterField) => {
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
      if (field.input === "yearsMonths") {
        const d = durations[field.key] ?? { years: "", months: "" };
        const setPart = (part: "years" | "months", raw: string) => {
          let v = raw.replace(/[^0-9]/g, "").slice(0, 2);
          if (part === "months" && Number(v) > 11) v = "11";
          const next = { ...d, [part]: v };
          setDurations((all) => ({ ...all, [field.key]: next }));
          setCustomField(field.key, joinYearsMonths(next.years, next.months));
        };
        return (
          <View key={field.key}>
            <Label text={fieldLabel(field)} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <KeyboardAwareTextInput
                testID={`post-custom-${field.key}-years`}
                value={d.years}
                onChangeText={(v) => setPart("years", v)}
                keyboardType="number-pad"
                placeholder="Years"
                placeholderTextColor={colors.muted}
                style={[styles.textInput, { flex: 1 }]}
              />
              <KeyboardAwareTextInput
                testID={`post-custom-${field.key}-months`}
                value={d.months}
                onChangeText={(v) => setPart("months", v)}
                keyboardType="number-pad"
                placeholder="Months (0-11)"
                placeholderTextColor={colors.muted}
                style={[styles.textInput, { flex: 1 }]}
              />
            </View>
          </View>
        );
      }
      return (
        <View key={field.key}>
          <Label text={fieldLabel(field)} />
          <KeyboardAwareTextInput
            testID={`post-custom-${field.key}`}
            value={customFields[field.key] ?? ""}
            onChangeText={(v) => setCustomField(
              field.key,
              field.type === "number" ? v.replace(/[^0-9.]/g, "") : v,
            )}
            placeholder={field.unit ? `${loc.field(field)} in ${field.unit}` : loc.field(field)}
            placeholderTextColor={colors.muted}
            keyboardType={field.type === "number" ? "number-pad" : "default"}
            style={styles.textInput}
          />
        </View>
      );
  };

  return (
    <ScreenContainer>
      <Header title="Post an ad" onBackPress={stepBack} />
      {/* Step tracker */}
      <View style={styles.tracker}>
        {visibleSteps.map(({ name, i }, n) => (
          <View key={name} style={styles.trackerCell}>
            <View style={[styles.trackerDot, { backgroundColor: i <= step ? colors.secondary : colors.border }]}>
              {i < step ? <Ionicons name="checkmark" size={12} color={colors.primaryDark} /> : (
                <AppText style={{ fontFamily: fonts.display, fontSize: 12, color: i <= step ? colors.primaryDark : colors.muted }}>
                  {n + 1}
                </AppText>
              )}
            </View>
            <AppText variant="caption" numberOfLines={1}>{i === 3 && salary ? "Salary" : i === 3 && charges ? "Charges" : name}</AppText>
          </View>
        ))}
      </View>

      <KeyboardAwareScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        footer={step === 0 || pickingSub ? undefined : (
          <View style={styles.footer}>
            {issue && (
              <View style={styles.issueRow} testID="post-step-issue">
                <Ionicons name="information-circle-outline" size={16} color={colors.danger} />
                <AppText variant="caption" color={colors.danger} style={{ flex: 1 }}>{issue}</AppText>
              </View>
            )}
            <View style={styles.footerButtons}>
              {step > 0 && (
                <Button title="Back" variant="ghost" onPress={stepBack} testID="post-back" />
              )}
              <View style={{ flex: 1 }} />
              {step < STEPS.length - 1 ? (
                <Button
                  title="Continue"
                  onPress={goNext}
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
        )}
      >
          {step === 0 && !pickingSub && (
            <View>
              <AppText variant="title">Pick a category</AppText>
              <View style={styles.catGrid}>
                {cats.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    testID={`pick-cat-${c.id}`}
                    onPress={() => pickCategory(c)}
                    style={[styles.catCell, catId === c.id && { borderColor: colors.primary, backgroundColor: colors.primaryTint }]}
                  >
                    <Ionicons name={c.icon as any} size={22} color={colors.primary} />
                    <AppText variant="bodyMed" numberOfLines={2} style={{ flex: 1 }}>{loc.category(c)}</AppText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {pickingSub && currentCat && (
            <View>
              <TouchableOpacity
                testID="pick-cat-back"
                onPress={() => setShowSubs(false)}
                style={styles.subBack}
                hitSlop={8}
              >
                <Ionicons name="chevron-back" size={18} color={colors.primary} />
                <AppText variant="bodyMed" color={colors.primary}>{subStep === 0 ? "All categories" : "Back to photos"}</AppText>
              </TouchableOpacity>
              <AppText variant="title" style={{ marginTop: 8 }}>{loc.category(currentCat)}</AppText>
              <View style={{ gap: 10, marginTop: 12 }}>
                {currentCat.subcategories.map((sub) => (
                  <TouchableOpacity
                    key={sub.id}
                    testID={`pick-sub-${sub.id}`}
                    onPress={() => pickSubcategory(sub.id)}
                    style={[styles.subRow, subId === sub.id && { borderColor: colors.primary, backgroundColor: colors.primaryTint }]}
                  >
                    <AppText variant="bodyMed" style={{ flex: 1 }}>{loc.subcategory(sub)}</AppText>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {step === 1 && !pickingSub && (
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
              {topFields.map(renderField)}
              {!noTitle && (
                <>
                  <Label text="Title" />
                  <KeyboardAwareTextInput testID="post-title" value={title} onChangeText={setTitle} style={styles.textInput} />
                  <MinLengthHint length={title.trim().length} min={MIN_TITLE_LENGTH} />
                </>
              )}
              {showCondition && (
                <>
                  <Label text="Condition" />
                  <ChipRow
                    items={[{ id: "new", label: "Brand new" }, { id: "used", label: "Used" }]}
                    selected={condition}
                    onSelect={(v) => setCondition(v as any)}
                    paddingHorizontal={0}
                    testIDPrefix="cond"
                  />
                </>
              )}

              {/* Category-specific spec fields (e.g. Embroidery Machine's
                  Head, Area, Needle, etc.) — rendered dynamically from
                  currentCat.filterFields so each category shows only its
                  own relevant fields. Dropdown fields render as chips (plus
                  a "Custom" chip when allowCustom is set); text/number
                  fields render as a plain input, same as before. Fields
                  listed in WIDTH_HEIGHT_CUSTOM_FIELDS (e.g. Beam Size) get
                  two side-by-side boxes instead of one when Custom is picked. */}
              {currentCat && detailFields.length > 0 && (
                <View style={{ marginTop: 24 }}>
                  <AppText variant="title">{loc.category(currentCat)} details</AppText>
                  <AppText variant="caption" color={colors.muted} style={{ marginTop: 4, marginBottom: 4 }}>
                    These extra details help buyers compare listings in this category.
                    {detailFields.some((f) => f.required) ? " Fields marked * are required." : ""}
                  </AppText>
                  {detailFields.map(renderField)}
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
              <AppText variant="title">{salary ? "Expected salary" : charges ? "Your charges" : "Set your price"}</AppText>
              <Label text={
                salary ? "Expected salary per month (₹)"
                  : charges ? `Charges (₹)${chargedPer ? ` ${chargedPer}` : ""}`
                  : "Price (₹)"
              } />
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
              {kind === "price" && (
                <AppText variant="caption" color={colors.muted} style={{ marginTop: 16 }}>
                  Tip: Competitive prices sell 3x faster in your city.
                </AppText>
              )}
            </View>
          )}

          {step === 4 && (
            <View>
              <AppText variant="title">Location</AppText>
              <Label text="Area" />
              <TouchableOpacity testID="post-city" onPress={() => setAreaOpen(true)} style={styles.areaField}>
                <Ionicons name="location-outline" size={18} color={city ? colors.primary : colors.muted} />
                <AppText variant="bodyMed" color={city ? colors.ink : colors.muted} style={{ flex: 1 }} numberOfLines={1}>
                  {city || "Use current location or search your area"}
                </AppText>
                <AppText variant="caption" color={colors.primary}>{city ? "Change" : "Choose"}</AppText>
              </TouchableOpacity>
              <AppText variant="caption" color={colors.muted} style={{ marginTop: 8 }}>
                Buyers see this on the listing. Full pin location isn't shared publicly.
              </AppText>
            </View>
          )}

          {step === 5 && (
            <View>
              <AppText variant="title">Review & publish</AppText>
              {withPhotos && photos[0] && <Image source={{ uri: photos[0] }} style={{ width: "100%", aspectRatio: 1.3, borderRadius: radius.md, marginTop: 12 }} />}
              <AppText variant="displaySmall" style={{ marginTop: 12 }}>{finalTitle}</AppText>
              <View style={{ alignSelf: "flex-start", marginTop: 8 }}>
                <PriceTag price={Number(price || 0)} size="md" />
                {salary && <AppText variant="caption" color={colors.muted} style={{ marginTop: 4 }}>Expected salary per month</AppText>}
                {charges && <AppText variant="caption" color={colors.muted} style={{ marginTop: 4 }}>Charges{chargedPer ? ` ${chargedPer}` : ""}</AppText>}
              </View>
              <AppText variant="body" color={colors.muted} style={{ marginTop: 12 }}>{description}</AppText>
              <View style={styles.summaryRow}>
                <SummaryLine label="Category" value={currentCat ? loc.category(currentCat) : ""} />
                {currentSub && <SummaryLine label="Subcategory" value={loc.subcategory(currentSub)} />}
                {showCondition && <SummaryLine label="Condition" value={condition === "new" ? "Brand new" : "Used"} />}
                <SummaryLine label="Location" value={city} />
                {withPhotos && <SummaryLine label="Photos" value={`${photos.length}`} />}
              </View>

              {allFields.length > 0 && (
                <View style={[styles.summaryRow, { marginTop: 12 }]}>
                  {allFields.map((field) => (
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

      {/* Same area picker as Home and signup: current location or search. */}
      <Modal visible={areaOpen} animationType="slide" onRequestClose={() => setAreaOpen(false)}>
        <ScreenContainer>
          <Header title="Choose your area" onBackPress={() => setAreaOpen(false)} />
          <AreaList
            selected={city}
            onSelect={(label) => { setCity(label); setAreaOpen(false); }}
            autoFocus
          />
        </ScreenContainer>
      </Modal>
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
  subBack: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start" },
  subRow: {
    flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52,
    paddingHorizontal: 14, backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
  },
  areaField: {
    flexDirection: "row", alignItems: "center", gap: 10, height: 48,
    paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, backgroundColor: colors.surface,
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
