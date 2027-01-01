import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { ApiError } from "../../api/client";
import type { Client } from "../../api/clients";
import { createWork, repeatsOptions, updateWork, type Repeats, type Work, type WorkInput, type WorkType } from "../../api/works";
import { ChoiceChips } from "../../components/form/ChoiceChips";
import { Field } from "../../components/form/Field";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { useLang } from "../../i18n/useLang";
import { fmtNumber, pickName } from "../../utils/format";
import { fmtPeriod, periodChoices } from "../../utils/period";
import { PaperChecklist, papersFor, type PaperDraft } from "./PaperChecklist";

const KNOWN_ERRORS: readonly string[] = ["same_work_exists", "invalid_period", "client_archived", "work_type_archived", "work_not_open", "network"];

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="text-[15px] font-bold text-ink">{title}</h2>
      {hint && <p className="mt-0.5 text-[12.5px] text-subtle">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function WorkForm({ client, work, types }: { client: Client; work: Work | null; types: WorkType[] }) {
  const { t } = useTranslation();
  const lng = useLang();
  const navigate = useNavigate();
  const form = useRef<HTMLFormElement>(null);
  const clientPage = `/clients/${client.id}`;

  const [typeId, setTypeId] = useState<number | null>(work?.work_type_id ?? null);
  const [draft, setDraft] = useState<Omit<WorkInput, "items">>({
    repeats: work?.repeats ?? "once",
    period: work?.period ?? "",
    label: work?.label ?? "",
    target_date: work?.target_date ?? null,
    notes: work?.notes ?? "",
    submitted_on: work?.submitted_on ?? null,
    reference: work?.reference ?? "",
  });
  const [papers, setPapers] = useState<PaperDraft[]>(() => papersFor(types.find((x) => x.id === work?.work_type_id), work));
  const [error, setError] = useState<{ code: string; field: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const errorText = error && t(`workForm.errors.${KNOWN_ERRORS.includes(error.code) ? error.code : "unknown"}`);
  const errorFor = (field: string) => (error?.field === field ? errorText : null);
  useEffect(() => {
    if (error?.field) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);

  const setRepeats = (repeats: Repeats) =>
    setDraft((d) => ({ ...d, repeats, period: work && repeats === work.repeats ? work.period : periodChoices(repeats).likely }));

  function pickType(id: number) {
    const type = types.find((x) => x.id === id)!;
    setTypeId(id);
    setRepeats(type.repeats);
    // Papers the adviser typed in stay when the kind changes.
    setPapers((old) => [...papersFor(type, null), ...old.filter((p) => p.paper_id === null)]);
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || typeId === null) return;
    setBusy(true);
    setError(null);
    const items = papers.filter((p) => p.picked).map(({ id, paper_id, name_bn, name_en, note }) => ({ id, paper_id, name_bn, name_en, note }));
    try {
      if (work) await updateWork(work.id, { ...draft, items });
      else await createWork(client.id, typeId, { ...draft, items });
      navigate(clientPage);
    } catch (err) {
      setError(err instanceof ApiError ? { code: err.detail, field: err.field } : { code: "unknown", field: null });
      setBusy(false);
    }
  }

  const { options } = periodChoices(draft.repeats);
  const periods = draft.period && !options.includes(draft.period) ? [...options, draft.period] : options;
  const pickedCount = papers.filter((p) => p.picked).length;

  return (
    <form ref={form} onSubmit={submit} noValidate className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ink">
          {work ? t("workForm.editTitle", { work: pickName(work.type_name_bn, work.type_name_en, lng) }) : t("workForm.addTitle")}
        </h1>
        <p className="break-words text-sm text-subtle">{client.name}</p>
      </div>

      {!work && (
        <section className="card p-4 sm:p-6">
          <ChoiceChips
            label={t("workForm.kind")}
            options={types.map((x) => ({ value: String(x.id), label: pickName(x.name_bn, x.name_en, lng) }))}
            value={String(typeId ?? "")}
            onChange={(v) => pickType(Number(v))}
          />
          {types.length === 0 && <p className="text-sm text-subtle">{t("workForm.noKinds")}</p>}
          {typeId === null && (
            <Link to="/settings/work-types" className="mt-3 inline-flex min-h-9 items-center text-[13px] font-semibold text-brand hover:underline">
              {t("workForm.editKinds")}
            </Link>
          )}
        </section>
      )}

      {typeId !== null && (
        <>
          <Section title={t("workForm.when")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <ChoiceChips
                  label={t("workForm.repeats")}
                  options={repeatsOptions.map((v) => ({ value: v, label: t(`workForm.repeat.${v}`) }))}
                  value={draft.repeats}
                  onChange={setRepeats}
                />
              </div>
              {draft.repeats !== "once" && (
                <Field label={t(`workForm.period.${draft.repeats}`)} error={errorFor("period")}>
                  {(p) => (
                    <select {...p} className={`${p.className} h-11`} value={draft.period} onChange={(e) => set("period", e.target.value)}>
                      {periods.map((v) => (
                        <option key={v} value={v}>
                          {fmtPeriod(v, lng)}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              )}
              <Field label={t("workForm.target")} hint={t("workForm.targetHint")} error={errorFor("target_date")}>
                {(p) => <input {...p} type="date" className={`${p.className} h-11`} value={draft.target_date ?? ""} onChange={(e) => set("target_date", e.target.value || null)} />}
              </Field>
              <Field label={t("workForm.label")} hint={t("workForm.labelHint")} error={errorFor("label")} className="sm:col-span-2">
                {(p) => <input {...p} className={`${p.className} h-11`} maxLength={200} value={draft.label} onChange={(e) => set("label", e.target.value)} />}
              </Field>
            </div>
          </Section>

          <Section title={t("workForm.papers", { n: fmtNumber(pickedCount, lng) })} hint={t("workForm.papersHint")}>
            <PaperChecklist papers={papers} onChange={setPapers} />
          </Section>

          {work && (
            <Section title={t("workForm.submission")} hint={t("workForm.submissionHint")}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("workForm.submittedOn")} error={errorFor("submitted_on")}>
                  {(p) => <input {...p} type="date" className={`${p.className} h-11`} value={draft.submitted_on ?? ""} onChange={(e) => set("submitted_on", e.target.value || null)} />}
                </Field>
                <Field label={t("workForm.reference")}>
                  {(p) => <input {...p} className={`${p.className} h-11`} maxLength={100} autoComplete="off" value={draft.reference} onChange={(e) => set("reference", e.target.value)} />}
                </Field>
              </div>
            </Section>
          )}

          <Section title={t("clientForm.notes")}>
            <Field label={t("clientForm.privateNotes")} hint={t("clientForm.notesHint")}>
              {(p) => <textarea {...p} className={`${p.className} py-2.5`} rows={3} maxLength={10000} value={draft.notes} onChange={(e) => set("notes", e.target.value)} />}
            </Field>
          </Section>
        </>
      )}

      {errorText && <ErrorNotice>{errorText}</ErrorNotice>}
      <div className="flex flex-wrap items-center gap-2">
        {typeId !== null && (
          <button type="submit" disabled={busy} className="h-11 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
            {t(busy ? "clientForm.saving" : work ? "workForm.save" : "works.add")}
          </button>
        )}
        <button type="button" onClick={() => navigate(clientPage)} className="h-11 rounded-full px-4 text-sm font-semibold text-subtle hover:text-ink">
          {t("workForm.back")}
        </button>
      </div>
    </form>
  );
}
