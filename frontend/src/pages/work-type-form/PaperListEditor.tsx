import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, CaretDown, Plus, Trash } from "@phosphor-icons/react";
import type { Paper, TypePaper } from "../../api/works";
import { ChoiceChips } from "../../components/form/ChoiceChips";
import { Field, inputClass } from "../../components/form/Field";
import { useLang } from "../../i18n/useLang";
import { pickName } from "../../utils/format";

export type ListedPaper = Omit<TypePaper, "paper_id"> & {
  key: string;
  /** null = a paper the app does not know yet. */
  paper_id: number | null;
  /** The adviser changed the name here, so it is sent. Otherwise the shared name is left alone. */
  renamed: boolean;
};

let newKeys = 0;

export function PaperListEditor({
  papers,
  known,
  openKey,
  onOpen,
  onChange,
  errorFor,
}: {
  papers: ListedPaper[];
  known: Paper[];
  openKey: string | null;
  onOpen: (key: string | null) => void;
  onChange: (next: ListedPaper[]) => void;
  errorFor: (field: string) => string | null;
}) {
  const { t } = useTranslation();
  const lng = useLang();
  const listId = useId();
  const [name, setName] = useState("");
  const patch = (key: string, change: Partial<ListedPaper>) => onChange(papers.map((p) => (p.key === key ? { ...p, ...change } : p)));
  const swap = (i: number, j: number) => {
    const next = [...papers];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  function add() {
    const text = name.trim();
    if (!text) return;
    setName("");
    const isIt = (p: { name_bn: string; name_en: string }) => [p.name_bn, p.name_en].some((n) => n.toLowerCase() === text.toLowerCase());
    const listed = papers.find(isIt);
    if (listed) return onOpen(listed.key);
    const shared = known.find((k) => isIt(k) && !papers.some((p) => p.paper_id === k.id));
    const key = `n${newKeys++}`;
    const names = shared ?? { name_bn: lng === "bn" ? text : "", name_en: lng === "bn" ? "" : text };
    onChange([...papers, { key, paper_id: shared?.id ?? null, name_bn: names.name_bn, name_en: names.name_en, renamed: false, usual: true, when_bn: "", when_en: "" }]);
    onOpen(shared ? null : key); // a new paper still needs its name in the other language
  }

  const iconButton = "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-subtle hover:bg-soft hover:text-ink disabled:opacity-30";
  return (
    <>
      {papers.length === 0 && <p className="text-sm text-subtle">{t("workTypeForm.noPapers")}</p>}
      <ul className="divide-y divide-line">
        {papers.map((p, i) => {
          const label = pickName(p.name_bn, p.name_en, lng);
          const when = pickName(p.when_bn, p.when_en, lng);
          const open = openKey === p.key;
          return (
            <li key={p.key} className="py-1.5">
              <div className="flex items-center gap-0.5">
                <button type="button" aria-expanded={open} onClick={() => onOpen(open ? null : p.key)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-sm text-left">
                  <CaretDown size={15} className={`shrink-0 text-subtle transition-transform ${open ? "rotate-180" : ""}`} />
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-semibold text-ink">{label || t("workTypeForm.unnamed")}</span>
                    {!p.usual && <span className="block text-xs text-subtle">{when || t("workTypeForm.sometimes")}</span>}
                  </span>
                </button>
                <button type="button" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={t("workTypeForm.moveUp", { paper: label })} className={iconButton}>
                  <ArrowUp size={16} />
                </button>
                <button type="button" disabled={i === papers.length - 1} onClick={() => swap(i, i + 1)} aria-label={t("workTypeForm.moveDown", { paper: label })} className={iconButton}>
                  <ArrowDown size={16} />
                </button>
              </div>
              {open && (
                <div className="mb-2 mt-1 grid gap-4 rounded-md border border-line p-3.5 sm:grid-cols-2">
                  <Field label={t("workTypeForm.nameBn")} error={errorFor(`papers.${i}.name_bn`)}>
                    {(c) => <input {...c} className={`${c.className} h-11`} maxLength={200} value={p.name_bn} onChange={(e) => patch(p.key, { name_bn: e.target.value, renamed: true })} />}
                  </Field>
                  <Field label={t("workTypeForm.nameEn")} error={errorFor(`papers.${i}.name_en`)}>
                    {(c) => <input {...c} className={`${c.className} h-11`} maxLength={200} value={p.name_en} onChange={(e) => patch(p.key, { name_en: e.target.value, renamed: true })} />}
                  </Field>
                  {p.paper_id !== null && p.renamed && <p className="text-[12.5px] text-subtle sm:col-span-2">{t("workTypeForm.sharedName")}</p>}
                  <div className="sm:col-span-2">
                    <ChoiceChips
                      label={t("workTypeForm.needed")}
                      options={[
                        { value: "usual", label: t("workTypeForm.usual") },
                        { value: "sometimes", label: t("workTypeForm.sometimes") },
                      ]}
                      value={p.usual ? "usual" : "sometimes"}
                      onChange={(v) => patch(p.key, { usual: v === "usual" })}
                    />
                  </div>
                  {!p.usual && (
                    <>
                      <Field label={t("workTypeForm.whenBn")}>
                        {(c) => <input {...c} className={`${c.className} h-11`} placeholder="বাড়ি ভাড়ার আয় থাকলে" maxLength={200} value={p.when_bn} onChange={(e) => patch(p.key, { when_bn: e.target.value })} />}
                      </Field>
                      <Field label={t("workTypeForm.whenEn")}>
                        {(c) => <input {...c} className={`${c.className} h-11`} placeholder="If there is rent income" maxLength={200} value={p.when_en} onChange={(e) => patch(p.key, { when_en: e.target.value })} />}
                      </Field>
                    </>
                  )}
                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => {
                        onChange(papers.filter((x) => x.key !== p.key));
                        onOpen(null);
                      }}
                      className="-ml-2.5 inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold text-subtle hover:text-danger"
                    >
                      <Trash size={16} />
                      {t("workTypeForm.remove")}
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {papers.length < 60 && (
        <div className="mt-3 flex gap-2">
          <input
            list={listId}
            autoComplete="off"
            aria-label={t("workTypeForm.newPaper")}
            placeholder={t("workTypeForm.newPaper")}
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              // Enter adds the paper instead of saving the whole form. Not while a Bangla keyboard is still composing.
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              add();
            }}
            className={`${inputClass} h-11 min-w-0 border-line`}
          />
          <datalist id={listId}>
            {known
              .filter((k) => !papers.some((p) => p.paper_id === k.id))
              .map((k) => (
                <option key={k.id} value={pickName(k.name_bn, k.name_en, lng)} />
              ))}
          </datalist>
          <button type="button" onClick={add} disabled={!name.trim()} className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-line px-4 text-[13px] font-semibold text-body hover:text-ink disabled:opacity-60">
            <Plus size={15} weight="bold" />
            {t("workForm.addPaper")}
          </button>
        </div>
      )}
    </>
  );
}
