import { useTranslation } from "react-i18next";

export type Lang = "en" | "bn";

/** Current UI language, narrowed to the two we support. */
export const useLang = (): Lang => {
  const { i18n } = useTranslation();
  return i18n.language === "bn" ? "bn" : "en";
};
