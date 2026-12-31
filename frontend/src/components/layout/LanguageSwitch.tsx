import { useTranslation } from "react-i18next";

const options = [
  { code: "bn", label: "বাং" },
  { code: "en", label: "EN" },
];

export function LanguageSwitch() {
  const { i18n, t } = useTranslation();
  return (
    <div role="radiogroup" aria-label={t("top.settings")} className="inline-flex rounded-full border border-line bg-soft p-0.5 text-xs">
      {options.map((o) => {
        const active = i18n.language === o.code;
        return (
          <button
            key={o.code}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => i18n.changeLanguage(o.code)}
            className={`min-w-9 rounded-full px-2.5 py-1 font-semibold transition-colors ${
              active ? "bg-card text-ink shadow-sm" : "text-subtle hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
