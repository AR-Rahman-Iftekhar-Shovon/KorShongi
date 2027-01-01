import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import {
  DotsThree,
  FileText,
} from "@phosphor-icons/react";
import { Avatar } from "../../components/ui/Avatar";
import { CardHeader } from "../../components/ui/CardHeader";
import { StatusChip } from "../../components/ui/StatusChip";
import { followUps, type FollowUpRow, type Priority } from "../../demo-data/today";
import { fmtNumber } from "../../utils/format";
import { useLang } from "../../i18n/useLang";

const priorityDot: Record<Priority, string> = {
  red: "bg-danger",
  orange: "bg-warn",
  yellow: "bg-caution",
  green: "bg-ok",
};

type Tab = "priority" | "waiting" | "promised" | "ready";
const tabFilter: Record<Tab, (f: FollowUpRow) => boolean> = {
  priority: (f) => f.priority === "red" || f.priority === "orange",
  waiting: (f) => f.status === "waiting" || f.status === "partly",
  promised: (f) => f.status === "promised",
  ready: (f) => f.status === "ready",
};
const order: Priority[] = ["red", "orange", "yellow", "green"];

function Due({ days, priority }: { days: number; priority: Priority }) {
  const { t } = useTranslation();
  const lng = useLang();
  const n = fmtNumber(Math.abs(days), lng);
  const label =
    days < 0 ? t("due.overdue", { count: -days, n }) : days === 0 ? t("due.today") : t("due.in", { count: days, n });
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap text-[13px] ${days <= 0 ? "font-semibold text-danger" : "text-body"}`}>
      <span className={`size-2 rounded-full ${priorityDot[priority]}`} />
      {label}
    </span>
  );
}

function Progress({ received, total }: { received: number; total: number }) {
  const lng = useLang();
  const pct = total ? (received / total) * 100 : 0;
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-line">
        <span className={`block h-full rounded-full ${pct === 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${pct}%` }} />
      </span>
      <span className="num text-xs font-semibold text-subtle">
        {fmtNumber(received, lng)}/{fmtNumber(total, lng)}
      </span>
    </span>
  );
}

function Missing({ f }: { f: FollowUpRow }) {
  const { t } = useTranslation();
  const lng = useLang();
  if (f.missing.length === 0) return <span className="text-[13px] font-semibold text-ok">{t("followups.allIn")}</span>;
  const extra = f.missing.length - 1;
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-body">
      <FileText size={15} className="shrink-0 text-subtle" />
      <span className="truncate">{f.missing[0][lng]}</span>
      {extra > 0 && (
        <span className="shrink-0 rounded-full bg-soft px-1.5 text-xs font-semibold text-subtle">
          {t("followups.more", { count: extra, n: fmtNumber(extra, lng) })}
        </span>
      )}
    </span>
  );
}

export function FollowUpTable() {
  const { t } = useTranslation();
  const lng = useLang();
  const [tab, setTab] = useState<Tab>("priority");
  const rows = followUps
    .filter(tabFilter[tab])
    .sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority) || a.daysLeft - b.daysLeft);
  const tabs: Tab[] = ["priority", "waiting", "promised", "ready"];

  return (
    <section className="card p-4 lg:p-5">
      <CardHeader
        title={t("followups.title")}
        action={
          <Link to="/followups" className="text-[13px] font-semibold text-brand hover:underline">
            {t("followups.seeAll")}
          </Link>
        }
      />
      <div role="tablist" className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1">
        {tabs.map((k) => {
          const count = followUps.filter(tabFilter[k]).length;
          const active = tab === k;
          return (
            <button
              key={k}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(k)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                active ? "border-brand/30 bg-brand-50 text-brand" : "border-line text-subtle hover:text-ink"
              }`}
            >
              {t(`followups.tabs.${k}`)}
              <span className={`num rounded-full px-1.5 text-[11px] leading-[18px] ${active ? "bg-brand text-white" : "bg-soft"}`}>
                {fmtNumber(count, lng)}
              </span>
            </button>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-subtle">{t("followups.empty")}</p>
      ) : (
        <>
          {/* Tablet / desktop table */}
          <table className="mt-4 hidden w-full table-fixed text-left md:table">
            <thead>
              <tr className="text-xs text-subtle">
                <th className="w-[30%] pb-2 font-semibold">{t("followups.col.client")}</th>
                <th className="w-[19%] pb-2 font-semibold">{t("followups.col.work")}</th>
                <th className="w-[22%] pb-2 font-semibold">{t("followups.col.missing")}</th>
                <th className="w-[13%] pb-2 font-semibold">{t("followups.col.due")}</th>
                <th className="pb-2 font-semibold">{t("followups.col.status")}</th>
                <th className="w-9 pb-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-t border-line">
              {rows.map((f) => (
                <tr key={f.id} className="cursor-pointer transition-colors hover:bg-soft/70">
                  <td className="py-3 pr-3">
                    <span className="flex items-center gap-3">
                      <Avatar name={f.client} channel={f.channel} size={38} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">{f.client}</span>
                        <span className="block truncate text-xs text-subtle">{f.business[lng]}</span>
                      </span>
                    </span>
                  </td>
                  <td className="py-3 pr-3">
                    <span className="block truncate text-[13px] text-body">{f.work[lng]}</span>
                    <span className="mt-1 block">
                      <Progress received={f.received} total={f.total} />
                    </span>
                  </td>
                  <td className="py-3 pr-3">
                    <Missing f={f} />
                  </td>
                  <td className="py-3 pr-3">
                    <Due days={f.daysLeft} priority={f.priority} />
                  </td>
                  <td className="py-3">
                    <StatusChip status={f.status} promisedOn={f.promisedOn} />
                  </td>
                  <td className="py-3 text-right">
                    <button className="rounded-full p-1.5 text-subtle hover:bg-card hover:text-ink" aria-label="More">
                      <DotsThree size={20} weight="bold" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Phone list */}
          <ul className="mt-3 divide-y divide-line md:hidden">
            {rows.map((f) => (
              <li key={f.id} className="py-3.5">
                <div className="flex items-start gap-3">
                  <Avatar name={f.client} channel={f.channel} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-[15px] font-semibold text-ink">{f.client}</div>
                        <div className="truncate text-xs text-subtle">{f.work[lng]}</div>
                      </div>
                      <Due days={f.daysLeft} priority={f.priority} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <StatusChip status={f.status} promisedOn={f.promisedOn} />
                      <Progress received={f.received} total={f.total} />
                    </div>
                    <div className="mt-2">
                      <Missing f={f} />
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
