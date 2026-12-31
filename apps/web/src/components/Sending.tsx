import { createContext, useContext, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { PauseCircle, PlayCircle } from "@phosphor-icons/react";

// Demo-only state. In the real app this calls the stop-all-sending service and is audited.
const Ctx = createContext<{ on: boolean; setOn: (v: boolean) => void }>({ on: true, setOn: () => {} });

export function SendingProvider({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(true);
  return <Ctx.Provider value={{ on, setOn }}>{children}</Ctx.Provider>;
}

export const useSending = () => useContext(Ctx);

export function SendingToggle({ compact = false }: { compact?: boolean }) {
  const { on, setOn } = useSending();
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={() => setOn(!on)}
      title={on ? t("sending.stop") : t("sending.resume")}
      aria-pressed={!on}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
        on
          ? "border-line bg-card text-ink hover:border-danger/40 hover:text-danger"
          : "border-danger/30 bg-danger-50 text-danger"
      }`}
    >
      <span className="relative flex size-2">
        {on && <span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-60" />}
        <span className={`relative inline-flex size-2 rounded-full ${on ? "bg-ok" : "bg-danger"}`} />
      </span>
      {!compact && (on ? t("sending.on") : t("sending.off"))}
    </button>
  );
}

export function StoppedBanner() {
  const { on, setOn } = useSending();
  const { t } = useTranslation();
  if (on) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-md border border-danger/20 bg-danger-50 px-4 py-2.5 text-sm text-danger">
      <PauseCircle size={20} weight="fill" />
      <span className="flex-1 font-medium">{t("sending.stoppedBanner")}</span>
      <button
        type="button"
        onClick={() => setOn(true)}
        className="inline-flex items-center gap-1.5 rounded-full bg-danger px-3 py-1 text-xs font-semibold text-white hover:opacity-90"
      >
        <PlayCircle size={16} weight="fill" />
        {t("sending.resume")}
      </button>
    </div>
  );
}
