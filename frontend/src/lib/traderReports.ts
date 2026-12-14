// Trader reports: shared tags, GST helpers and grouping used by the
// Trader Reports screen and both API adapters.

import type { TraderReport } from "./types";

// Keep ids in sync with the check constraint in supabase/trader-reports.sql.
// `retired` tags can no longer be picked in the form, but older reports that
// carry them still show them.
export const TRADER_TAGS: readonly { id: string; label: string; good: boolean; retired?: boolean }[] = [
  { id: "payment_delay", label: "Payment delay", good: false },
  { id: "payment_not_paid", label: "Payment not paid", good: false },
  { id: "bad_quality", label: "Bad quality of work", good: false, retired: true },
  { id: "late_delivery", label: "Late delivery", good: false, retired: true },
  { id: "rude_behaviour", label: "Rude behaviour", good: false },
  { id: "fraud", label: "Fraud / cheating", good: false },
  { id: "on_time_payment", label: "On-time payment", good: true },
  { id: "good_quality", label: "Good quality work", good: true, retired: true },
  { id: "good_behaviour", label: "Good behaviour", good: true },
  { id: "other", label: "Other", good: false },
];

const TAG_BY_ID = new Map<string, typeof TRADER_TAGS[number]>(TRADER_TAGS.map((t) => [t.id, t]));
export const traderTag = (id: string) => TAG_BY_ID.get(id);

// ---------- GST number ----------
// Only "required" + length is checked (client asked for no format rules).
export const GST_LENGTH = 15;

// Uppercase, letters/digits only — so "24abc de…" and "24ABCDE…" match in search.
export const normalizeGst = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, "");

// Translate function from useTranslation() — messages follow the app language.
export type Translate = (key: string, options?: Record<string, unknown>) => string;

export function gstError(raw: string, t: Translate): string | null {
  const g = normalizeGst(raw);
  if (!g) return t("traderReports.errors.gstRequired");
  if (g.length < GST_LENGTH) return t("traderReports.errors.gstMin", { min: GST_LENGTH, len: g.length });
  return null;
}

// ---------- grouping for display ----------
export type TraderSummary = {
  gstNumber: string;
  companyName: string; // from the newest report
  avgRating: number;
  count: number;
  tagCounts: { id: string; count: number }[]; // most-reported first
  reports: TraderReport[]; // newest first
};

export function groupByGst(reports: TraderReport[]): TraderSummary[] {
  const groups = new Map<string, TraderReport[]>();
  for (const r of reports) {
    const list = groups.get(r.gstNumber) ?? [];
    list.push(r);
    groups.set(r.gstNumber, list);
  }
  return [...groups.entries()].map(([gstNumber, list]) => {
    list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    const counts = new Map<string, number>();
    list.forEach((r) => r.tags.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
    return {
      gstNumber,
      companyName: list[0].companyName,
      avgRating: Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10,
      count: list.length,
      tagCounts: [...counts.entries()].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count),
      reports: list,
    };
  }).sort((a, b) => b.count - a.count);
}

// Search box input is matched against BOTH the GST number (prefix, after the
// same normalizing as when saving, so spaces/dashes/lowercase don't matter)
// and the company name. Guessing which one was typed broke GST searches for
// GSTs without digits once format rules were dropped.
export function parseTraderQuery(raw: string): { gstPrefix?: string; name: string } | null {
  const name = raw.trim();
  if (name.length < 2) return null;
  const g = normalizeGst(name);
  return { gstPrefix: g.length >= 2 ? g : undefined, name };
}

export type NewTraderReport = Omit<TraderReport, "id" | "isMine" | "createdAt">;

export const ALREADY_REPORTED_MESSAGE =
  "You have already reported this GST number. Delete your old report to add a new one.";

// Limits shared by the form hints, validation and the DB check constraints.
export const COMPANY_MIN = 2;
export const COMPANY_MAX = 120;
export const OTHER_DESC_MIN = 5;
export const DESC_MAX = 1000;

export type TraderReportField = "companyName" | "gstNumber" | "rating" | "tags" | "description";

// One message per invalid field, shown under that field in the form.
export function traderReportErrors(r: NewTraderReport, t: Translate): Partial<Record<TraderReportField, string>> {
  const errors: Partial<Record<TraderReportField, string>> = {};
  const name = r.companyName.trim();
  if (!name) errors.companyName = t("traderReports.errors.companyRequired");
  else if (name.length < COMPANY_MIN) errors.companyName = t("traderReports.errors.minChars", { min: COMPANY_MIN });
  const gst = gstError(r.gstNumber, t);
  if (gst) errors.gstNumber = gst;
  if (r.rating < 1 || r.rating > 5) errors.rating = t("traderReports.errors.ratingRequired");
  if (r.tags.length === 0) errors.tags = t("traderReports.errors.tagsRequired");
  const desc = r.description.trim();
  if (r.tags.includes("other") && desc.length < OTHER_DESC_MIN) {
    errors.description = desc
      ? t("traderReports.errors.otherMin", { min: OTHER_DESC_MIN, len: desc.length })
      : t("traderReports.errors.otherRequired");
  } else if (r.description.length > DESC_MAX) {
    errors.description = t("traderReports.errors.descMax", { max: DESC_MAX });
  }
  return errors;
}
