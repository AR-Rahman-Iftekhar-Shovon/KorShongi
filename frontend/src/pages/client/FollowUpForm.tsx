import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CaretDown } from "@phosphor-icons/react";
import { sendingModes, type SendingMode } from "../../api/clients";
import { previewFollowUp, type Plan, type Preview, type Sending } from "../../api/followUps";
import type { Work } from "../../api/works";
import { ChoiceChips } from "../../components/form/ChoiceChips";
import { Field } from "../../components/form/Field";
import { useLang } from "../../i18n/useLang";
import { dhakaToday, fmtNumber, toAsciiDigits } from "../../utils/format";

const whole = (typed: string, max: number) => {
  const n = Number(toAsciiDigits(typed.trim()));
  return typed.trim() && Number.isInteger(n) && n >= 1 && n <= max ? n : null;
};

/** Start chasing, with the first message shown before it is approved; or change the plan of a running one. */
export function FollowUpForm({ work, defaults, busy, onSave, onClose }: { work: Work; defaults: Sending; busy: boolean; onSave: (plan: Plan, firstOn: string | null) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const lng = useLang();
  const now = work.follow_up;
  const isNew = now === null;
  const [gap, setGap] = useState(String(now?.gap_days ?? defaults.gap_days));
  const [tries, setTries] = useState(String(now?.max_tries ?? defaults.max_tries));
  const [mode, setMode] = useState<SendingMode | "default">(now?.sending_mode ?? "default");
  const [firstOn, setFirstOn] = useState("");
  const [more, setMore] = useState(!isNew);
  const [preview, setPreview] = useState<Preview | "failed" | null>(null);

  useEffect(() => {
    if (!isNew) return;
    let alive = true;
    previewFollowUp(work.id)
      .then((p) => alive && setPreview(p))
      .catch(() => alive && setPreview("failed"));
    return () => {
      alive = false;
    };
    // missing_count: a paper that arrives meanwhile changes the text
  }, [work.id, work.missing_count, isNew]);

  const gapDays = whole(gap, 60);
  const maxTries = whole(tries, 10);
  const early = firstOn !== "" && firstOn < dhakaToday();
  const shown = preview !== null && preview !== "failed" ? preview : null;
  // The adviser approves what they have read, so there is no starting without the text.
  const ready = gapDays !== null && maxTries !== null && !early && (!isNew || shown !== null);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) onSave({ gap_days: gapDays, max_tries: maxTries, sending_mode: mode === "default" ? null : mode }, firstOn || null);
      }}
      className={now ? "mt-3 grid gap-3.5 border-t border-line pt-3" : "grid gap-3.5"}
    >
      {isNew && (
        <>
          <h4 className="text-sm font-semibold text-ink">{t("followUp.start")}</h4>
          <div>
            <p className="text-[13px] font-semibold text-body">{t("followUp.firstMessage")}</p>
            {shown ? (
              <>
                <p className="mt-1.5 max-h-56 overflow-y-auto whitespace-pre-line break-words rounded-md border border-line bg-card px-3.5 py-3 text-[13px] text-ink">{shown.text}</p>
                <p className="mt-1.5 break-words text-[12.5px] text-subtle">
                  {shown.receiver && shown.allowed ? t("followUp.goesTo", { channel: t(`channel.${shown.channel}`), receiver: shown.receiver }) : t(`followUp.warn.${shown.allowed ? "no_contact" : "no_permission"}`)}
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-[13px] text-subtle">{t(preview === "failed" ? "followUp.previewFailed" : "clients.loading")}</p>
            )}
          </div>
          <Field label={t("followUp.firstOn")} hint={t("followUp.firstOnHint")} error={early ? t("followUp.errors.date_in_past") : null}>
            {(p) => <input {...p} type="date" min={dhakaToday()} className={`${p.className} h-11 bg-card`} value={firstOn} onChange={(e) => setFirstOn(e.target.value)} />}
          </Field>
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="inline-flex min-h-9 items-center gap-2 justify-self-start text-left text-[13px] font-semibold text-body hover:text-ink">
            {t("followUp.summary", { days: fmtNumber(gapDays ?? defaults.gap_days, lng), tries: fmtNumber(maxTries ?? defaults.max_tries, lng) })}
            <CaretDown size={14} weight="bold" className={`shrink-0 transition-transform ${more ? "rotate-180" : ""}`} />
          </button>
        </>
      )}
      {more && (
        <>
          <div className="grid grid-cols-2 gap-3.5">
            <Field label={t("followUp.gap")} error={gapDays === null ? t("followUp.between", { max: fmtNumber(60, lng) }) : null}>
              {(p) => <input {...p} inputMode="numeric" autoComplete="off" maxLength={2} className={`${p.className} num h-11 bg-card`} value={gap} onChange={(e) => setGap(e.target.value)} />}
            </Field>
            <Field label={t("followUp.tries")} error={maxTries === null ? t("followUp.between", { max: fmtNumber(10, lng) }) : null}>
              {(p) => <input {...p} inputMode="numeric" autoComplete="off" maxLength={2} className={`${p.className} num h-11 bg-card`} value={tries} onChange={(e) => setTries(e.target.value)} />}
            </Field>
          </div>
          <ChoiceChips
            label={t("clientForm.sendingMode")}
            options={[{ value: "default" as const, label: t("followUp.modeDefault") }, ...sendingModes.map((v) => ({ value: v, label: t(`clientForm.modes.${v}`) }))]}
            value={mode}
            onChange={setMode}
          />
        </>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="submit" disabled={busy || !ready} className="min-h-10 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
          {t(isNew ? "followUp.approveStart" : "followUp.save")}
        </button>
        <button type="button" onClick={onClose} className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
          {t("followUp.close")}
        </button>
      </div>
    </form>
  );
}
