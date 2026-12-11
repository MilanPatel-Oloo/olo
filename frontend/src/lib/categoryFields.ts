// Helpers for admin-defined category fields (Category.filterFields).
// The admin defines fields once per category; the Post Ad form, search and
// category filters, and the listing Details block all render from them, so a
// new category (e.g. Bike → KM Driven, Fuel Type…) needs no code changes.

import type { Category, FilterField, Listing } from "./types";

export const FIELD_TYPE_LABELS: Record<FilterField["type"], string> = {
  text: "Text",
  number: "Number",
  dropdown: "Dropdown",
  boolean: "Yes / No",
};

export const BOOLEAN_OPTIONS = ["Yes", "No"];

function camelWords(text: string): string {
  const words = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  return words.map((w, i) => (i === 0 ? w : w[0].toUpperCase() + w.slice(1))).join("");
}

function dedupe(base: string, taken: string[], sep = "") {
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}${sep}${n}`)) n++;
  return `${base}${sep}${n}`;
}

// "KM Driven" → "kmDriven". Labels with no latin letters (e.g. Hindi) fall
// back to "field", "field2"…
export function makeFieldKey(label: string, taken: string[]): string {
  let base = camelWords(label) || "field";
  if (/^[0-9]/.test(base)) base = `f${base}`;
  return dedupe(base, taken);
}

// "Two Wheelers" → "two-wheelers"
export function makeSlug(name: string, taken: string[]): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "category";
  return dedupe(base, taken, "-");
}

// Splits "Petrol, Diesel\nCNG" into unique, trimmed options.
export function parseOptions(text: string): string[] {
  const seen = new Set<string>();
  return text.split(/[,\n]/).map((o) => o.trim()).filter((o) => {
    const k = o.toLowerCase();
    if (!o || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// Returns an error message, or null when the category is valid to save.
export function validateCategory(c: Pick<Category, "name" | "subcategories" | "filterFields">): string | null {
  if (!c.name.trim()) return "Category name is required.";
  const subNames = c.subcategories.map((s) => s.name.trim().toLowerCase());
  if (subNames.some((s) => !s)) return "Subcategory names can't be empty.";
  if (new Set(subNames).size !== subNames.length) return "Subcategory names must be unique.";
  const keys = new Set<string>();
  for (const f of c.filterFields) {
    if (!f.label.trim()) return "Every field needs a label.";
    if (keys.has(f.key)) return `Duplicate field "${f.label}".`;
    keys.add(f.key);
    if (f.type === "dropdown" && !(f.options?.length)) return `"${f.label}" needs at least one option.`;
  }
  return null;
}

// Form label: "KM Driven (km) *". Pass `label` to show a translated one.
export function fieldLabel(f: FilterField, label = f.label): string {
  return `${label}${f.unit ? ` (${f.unit})` : ""}${f.required ? " *" : ""}`;
}

// Display value: "25000" + unit "km" → "25000 km". `showOption` translates
// dropdown values (stored in English).
export function formatFieldValue(
  f: FilterField | undefined, raw: string | undefined, showOption: (v: string) => string = (v) => v,
): string {
  const v = (raw ?? "").trim();
  if (!v) return "";
  if (f?.type === "number" && f.unit) return `${v} ${f.unit}`;
  return f?.type === "dropdown" ? showOption(v) : v;
}

export function missingRequiredFields(fields: FilterField[], values: Record<string, string>): FilterField[] {
  return fields.filter((f) => f.required && !(values[f.key] ?? "").trim());
}

// ---------- Filtering ----------
// equals → dropdown / Yes-No, contains → text, min/max → number.
export type FieldFilter = { equals?: string; contains?: string; min?: number; max?: number };
export type FieldFilters = Record<string, FieldFilter>;

function parseNumber(raw: string | undefined): number | null {
  const cleaned = (raw ?? "").replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return isNaN(n) ? null : n;
}

export function matchesFieldFilters(listing: Listing, filters: FieldFilters): boolean {
  return Object.entries(filters).every(([key, f]) => {
    const raw = listing.customFields?.[key] ?? "";
    if (f.equals && raw.trim().toLowerCase() !== f.equals.toLowerCase()) return false;
    if (f.contains && !raw.toLowerCase().includes(f.contains.toLowerCase())) return false;
    if (f.min != null || f.max != null) {
      const n = parseNumber(raw);
      if (n == null) return false;
      if (f.min != null && n < f.min) return false;
      if (f.max != null && n > f.max) return false;
    }
    return true;
  });
}

export function activeFilterCount(filters: FieldFilters): number {
  return Object.values(filters).filter((f) => f.equals || f.contains || f.min != null || f.max != null).length;
}
