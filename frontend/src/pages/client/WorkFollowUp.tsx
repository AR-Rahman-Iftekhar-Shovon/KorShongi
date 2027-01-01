import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BellRinging, CalendarCheck, PauseCircle, PencilSimple, PlayCircle } from "@phosphor-icons/react";
import { ApiError } from "../../api/client";
import { changePlan, pauseFollowUp, promiseFollowUp, resumeFollowUp, startFollowUp, type FollowUp } from "../../api/followUps";
import type { Work } from "../../api/works";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { StatusChip } from "../../components/ui/StatusChip";
import { useSending } from "../../components/layout/SendingControl";
import { useLang } from "../../i18n/useLang";
import { fmtNumber, fmtTime, fmtWeekday, fmtDayMonth } from "../../utils/format";
import { FollowUpForm } from "./FollowUpForm";
import { PromiseForm } from "./PromiseForm";

const KNOWN_ERRORS: readonly string[] = ["follow_up_exists", "nothing_missing", "date_in_past", "network"];

/** What happens next, in one sentence. */
function NextStep({ f }: { f: FollowUp }) {
  const { t } = useTranslation();
  const lng = useLang();
  if (f.status === "needs_adviser") return <>{t(`followUp.reasons.${f.reason || "replied"}`)}</>;
  if (f.status === "ready_to_check") return <>{t("followUp.ready")}</>;
  if (f.status === "paused") return <>{t("followUp.pausedNote")}</>;
  if (!f.next_action_at) return null;
  const last = f.tries_used >= f.max_tries;
  if (Date.parse(f.next_action_at) <= Date.now()) return <>{t(last ? "followUp.callNow" : "followUp.now")}</>;
  const when = `${fmtWeekday(f.next_action_at, lng)}, ${fmtDayMonth(f.next_action_at, lng)}, ${fmtTime(f.next_action_at, lng)}`;
  return <>{t(last ? "followUp.callAfter" : "followUp.next", { when })}</>;
}

/** Chasing this work's missing papers: one button until it is started, then where it stands. */
export function WorkFollowUp({
  work,
  busy,
  setBusy,
  onChanged,
}: {
  work: Work;
  /** Shared with the whole card: two changes at once could show an old answer last. */
  busy: boolean;
  setBusy: (v: boolean) => void;
  onChanged: (w: Work) => void;
}) {
  const { t } = useTranslation();
  const lng = useLang();
  const { sending } = useSending();
  const [editing, setEditing] = useState<"plan" | "promise" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const f = work.follow_up;

  async function run(action: () => Promise<Work>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onChanged(await action());
      setEditing(null);
    } catch (e) {
      setError(e instanceof ApiError && KNOWN_ERRORS.includes(e.detail) ? e.detail : "unknown");
    } finally {
      setBusy(false);
    }
  }
  const show = (next: typeof editing) => {
    setError(null);
    setEditing(next);
  };

  if (!f && work.missing_count === 0) return null;
  if (!f && !editing) {
    return (
      <button type="button" onClick={() => show("plan")} className="mb-2 inline-flex min-h-10 items-center gap-2 rounded-full border border-brand/30 bg-brand-50 px-4 text-[13px] font-semibold text-brand hover:bg-brand-100">
        <BellRinging size={17} />
        {t("followUp.start")}
      </button>
    );
  }

  const quiet = "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink disabled:opacity-60";
  const outlined = "inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-card px-3.5 text-[13px] font-semibold text-body hover:text-ink disabled:opacity-60";
  const stopped = f?.status === "needs_adviser" || f?.status === "paused";
  return (
    <section aria-label={t("followUp.title")} className="mb-3 rounded-md bg-soft p-3.5">
      {f && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[13px] font-semibold text-ink">{t("followUp.title")}</h4>
            <StatusChip status={f.status} promisedOn={f.promised_on} />
          </div>
          <p className="mt-1.5 break-words text-[13px] text-body">
            <NextStep f={f} />
          </p>
          {!stopped && f.status !== "ready_to_check" && (
            <p className="mt-0.5 text-[12.5px] text-subtle">{t("followUp.plan", { used: fmtNumber(f.tries_used, lng), tries: fmtNumber(f.max_tries, lng), days: fmtNumber(f.gap_days, lng) })}</p>
          )}
        </>
      )}

      {editing === "plan" && sending && (
        <FollowUpForm
          work={work}
          defaults={sending}
          busy={busy}
          onSave={(plan, firstOn) => void run(() => (f ? changePlan(work.id, plan) : startFollowUp(work.id, { ...plan, first_on: firstOn })))}
          onClose={() => show(null)}
        />
      )}
      {editing === "plan" && !sending && <p className="mt-2 text-[13px] text-subtle">{t("clients.loading")}</p>}
      {editing === "promise" && <PromiseForm busy={busy} onSave={(day) => void run(() => promiseFollowUp(work.id, day))} onClose={() => show(null)} />}

      {f && !editing && f.status !== "ready_to_check" && (
        <div className="-ml-0.5 mt-2.5 flex flex-wrap items-center gap-1.5">
          {stopped && (
            <button type="button" disabled={busy} onClick={() => void run(() => resumeFollowUp(work.id))} className={outlined}>
              <PlayCircle size={17} />
              {t("followUp.resume")}
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => show("promise")} className={outlined}>
            <CalendarCheck size={17} />
            {t("followUp.promised")}
          </button>
          {f.status !== "paused" && (
            <button type="button" disabled={busy} onClick={() => void run(() => pauseFollowUp(work.id))} className={quiet}>
              <PauseCircle size={17} />
              {t("followUp.pause")}
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => show("plan")} className={quiet}>
            <PencilSimple size={16} />
            {t("followUp.change")}
          </button>
        </div>
      )}
      {sending?.connected === false && f?.status !== "ready_to_check" && <p className="mt-2 text-[12.5px] text-subtle">{t("followUp.notConnected")}</p>}
      {error && (
        <div className="mt-3">
          <ErrorNotice>{t(`followUp.errors.${error}`)}</ErrorNotice>
        </div>
      )}
    </section>
  );
}
