import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ClockCountdown,
} from "@phosphor-icons/react";
import { Avatar } from "../../components/ui/Avatar";
import { CardHeader } from "../../components/ui/CardHeader";
import { useSending } from "../../components/layout/SendingControl";
import { approvals } from "../../demo-data/today";
import { fmtNumber } from "../../utils/format";
import { useLang } from "../../i18n/useLang";

export function ApprovalList() {
  const { t } = useTranslation();
  const lng = useLang();
  const { on } = useSending();
  const [decided, setDecided] = useState<Record<string, "approved" | "cancelled">>({});
  const open = approvals.filter((a) => !decided[a.id]).length;

  return (
    <section className="card p-4 lg:p-5">
      <CardHeader title={t("approvals.title")} count={fmtNumber(open, lng)} />
      <ul className="mt-3 flex flex-col gap-2.5">
        {approvals.map((a) => {
          const d = decided[a.id];
          return (
            <li key={a.id} className={`rounded-md border border-line bg-soft/60 p-3.5 transition-opacity ${d ? "opacity-60" : ""}`}>
              <div className="flex items-center gap-2.5">
                <Avatar name={a.client} channel={a.channel} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold text-ink">{a.client}</div>
                  <div className="flex items-center gap-1 text-[11px] text-subtle">
                    <ClockCountdown size={12} />
                    <span>
                      {fmtNumber(a.waitingHours, lng)} {lng === "bn" ? "ঘণ্টা আগে" : "h ago"}
                    </span>
                    <span aria-hidden>·</span>
                    <span>{t(`channel.${a.channel}`)}</span>
                  </div>
                </div>
              </div>
              <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-body">{a.text}</p>
              <div className="mt-3 flex items-center gap-1.5">
                {d ? (
                  <span className={`text-xs font-semibold ${d === "approved" ? "text-ok" : "text-subtle"}`}>{t(`approvals.${d}`)}</span>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={!on}
                      title={on ? undefined : t("approvals.blocked")}
                      onClick={() => setDecided((s) => ({ ...s, [a.id]: "approved" }))}
                      className="rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-subtle/50"
                    >
                      {t("approvals.approve")}
                    </button>
                    <button type="button" className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold text-body hover:text-ink">
                      {t("approvals.edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecided((s) => ({ ...s, [a.id]: "cancelled" }))}
                      className="ml-auto rounded-full px-2 py-1.5 text-xs font-semibold text-subtle hover:text-danger"
                    >
                      {t("approvals.cancel")}
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
        {open === 0 && <li className="py-4 text-center text-sm text-subtle">{t("approvals.empty")}</li>}
      </ul>
    </section>
  );
}
