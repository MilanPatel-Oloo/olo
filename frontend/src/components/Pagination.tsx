// Numbered page bar: ‹ 1 … 4 [5] 6 … 20 ›. Pages start at 1.
// Hidden when everything fits on one page.

import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppText } from "./AppText";
import { colors, fonts, radius } from "@/src/theme/tokens";

type Props = {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  disabled?: boolean;
};

// Always the first and last page, plus one page either side of the current
// one; gaps become "…". Keeps the bar to at most 7 slots on a phone.
function pageSlots(page: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const start = Math.max(2, Math.min(page - 1, total - 4));
  const end = Math.min(total - 1, Math.max(page + 1, 5));
  const out: (number | "gap")[] = [1];
  if (start > 2) out.push("gap");
  for (let p = start; p <= end; p++) out.push(p);
  if (end < total - 1) out.push("gap");
  out.push(total);
  return out;
}

export function Pagination({ page, totalPages, onChange, disabled }: Props) {
  if (totalPages <= 1) return null;
  const go = (p: number) => {
    if (!disabled && p >= 1 && p <= totalPages && p !== page) onChange(p);
  };

  return (
    <View style={styles.row} testID="pagination">
      <TouchableOpacity
        onPress={() => go(page - 1)}
        disabled={page <= 1}
        style={[styles.btn, page <= 1 && styles.btnDisabled]}
        hitSlop={6}
        testID="pagination-prev"
      >
        <Ionicons name="chevron-back" size={16} color={colors.primary} />
      </TouchableOpacity>
      {pageSlots(page, totalPages).map((p, i) =>
        p === "gap" ? (
          <AppText key={`gap-${i}`} variant="caption" style={styles.gap}>…</AppText>
        ) : (
          <TouchableOpacity
            key={p}
            onPress={() => go(p)}
            style={[styles.btn, p === page && styles.btnActive]}
            hitSlop={4}
            testID={`pagination-page-${p}`}
          >
            <AppText style={[styles.num, p === page && styles.numActive]}>{p}</AppText>
          </TouchableOpacity>
        ),
      )}
      <TouchableOpacity
        onPress={() => go(page + 1)}
        disabled={page >= totalPages}
        style={[styles.btn, page >= totalPages && styles.btnDisabled]}
        hitSlop={6}
        testID="pagination-next"
      >
        <Ionicons name="chevron-forward" size={16} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, marginTop: 20,
  },
  btn: {
    minWidth: 36, height: 36, paddingHorizontal: 8, borderRadius: radius.sm,
    alignItems: "center", justifyContent: "center",
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  btnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  btnDisabled: { opacity: 0.4 },
  num: { fontFamily: fonts.monoBold, fontSize: 13, color: colors.primary },
  numActive: { color: colors.background },
  gap: { paddingHorizontal: 2 },
});
