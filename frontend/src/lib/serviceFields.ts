// Services: each subcategory (Crane, Engineer, Electrician…) has its own
// detail fields. They are added to the Services category in code (see
// withServicesRules in categoryFields.ts) with `forSubs` set to that
// subcategory's id, so the Post Ad form, the category page filters and the
// listing details only show a subcategory's own fields.
//
// Subcategories are matched by name (or id), since admins can rename ids.

import type { FilterField, Subcategory, Translations } from "./types";

// How a subcategory is priced: a plain price (things sold) or charges for a
// job, with a "Charged Per" field (Hour, Day, Trip…) to go with it.
export type ServicePricing = "price" | "charges";

type ServiceSpec = {
  match: RegExp;
  pricing: ServicePricing;
  condition?: boolean; // offers Brand new / Used (parts sold)
  fields: FilterField[];
};

type Opts = Partial<Pick<FilterField, "required" | "allowCustom" | "filterable" | "unit">>;

const dropdown = (key: string, label: string, labelI18n: Translations, options: string[], o: Opts = {}): FilterField =>
  ({ key, label, labelI18n, type: "dropdown", options, filterable: true, ...o });
const text = (key: string, label: string, labelI18n: Translations, o: Opts = {}): FilterField =>
  ({ key, label, labelI18n, type: "text", ...o });
const num = (key: string, label: string, labelI18n: Translations, unit: string, o: Opts = {}): FilterField =>
  ({ key, label, labelI18n, type: "number", unit, filterable: true, ...o });
const yesNo = (key: string, label: string, labelI18n: Translations, o: Opts = {}): FilterField =>
  ({ key, label, labelI18n, type: "boolean", filterable: true, ...o });
const chargedPer = (key: string, options: string[]): FilterField =>
  dropdown(key, "Charged Per", { hi: "चार्ज किस हिसाब से", gu: "ચાર્જ શેના હિસાબે" }, options, { required: true });

const experience: FilterField = {
  key: "serviceExperience",
  label: "Experience",
  labelI18n: { hi: "अनुभव", gu: "અનુભવ" },
  type: "text",
  input: "yearsMonths",
};
const availability = dropdown(
  "serviceAvailability", "Availability", { hi: "उपलब्धता", gu: "ઉપલબ્ધતા" },
  ["24x7", "Day Time", "Night Time", "On Call"],
);

const SPECS: ServiceSpec[] = [
  {
    match: /crane/i,
    pricing: "charges",
    fields: [
      dropdown("craneType", "Crane Type", { hi: "क्रेन का प्रकार", gu: "ક્રેનનો પ્રકાર" },
        ["Hydra", "Mobile Crane", "Tower Crane", "Forklift", "Chain Pulley"], { required: true, allowCustom: true }),
      num("craneCapacity", "Lifting Capacity", { hi: "उठाने की क्षमता", gu: "ઉપાડવાની ક્ષમતા" }, "ton", { required: true }),
      dropdown("craneWork", "Work", { hi: "काम", gu: "કામ" },
        ["Machine Shifting", "Loading / Unloading", "Construction"], { allowCustom: true }),
      chargedPer("craneChargedPer", ["Hour", "Day", "Trip"]),
    ],
  },
  {
    match: /engineer/i,
    pricing: "charges",
    fields: [
      dropdown("engineerFor", "Engineer For", { hi: "किस मशीन के इंजीनियर", gu: "કયા મશીનના એન્જિનિયર" },
        ["Embroidery Machine", "Stitching Machine", "Weaving / Loom", "Hot Fix Machine", "Computer / Software"],
        { required: true, allowCustom: true }),
      text("engineerBrands", "Machine Brands", { hi: "मशीन ब्रांड", gu: "મશીન બ્રાન્ડ" }),
      experience,
      availability,
      chargedPer("engineerChargedPer", ["Visit", "Hour", "Day", "Year (AMC)"]),
    ],
  },
  {
    match: /electric/i,
    pricing: "charges",
    fields: [
      dropdown("electricianWork", "Work Type", { hi: "काम का प्रकार", gu: "કામનો પ્રકાર" },
        ["Industrial Wiring", "Machine Wiring", "Motor / Panel Repair", "House Wiring", "Solar Installation"],
        { required: true, allowCustom: true }),
      experience,
      yesNo("electricianLicensed", "Govt. Licensed", { hi: "सरकारी लाइसेंस", gu: "સરકારી લાઇસન્સ" }),
      availability,
      chargedPer("electricianChargedPer", ["Visit", "Hour", "Day", "Contract"]),
    ],
  },
  {
    match: /thread/i,
    pricing: "price",
    fields: [
      dropdown("threadType", "Thread Type", { hi: "धागे का प्रकार", gu: "દોરાનો પ્રકાર" },
        ["Embroidery Thread", "Zari", "Polyester", "Viscose", "Cotton", "Nylon"], { required: true, allowCustom: true }),
      text("threadBrands", "Brands", { hi: "ब्रांड", gu: "બ્રાન્ડ" }),
      num("threadMinOrder", "Minimum Order", { hi: "न्यूनतम ऑर्डर", gu: "ઓછામાં ઓછો ઓર્ડર" }, "kg"),
      yesNo("threadDelivery", "Delivery Available", { hi: "डिलीवरी उपलब्ध", gu: "ડિલિવરી ઉપલબ્ધ" }),
    ],
  },
  {
    match: /fusing|roll\s*polish/i,
    pricing: "charges",
    fields: [
      dropdown("fusingService", "Service", { hi: "सेवा", gu: "સેવા" },
        ["Fusing", "Roll Polish", "Both"], { required: true }),
      text("fusingFabrics", "Fabrics Done", { hi: "कौन से कपड़े", gu: "કયા કાપડ" }),
      num("fusingCapacity", "Capacity per Day", { hi: "रोज़ की क्षमता", gu: "રોજની ક્ષમતા" }, "meters"),
      chargedPer("fusingChargedPer", ["Meter", "Piece", "Kg"]),
    ],
  },
  {
    match: /rickshaw|rixa|transport/i,
    pricing: "charges",
    fields: [
      dropdown("vehicleType", "Vehicle Type", { hi: "वाहन का प्रकार", gu: "વાહનનો પ્રકાર" },
        ["Loading Rickshaw", "Tempo", "Pickup", "Mini Truck", "Truck"], { required: true, allowCustom: true }),
      num("vehicleCapacity", "Load Capacity", { hi: "लोड क्षमता", gu: "લોડ ક્ષમતા" }, "kg"),
      dropdown("transportArea", "Service Area", { hi: "सेवा क्षेत्र", gu: "સેવા વિસ્તાર" },
        ["Within Surat", "Outside Surat", "Both"]),
      chargedPer("transportChargedPer", ["Trip", "Km", "Day"]),
    ],
  },
  {
    match: /embroider/i,
    pricing: "price",
    condition: true,
    fields: [
      dropdown("partType", "Part Type", { hi: "पार्ट का प्रकार", gu: "પાર્ટનો પ્રકાર" },
        ["Needles", "Rotary Hook", "Motor", "Card / Circuit Board", "Presser Foot", "Thread Stand"],
        { required: true, allowCustom: true }),
      text("partBrand", "Machine Brand", { hi: "मशीन ब्रांड", gu: "મશીન બ્રાન્ડ" }),
    ],
  },
  {
    match: /^other/i,
    pricing: "price",
    fields: [
      text("dealsIn", "Deals In", { hi: "किस चीज़ का व्यापार", gu: "શેનો વેપાર" }, { required: true }),
    ],
  },
];

const specFor = (sub?: Pick<Subcategory, "id" | "name">) =>
  sub ? SPECS.find((s) => s.match.test(sub.name.trim()) || s.match.test(sub.id)) : undefined;

export const servicePricing = (sub?: Pick<Subcategory, "id" | "name">): ServicePricing =>
  specFor(sub)?.pricing ?? "price";
export const serviceHasCondition = (sub?: Pick<Subcategory, "id" | "name">) => !!specFor(sub)?.condition;

// Every subcategory's fields, each tagged with the ids of the subcategories
// that use it (a field shared by two, like Experience, lists both).
export function serviceFields(subs: Subcategory[]): FilterField[] {
  const byKey = new Map<string, FilterField>();
  for (const sub of subs) {
    const spec = specFor(sub);
    if (!spec) continue;
    for (const f of spec.fields) {
      const prev = byKey.get(f.key);
      byKey.set(f.key, { ...f, forSubs: [...(prev?.forSubs ?? []), sub.id] });
    }
  }
  return [...byKey.values()];
}

// Keys of every field above, so a copy saved by the admin panel is replaced.
export const SERVICE_FIELD_KEYS = new Set(SPECS.flatMap((s) => s.fields.map((f) => f.key)));
