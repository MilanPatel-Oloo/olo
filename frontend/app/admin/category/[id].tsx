// Admin: create / edit a category and its fields ("Field Builder").
// Fields defined here drive the Post Ad form, search + category filters and
// the listing Details block, so a new category (e.g. Bike → KM Driven, Fuel
// Type, Model Year…) needs no code changes. Route: /admin/category/new or
// /admin/category/<id>.

import React, { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { adminApi, categoriesApi } from "@/src/lib/api";
import type { Category, FilterField, Translations } from "@/src/lib/types";
import { cleanTranslations } from "@/src/lib/localize";
import {
  FIELD_TYPE_LABELS, makeFieldKey, makeSlug, parseOptions, validateCategory,
} from "@/src/lib/categoryFields";
import { goBack } from "@/src/lib/navigation";
import { AppText } from "@/src/components/AppText";
import { Button, ChipRow, EmptyState, Header, LoaderScreen, ScreenContainer } from "@/src/components/ui";
import { KeyboardAwareScrollView, KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";
import { TranslationInputs } from "@/src/components/TranslationInputs";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: IconName[] = [
  "construct", "flame", "cut", "hardware-chip", "grid", "home", "business", "people",
  "briefcase", "car", "bicycle", "bus", "build", "hammer", "cube", "flash",
  "settings", "shirt", "storefront", "phone-portrait", "laptop", "tv", "leaf", "paw",
  "boat", "airplane", "restaurant", "pricetag", "color-palette", "water",
];
const COLORS = ["#FBEED0", "#F8E3E1", "#E1F0EC", "#EEF1F7", "#EDE7F6", "#FFF3E0", "#E3F2FD", "#F1F8E9"];

type Draft = {
  label: string;
  labelI18n: Translations;
  optionsI18n: Record<string, Translations>; // keyed by English option
  type: FilterField["type"];
  unit: string;
  optionsText: string;
  allowCustom: boolean;
  required: boolean;
  filterable: boolean;
};

const EMPTY_DRAFT: Draft = {
  label: "", labelI18n: {}, optionsI18n: {}, type: "text", unit: "", optionsText: "",
  allowCustom: false, required: false, filterable: false,
};

function toDraft(f: FilterField): Draft {
  return {
    label: f.label, labelI18n: f.labelI18n ?? {}, optionsI18n: f.optionsI18n ?? {},
    type: f.type, unit: f.unit ?? "", optionsText: (f.options ?? []).join(", "),
    allowCustom: !!f.allowCustom, required: !!f.required, filterable: !!f.filterable,
  };
}

// Keeps only the props that apply to the chosen type.
function fromDraft(d: Draft, key: string): FilterField {
  const f: FilterField = { key, label: d.label.trim(), type: d.type };
  const labelI18n = cleanTranslations(d.labelI18n);
  if (labelI18n) f.labelI18n = labelI18n;
  if (d.type === "dropdown") {
    f.options = parseOptions(d.optionsText);
    if (d.allowCustom) f.allowCustom = true;
    // Only options that still exist; renamed/removed ones drop their translations.
    const optionsI18n: Record<string, Translations> = {};
    for (const o of f.options) {
      const t = cleanTranslations(d.optionsI18n[o]);
      if (t) optionsI18n[o] = t;
    }
    if (Object.keys(optionsI18n).length) f.optionsI18n = optionsI18n;
  }
  if (d.type === "number" && d.unit.trim()) f.unit = d.unit.trim();
  if (d.required) f.required = true;
  if (d.filterable) f.filterable = true;
  return f;
}

export default function AdminCategoryEditor() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === "new";
  const { show } = useToast();

  const [loaded, setLoaded] = useState(isNew);
  const [notFound, setNotFound] = useState(false);
  const [name, setName] = useState("");
  const [nameI18n, setNameI18n] = useState<Translations>({});
  const [icon, setIcon] = useState<string>(ICONS[0]);
  const [color, setColor] = useState(COLORS[0]);
  const [subs, setSubs] = useState<Category["subcategories"]>([]);
  const [subInput, setSubInput] = useState("");
  const [fields, setFields] = useState<FilterField[]>([]);
  const [others, setOthers] = useState<Category[]>([]);
  // Index of the field open in the editor; -1 = adding a new field; null = closed.
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    (async () => {
      const all = await categoriesApi.list({ includeHidden: true });
      setOthers(all.filter((c) => c.id !== id && c.filterFields.length > 0));
      if (isNew) return;
      const c = all.find((x) => x.id === id);
      if (!c) { setNotFound(true); setLoaded(true); return; }
      setName(c.name);
      setNameI18n(c.nameI18n ?? {});
      setIcon(c.icon);
      setColor(c.color);
      setSubs(c.subcategories);
      setFields(c.filterFields);
      setLoaded(true);
    })();
  }, [id, isNew]);

  // ---- subcategories ----
  const addSub = () => {
    const n = subInput.trim();
    if (!n) return;
    if (subs.some((s) => s.name.toLowerCase() === n.toLowerCase())) { show("Already added", "error"); return; }
    setSubs((s) => [...s, { id: makeSlug(n, s.map((x) => x.id)), name: n }]);
    setSubInput("");
  };

  // ---- fields ----
  const openEditor = (index: number) => {
    setEditing(index);
    setDraft(index === -1 ? EMPTY_DRAFT : toDraft(fields[index]));
  };

  const saveDraft = () => {
    const label = draft.label.trim();
    if (!label) { show("Field label is required", "error"); return; }
    if (draft.type === "dropdown" && parseOptions(draft.optionsText).length === 0) {
      show("Add at least one option", "error"); return;
    }
    if (fields.some((f, i) => i !== editing && f.label.trim().toLowerCase() === label.toLowerCase())) {
      show(`"${label}" already exists`, "error"); return;
    }
    if (editing === -1) {
      const key = makeFieldKey(label, fields.map((f) => f.key));
      setFields((fs) => [...fs, fromDraft(draft, key)]);
    } else if (editing != null) {
      // Existing fields keep their key — ads already posted store values under it.
      setFields((fs) => fs.map((f, i) => (i === editing ? fromDraft(draft, f.key) : f)));
    }
    setEditing(null);
  };

  const move = (i: number, dir: -1 | 1) => setFields((fs) => {
    const j = i + dir;
    if (j < 0 || j >= fs.length) return fs;
    const next = [...fs];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });

  const removeField = (i: number) => setFields((fs) => fs.filter((_, idx) => idx !== i));

  const copyFrom = (catId: string) => {
    const src = others.find((c) => c.id === catId);
    if (!src) return;
    const keys = new Set(fields.map((f) => f.key));
    const added = src.filterFields.filter((f) => !keys.has(f.key));
    setFields((fs) => [...fs, ...added]);
    show(
      added.length ? `Copied ${added.length} field(s) from ${src.name}` : "Those fields are already here",
      added.length ? "success" : "info",
    );
  };

  // ---- save / delete ----
  const save = async () => {
    if (editing !== null) { show("Save or cancel the open field first", "error"); return; }
    const payload = {
      name: name.trim(),
      nameI18n: cleanTranslations(nameI18n) ?? {},
      icon, color,
      subcategories: subs.map(({ nameI18n: subI18n, ...sub }) => {
        const t = cleanTranslations(subI18n);
        return t ? { ...sub, nameI18n: t } : sub;
      }),
      filterFields: fields,
    };
    const err = validateCategory(payload);
    if (err) { show(err, "error"); return; }
    setSaving(true);
    try {
      if (isNew) await adminApi.createCategory(payload);
      else await adminApi.updateCategory(id, payload);
      show(isNew ? "Category created" : "Category saved", "success");
      goBack(router, "/admin/categories");
    } catch (e: any) {
      show(e?.message || "Failed to save", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirmDelete) { setConfirmDelete(true); return; }
    try {
      await adminApi.deleteCategory(id);
      show("Category deleted", "success");
      goBack(router, "/admin/categories");
    } catch (e: any) {
      show(e?.message || "Failed to delete", "error");
      setConfirmDelete(false);
    }
  };

  if (!loaded) return <LoaderScreen title="Category" />;
  if (notFound) {
    return (
      <ScreenContainer>
        <Header title="Category" />
        <EmptyState icon="alert-circle-outline" title="Category not found" />
      </ScreenContainer>
    );
  }

  const iconChoices = (ICONS as string[]).includes(icon) ? ICONS : [icon as IconName, ...ICONS];
  const colorChoices = COLORS.includes(color) ? COLORS : [color, ...COLORS];

  return (
    <ScreenContainer>
      <Header title={isNew ? "New category" : "Edit category"} />
      <KeyboardAwareScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        footer={
          <View style={styles.footer}>
            <Button title="Cancel" variant="ghost" onPress={() => goBack(router, "/admin/categories")} testID="cat-cancel" />
            <View style={{ flex: 1 }} />
            <Button
              title={isNew ? "Create category" : "Save changes"} variant="secondary" icon="checkmark"
              loading={saving} onPress={save} testID="cat-save"
            />
          </View>
        }
      >
          {/* ---- Basics ---- */}
          <AppText variant="title">Basics</AppText>
          <Label text="Name" />
          <KeyboardAwareTextInput
            testID="cat-name" value={name} onChangeText={setName}
            placeholder="e.g. Bike" placeholderTextColor={colors.muted} style={styles.input}
          />
          <TranslationInputs value={nameI18n} onChange={setNameI18n} testID="cat-name" />

          <Label text="Icon" />
          <View style={styles.wrap}>
            {iconChoices.map((ic) => (
              <TouchableOpacity
                key={ic} testID={`cat-icon-${ic}`} onPress={() => setIcon(ic)}
                style={[styles.iconCell, { backgroundColor: color }, icon === ic && styles.selectedCell]}
              >
                <Ionicons name={ic} size={20} color={colors.primary} />
              </TouchableOpacity>
            ))}
          </View>

          <Label text="Colour" />
          <View style={styles.wrap}>
            {colorChoices.map((c) => (
              <TouchableOpacity
                key={c} testID={`cat-color-${c}`} onPress={() => setColor(c)}
                style={[styles.swatch, { backgroundColor: c }, color === c && styles.selectedCell]}
              />
            ))}
          </View>

          {/* ---- Subcategories ---- */}
          <AppText variant="title" style={{ marginTop: 28 }}>Subcategories</AppText>
          <AppText variant="caption" color={colors.muted} style={{ marginTop: 4 }}>
            Optional. If added, sellers must pick one when posting.
          </AppText>
          {subs.map((s) => (
            <View key={s.id} style={styles.subRow}>
              <View style={styles.subRowTop}>
                <AppText variant="bodyMed" style={{ flex: 1 }}>{s.name}</AppText>
                <TouchableOpacity onPress={() => setSubs((xs) => xs.filter((x) => x.id !== s.id))} hitSlop={8} testID={`cat-sub-remove-${s.id}`}>
                  <Ionicons name="close" size={16} color={colors.muted} />
                </TouchableOpacity>
              </View>
              <TranslationInputs
                inline value={s.nameI18n} testID={`cat-sub-${s.id}`}
                onChange={(t) => setSubs((xs) => xs.map((x) => (x.id === s.id ? { ...x, nameI18n: t } : x)))}
              />
            </View>
          ))}
          <View style={styles.inlineRow}>
            <KeyboardAwareTextInput
              testID="cat-sub-input" value={subInput} onChangeText={setSubInput} onSubmitEditing={addSub}
              placeholder="e.g. Scooter" placeholderTextColor={colors.muted} style={[styles.input, { flex: 1 }]}
            />
            <Button title="Add" size="sm" variant="outline" onPress={addSub} testID="cat-sub-add" />
          </View>

          {/* ---- Fields ---- */}
          <AppText variant="title" style={{ marginTop: 28 }}>Fields</AppText>
          <AppText variant="caption" color={colors.muted} style={{ marginTop: 4 }}>
            Sellers fill these when posting an ad. They show on the listing, and "filter" fields appear in search.
          </AppText>

          {fields.length === 0 && editing !== -1 && (
            <View style={styles.emptyFields}>
              <AppText variant="caption" color={colors.muted}>No fields yet. Add one, or copy from another category.</AppText>
            </View>
          )}

          {fields.map((f, i) => (
            editing === i ? (
              <FieldEditor
                key={f.key} draft={draft} setDraft={setDraft} fieldKey={f.key}
                onCancel={() => setEditing(null)} onSave={saveDraft}
              />
            ) : (
              <View key={f.key} style={styles.fieldCard} testID={`cat-field-${f.key}`}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMed">{f.label}</AppText>
                  <AppText variant="caption" color={colors.muted} style={{ marginTop: 2 }}>
                    {[
                      FIELD_TYPE_LABELS[f.type],
                      f.unit,
                      f.type === "dropdown" ? `${f.options?.length ?? 0} options${f.allowCustom ? " + custom" : ""}` : null,
                      f.required ? "Required" : null,
                      f.filterable ? "Filter" : null,
                    ].filter(Boolean).join(" · ")}
                  </AppText>
                </View>
                {editing === null && (
                  <View style={styles.fieldActions}>
                    <IconBtn icon="arrow-up" onPress={() => move(i, -1)} disabled={i === 0} testID={`cat-field-up-${f.key}`} />
                    <IconBtn icon="arrow-down" onPress={() => move(i, 1)} disabled={i === fields.length - 1} testID={`cat-field-down-${f.key}`} />
                    <IconBtn icon="create-outline" onPress={() => openEditor(i)} testID={`cat-field-edit-${f.key}`} />
                    <IconBtn icon="trash-outline" onPress={() => removeField(i)} danger testID={`cat-field-remove-${f.key}`} />
                  </View>
                )}
              </View>
            )
          ))}

          {editing === -1 ? (
            <FieldEditor
              draft={draft} setDraft={setDraft}
              fieldKey={makeFieldKey(draft.label, fields.map((f) => f.key))}
              isNew onCancel={() => setEditing(null)} onSave={saveDraft}
            />
          ) : editing === null && (
            <Button
              title="Add field" icon="add" variant="outline" fullWidth
              onPress={() => openEditor(-1)} style={{ marginTop: 12 }} testID="cat-field-add"
            />
          )}

          {others.length > 0 && editing === null && (
            <>
              <Label text="Copy fields from another category" />
              <ChipRow
                items={others.map((c) => ({ id: c.id, label: c.name }))}
                selected={null}
                onSelect={copyFrom}
                paddingHorizontal={0}
                testIDPrefix="cat-copy"
              />
            </>
          )}

          {!isNew && (
            <View style={{ marginTop: 32 }}>
              <Button
                title={confirmDelete ? "Tap again to delete" : "Delete category"}
                variant={confirmDelete ? "danger" : "ghost"} icon="trash-outline"
                onPress={remove} testID="cat-delete"
              />
              <AppText variant="caption" color={colors.muted} style={{ textAlign: "center", marginTop: 6 }}>
                Categories with listings can't be deleted — hide them from the list instead.
              </AppText>
            </View>
          )}
      </KeyboardAwareScrollView>
    </ScreenContainer>
  );
}

// ---------- Field editor ----------
function FieldEditor({
  draft, setDraft, fieldKey, isNew, onCancel, onSave,
}: {
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  fieldKey: string;
  isNew?: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const options = parseOptions(draft.optionsText);

  return (
    <View style={styles.editor} testID="cat-field-editor">
      <AppText variant="subtitle">{isNew ? "New field" : "Edit field"}</AppText>

      <Label text="Label" />
      <KeyboardAwareTextInput
        testID="field-label" value={draft.label} onChangeText={(v) => set({ label: v })}
        placeholder="e.g. KM Driven" placeholderTextColor={colors.muted} style={styles.input} autoFocus
      />
      <TranslationInputs value={draft.labelI18n} onChange={(t) => set({ labelI18n: t })} testID="field-label" />
      <AppText variant="caption" color={colors.muted} style={{ marginTop: 4, fontFamily: fonts.mono }}>
        key: {fieldKey}{isNew ? "" : " (fixed — existing ads use it)"}
      </AppText>

      <Label text="Type" />
      <ChipRow
        items={(Object.keys(FIELD_TYPE_LABELS) as FilterField["type"][]).map((t) => ({ id: t, label: FIELD_TYPE_LABELS[t] }))}
        selected={draft.type}
        onSelect={(t) => set({ type: t as FilterField["type"] })}
        paddingHorizontal={0}
        testIDPrefix="field-type"
      />

      {draft.type === "number" && (
        <>
          <Label text="Unit (optional)" />
          <KeyboardAwareTextInput
            testID="field-unit" value={draft.unit} onChangeText={(v) => set({ unit: v })}
            placeholder="e.g. km, km/l, sq ft" placeholderTextColor={colors.muted} style={styles.input}
          />
        </>
      )}

      {draft.type === "dropdown" && (
        <>
          <Label text="Options (comma or new line separated)" />
          <KeyboardAwareTextInput
            testID="field-options" value={draft.optionsText} onChangeText={(v) => set({ optionsText: v })}
            placeholder="Petrol, Diesel, Electric, CNG" placeholderTextColor={colors.muted}
            multiline style={[styles.input, { height: 88, textAlignVertical: "top", paddingTop: 12 }]}
          />
          {options.map((o) => (
            <View key={o} style={styles.optionRow}>
              <AppText variant="caption" style={{ fontWeight: "700" }}>{o}</AppText>
              <TranslationInputs
                inline value={draft.optionsI18n[o]} testID={`field-option-${o}`}
                onChange={(t) => set({ optionsI18n: { ...draft.optionsI18n, [o]: t } })}
              />
            </View>
          ))}
          <Check
            label='Allow "Custom" value' value={draft.allowCustom}
            onChange={(v) => set({ allowCustom: v })} testID="field-allow-custom"
          />
        </>
      )}

      <Check label="Required when posting" value={draft.required} onChange={(v) => set({ required: v })} testID="field-required" />
      <Check label="Show as filter in search" value={draft.filterable} onChange={(v) => set({ filterable: v })} testID="field-filterable" />

      <View style={[styles.inlineRow, { justifyContent: "flex-end", marginTop: 16 }]}>
        <Button title="Cancel" size="sm" variant="ghost" onPress={onCancel} testID="field-cancel" />
        <Button title={isNew ? "Add field" : "Update field"} size="sm" onPress={onSave} testID="field-save" />
      </View>
    </View>
  );
}

function Label({ text }: { text: string }) {
  return <AppText variant="caption" style={{ marginTop: 16, marginBottom: 6 }}>{text}</AppText>;
}

function Check({
  label, value, onChange, testID,
}: { label: string; value: boolean; onChange: (v: boolean) => void; testID?: string }) {
  return (
    <TouchableOpacity onPress={() => onChange(!value)} style={styles.check} testID={testID} activeOpacity={0.8}>
      <Ionicons name={value ? "checkbox" : "square-outline"} size={20} color={value ? colors.primary : colors.muted} />
      <AppText variant="body">{label}</AppText>
    </TouchableOpacity>
  );
}

function IconBtn({
  icon, onPress, disabled, danger, testID,
}: { icon: IconName; onPress: () => void; disabled?: boolean; danger?: boolean; testID?: string }) {
  return (
    <TouchableOpacity
      onPress={onPress} disabled={disabled} hitSlop={6} testID={testID}
      style={[styles.iconBtn, disabled && { opacity: 0.3 }]}
    >
      <Ionicons name={icon} size={16} color={danger ? colors.danger : colors.primary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 14, height: 48, fontFamily: fonts.body, fontSize: 15,
    color: colors.ink, backgroundColor: colors.surface,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  iconCell: {
    width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: "transparent",
  },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: colors.border },
  selectedCell: { borderColor: colors.primary },
  subRow: {
    marginTop: 10, padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  subRowTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  optionRow: { marginTop: 10 },
  inlineRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  emptyFields: {
    marginTop: 12, padding: space.md, borderRadius: radius.md,
    borderWidth: 1, borderStyle: "dashed", borderColor: colors.border, alignItems: "center",
  },
  fieldCard: {
    flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10,
    padding: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  fieldActions: { flexDirection: "row", gap: 4 },
  iconBtn: {
    width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center",
    backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border,
  },
  editor: {
    marginTop: 10, padding: space.lg, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: 2, borderColor: colors.primary,
  },
  check: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 },
  footer: {
    flexDirection: "row", alignItems: "center", gap: 12,
    padding: 12, paddingBottom: 20, borderTopWidth: 1, borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
});
