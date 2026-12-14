// Helpers for admin-defined category fields (Category.filterFields).
// The admin defines fields once per category; the Post Ad form, search and
// category filters, and the listing Details block all render from them, so a
// new category (e.g. Bike → KM Driven, Fuel Type…) needs no code changes.

import type { Category, FilterField, Listing, Subcategory } from "./types";
import { SERVICE_FIELD_KEYS, serviceFields, serviceHasCondition, servicePricing } from "./serviceFields";

export const FIELD_TYPE_LABELS: Record<FilterField["type"], string> = {
  text: "Text",
  number: "Number",
  dropdown: "Dropdown",
  boolean: "Yes / No",
};

export const BOOLEAN_OPTIONS = ["Yes", "No"];

// ---------- Embroidery Machine ----------
// The Embroidery Machine category always starts with two fields, whether or
// not the admin has added them in the database. The Post Ad form shows them
// where the Title box is for other categories:
//   Machine Type     — one of Multi Head / Sequence Single / Beads
//   Sequence Device  — Single / Double / None
// A Sequence Device field already in the database (label containing
// "sequen") is reused, keeping its key so old ads still match, with its
// options set to Single / Double / None.
export const EMBROIDERY_TYPE_KEY = "machineType";
const EMBROIDERY_TYPE_FIELD: FilterField = {
  key: EMBROIDERY_TYPE_KEY,
  label: "Machine Type",
  labelI18n: { hi: "मशीन टाइप", gu: "મશીન ટાઇપ" },
  type: "dropdown",
  options: ["Multi Head", "Sequence Single", "Beads"],
  optionsI18n: {
    "Multi Head": { hi: "मल्टी हेड", gu: "મલ્ટી હેડ" },
    "Sequence Single": { hi: "सीक्वेंस सिंगल", gu: "સિક્વન્સ સિંગલ" },
    Beads: { hi: "बीड्स", gu: "બીડ્સ" },
  },
  filterable: true,
};
const SEQUENCE_DEVICE_FIELD: FilterField = {
  key: "sequenceDevice",
  label: "Sequence Device",
  labelI18n: { hi: "सीक्वेंस डिवाइस", gu: "સિક્વન્સ ડિવાઇસ" },
  type: "dropdown",
  options: ["Single", "Double", "None"],
  filterable: true,
};
const SDN_I18N = {
  Single: { hi: "सिंगल", gu: "સિંગલ" },
  Double: { hi: "डबल", gu: "ડબલ" },
  None: { hi: "कोई नहीं", gu: "કોઈ નહીં" },
};

export const isEmbroidery = (c?: Pick<Category, "id" | "slug" | "name">) =>
  !!c && [c.id, c.slug ?? "", c.name].some((v) => /embroider/i.test(v));

const isSequenceField = (f: FilterField) =>
  f.key === SEQUENCE_DEVICE_FIELD.key || /sequen/i.test(f.label);

// Puts Machine Type and Sequence Device first on the Embroidery Machine category.
export function withEmbroideryFields<T extends Category>(c: T): T {
  if (!isEmbroidery(c)) return c;
  const fields = c.filterFields ?? [];
  const type = fields.find((f) => f.key === EMBROIDERY_TYPE_KEY) ?? EMBROIDERY_TYPE_FIELD;
  const dbSeq = fields.find(isSequenceField);
  const seq: FilterField = {
    ...(dbSeq ?? SEQUENCE_DEVICE_FIELD),
    type: "dropdown",
    options: SEQUENCE_DEVICE_FIELD.options,
    optionsI18n: SDN_I18N,
    allowCustom: false,
  };
  const rest = fields.filter((f) => f !== dbSeq && f.key !== EMBROIDERY_TYPE_KEY);
  return { ...c, filterFields: [type, seq, ...rest] };
}

// ---------- Property ----------
// Property ads have no Brand new / Used condition and no furniture or BHK field,
// Godown and Industrial aren't offered as subcategories, and there is always
// an Area (sq ft) field. Applied in code so it holds whatever the database has.
const matchesCat = (c: Pick<Category, "id" | "slug" | "name"> | undefined, re: RegExp) =>
  !!c && [c.id, c.slug ?? "", c.name].some((v) => re.test(v));
export const isProperty = (c?: Pick<Category, "id" | "slug" | "name">) => matchesCat(c, /^propert/i);
export const isLabour = (c?: Pick<Category, "id" | "slug" | "name">) => matchesCat(c, /operator|labou?r/i);
// Property and Operator / Labour ads have no Brand new / Used condition;
// in Services only the subcategories that sell parts have one.
export const hasCondition = (c?: Pick<Category, "id" | "slug" | "name">, sub?: Subcategory) => {
  if (isProperty(c) || isLabour(c)) return false;
  if (isServices(c)) return serviceHasCondition(sub);
  return true;
};

// "per Day", "per Trip"… from a Services ad's Charged Per field; "" if none.
export function chargedPerText(c: Category | undefined, subId: string | undefined, values: Record<string, string>): string {
  const f = (c?.filterFields ?? []).find((x) => /ChargedPer$/.test(x.key) && isFieldVisible(x, values, subId));
  const v = f ? (values[f.key] ?? "").trim() : "";
  return v ? `per ${v}` : "";
}

// What the Price step asks for: Labour → expected monthly salary; Services
// jobs (Crane, Engineer…) → charges; everything else → price.
export type PriceKind = "price" | "salary" | "charges";
export function priceKind(c?: Pick<Category, "id" | "slug" | "name">, sub?: Subcategory): PriceKind {
  if (isLabour(c)) return "salary";
  if (isServices(c)) return servicePricing(sub);
  return "price";
}

const AREA_FIELD: FilterField = {
  key: "areaSqft",
  label: "Area",
  labelI18n: { hi: "क्षेत्रफल", gu: "ક્ષેત્રફળ" },
  type: "number",
  unit: "sq ft",
  filterable: true,
};
const isAreaField = (f: FilterField) => /\barea\b|sq\.?\s*f|square/i.test(`${f.label} ${f.unit ?? ""}`);

function withPropertyRules<T extends Category>(c: T): T {
  if (!isProperty(c)) return c;
  const subcategories = (c.subcategories ?? []).filter((s) => !/godown|industrial/i.test(`${s.id} ${s.name}`));
  let fields = (c.filterFields ?? []).filter((f) => !/furni|bhk/i.test(`${f.key} ${f.label}`));
  const area = fields.find(isAreaField);
  if (!area) fields = [AREA_FIELD, ...fields];
  else if (area.type === "number" && !area.unit) fields = fields.map((f) => (f === area ? { ...f, unit: "sq ft" } : f));
  return { ...c, subcategories, filterFields: fields };
}

// ---------- Operator / Labour ----------
// "What is this karigar for?": Work Type, plus Embroidery Type (Multi Head /
// Sequence / Beads) when the work is Embroidery Machine. Both come first.
const LABOUR_WORK_FIELD: FilterField = {
  key: "workType",
  label: "Work Type",
  labelI18n: { hi: "काम का प्रकार", gu: "કામનો પ્રકાર" },
  type: "dropdown",
  options: ["Embroidery Machine", "Stitching", "Roll Polish", "Weaving"],
  optionsI18n: {
    "Embroidery Machine": { hi: "एम्ब्रॉयडरी मशीन", gu: "એમ્બ્રોઇડરી મશીન" },
    Stitching: { hi: "सिलाई", gu: "સિલાઈ" },
    "Roll Polish": { hi: "रोल पॉलिश", gu: "રોલ પોલિશ" },
    Weaving: { hi: "बुनाई", gu: "વણાટ" },
  },
  required: true,
  filterable: true,
};
const LABOUR_EMBROIDERY_FIELD: FilterField = {
  key: "embroideryType",
  label: "Embroidery Type",
  labelI18n: { hi: "एम्ब्रॉयडरी का प्रकार", gu: "એમ્બ્રોઇડરીનો પ્રકાર" },
  type: "dropdown",
  options: ["Multi Head", "Sequence", "Beads"],
  optionsI18n: {
    "Multi Head": { hi: "मल्टी हेड", gu: "મલ્ટી હેડ" },
    Sequence: { hi: "सीक्वेंस", gu: "સિક્વન્સ" },
    Beads: { hi: "बीड्स", gu: "બીડ્સ" },
  },
  required: true,
  filterable: true,
  showIf: { key: "workType", equals: "Embroidery Machine" },
};

// Years + Months boxes, so a few months' experience can be entered too.
const LABOUR_EXPERIENCE_FIELD: FilterField = {
  key: "experienceYears",
  label: "Experience",
  labelI18n: { hi: "अनुभव", gu: "અનુભવ" },
  type: "text",
  input: "yearsMonths",
};

const LABOUR_COMPANY_FIELD: FilterField = {
  key: "previousCompany",
  label: "Previous Experience Company Name",
  labelI18n: { hi: "पिछले अनुभव वाली कंपनी का नाम", gu: "અગાઉના અનુભવવાળી કંપનીનું નામ" },
  type: "text",
};

// Work Type, Embroidery Type, Experience, Previous Company, then the rest.
// An experience field already in the database (label containing "experi")
// is reused instead of adding one; any Skills field is dropped.
function withLabourFields<T extends Category>(c: T): T {
  if (!isLabour(c)) return c;
  const fields = (c.filterFields ?? []).filter((f) => !/skill/i.test(`${f.key} ${f.label}`));
  const dbExperience = fields.find((f) => f.key === LABOUR_EXPERIENCE_FIELD.key || /experi/i.test(f.label));
  // Always the Years + Months boxes, whatever type the database field has.
  const experience: FilterField = dbExperience
    ? { ...LABOUR_EXPERIENCE_FIELD, key: dbExperience.key, required: dbExperience.required }
    : LABOUR_EXPERIENCE_FIELD;
  const own = new Set([LABOUR_WORK_FIELD.key, LABOUR_EMBROIDERY_FIELD.key, experience.key, LABOUR_COMPANY_FIELD.key]);
  const rest = fields.filter((f) => !own.has(f.key));
  return {
    ...c,
    filterFields: [LABOUR_WORK_FIELD, LABOUR_EMBROIDERY_FIELD, experience, LABOUR_COMPANY_FIELD, ...rest],
  };
}

// ---------- Services ----------
// Services and Operator / Labour ads have no photos. Services always offers
// Rickshaw Transportation and Embroidery Parts as subcategories (added before "Other…" when missing).
export const isServices = (c?: Pick<Category, "id" | "slug" | "name">) => matchesCat(c, /^services?$/i);
export const needsPhotos = (c?: Pick<Category, "id" | "slug" | "name">) => !isServices(c) && !isLabour(c);

const SERVICES_EXTRA_SUBS: Subcategory[] = [
  { id: "rickshaw-transportation", name: "Rickshaw Transportation",
    nameI18n: { hi: "रिक्शा ट्रांसपोर्टेशन", gu: "રિક્ષા ટ્રાન્સપોર્ટેશન" } },
  { id: "embroidery-parts", name: "Embroidery Parts",
    nameI18n: { hi: "एम्ब्रॉयडरी पार्ट्स", gu: "એમ્બ્રોઇડરી પાર્ટ્સ" } },
];

// Each subcategory also gets its own detail fields (see serviceFields.ts).
function withServicesRules<T extends Category>(c: T): T {
  if (!isServices(c)) return c;
  let subs = c.subcategories ?? [];
  const missing = SERVICES_EXTRA_SUBS.filter((x) =>
    !subs.some((s) => s.id === x.id || s.name.trim().toLowerCase() === x.name.toLowerCase()));
  if (missing.length > 0) {
    const otherAt = subs.findIndex((s) => /^other\b/i.test(s.id) || /^other\b/i.test(s.name.trim()));
    const at = otherAt === -1 ? subs.length : otherAt;
    subs = [...subs.slice(0, at), ...missing, ...subs.slice(at)];
  }
  const rest = (c.filterFields ?? []).filter((f) => !SERVICE_FIELD_KEYS.has(f.key));
  return { ...c, subcategories: subs, filterFields: [...serviceFields(subs), ...rest] };
}

// ---------- Stitching / Weaving Machine ----------
// For these the seller adds photos first and picks the subcategory after.
export const subcategoryAfterPhotos = (c?: Pick<Category, "id" | "slug" | "name">) => matchesCat(c, /stitch|weav/i);

// Every per-category rule above, applied when categories are loaded.
export function applyCategoryRules<T extends Category>(c: T): T {
  return withServicesRules(withLabourFields(withPropertyRules(withEmbroideryFields(c))));
}

// ---------- Experience (years + months) ----------
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// { years: "2", months: "6" } → "2 years 6 months"; "" when both are empty/0.
export function joinYearsMonths(years: string, months: string): string {
  const y = Number(years || 0);
  const m = Number(months || 0);
  return [y > 0 && plural(y, "year"), m > 0 && plural(m, "month")].filter(Boolean).join(" ");
}

// Stored experience for display; older ads saved a bare number of years ("5").
export function formatExperience(raw: string | undefined): string {
  const v = (raw ?? "").trim();
  if (/^\d+(\.\d+)?$/.test(v)) return plural(Number(v), "year");
  return v;
}

// ---------- Title ----------
// Embroidery Machine and Operator / Labour ads have no Title box: the title
// is built from their type fields, which the Post Ad form shows in its place.
export const hasAutoTitle = (c?: Pick<Category, "id" | "slug" | "name">) => isEmbroidery(c) || isLabour(c);

// Keys of the fields shown where the Title box would be, for a category
// passed through applyCategoryRules.
export function titleFieldKeys(c?: Category): Set<string> {
  if (c && isEmbroidery(c)) return new Set(c.filterFields.slice(0, 2).map((f) => f.key));
  if (c && isLabour(c)) return new Set([LABOUR_WORK_FIELD.key, LABOUR_EMBROIDERY_FIELD.key]);
  return new Set();
}

// e.g. "Multi Head Embroidery Machine - 12 Head" or
// "Multi Head Embroidery Machine Operator - 5 years experience".
export function buildAutoTitle(c: Category, subName: string | undefined, values: Record<string, string>): string {
  const v = (key: string) => (values[key] ?? "").trim();
  if (isLabour(c)) {
    const work = v(LABOUR_WORK_FIELD.key);
    const emb = work === "Embroidery Machine" ? v(LABOUR_EMBROIDERY_FIELD.key) : "";
    const expField = c.filterFields.find((f) => f.key === LABOUR_EXPERIENCE_FIELD.key || /experi/i.test(f.label));
    const exp = expField ? formatExperience(v(expField.key)) : "";
    const who = work ? `${emb ? `${emb} ` : ""}${work} Operator` : c.name;
    return [who, subName, exp && `${exp} experience`].filter(Boolean).join(" - ");
  }
  const headField = c.filterFields.find((f) => /^(no\.? of )?heads?$/i.test(f.label.trim()));
  const head = headField ? v(headField.key) : "";
  const type = v(EMBROIDERY_TYPE_KEY);
  return [`${type ? `${type} ` : ""}${c.name}`, subName, head && `${head} Head`].filter(Boolean).join(" - ");
}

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
  if (f?.input === "yearsMonths") return formatExperience(v);
  if (f?.type === "number" && f.unit) return `${v} ${f.unit}`;
  return f?.type === "dropdown" ? showOption(v) : v;
}

// False for a field of another subcategory (forSubs), or whose showIf
// condition isn't met by the other values.
export function isFieldVisible(f: FilterField, values: Record<string, string>, subId?: string): boolean {
  if (f.forSubs && !(subId && f.forSubs.includes(subId))) return false;
  return !f.showIf || (values[f.showIf.key] ?? "") === f.showIf.equals;
}

export function missingRequiredFields(
  fields: FilterField[], values: Record<string, string>, subId?: string,
): FilterField[] {
  return fields.filter((f) => f.required && isFieldVisible(f, values, subId) && !(values[f.key] ?? "").trim());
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
