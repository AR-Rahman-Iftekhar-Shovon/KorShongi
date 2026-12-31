import { useTranslation } from "react-i18next";
import {
  WarningOctagon,
  PaperPlaneTilt,
  FileArrowDown,
  ArrowUpRight,
  type Icon,
} from "@phosphor-icons/react";
import { stats } from "../../demo-data/today";
import { fmtNumber } from "../../utils/format";
import { useLang } from "../../i18n/useLang";

function StatCard({
  icon: I,
  tone,
  label,
  value,
  chip,
  chipBad,
  note,
}: {
  icon: Icon;
  tone: string;
  label: string;
  value: string;
  chip?: string;
  chipBad?: boolean;
  note: string;
}) {
  return (
    <div className="card min-w-[220px] snap-start p-4 lg:min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5 text-[13px] font-semibold text-body">
          <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full ${tone}`}>
            <I size={17} weight="fill" />
          </span>
          {label}
        </span>
        {chip && (
          <span
            className={`num inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${
              chipBad ? "bg-danger-50 text-danger" : "bg-ok-50 text-ok"
            }`}
          >
            <ArrowUpRight size={12} weight="bold" />
            {chip}
          </span>
        )}
      </div>
      <div className="num mt-3 text-[30px] font-bold leading-none tracking-tight text-ink">{value}</div>
      <div className="mt-2 text-xs text-subtle">{note}</div>
    </div>
  );
}

export function StatsRow() {
  const { t } = useTranslation();
  const lng = useLang();
  const n = (v: number) => fmtNumber(v, lng);
  return (
    <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0">
      <StatCard
        icon={WarningOctagon}
        tone="bg-danger-50 text-danger"
        label={t("stats.attention")}
        value={n(stats.attention.value)}
        chip={`+${n(stats.attention.delta)}`}
        chipBad
        note={t("stats.vsYesterday", { n: `+${n(stats.attention.delta)}` })}
      />
      <StatCard
        icon={PaperPlaneTilt}
        tone="bg-brand-50 text-brand"
        label={t("stats.approvals")}
        value={n(stats.approvals.value)}
        note={t("stats.oldest", { n: n(stats.approvals.oldestHours) })}
      />
      <StatCard
        icon={FileArrowDown}
        tone="bg-ok-50 text-ok"
        label={t("stats.received")}
        value={n(stats.received.value)}
        chip={`+${n(stats.received.value - stats.received.lastWeek)}`}
        note={t("stats.thisWeek", { n: n(stats.received.lastWeek) })}
      />
    </div>
  );
}
