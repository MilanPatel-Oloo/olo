// Filter controls generated from a category's filterable fields — used by
// search and category pages. Dropdown / Yes-No → chips, number → min/max,
// text → contains.

import React from "react";
import { StyleSheet, View } from "react-native";
import { KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";
import type { FilterField } from "@/src/lib/types";
import { BOOLEAN_OPTIONS, type FieldFilter, type FieldFilters } from "@/src/lib/categoryFields";
import { AppText } from "./AppText";
import { ChipRow } from "./ui";
import { useLocalize } from "@/src/lib/localize";
import { colors, fonts, radius } from "@/src/theme/tokens";

const ANY = "__any__";

// Filterable fields; a subcategory's own fields (forSubs) only while that
// subcategory is picked.
export function filterableFields(fields: FilterField[] | undefined, subId?: string): FilterField[] {
  return (fields ?? []).filter((f) => f.filterable && (!f.forSubs || (!!subId && f.forSubs.includes(subId))));
}

export function FieldFilterControls({
  fields,
  value,
  onChange,
}: {
  fields: FilterField[];
  value: FieldFilters;
  onChange: (next: FieldFilters) => void;
}) {
  const set = (key: string, patch: FieldFilter) => {
    const next = { ...value, [key]: { ...value[key], ...patch } };
    onChange(next);
  };
  const loc = useLocalize();
  const toNum = (v: string) => {
    const digits = v.replace(/[^0-9]/g, "");
    return digits ? Number(digits) : undefined;
  };

  return (
    <View>
      {fields.map((f) => {
        if (f.type === "dropdown" || f.type === "boolean") {
          const options = f.type === "boolean" ? BOOLEAN_OPTIONS : (f.options ?? []);
          return (
            <View key={f.key}>
              <AppText variant="caption" style={styles.label}>{loc.field(f)}</AppText>
              <ChipRow
                items={[{ id: ANY, label: "Any" }, ...options.map((o) => ({ id: o, label: loc.option(f, o) }))]}
                selected={value[f.key]?.equals ?? ANY}
                onSelect={(id) => set(f.key, { equals: id === ANY ? undefined : id })}
                paddingHorizontal={0}
                testIDPrefix={`filter-${f.key}`}
              />
            </View>
          );
        }
        if (f.type === "number") {
          return (
            <View key={f.key}>
              <AppText variant="caption" style={styles.label}>
                {loc.field(f)}{f.unit ? ` (${f.unit})` : ""}
              </AppText>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={styles.cell}>
                  <AppText variant="caption">Min</AppText>
                  <KeyboardAwareTextInput
                    testID={`filter-${f.key}-min`}
                    keyboardType="number-pad"
                    value={value[f.key]?.min?.toString() ?? ""}
                    onChangeText={(v) => set(f.key, { min: toNum(v) })}
                    style={styles.input} placeholder="0" placeholderTextColor={colors.muted}
                  />
                </View>
                <View style={styles.cell}>
                  <AppText variant="caption">Max</AppText>
                  <KeyboardAwareTextInput
                    testID={`filter-${f.key}-max`}
                    keyboardType="number-pad"
                    value={value[f.key]?.max?.toString() ?? ""}
                    onChangeText={(v) => set(f.key, { max: toNum(v) })}
                    style={styles.input} placeholder="∞" placeholderTextColor={colors.muted}
                  />
                </View>
              </View>
            </View>
          );
        }
        return (
          <View key={f.key}>
            <AppText variant="caption" style={styles.label}>{loc.field(f)}</AppText>
            <View style={styles.cell}>
              <KeyboardAwareTextInput
                testID={`filter-${f.key}`}
                value={value[f.key]?.contains ?? ""}
                onChangeText={(v) => set(f.key, { contains: v || undefined })}
                style={styles.input} placeholder={`Any ${loc.field(f).toLowerCase()}`} placeholderTextColor={colors.muted}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: 12 },
  cell: {
    flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm,
    paddingHorizontal: 10, paddingVertical: 6, marginTop: 6,
  },
  input: { fontFamily: fonts.mono, fontSize: 15, color: colors.ink, height: 24, padding: 0 },
});
