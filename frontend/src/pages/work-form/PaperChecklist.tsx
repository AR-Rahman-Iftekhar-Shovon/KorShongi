import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NotePencil, Plus } from "@phosphor-icons/react";
import type { ItemStatus, Work, WorkItemInput, WorkType } from "../../api/works";
import { inputClass } from "../../components/form/Field";
import { useLang } from "../../i18n/useLang";
import { pickName } from "../../utils/format";

export type PaperDraft = WorkItemInput & {
  key: string;
  picked: boolean;
  when_bn: string;
  when_en: string;
  /** Set for papers already on the work. */
  status: ItemStatus | null;
};

/** The work's own papers first, then the rest of the kind's list, not ticked. A new work starts with the usual ones ticked. */
export function papersFor(type: WorkType | undefined, work: Work | null): PaperDraft[] {
  const own = (work?.items ?? []).map(({ received_at: _, ...i }) => ({ ...i, key: `i${i.id}`, picked: true, when_bn: "", when_en: "" }));
  const rest = (type?.papers ?? [])
    .filter((p) => !own.some((o) => o.paper_id === p.paper_id))
    .map((p) => ({ ...p, id: null, note: "", key: `p${p.paper_id}`, picked: !work && p.usual, status: null }));
  return [...own, ...rest];
}

let ownKeys = 0;

export function PaperChecklist({ papers, onChange }: { papers: PaperDraft[]; onChange: (next: PaperDraft[]) => void }) {
  const { t } = useTranslation();
  const lng = useLang();
  const [name, setName] = useState("");
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const patch = (key: string, change: Partial<PaperDraft>) => onChange(papers.map((p) => (p.key === key ? { ...p, ...change } : p)));

  function addOwn() {
    const text = name.trim();
    if (!text) return;
    const same = papers.find((p) => [p.name_bn, p.name_en].some((n) => n.toLowerCase() === text.toLowerCase()));
    if (same) patch(same.key, { picked: true });
    else
      onChange([
        ...papers,
        {
          key: `n${ownKeys++}`,
          id: null,
          paper_id: null,
          name_bn: lng === "bn" ? text : "",
          name_en: lng === "bn" ? "" : text,
          note: "",
          picked: true,
          when_bn: "",
          when_en: "",
          status: null,
        },
      ]);
    setName("");
  }

  return (
    <>
      <ul className="divide-y divide-line">
        {papers.map((p) => {
          const label = pickName(p.name_bn, p.name_en, lng);
          const when = pickName(p.when_bn, p.when_en, lng);
          const showNote = p.picked && (p.note !== "" || noteFor === p.key);
          return (
            <li key={p.key} className="py-1">
              <div className="flex items-center gap-2">
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={p.picked} onChange={(e) => patch(p.key, { picked: e.target.checked })} />
                  <span className="min-w-0">
                    <span className={`block break-words text-sm ${p.picked ? "font-semibold text-ink" : "text-body"}`}>{label}</span>
                    {when && <span className="block text-xs text-subtle">{when}</span>}
                    {p.status === "received" && <span className="block text-xs font-semibold text-ok">{t("works.received")}</span>}
                  </span>
                </label>
                {p.picked && !showNote && (
                  <button
                    type="button"
                    onClick={() => setNoteFor(p.key)}
                    aria-label={`${label}: ${t("workForm.addNote")}`}
                    title={t("workForm.addNote")}
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-soft hover:text-ink"
                  >
                    <NotePencil size={18} />
                  </button>
                )}
              </div>
              {showNote && (
                <input
                  autoFocus={noteFor === p.key}
                  aria-label={`${label}: ${t("workForm.addNote")}`}
                  placeholder={t("workForm.noteExample")}
                  maxLength={200}
                  value={p.note}
                  onFocus={() => setNoteFor(p.key)}
                  onChange={(e) => patch(p.key, { note: e.target.value })}
                  className={`${inputClass} mb-2 ml-8 h-10 w-[calc(100%-2rem)] border-line text-[14px]`}
                />
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex gap-2">
        <input
          aria-label={t("workForm.otherPaper")}
          placeholder={t("workForm.otherPaper")}
          maxLength={200}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            // Enter adds the paper instead of saving the whole form. Not while a Bangla keyboard is still composing.
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            addOwn();
          }}
          className={`${inputClass} h-11 min-w-0 border-line`}
        />
        <button type="button" onClick={addOwn} disabled={!name.trim()} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-line px-4 text-[13px] font-semibold text-body hover:text-ink disabled:opacity-60">
          <Plus size={15} weight="bold" />
          {t("workForm.addPaper")}
        </button>
      </div>
    </>
  );
}
