import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { CaretLeft, CheckCircle } from "@phosphor-icons/react";
import { ApiError } from "../../api/client";
import type { ClientType } from "../../api/clients";
import { checkRows, importClients, readSheet, type ImportField, type Sheet } from "../../api/importClients";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { useLang } from "../../i18n/useLang";
import { fmtNumber } from "../../utils/format";
import { ColumnMatcher } from "./ColumnMatcher";
import { DraftList } from "./DraftList";
import { FileCard } from "./FileCard";
import { buildRows, hasErrors, type Draft } from "./rows";

const FILE_ERRORS = ["file_too_big", "old_or_locked_excel", "cannot_read_file", "empty_file", "too_many_rows", "network"] as const;
type Problem = (typeof FILE_ERRORS)[number] | "check" | "save" | "unknown";

/** /clients/import — bring in the client list the adviser already has. Nothing is saved before the last button. */
export function ImportClientsPage() {
  const { t } = useTranslation();
  const lng = useLang();
  const [file, setFile] = useState<File | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [fields, setFields] = useState<(ImportField | null)[]>([]);
  const [otherwise, setOtherwise] = useState<ClientType>("individual");
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [busy, setBusy] = useState<"read" | "check" | "save" | null>(null);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(0);

  async function pick(picked: File, name?: string) {
    setBusy("read");
    setProblem(null);
    setAsking(false);
    try {
      const read = await readSheet(picked, name);
      setFile(picked);
      setDrafts(null);
      setSheet(read);
      setFields(read.columns.map((c) => c.field));
    } catch (e) {
      const code = e instanceof ApiError ? e.detail : "";
      setProblem(FILE_ERRORS.find((k) => k === code) ?? "unknown");
    } finally {
      setBusy(null);
    }
  }

  /** Ask the server about every row. `keep` holds ticks the adviser already changed. */
  async function check(rows: Draft["row"][], keep?: Draft[]) {
    const mine = ++latest.current;
    setBusy("check");
    setProblem(null);
    setAsking(false);
    try {
      const checks = rows.length > 0 ? await checkRows(rows) : [];
      if (mine !== latest.current) return;
      setDrafts(
        rows.map((row, i) => {
          const before = keep?.[i];
          const draft = { key: i, row, check: checks[i], picked: false };
          const same = before && !hasErrors(before) && before.check.same_as === checks[i].same_as;
          return { ...draft, picked: !hasErrors(draft) && (same ? before.picked : !checks[i].same_as) };
        }),
      );
    } catch {
      if (mine === latest.current) setProblem("check");
    } finally {
      if (mine === latest.current) setBusy(null);
    }
  }

  const hasName = fields.includes("name");
  useEffect(() => {
    latest.current++; // an answer for the old columns no longer counts
    setDrafts(null);
    if (sheet && hasName) void check(buildRows(sheet, fields, otherwise));
    // `check` only uses setters and refs
  }, [sheet, fields, otherwise, hasName, attempt]);

  const picked = drafts?.filter((d) => d.picked) ?? [];
  async function save() {
    if (!drafts || busy) return;
    setBusy("save");
    setProblem(null);
    try {
      setAdded((await importClients(picked.map((d) => d.row))).added);
      setBusy(null);
    } catch {
      // The answer may have been lost after saving. Checking again shows who is there already.
      await check(drafts.map((d) => d.row), drafts);
      setProblem("save");
    }
  }

  const primary = "min-h-11 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60";
  if (added !== null) {
    return (
      <section role="status" className="card mx-auto max-w-lg p-6">
        <CheckCircle size={32} weight="fill" className="text-ok" />
        <h1 className="mt-2 text-lg font-bold text-ink">{t("importClients.done", { count: added, n: fmtNumber(added, lng) })}</h1>
        <p className="mt-1 text-sm text-body">{t("importClients.doneHelp")}</p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Link to="/clients" className={`inline-flex items-center ${primary}`}>
            {t("startMany.toClients")}
          </Link>
          <Link to="/clients/start-work" className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-subtle hover:text-ink">
            {t("importClients.thenWork")}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <Link to="/clients" className="-ml-1 inline-flex min-h-9 items-center gap-1 text-[13px] font-semibold text-subtle hover:text-ink">
          <CaretLeft size={15} weight="bold" />
          {t("clients.title")}
        </Link>
        <h1 className="text-[22px] font-bold tracking-tight text-ink">{t("importClients.title")}</h1>
        <p className="mt-0.5 text-sm text-subtle">{t("importClients.subtitle")}</p>
      </div>

      <FileCard file={file} sheets={sheet?.sheets ?? []} sheet={sheet?.sheet ?? ""} busy={busy === "read" || busy === "save"} onPick={pick} />
      {sheet && <ColumnMatcher sheet={sheet} fields={fields} onFields={setFields} otherwise={otherwise} onOtherwise={setOtherwise} />}
      {sheet && !hasName && <p className="rounded-md border border-line bg-soft px-3.5 py-3 text-[13px] font-medium text-body">{t("importClients.needName")}</p>}
      {sheet && hasName && !drafts && busy === "check" && <p className="py-6 text-center text-sm text-subtle">{t("importClients.checking")}</p>}
      {drafts && drafts.length > 0 && (
        <DraftList
          drafts={drafts}
          busy={busy !== null}
          onPick={(keys, on) => {
            const chosen = new Set(keys);
            setAsking(false);
            setDrafts(drafts.map((d) => (chosen.has(d.key) ? { ...d, picked: on } : d)));
          }}
          onFix={(key, values) => void check(drafts.map((d) => (d.key === key ? { ...d.row, ...values } : d.row)), drafts)}
        />
      )}

      {problem && (
        <ErrorNotice action={problem === "check" ? { label: t("clients.retry"), onClick: () => (drafts ? void check(drafts.map((d) => d.row), drafts) : setAttempt(attempt + 1)) } : undefined}>
          {t(`importClients.problems.${problem}`)}
        </ErrorNotice>
      )}
      {drafts && drafts.length > 0 &&
        (asking ? (
          <div className="card p-4">
            <p className="text-sm font-semibold text-ink">{t("importClients.ask", { count: picked.length, n: fmtNumber(picked.length, lng) })}</p>
            <p className="mt-1 text-[13px] text-body">{t("importClients.askHelp")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={busy !== null} onClick={save} className={primary}>
                {t(busy === "save" ? "importClients.saving" : "importClients.yes")}
              </button>
              <button type="button" disabled={busy !== null} onClick={() => setAsking(false)} className="min-h-11 rounded-full px-4 text-sm font-semibold text-subtle hover:text-ink">
                {t("works.goBack")}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <button type="button" disabled={picked.length === 0 || busy !== null} onClick={() => setAsking(true)} className={primary}>
              {picked.length === 0 ? t("importClients.pickFirst") : t("importClients.add", { count: picked.length, n: fmtNumber(picked.length, lng) })}
            </button>
          </div>
        ))}
    </div>
  );
}
