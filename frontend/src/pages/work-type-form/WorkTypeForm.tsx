import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Archive, ArrowCounterClockwise } from "@phosphor-icons/react";
import { ApiError } from "../../api/client";
import { repeatsOptions, saveWorkType, setWorkTypeArchived, type Paper, type WorkType } from "../../api/works";
import { ChoiceChips } from "../../components/form/ChoiceChips";
import { Field } from "../../components/form/Field";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { useLang } from "../../i18n/useLang";
import { fmtNumber } from "../../utils/format";
import { PaperListEditor, type ListedPaper } from "./PaperListEditor";

const LIST = "/settings/work-types";
const KNOWN_ERRORS: readonly string[] = ["name_required", "duplicate_paper", "paper_name_taken", "network"];

export function WorkTypeForm({ type, known }: { type: WorkType | null; known: Paper[] }) {
  const { t } = useTranslation();
  const lng = useLang();
  const navigate = useNavigate();
  const form = useRef<HTMLFormElement>(null);
  const [nameBn, setNameBn] = useState(type?.name_bn ?? "");
  const [nameEn, setNameEn] = useState(type?.name_en ?? "");
  const [repeats, setRepeats] = useState(type?.repeats ?? "yearly");
  const [papers, setPapers] = useState<ListedPaper[]>(() => (type?.papers ?? []).map((p) => ({ ...p, key: `p${p.paper_id}`, renamed: false })));
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [error, setError] = useState<{ code: string; field: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const errorText = error && t(`workTypeForm.errors.${KNOWN_ERRORS.includes(error.code) ? error.code : "unknown"}`);
  const errorFor = (field: string) => (error?.field === field ? errorText : null);
  useEffect(() => {
    if (error?.field) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);

  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
      navigate(LIST);
    } catch (e) {
      const field = e instanceof ApiError ? e.field : null;
      // Open the paper the server complained about, so its input can show the error.
      const row = /^papers\.(\d+)\./.exec(field ?? "");
      if (row) setOpenKey(papers[Number(row[1])]?.key ?? null);
      setError({ code: e instanceof ApiError ? e.detail : "unknown", field });
      setBusy(false);
    }
  }

  const save = () =>
    saveWorkType(type?.id ?? null, {
      name_bn: nameBn,
      name_en: nameEn,
      repeats,
      papers: papers.map((p) => {
        const sendName = p.paper_id === null || p.renamed;
        return {
          paper_id: p.paper_id,
          name_bn: sendName ? p.name_bn : "",
          name_en: sendName ? p.name_en : "",
          usual: p.usual,
          when_bn: p.usual ? "" : p.when_bn,
          when_en: p.usual ? "" : p.when_en,
        };
      }),
    });

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void run(save);
      }}
      className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-4"
    >
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ink">{t(type ? "workTypeForm.editTitle" : "workTypeForm.addTitle")}</h1>
        {type && <p className="mt-0.5 text-sm text-subtle">{t("workTypeForm.onlyNewWorks")}</p>}
      </div>

      <section className="card grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
        <Field label={t("workTypeForm.nameBn")} error={errorFor("name_bn")}>
          {(p) => <input {...p} className={`${p.className} h-11`} maxLength={200} value={nameBn} onChange={(e) => setNameBn(e.target.value)} />}
        </Field>
        <Field label={t("workTypeForm.nameEn")} hint={t("workTypeForm.nameEnHint")}>
          {(p) => <input {...p} className={`${p.className} h-11`} maxLength={200} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />}
        </Field>
        <div className="sm:col-span-2">
          <ChoiceChips
            label={t("workForm.repeats")}
            options={repeatsOptions.map((v) => ({ value: v, label: t(`workForm.repeat.${v}`) }))}
            value={repeats}
            onChange={setRepeats}
          />
        </div>
      </section>

      <section className="card p-4 sm:p-6">
        <h2 className="text-[15px] font-bold text-ink">{t("workTypeForm.papers", { n: fmtNumber(papers.length, lng) })}</h2>
        <p className="mb-3 mt-0.5 text-[12.5px] text-subtle">{t("workTypeForm.papersHint")}</p>
        <PaperListEditor papers={papers} known={known} openKey={openKey} onOpen={setOpenKey} onChange={setPapers} errorFor={errorFor} />
      </section>

      {errorText && <ErrorNotice>{errorText}</ErrorNotice>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="h-11 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
          {t(busy ? "clientForm.saving" : "workForm.save")}
        </button>
        <button type="button" onClick={() => navigate(LIST)} className="h-11 rounded-full px-4 text-sm font-semibold text-subtle hover:text-ink">
          {t("workForm.back")}
        </button>
        {type && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => setWorkTypeArchived(type.id, !type.archived))}
            className="ml-auto inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold text-body hover:text-ink disabled:opacity-60"
          >
            {type.archived ? <ArrowCounterClockwise size={17} /> : <Archive size={17} />}
            {t(type.archived ? "clientForm.restore" : "clientForm.archive")}
          </button>
        )}
      </div>
    </form>
  );
}
