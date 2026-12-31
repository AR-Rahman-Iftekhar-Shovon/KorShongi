import { useTranslation } from "react-i18next";
import { WarningCircle, CircleHalfTilt, CalendarCheck, HourglassMedium, CheckCircle, type Icon } from "@phosphor-icons/react";
import type { Status } from "../../demo-data/today";
import { fmtWeekday } from "../../utils/format";

const statusStyle: Record<Status, { cls: string; icon: Icon }> = {
  needsAdviser: { cls: "bg-danger-50 text-danger", icon: WarningCircle },
  partly: { cls: "bg-warn-50 text-warn", icon: CircleHalfTilt },
  promised: { cls: "bg-info-50 text-info", icon: CalendarCheck },
  waiting: { cls: "bg-soft text-subtle", icon: HourglassMedium },
  ready: { cls: "bg-ok-50 text-ok", icon: CheckCircle },
};

export function StatusChip({ status, promisedOn }: { status: Status; promisedOn?: string }) {
  const { t, i18n } = useTranslation();
  const { cls, icon: I } = statusStyle[status];
  const label =
    status === "promised" && promisedOn
      ? t("status.promised", { date: fmtWeekday(promisedOn, i18n.language) })
      : t(`status.${status}`, { date: "" });
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>
      <I size={14} weight="bold" />
      {label}
    </span>
  );
}
