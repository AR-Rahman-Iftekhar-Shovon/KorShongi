import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en";
import bn from "./bn";

// Storage can be blocked (private mode, embedded frames); language choice is a nicety, never a crash.
const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
};

const saved = store.get("lang");
const lng = saved === "en" || saved === "bn" ? saved : "bn";

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, bn: { translation: bn } },
  lng,
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

document.documentElement.lang = lng;
i18n.on("languageChanged", (l) => {
  document.documentElement.lang = l;
  store.set("lang", l);
});

export const localeFor = (lng: string) => (lng === "bn" ? "bn-BD" : "en-GB");
export default i18n;
