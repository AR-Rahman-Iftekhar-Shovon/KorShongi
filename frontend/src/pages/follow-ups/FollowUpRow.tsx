import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import type { BoardRow, Priority } from "../../api/followUps";
import { Avatar } from "../../components/ui/Avatar";
import { StatusChip } from "../../components/ui/StatusChip";
import { useLang } from "../../i18n/useLang";
import { daysUntil, fmtNumber, pickName } from "../../utils/format";
import { workDetail, workName } from "../client/workTitle";

const dot: Record<Priority, string> = { red: "bg-danger", orange: "bg-warn", yellow: "bg-caution", green: "bg-ok" };

/** One open work. Opens the client page with this work unfolded. */
export function FollowUpRow({ row: r }: { row: BoardRow }) {
  const { t } = useTranslation();
  const lng = useLang();
  const days = r.target_date === null ? null : daysUntil(r.target_date);
  const n = fmtNumber(Math.abs(days ?? 0), lng);
  const due = days === null ? t("board.noDate") : days < 0 ? t("due.overdue", { count: -days, n }) : days === 0 ? t("due.today") : t("due.in", { count: days, n });
  return (
    <li>
      <Link to={`/clients/${r.client_id}?work=${r.work_id}`} className="group flex items-start gap-3 py-3.5">
        <Avatar name={r.client_name} channel={r.channel} size={40} />
        <span className="min-w-0 flex-1 sm:flex sm:items-start sm:gap-4">
          <span className="block min-w-0 flex-1">
            <span className="block break-words text-[15px] font-semibold text-ink group-hover:text-brand">{r.client_name}</span>
            <span className="block break-words text-[13px] text-body">{[workName(r, lng), workDetail(r, lng)].filter(Boolean).join(", ")}</span>
            <span className="mt-0.5 line-clamp-2 break-words text-[12.5px] text-subtle">
              {r.missing.length > 0 ? t("board.missing", { papers: r.missing.map((p) => pickName(p.name_bn, p.name_en, lng)).join(", ") }) : t("followups.allIn")}
            </span>
            {r.follow_up?.status === "needs_adviser" && <span className="mt-0.5 block text-[12.5px] font-medium text-danger">{t(`followUp.reasons.${r.follow_up.reason || "replied"}`)}</span>}
          </span>
          <span className="mt-2 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 sm:mt-0 sm:flex-col sm:items-end">
            {r.follow_up ? (
              <StatusChip status={r.follow_up.status} promisedOn={r.follow_up.promised_on} />
            ) : (
              <span className="rounded-full border border-dashed border-subtle/50 px-2.5 py-0.5 text-xs font-semibold text-subtle">{t("board.tabs.notStarted")}</span>
            )}
            <span className={`inline-flex items-center gap-2 whitespace-nowrap text-[13px] ${days !== null && days <= 0 && r.missing.length > 0 ? "font-semibold text-danger" : "text-body"}`}>
              <span className={`size-2 rounded-full ${dot[r.priority]}`} role="img" aria-label={t(`board.priority.${r.priority}`)} />
              {due}
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}
