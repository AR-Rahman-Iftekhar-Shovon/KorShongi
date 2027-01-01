import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ListChecks } from "@phosphor-icons/react";
import { listFollowUps, type BoardRow } from "../../api/followUps";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { useSending } from "../../components/layout/SendingControl";
import { useLang } from "../../i18n/useLang";
import { fmtNumber } from "../../utils/format";
import { FollowUpRow } from "./FollowUpRow";

const tabs = ["all", "needsYou", "waiting", "promised", "ready", "paused", "notStarted"] as const;
type Tab = (typeof tabs)[number];

const tabOf = (r: BoardRow): Exclude<Tab, "all"> => {
  switch (r.follow_up?.status) {
    case undefined:
      return "notStarted";
    case "needs_adviser":
      return "needsYou";
    case "ready_to_check":
      return "ready";
    case "promised":
    case "paused":
      return r.follow_up!.status as "promised" | "paused";
    default:
      return "waiting";
  }
};

/** /followups (S3) — every open job by status, most urgent first, and the ones nobody is chasing yet. */
export function FollowUpsPage() {
  const { t } = useTranslation();
  const lng = useLang();
  const { sending } = useSending();
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRows(await listFollowUps());
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const count = (k: Tab) => rows?.filter((r) => k === "all" || tabOf(r) === k).length ?? 0;
  const shown = rows?.filter((r) => tab === "all" || tabOf(r) === tab) ?? [];
  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ink">{t("followups.title")}</h1>
        {sending?.connected === false && <p className="mt-1 text-[13px] text-subtle">{t("followUp.notConnected")}</p>}
      </div>
      {failed && <ErrorNotice action={{ label: t("clients.retry"), onClick: load }}>{t("board.loadError")}</ErrorNotice>}
      {!rows && !failed && <p className="py-10 text-center text-sm text-subtle">{t("clients.loading")}</p>}
      {rows?.length === 0 && (
        <div className="card px-5 py-12 text-center">
          <ListChecks size={32} className="mx-auto text-subtle" />
          <p className="mx-auto mt-2 max-w-sm text-sm text-body">{t("board.empty")}</p>
        </div>
      )}
      {rows && rows.length > 0 && (
        <section className="card p-4 lg:p-5">
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5">
            {tabs
              .filter((k) => k === "all" || k === tab || count(k) > 0)
              .map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={tab === k}
                  onClick={() => setTab(k)}
                  className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors ${
                    tab === k ? "border-brand/30 bg-brand-50 text-brand" : "border-line text-subtle hover:text-ink"
                  }`}
                >
                  {t(`board.tabs.${k}`)}
                  <span className={`num rounded-full px-1.5 text-[11px] leading-[18px] ${tab === k ? "bg-brand text-white" : "bg-soft"}`}>{fmtNumber(count(k), lng)}</span>
                </button>
              ))}
          </div>
          {shown.length === 0 ? (
            <p className="py-8 text-center text-sm text-subtle">{t("followups.empty")}</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {shown.map((r) => (
                <FollowUpRow key={r.work_id} row={r} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
