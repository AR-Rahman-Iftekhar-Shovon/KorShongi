import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CaretDown, PencilSimple, Plus } from "@phosphor-icons/react";
import { ApiError } from "../../api/client";
import { deleteOriginal, listOriginals, returnOriginals, saveOriginal, undoReturn, type Original } from "../../api/originals";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { useLang } from "../../i18n/useLang";
import { fmtDate, fmtNumber } from "../../utils/format";
import { OriginalForm } from "./OriginalForm";
import { ReturnForm } from "./ReturnForm";

const KNOWN_ERRORS: readonly string[] = ["name_required", "future_date", "returned_before_received", "already_returned", "network"];
type Editing = { kind: "new" } | { kind: "edit" | "return"; id: number } | null;

/** Original papers of this client: what the office holds, and what went back to whom. */
export function Originals({ clientId }: { clientId: number }) {
  const { t } = useTranslation();
  const lng = useLang();
  const [papers, setPapers] = useState<Original[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<Editing>(null);
  const [showBack, setShowBack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field: string | null } | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setPapers(await listOriginals(clientId));
    } catch {
      setFailed(true);
    }
  }, [clientId]);
  useEffect(() => void load(), [load]);

  async function run(action: () => Promise<unknown>, stayOpen = false): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setError(null);
    try {
      await action();
      if (!stayOpen) setEditing(null);
      await load();
      return true;
    } catch (e) {
      const code = e instanceof ApiError && KNOWN_ERRORS.includes(e.detail) ? e.detail : "unknown";
      setError({ text: t(`originals.errors.${code}`), field: e instanceof ApiError ? e.field : null });
      return false;
    } finally {
      setBusy(false);
    }
  }
  const edit = (next: Editing) => {
    setError(null);
    setEditing(next);
  };

  const held = papers?.filter((p) => !p.returned_on) ?? [];
  const back = papers?.filter((p) => p.returned_on) ?? [];
  const inField = error?.field && ["name", "received_on", "returned_on"].includes(error.field) && editing;
  const quiet = "min-h-9 shrink-0 rounded-full px-2.5 text-[12.5px] font-semibold text-subtle hover:text-ink disabled:opacity-60";

  const editForm = (p: Original) => (
    <OriginalForm
      original={p}
      busy={busy}
      error={error}
      onSave={(data) => run(() => saveOriginal(clientId, p.id, data))}
      onDelete={() => run(() => deleteOriginal(p.id))}
      onClose={() => edit(null)}
    />
  );
  const editButton = (p: Original) => (
    <button type="button" onClick={() => edit({ kind: "edit", id: p.id })} aria-label={t("originals.editOne", { paper: p.name })} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-soft hover:text-ink">
      <PencilSimple size={16} />
    </button>
  );

  // Most clients bring copies or send files, so this stays out of the way until an original is left here.
  if (papers?.length === 0 && !editing) {
    return (
      <button type="button" onClick={() => edit({ kind: "new" })} className="inline-flex min-h-10 items-center gap-2 justify-self-start rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
        <Plus size={14} weight="bold" />
        {t("originals.askLeft")}
      </button>
    );
  }
  if (!papers && !failed) return null;

  return (
    <section className="card px-4 py-4 lg:px-5">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[15px] font-bold text-ink">
          {t("originals.title")}
          {held.length > 0 && <span className="num rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand">{fmtNumber(held.length, lng)}</span>}
        </h2>
        {papers && editing?.kind !== "new" && (
          <button type="button" onClick={() => edit({ kind: "new" })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[12.5px] font-semibold text-body hover:text-ink">
            <Plus size={14} weight="bold" />
            {t("originals.add")}
          </button>
        )}
      </div>

      {failed && <ErrorNotice action={{ label: t("clients.retry"), onClick: load }}>{t("originals.loadError")}</ErrorNotice>}
      {error && !inField && <ErrorNotice>{error.text}</ErrorNotice>}
      {editing?.kind === "new" && (
        <OriginalForm original={null} busy={busy} error={error} onSave={(data) => run(() => saveOriginal(clientId, null, data), true)} onClose={() => edit(null)} />
      )}
      {papers && held.length === 0 && editing?.kind !== "new" && <p className="mt-1 text-[13px] text-subtle">{t("originals.none")}</p>}

      <ul className="divide-y divide-line">
        {held.map((p) => (
          <li key={p.id} className="py-2">
            <div className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <div className="break-words text-sm font-semibold text-ink">{p.name}</div>
                <div className="break-words text-xs text-subtle">{[t("originals.since", { date: fmtDate(p.received_on, lng) }), p.note].filter(Boolean).join(", ")}</div>
              </div>
              {editButton(p)}
              <button type="button" onClick={() => edit({ kind: "return", id: p.id })} aria-label={`${p.name}: ${t("originals.return")}`} className="min-h-9 shrink-0 rounded-full border border-line px-3 text-[12.5px] font-semibold text-body hover:text-ink">
                {t("originals.return")}
              </button>
            </div>
            {editing?.kind === "edit" && editing.id === p.id && editForm(p)}
            {editing?.kind === "return" && editing.id === p.id && (
              <ReturnForm held={held} first={p.id} busy={busy} error={error} onReturn={(data) => void run(() => returnOriginals(clientId, data))} onClose={() => edit(null)} />
            )}
          </li>
        ))}
      </ul>

      {back.length > 0 && (
        <>
          <button type="button" aria-expanded={showBack} onClick={() => setShowBack(!showBack)} className="mt-1 inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-subtle hover:text-ink">
            <CaretDown size={14} weight="bold" className={`transition-transform ${showBack ? "rotate-180" : ""}`} />
            {t("originals.back", { n: fmtNumber(back.length, lng) })}
          </button>
          {showBack && (
            <ul className="divide-y divide-line">
              {back.map((p) => (
                <li key={p.id} className="py-2">
                  <div className="flex items-center gap-1">
                    <div className="min-w-0 flex-1">
                      <div className="break-words text-sm text-ink">{p.name}</div>
                      <div className="break-words text-xs text-subtle">
                        {t("originals.fromTo", { from: fmtDate(p.received_on, lng), to: fmtDate(p.returned_on!, lng) })}
                      </div>
                      {p.returned_to && <div className="break-words text-xs text-subtle">{t("originals.takenBy", { name: p.returned_to })}</div>}
                    </div>
                    {editButton(p)}
                    <button type="button" disabled={busy} onClick={() => void run(() => undoReturn(p.id))} aria-label={`${p.name}: ${t("originals.notReturned")}`} className={quiet}>
                      {t("originals.notReturned")}
                    </button>
                  </div>
                  {editing?.kind === "edit" && editing.id === p.id && editForm(p)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
