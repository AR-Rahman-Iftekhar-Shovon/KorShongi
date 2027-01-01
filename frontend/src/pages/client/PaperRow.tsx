import { useTranslation } from "react-i18next";
import { CheckCircle, Circle, MinusCircle } from "@phosphor-icons/react";
import type { ItemStatus, WorkItem } from "../../api/works";
import { useLang } from "../../i18n/useLang";
import { fmtDayMonth, pickName } from "../../utils/format";

/** One paper of a work. One tap marks it as arrived; nothing here says it was checked. */
export function PaperRow({ item, editable, busy, onStatus }: { item: WorkItem; editable: boolean; busy: boolean; onStatus: (s: ItemStatus) => void }) {
  const { t } = useTranslation();
  const lng = useLang();
  const name = pickName(item.name_bn, item.name_en, lng);
  const quiet = "min-h-9 rounded-full px-2.5 text-[12.5px] font-semibold text-subtle hover:text-ink disabled:opacity-60";
  return (
    <li className="flex items-center gap-2.5 py-2">
      {item.status === "received" ? (
        <CheckCircle size={20} weight="fill" className="shrink-0 text-ok" />
      ) : item.status === "not_needed" ? (
        <MinusCircle size={20} className="shrink-0 text-subtle" />
      ) : (
        <Circle size={20} className="shrink-0 text-subtle" />
      )}
      <div className="min-w-0 flex-1">
        <div className={`break-words text-sm ${item.status === "not_needed" ? "text-subtle line-through" : "text-ink"}`}>{name}</div>
        {item.note && <div className="break-words text-xs text-subtle">{item.note}</div>}
        {item.status === "received" && item.received_at && (
          <div className="text-xs text-subtle">{t("works.receivedOn", { date: fmtDayMonth(item.received_at, lng) })}</div>
        )}
        {item.status === "not_needed" && <div className="text-xs text-subtle">{t("works.notNeeded")}</div>}
      </div>
      {editable &&
        (item.status === "missing" ? (
          <span className="flex shrink-0 items-center">
            <button type="button" disabled={busy} onClick={() => onStatus("not_needed")} aria-label={`${name}: ${t("works.notNeeded")}`} className={quiet}>
              {t("works.notNeeded")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onStatus("received")}
              aria-label={`${name}: ${t("works.markReceived")}`}
              className="min-h-9 rounded-full border border-brand/30 bg-brand-50 px-3.5 text-[13px] font-semibold text-brand hover:bg-brand-100 disabled:opacity-60"
            >
              {t("works.markReceived")}
            </button>
          </span>
        ) : (
          <button type="button" disabled={busy} onClick={() => onStatus("missing")} aria-label={`${name}: ${t("works.undo")}`} className={`shrink-0 ${quiet}`}>
            {t("works.undo")}
          </button>
        ))}
    </li>
  );
}
