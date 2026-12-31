import { useTranslation } from "react-i18next";
import {
  UserList,
  BellRinging,
  ChartLineUp,
  CalendarPlus,
  PaperPlaneRight,
  type Icon,
} from "@phosphor-icons/react";
import { brand } from "../../config/brand";
import { useLang } from "../../i18n/useLang";

export function AssistantCard() {
  const { t } = useTranslation();
  const lng = useLang();
  const quick: { key: string; icon: Icon; tone: string }[] = [
    { key: "late", icon: UserList, tone: "text-brand bg-brand-50" },
    { key: "remind", icon: BellRinging, tone: "text-warn bg-warn-50" },
    { key: "summary", icon: ChartLineUp, tone: "text-ok bg-ok-50" },
    { key: "meeting", icon: CalendarPlus, tone: "text-[#6b3fc4] bg-[#f1e9fd]" },
  ];
  return (
    <section className="ai-surface overflow-hidden rounded-xl border border-white p-5 shadow-[var(--shadow-card)]">
      <div className="text-center">
        <div className="text-[13px] font-medium text-body">{t("ai.hello", { name: brand.adviserName[lng] })} 👋</div>
        <h2 className="mt-1 text-[22px] font-bold tracking-tight text-ink">{t("ai.ask")}</h2>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {quick.map(({ key, icon: I, tone }) => (
          <button
            key={key}
            type="button"
            className="flex flex-col items-start gap-2.5 rounded-md border border-white bg-card/90 p-3 text-left text-[13px] font-semibold leading-snug text-ink shadow-sm transition-transform hover:-translate-y-0.5"
          >
            <span className={`inline-flex size-7 items-center justify-center rounded-sm ${tone}`}>
              <I size={16} weight="fill" />
            </span>
            {t(`ai.quick.${key}`)}
          </button>
        ))}
      </div>
      <form
        className="mt-3 flex items-center gap-2 rounded-full border border-white bg-card p-1.5 pl-4 shadow-sm"
        onSubmit={(e) => e.preventDefault()}
      >
        <input
          className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-subtle"
          placeholder={t("ai.placeholder")}
          aria-label={t("ai.ask")}
        />
        <button type="submit" aria-label={t("ai.send")} className="ai-gradient inline-flex size-9 items-center justify-center rounded-full text-white shadow-sm">
          <PaperPlaneRight size={16} weight="fill" />
        </button>
      </form>
    </section>
  );
}
