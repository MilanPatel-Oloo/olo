// Admin panel: Hindi + Gujarati boxes under an English text field. Boxes can
// be left empty — the app then shows the English text.

import React from "react";
import { StyleSheet, View } from "react-native";
import { KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";
import type { Translations } from "@/src/lib/types";
import { AppText } from "./AppText";
import { colors, fonts, radius } from "@/src/theme/tokens";

const LANGS = [
  { code: "hi", label: "हिन्दी" },
  { code: "gu", label: "ગુજરાતી" },
] as const;

export function TranslationInputs({
  value, onChange, testID, inline,
}: {
  value: Translations | undefined;
  onChange: (next: Translations) => void;
  testID: string;
  inline?: boolean; // both boxes on one row (for short items like options)
}) {
  return (
    <View style={inline ? styles.inline : styles.stack}>
      {LANGS.map((l) => (
        <View key={l.code} style={[styles.row, inline && { flex: 1 }]}>
          {!inline && <AppText variant="caption" color={colors.muted} style={styles.lang}>{l.label}</AppText>}
          <KeyboardAwareTextInput
            testID={`${testID}-${l.code}`}
            value={value?.[l.code] ?? ""}
            onChangeText={(v) => onChange({ ...value, [l.code]: v })}
            placeholder={l.label}
            placeholderTextColor={colors.muted}
            style={styles.input}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 6, marginTop: 6 },
  inline: { flexDirection: "row", gap: 6, marginTop: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  lang: { width: 56 },
  input: {
    flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 12, height: 40, fontFamily: fonts.body, fontSize: 14,
    color: colors.ink, backgroundColor: colors.surface,
  },
});
