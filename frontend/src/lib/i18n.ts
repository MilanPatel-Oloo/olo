// i18next setup — three supported languages: English, Hindi, Gujarati.
// Language preference is persisted via the same `storage` util used
// elsewhere in the app (AsyncStorage-backed), read once on app start and
// whenever the user changes it from Settings.

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "@/src/locales/en.json";
import hi from "@/src/locales/hi.json";
import gu from "@/src/locales/gu.json";
import { storage } from "@/src/utils/storage";

export const LANGUAGE_STORAGE_KEY = "oloo.language";

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)" },
] as const;

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    gu: { translation: gu },
  },
  lng: "en", // default until a saved preference (if any) loads
  fallbackLng: "en",
  interpolation: { escapeValue: false }, // React already escapes output
});

// Call once, early in app startup (root _layout.tsx), to apply a
// previously saved language preference. Silently stays on English if
// nothing's been saved yet or the stored value isn't a supported code.
export async function loadSavedLanguage() {
  const saved = await storage.getItem<string>(LANGUAGE_STORAGE_KEY, "");
  if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
    await i18n.changeLanguage(saved);
  }
}

export async function setLanguage(code: string) {
  await i18n.changeLanguage(code);
  await storage.setItem(LANGUAGE_STORAGE_KEY, code);
}

export default i18n;