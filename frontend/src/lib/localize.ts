// Picks the user's language for data that comes from the database:
// - admin content (categories, subcategories, fields, options, banners) has
//   English text plus hand-entered Hindi/Gujarati (`…I18n` fields);
// - listings have machine translations (`translations`), see the
//   translate-listing edge function.
// Anything missing falls back to the stored text. Re-renders when the user
// changes language, because useTranslation subscribes to it.

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Category, FilterField, Listing, PromoBanner, Subcategory, Translations } from "./types";

export function pick(text: string, tr: Translations | undefined, lang: string): string {
  return tr?.[lang as keyof Translations]?.trim() || text;
}

// Trims admin input and drops empty languages; undefined when nothing is left.
export function cleanTranslations(tr: Translations | undefined): Translations | undefined {
  const out: Translations = {};
  if (tr?.hi?.trim()) out.hi = tr.hi.trim();
  if (tr?.gu?.trim()) out.gu = tr.gu.trim();
  return out.hi || out.gu ? out : undefined;
}

export function makeLocalizer(lang: string) {
  const listingText = (l: Listing) => l.translations?.[lang as "en" | "hi" | "gu"];
  return {
    lang,
    category: (c: Pick<Category, "name" | "nameI18n">) => pick(c.name, c.nameI18n, lang),
    subcategory: (s: Subcategory) => pick(s.name, s.nameI18n, lang),
    field: (f: FilterField) => pick(f.label, f.labelI18n, lang),
    option: (f: FilterField | undefined, value: string) => pick(value, f?.optionsI18n?.[value], lang),
    banner: (b: PromoBanner) => pick(b.title ?? "", b.titleI18n, lang),
    listingTitle: (l: Listing) => listingText(l)?.title?.trim() || l.title,
    listingDescription: (l: Listing) => listingText(l)?.description?.trim() || l.description,
  };
}

export type Localizer = ReturnType<typeof makeLocalizer>;

export function useLocalize(): Localizer {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  return useMemo(() => makeLocalizer(lang), [lang]);
}
