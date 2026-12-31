import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Sparkle } from "@phosphor-icons/react";

export type Area = "clients" | "followups" | "inbox" | "calendar" | "chat" | "more";

export function ComingSoonPage({ area }: { area: Area }) {
  const { t } = useTranslation();
  return (
    <section className="card mx-auto mt-8 max-w-md p-8 text-center">
      <span className="ai-gradient mx-auto inline-flex size-12 items-center justify-center rounded-md text-white">
        <Sparkle size={24} weight="fill" />
      </span>
      <h1 className="mt-4 text-xl font-bold text-ink">{t(`nav.${area}`)}</h1>
      <p className="mt-1.5 text-sm text-subtle">{t(`soon.${area}`)}</p>
      <Link to="/" className="mt-5 inline-flex rounded-full bg-brand px-4 py-2 text-[13px] font-semibold text-white hover:bg-brand-600">
        {t("soon.back")}
      </Link>
    </section>
  );
}
