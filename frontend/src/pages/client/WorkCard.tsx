import { useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { ArrowCounterClockwise, CalendarPlus, CaretDown, PencilSimple } from "@phosphor-icons/react";
import { ApiError } from "../../api/client";
import { cancelWork, closeWork, reopenWork, setItemStatus, type AlsoNeeded, type ItemStatus, type Work, type WorkItem } from "../../api/works";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { StatusChip } from "../../components/ui/StatusChip";
import { useLang } from "../../i18n/useLang";
import { fmtPeriod } from "../../utils/period";
import { fmtTaka } from "../../utils/money";
import { daysUntil, fmtDate, fmtNumber, pickName } from "../../utils/format";
import { AlsoNeededNotice } from "./AlsoNeededNotice";
import { PaperRow } from "./PaperRow";
import { WorkFee } from "./WorkFee";
import { WorkFollowUp } from "./WorkFollowUp";
import { workDetail, workName } from "./workTitle";

const KNOWN_ERRORS: readonly string[] = ["work_not_open", "papers_missing", "same_work_exists", "network"];

function TargetDate({ date }: { date: string }) {
  const { t } = useTranslation();
  const lng = useLang();
  const days = daysUntil(date);
  const n = fmtNumber(Math.abs(days), lng);
  const left = days < 0 ? t("due.overdue", { count: -days, n }) : days === 0 ? t("due.today") : t("due.in", { count: days, n });
  return (
    <span className={days <= 0 ? "font-semibold text-danger" : ""}>
      {fmtDate(date, lng)} ({left})
    </span>
  );
}

export function WorkCard({
  work,
  archived = false,
  startOpen,
  onChanged,
  onMoved,
  onFinished,
  onStartNext,
}: {
  work: Work;
  /** The client is archived, so nobody is chased. */
  archived?: boolean;
  startOpen: boolean;
  /** A paper or the fee changed: here, or in another work after "mark there too". */
  onChanged: (w: Work) => void;
  /** Closed, cancelled or reopened, so the lists must be read again. */
  onMoved: () => void;
  onFinished: (w: Work) => void;
  /** Set when the next period can be started from this finished work. */
  onStartNext?: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const lng = useLang();
  const [open, setOpen] = useState(startOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<"close" | "cancel" | null>(null);
  const [also, setAlso] = useState<{ paper: string; works: AlsoNeeded[] } | null>(null);

  const isOpen = work.status === "open";
  const needed = work.missing_count + work.received_count;
  const detail = workDetail(work, lng);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      const code = e instanceof ApiError ? e.detail : "unknown";
      setError(KNOWN_ERRORS.includes(code) ? code : "unknown");
    } finally {
      setBusy(false);
    }
  }

  const mark = (item: WorkItem, status: ItemStatus) =>
    run(async () => {
      const result = await setItemStatus(work.id, item.id, status);
      onChanged(result.work);
      setAlso(result.also_needed_in.length > 0 ? { paper: pickName(item.name_bn, item.name_en, lng), works: result.also_needed_in } : null);
    });

  const markThere = (w: AlsoNeeded) =>
    run(async () => {
      onChanged((await setItemStatus(w.work_id, w.item_id, "received")).work);
      setAlso((a) => {
        const rest = a?.works.filter((x) => x.item_id !== w.item_id) ?? [];
        return a && rest.length > 0 ? { ...a, works: rest } : null;
      });
    });

  const finish = () =>
    run(async () => {
      if (asking === "cancel") await cancelWork(work.id);
      else onFinished(await closeWork(work.id, work.missing_count > 0));
      onMoved();
    });

  const quiet = "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink disabled:opacity-60";
  return (
    <li id={`work-${work.id}`} className="card scroll-mt-24">
      <h3>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 rounded-lg p-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-ink">{workName(work, lng)}</span>
            {detail && <span className="block break-words text-[13px] text-body">{detail}</span>}
            <span className="mt-1 block text-xs text-subtle">
              {isOpen
                ? work.target_date && <TargetDate date={work.target_date} />
                : t(`works.${work.status}On`, { date: work.closed_at ? fmtDate(work.closed_at, lng) : "" })}
            </span>
            {!open && isOpen && work.follow_up && (
              <span className="mt-1.5 block">
                <StatusChip status={work.follow_up.status} promisedOn={work.follow_up.promised_on} />
              </span>
            )}
            {!open && work.due > 0 && <span className="num mt-0.5 block text-xs text-subtle">{t("fees.dueShort", { amount: fmtTaka(work.due, lng) })}</span>}
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1.5">
            <span className={`text-xs font-semibold ${work.missing_count > 0 ? "text-body" : "text-ok"}`}>
              {needed === 0
                ? ""
                : work.missing_count === 0
                  ? t("followups.allIn")
                  : t("works.missing", { count: work.missing_count, n: fmtNumber(work.missing_count, lng) })}
            </span>
            {needed > 0 && (
              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                <span
                  className={`block h-full rounded-full ${work.missing_count === 0 ? "bg-ok" : "bg-brand"}`}
                  style={{ width: `${(work.received_count / needed) * 100}%` }}
                />
              </span>
            )}
          </span>
          <CaretDown size={18} className={`shrink-0 text-subtle transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </h3>

      {open && (
        <div className="border-t border-line px-4 pb-3 pt-3">
          {also && <AlsoNeededNotice {...also} clientId={work.client_id} onMark={markThere} onDismiss={() => setAlso(null)} />}
          {isOpen && !archived && <WorkFollowUp work={work} busy={busy} setBusy={setBusy} onChanged={onChanged} />}
          {work.items.length === 0 ? (
            <p className="py-2 text-sm text-subtle">{t("works.noPapers")}</p>
          ) : (
            <ul className="divide-y divide-line">
              {work.items.map((i) => (
                <PaperRow key={i.id} item={i} editable={isOpen} busy={busy} onStatus={(s) => mark(i, s)} />
              ))}
            </ul>
          )}

          {(work.submitted_on || work.reference) && (
            <p className="mt-2 break-words rounded-md bg-soft px-3 py-2 text-[13px] text-body">
              {[work.submitted_on && t("works.submittedOn", { date: fmtDate(work.submitted_on, lng) }), work.reference && t("works.referenceIs", { ref: work.reference })]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}
          {work.notes && <p className="mt-2 whitespace-pre-line break-words text-[13px] text-body">{work.notes}</p>}
          <WorkFee work={work} onChanged={onChanged} />
          {error && (
            <div className="mt-3">
              <ErrorNotice action={{ label: t("works.refresh"), onClick: onMoved }}>{t(`works.errors.${error}`)}</ErrorNotice>
            </div>
          )}

          {asking ? (
            <div className="mt-3 rounded-md bg-soft p-3.5">
              <p className="text-sm font-semibold text-ink">
                {asking === "cancel"
                  ? t("works.askCancel")
                  : work.missing_count > 0
                    ? t("works.askCloseMissing", { count: work.missing_count, n: fmtNumber(work.missing_count, lng) })
                    : t("works.askClose")}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={finish}
                  className={`min-h-10 rounded-full px-4 text-[13px] font-semibold text-white disabled:opacity-60 ${asking === "cancel" ? "bg-danger hover:bg-danger/90" : "bg-brand hover:bg-brand-600"}`}
                >
                  {t(asking === "cancel" ? "works.yesCancel" : "works.yesClose")}
                </button>
                <button type="button" disabled={busy} onClick={() => setAsking(null)} className={quiet}>
                  {t("works.goBack")}
                </button>
              </div>
            </div>
          ) : isOpen ? (
            <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-line pt-2.5">
              <button type="button" disabled={busy} onClick={() => setAsking("close")} className="min-h-10 rounded-full border border-line px-4 text-[13px] font-semibold text-body hover:text-ink disabled:opacity-60">
                {t("works.close")}
              </button>
              <Link to={`/clients/${work.client_id}/works/${work.id}/edit`} className={quiet}>
                <PencilSimple size={16} />
                {t("works.edit")}
              </Link>
              <button type="button" disabled={busy} onClick={() => setAsking("cancel")} className={`${quiet} ml-auto hover:text-danger`}>
                {t("works.cancel")}
              </button>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-line pt-2.5">
              {onStartNext && work.next_period && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(onStartNext)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 text-[13px] font-semibold text-body hover:text-ink disabled:opacity-60"
                >
                  <CalendarPlus size={17} />
                  {t("nextPeriod.start", { period: fmtPeriod(work.next_period, lng) })}
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => run(async () => { await reopenWork(work.id); onMoved(); })} className={quiet}>
                <ArrowCounterClockwise size={16} />
                {t("works.reopen")}
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
