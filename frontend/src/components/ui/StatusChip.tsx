import { useTranslation } from "react-i18next";
import { WarningCircle, CircleHalfTilt, CalendarCheck, HourglassMedium, CheckCircle, PauseCircle, PencilSimpleLine, type Icon } from "@phosphor-icons/react";
import type { FollowUpStatus } from "../../api/followUps";
import type { Status as DemoStatus } from "../../demo-data/today";
import { daysUntil, fmtDayMonth, fmtWeekday } from "../../utils/format";

type Shown = DemoStatus | "draft" | "paused" | "closed";
const statusStyle: Record<Shown, { cls: string; icon: Icon }> = {
  needsAdviser: { cls: "bg-danger-50 text-danger", icon: WarningCircle },
  partly: { cls: "bg-warn-50 text-warn", icon: CircleHalfTilt },
  promised: { cls: "bg-info-50 text-info", icon: CalendarCheck },
  waiting: { cls: "bg-soft text-subtle", icon: HourglassMedium },
  ready: { cls: "bg-ok-50 text-ok", icon: CheckCircle },
  draft: { cls: "bg-soft text-subtle", icon: PencilSimpleLine },
  paused: { cls: "bg-soft text-subtle", icon: PauseCircle },
  closed: { cls: "bg-soft text-subtle", icon: CheckCircle },
};
const fromApi: Partial<Record<FollowUpStatus | DemoStatus, Shown>> = { needs_adviser: "needsAdviser", partly_received: "partly", ready_to_check: "ready", cancelled: "closed" };

export function StatusChip({ status, promisedOn }: { status: FollowUpStatus | DemoStatus; promisedOn?: string | null }) {
  const { t, i18n } = useTranslation();
  const shown = fromApi[status] ?? (status as Shown);
  const { cls, icon: I } = statusStyle[shown];
  // A weekday alone is only clear within the coming week.
  const day = promisedOn && (daysUntil(promisedOn) < 7 ? fmtWeekday : fmtDayMonth)(promisedOn, i18n.language);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>
      <I size={14} weight="bold" />
      {t(`status.${shown}`, { date: day ?? "" })}
    </span>
  );
}
