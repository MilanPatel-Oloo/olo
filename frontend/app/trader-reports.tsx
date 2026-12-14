// Trader Reports — users report complaints (payment delays, bad work…) or
// good experiences about a company by its GST number, and anyone logged in
// can search a GST number / company name to see what others reported.
// Reporters stay anonymous to other users.

import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList, Modal, StyleSheet, TextInput, TouchableOpacity, View,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { traderReportsApi } from "@/src/lib/api";
import type { TraderReport } from "@/src/lib/types";
import {
  ALREADY_REPORTED_MESSAGE, COMPANY_MAX, COMPANY_MIN, DESC_MAX, GST_LENGTH, OTHER_DESC_MIN, TRADER_TAGS, groupByGst, gstError,
  normalizeGst, traderReportErrors, traderTag, type TraderSummary,
} from "@/src/lib/traderReports";
import { AppText } from "@/src/components/AppText";
import { Button, Header, LoadError, ScreenContainer } from "@/src/components/ui";
import { Loader } from "@/src/components/Loader";
import { KeyboardAwareScrollView, KeyboardAwareTextInput } from "@/src/components/KeyboardAwareScrollView";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, space } from "@/src/theme/tokens";

// Falls back to the device locale if the JS engine lacks hi/gu date data.
const formatDate = (iso: string, lang: string) => {
  const opts = { day: "numeric", month: "short", year: "numeric" } as const;
  try { return new Date(iso).toLocaleDateString(lang, opts); } catch { return new Date(iso).toLocaleDateString(undefined, opts); }
};

export default function TraderReports() {
  const { t } = useTranslation();
  const { show } = useToast();
  const params = useLocalSearchParams<{ gst?: string }>();
  const [query, setQuery] = useState(params.gst ?? "");
  // The query the results on screen belong to ("" = recent reports).
  const [searched, setSearched] = useState("");
  const [reports, setReports] = useState<TraderReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async (q: string) => {
    setLoading(true);
    setLoadError(false);
    try {
      setReports(q ? await traderReportsApi.search(q) : await traderReportsApi.recent());
      setSearched(q);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load((params.gst ?? "").trim()); }, [load, params.gst]);

  const runSearch = (raw = query) => {
    const q = raw.trim();
    if (q && q.length < 2) { show(t("traderReports.minChars"), "error"); return; }
    load(q);
  };

  const clearSearch = () => { setQuery(""); load(""); };

  const showGst = (gst: string) => { setQuery(gst); load(gst); };

  const remove = async (id: string) => {
    try {
      await traderReportsApi.remove(id);
      show(t("traderReports.deleted"), "success");
      load(searched);
    } catch (e: any) {
      show(e?.message || t("traderReports.deleteFailed"), "error");
    }
  };

  // A full, valid GST in the search box pre-fills the report form.
  const searchedGst = !gstError(searched, t) ? normalizeGst(searched) : "";
  const groups = searched ? groupByGst(reports) : [];

  return (
    <ScreenContainer>
      <Header title={t("traderReports.title")} />

      <View style={styles.top}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              testID="trader-search-input"
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => runSearch()}
              returnKeyType="search"
              placeholder={t("traderReports.searchPlaceholder")}
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              autoCorrect={false}
              style={styles.searchInput}
            />
            {!!query && (
              <TouchableOpacity onPress={clearSearch} hitSlop={10} testID="trader-search-clear">
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity style={styles.searchBtn} onPress={() => runSearch()} testID="trader-search-btn">
            <AppText variant="bodyMed" color={colors.background}>{t("traderReports.search")}</AppText>
          </TouchableOpacity>
        </View>

        <Button
          title={t("traderReports.addReport")}
          icon="add-circle-outline"
          variant="secondary"
          onPress={() => setFormOpen(true)}
          testID="trader-report-add"
          style={{ marginTop: 12 }}
        />
      </View>

      {loadError && <LoadError onRetry={() => load(searched)} />}

      {loading ? (
        <Loader />
      ) : searched ? (
        <FlatList
          data={groups}
          keyExtractor={(g) => g.gstNumber}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <AppText variant="caption" style={{ marginBottom: 8 }}>
              {t("traderReports.resultsFor", { query: searched, count: reports.length })}
            </AppText>
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="document-text-outline" size={36} color={colors.muted} />
              <AppText variant="bodyMed" style={{ marginTop: 10, textAlign: "center" }}>
                {t("traderReports.noResultsTitle", { query: searched })}
              </AppText>
              <AppText variant="caption" style={{ marginTop: 4, textAlign: "center" }}>
                {t("traderReports.noResultsBody")}
              </AppText>
            </View>
          }
          renderItem={({ item }) => <TraderCard group={item} onDelete={remove} />}
        />
      ) : (
        <FlatList
          data={reports}
          keyExtractor={(r) => r.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={<AppText variant="title" style={{ marginBottom: 10 }}>{t("traderReports.recent")}</AppText>}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="business-outline" size={36} color={colors.muted} />
              <AppText variant="bodyMed" style={{ marginTop: 10, textAlign: "center" }}>{t("traderReports.emptyTitle")}</AppText>
              <AppText variant="caption" style={{ marginTop: 4, textAlign: "center" }}>
                {t("traderReports.emptyBody")}
              </AppText>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <TouchableOpacity onPress={() => showGst(item.gstNumber)} testID={`trader-recent-${item.id}`}>
                <AppText variant="bodyMed" numberOfLines={1}>{item.companyName}</AppText>
                <AppText variant="mono" color={colors.primary} style={{ marginTop: 2 }}>
                  {t("traderReports.gst", { gst: item.gstNumber })} ›
                </AppText>
              </TouchableOpacity>
              <ReportBody report={item} onDelete={remove} />
            </View>
          )}
        />
      )}

      <ReportForm
        visible={formOpen}
        initialGst={searchedGst}
        onClose={() => setFormOpen(false)}
        onSubmitted={(gst) => { setFormOpen(false); showGst(gst); }}
      />
    </ScreenContainer>
  );
}

// ---------- search result: one company ----------
function TraderCard({ group, onDelete }: { group: TraderSummary; onDelete: (id: string) => void }) {
  const { t } = useTranslation();
  return (
    <View style={[styles.card, { marginBottom: 14 }]} testID={`trader-card-${group.gstNumber}`}>
      <AppText variant="subtitle" numberOfLines={2}>{group.companyName}</AppText>
      <AppText variant="mono" color={colors.muted} style={{ marginTop: 2 }}>{t("traderReports.gst", { gst: group.gstNumber })}</AppText>

      <View style={styles.summaryRow}>
        <Stars value={group.avgRating} size={18} />
        <AppText variant="bodyMed">{group.avgRating.toFixed(1)}</AppText>
        <AppText variant="caption">
          · {group.count === 1 ? t("traderReports.reportOne") : t("traderReports.reportMany", { count: group.count })}
        </AppText>
      </View>

      {group.tagCounts.length > 0 && (
        <View style={styles.tagWrap}>
          {group.tagCounts.map((tc) => <TagChip key={tc.id} id={tc.id} count={tc.count} />)}
        </View>
      )}

      <View style={styles.divider} />
      {group.reports.map((r, i) => (
        <View key={r.id} style={i > 0 ? styles.reportGap : undefined}>
          <ReportBody report={r} onDelete={onDelete} />
        </View>
      ))}
    </View>
  );
}

// ---------- one report: stars, date, tags, description ----------
function ReportBody({ report, onDelete }: { report: TraderReport; onDelete: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  return (
    <View style={{ marginTop: 8 }}>
      <View style={styles.reportHead}>
        <Stars value={report.rating} size={14} />
        <AppText variant="caption">{formatDate(report.createdAt, i18n.language)}</AppText>
        {report.isMine && (
          <TouchableOpacity
            onPress={() => (confirm ? onDelete(report.id) : setConfirm(true))}
            style={[styles.deleteBtn, confirm && { backgroundColor: colors.danger }]}
            testID={`trader-report-delete-${report.id}`}
          >
            <Ionicons name="trash-outline" size={13} color={confirm ? colors.background : colors.danger} />
            <AppText variant="caption" color={confirm ? colors.background : colors.danger}>
              {confirm ? t("traderReports.tapAgainDelete") : t("traderReports.yourReport")}
            </AppText>
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.tagWrap}>
        {report.tags.map((tag) => <TagChip key={tag} id={tag} />)}
      </View>
      {!!report.description && (
        <AppText variant="body" style={{ marginTop: 6 }}>{report.description}</AppText>
      )}
    </View>
  );
}

function TagChip({ id, count }: { id: string; count?: number }) {
  const { t } = useTranslation();
  const tag = traderTag(id);
  const good = !!tag?.good;
  return (
    <View style={[styles.tag, { backgroundColor: good ? colors.accentTint : colors.dangerTint }]}>
      <AppText variant="caption" color={good ? colors.accent : colors.danger} style={{ fontWeight: "700" }}>
        {t(`traderReports.tags.${id}`, { defaultValue: tag?.label ?? id })}{count && count > 1 ? ` · ${count}` : ""}
      </AppText>
    </View>
  );
}

function Stars({ value, size }: { value: number; size: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 1 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons
          key={n}
          name={value >= n ? "star" : value >= n - 0.5 ? "star-half" : "star-outline"}
          size={size}
          color={colors.secondary}
        />
      ))}
    </View>
  );
}

// ---------- "Add your report" popup ----------
// Messages are shown inline under each field (and server errors inside the
// popup), because a toast would sit behind the Modal and never be seen.
function ReportForm({ visible, initialGst, onClose, onSubmitted }: {
  visible: boolean;
  initialGst: string;
  onClose: () => void;
  onSubmitted: (gst: string) => void;
}) {
  const { t } = useTranslation();
  const { show } = useToast();
  const [companyName, setCompanyName] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  // Field errors only show after the first Submit tap, then update live.
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [serverError, setServerError] = useState("");

  // Fresh form each time it opens, with the searched GST filled in.
  useEffect(() => {
    if (!visible) return;
    setCompanyName(""); setGstNumber(initialGst); setRating(0); setTags([]); setDescription("");
    setSaving(false); setTriedSubmit(false); setServerError("");
  }, [visible, initialGst]);

  const toggleTag = (id: string) =>
    setTags((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const gst = normalizeGst(gstNumber);
  const input = { companyName, gstNumber: gst, rating, tags, description };
  const allErrors = traderReportErrors(input, t);
  const errors = triedSubmit ? allErrors : {};
  const gstMsg = errors.gstNumber;
  const otherPicked = tags.includes("other");
  const errorCount = Object.keys(allErrors).length;

  const submit = async () => {
    setTriedSubmit(true);
    setServerError("");
    if (errorCount > 0) return;
    setSaving(true);
    try {
      await traderReportsApi.create(input);
      show(t("traderReports.submitted"), "success");
      onSubmitted(gst);
    } catch (e: any) {
      // The API throws this fixed English message; show it in the app language.
      setServerError(e?.message === ALREADY_REPORTED_MESSAGE
        ? t("traderReports.alreadyReported")
        : e?.message || t("traderReports.submitFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer>
        <Header title={t("traderReports.addReport")} onBackPress={onClose} />
        <KeyboardAwareScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
          <View style={styles.notice}>
            <Ionicons name="eye-off-outline" size={16} color={colors.primary} />
            <AppText variant="caption" color={colors.primary} style={{ flex: 1 }}>
              {t("traderReports.anonNotice")}
            </AppText>
          </View>

          <Label text={t("traderReports.companyLabel")} required />
          <KeyboardAwareTextInput
            testID="trader-form-company"
            value={companyName}
            onChangeText={setCompanyName}
            placeholder={t("traderReports.companyPlaceholder")}
            placeholderTextColor={colors.muted}
            maxLength={COMPANY_MAX}
            style={[styles.input, !!errors.companyName && styles.inputError]}
          />
          <FieldHint
            error={errors.companyName}
            hint={t("traderReports.minCharsHint", { min: COMPANY_MIN })}
            counter={`${companyName.trim().length}/${COMPANY_MAX}`}
          />

          <Label text={t("traderReports.gstLabel")} required />
          <KeyboardAwareTextInput
            testID="trader-form-gst"
            value={gstNumber}
            onChangeText={(v) => setGstNumber(normalizeGst(v))}
            placeholder={t("traderReports.gstPlaceholder")}
            placeholderTextColor={colors.muted}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={GST_LENGTH}
            style={[styles.input, { fontFamily: fonts.mono }, !!gstMsg && styles.inputError]}
          />
          <FieldHint
            error={gstMsg}
            hint={t("traderReports.minCharsHint", { min: GST_LENGTH })}
            counter={`${gst.length}/${GST_LENGTH}`}
          />

          <Label text={t("traderReports.ratingLabel")} required />
          <View style={styles.starPick}>
            {[1, 2, 3, 4, 5].map((n) => (
              <TouchableOpacity key={n} onPress={() => setRating(n)} hitSlop={6} testID={`trader-form-star-${n}`}>
                <Ionicons name={rating >= n ? "star" : "star-outline"} size={34} color={colors.secondary} />
              </TouchableOpacity>
            ))}
          </View>
          <FieldHint
            error={errors.rating}
            hint={rating
              ? t("traderReports.ratingSelected", { n: rating, word: t(`traderReports.ratingWords.${rating}`) })
              : t("traderReports.ratingHint")}
          />

          <Label text={t("traderReports.problemsLabel")} />
          <View style={styles.tagWrap}>
            {TRADER_TAGS.filter((tag) => !tag.good && !tag.retired).map((tag) => (
              <SelectChip key={tag.id} id={tag.id} label={t(`traderReports.tags.${tag.id}`)} good={false} selected={tags.includes(tag.id)} onPress={toggleTag} />
            ))}
          </View>

          <Label text={t("traderReports.goodLabel")} />
          <View style={styles.tagWrap}>
            {TRADER_TAGS.filter((tag) => tag.good && !tag.retired).map((tag) => (
              <SelectChip key={tag.id} id={tag.id} label={t(`traderReports.tags.${tag.id}`)} good selected={tags.includes(tag.id)} onPress={toggleTag} />
            ))}
          </View>
          <FieldHint
            error={errors.tags}
            hint={tags.length ? t("traderReports.tagsSelected", { count: tags.length }) : t("traderReports.tagsHint")}
          />

          <Label text={otherPicked ? t("traderReports.describeLabel") : t("traderReports.detailsLabel")} required={otherPicked} />
          <KeyboardAwareTextInput
            testID="trader-form-description"
            value={description}
            onChangeText={setDescription}
            placeholder={t("traderReports.descPlaceholder")}
            placeholderTextColor={colors.muted}
            multiline
            maxLength={DESC_MAX}
            style={[styles.input, styles.textArea, !!errors.description && styles.inputError]}
          />
          <FieldHint
            error={errors.description}
            hint={otherPicked
              ? t("traderReports.descHintOther", { min: OTHER_DESC_MIN })
              : t("traderReports.descHintOptional", { max: DESC_MAX })}
            counter={`${description.length}/${DESC_MAX}`}
          />

          {triedSubmit && errorCount > 0 && (
            <View style={styles.formError} testID="trader-form-errors">
              <Ionicons name="alert-circle" size={16} color={colors.danger} />
              <AppText variant="caption" color={colors.danger} style={{ flex: 1 }}>
                {t("traderReports.fixFields")}
              </AppText>
            </View>
          )}
          {!!serverError && (
            <View style={styles.formError} testID="trader-form-server-error">
              <Ionicons name="alert-circle" size={16} color={colors.danger} />
              <AppText variant="caption" color={colors.danger} style={{ flex: 1 }}>{serverError}</AppText>
            </View>
          )}

          <Button
            title={t("traderReports.submit")}
            variant="secondary"
            loading={saving}
            onPress={submit}
            testID="trader-form-submit"
            style={{ marginTop: 16 }}
          />
        </KeyboardAwareScrollView>
      </ScreenContainer>
    </Modal>
  );
}

// Grey rule text under a field, replaced by a red message when invalid,
// with an optional character counter on the right.
function FieldHint({ error, hint, counter }: { error?: string; hint: string; counter?: string }) {
  return (
    <View style={styles.hintRow}>
      {!!error && <Ionicons name="alert-circle" size={13} color={colors.danger} style={{ marginTop: 1 }} />}
      <AppText variant="caption" color={error ? colors.danger : colors.muted} style={{ flex: 1 }}>
        {error ?? hint}
      </AppText>
      {!!counter && (
        <AppText variant="caption" color={error ? colors.danger : colors.muted}>{counter}</AppText>
      )}
    </View>
  );
}

function SelectChip({ id, label, good, selected, onPress }: {
  id: string; label: string; good: boolean; selected: boolean; onPress: (id: string) => void;
}) {
  const tone = good ? colors.accent : colors.danger;
  return (
    <TouchableOpacity
      onPress={() => onPress(id)}
      style={[styles.selectChip, selected && { backgroundColor: tone, borderColor: tone }]}
      testID={`trader-form-tag-${id}`}
    >
      {selected && <Ionicons name="checkmark" size={14} color={colors.background} />}
      <AppText variant="bodyMed" color={selected ? colors.background : colors.ink} style={{ fontSize: 14 }}>
        {label}
      </AppText>
    </TouchableOpacity>
  );
}

function Label({ text, required }: { text: string; required?: boolean }) {
  return (
    <AppText variant="caption" style={{ marginTop: 16, marginBottom: 6, color: colors.ink }}>
      {text}{required && <AppText variant="caption" color={colors.danger}> *</AppText>}
    </AppText>
  );
}

const styles = StyleSheet.create({
  top: { padding: 16, paddingBottom: 8 },
  searchRow: { flexDirection: "row", gap: 8 },
  searchBox: {
    flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 12, height: 48, backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.ink, height: "100%" },
  searchBtn: {
    height: 48, paddingHorizontal: 16, borderRadius: radius.md,
    backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
  },
  list: { padding: 16, paddingTop: 8, paddingBottom: 32 },
  card: {
    padding: space.md, backgroundColor: colors.surface, marginBottom: 10,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
  },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  tagWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  divider: { height: 1, backgroundColor: colors.border, marginTop: 12 },
  reportGap: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 10, paddingTop: 2 },
  reportHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  deleteBtn: {
    marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.dangerTint,
  },
  empty: { alignItems: "center", paddingVertical: 40, paddingHorizontal: 24 },
  notice: {
    flexDirection: "row", gap: 8, alignItems: "center",
    padding: 10, borderRadius: radius.md, backgroundColor: colors.primaryTint,
  },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: 14, height: 48, fontFamily: fonts.body, fontSize: 15,
    color: colors.ink, backgroundColor: colors.surface,
  },
  textArea: { height: 110, paddingTop: 12, textAlignVertical: "top" },
  inputError: { borderColor: colors.danger },
  hintRow: { flexDirection: "row", alignItems: "flex-start", gap: 4, marginTop: 4 },
  formError: {
    flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16,
    padding: 10, borderRadius: radius.md, backgroundColor: colors.dangerTint,
  },
  starPick: { flexDirection: "row", gap: 8 },
  selectChip: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
});
