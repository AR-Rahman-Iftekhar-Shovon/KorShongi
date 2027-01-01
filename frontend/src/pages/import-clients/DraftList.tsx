import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ImportField } from "../../api/importClients";
import { useLang } from "../../i18n/useLang";
import { fmtNumber } from "../../utils/format";
import { DraftRow } from "./DraftRow";
import { hasErrors, type Draft } from "./rows";

const PAGE = 50;
type View = "ready" | "wrong" | "same";

const viewOf = (d: Draft): View => (hasErrors(d) ? "wrong" : d.check.same_as ? "same" : "ready");

/** The clients found in the file, split by what the adviser has to do about them. */
export function DraftList({
  drafts,
  busy,
  onPick,
  onFix,
}: {
  drafts: Draft[];
  busy: boolean;
  onPick: (keys: number[], on: boolean) => void;
  onFix: (key: number, values: Partial<Record<ImportField, string>>) => void;
}) {
  const { t } = useTranslation();
  const lng = useLang();
  const [wanted, setWanted] = useState<View | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const groups: Record<View, Draft[]> = { ready: [], wrong: [], same: [] };
  for (const d of drafts) groups[viewOf(d)].push(d);
  const views = (["ready", "wrong", "same"] as const).filter((v) => groups[v].length > 0);
  const view = wanted && groups[wanted].length > 0 ? wanted : views[0];
  const shown = groups[view];

  return (
    <section className="card p-4 sm:p-6" aria-busy={busy}>
      <h2 className="text-[15px] font-bold text-ink">{t("importClients.found", { count: drafts.length, n: fmtNumber(drafts.length, lng) })}</h2>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {views.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => {
              setWanted(v);
              setLimit(PAGE);
            }}
            className={`rounded-full border px-3 py-1.5 text-[13px] font-semibold ${view === v ? "border-brand/30 bg-brand-50 text-brand" : "border-line text-subtle hover:text-ink"}`}
          >
            {t(`importClients.views.${v}`, { n: fmtNumber(groups[v].length, lng) })}
          </button>
        ))}
      </div>
      {view !== "ready" && <p className="mt-3 text-[13px] text-body">{t(`importClients.help.${view}`)}</p>}
      {view !== "wrong" && (
        <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 border-b border-line text-[13px] font-semibold text-body">
          <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={shown.every((d) => d.picked)} onChange={(e) => onPick(shown.map((d) => d.key), e.target.checked)} />
          {t("importClients.pickAll", { n: fmtNumber(shown.length, lng) })}
        </label>
      )}
      <ul className="divide-y divide-line">
        {shown.slice(0, limit).map((d) => (
          <DraftRow key={d.key} draft={d} busy={busy} onPick={(on) => onPick([d.key], on)} onFix={(values) => onFix(d.key, values)} />
        ))}
      </ul>
      {shown.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className="mt-2 min-h-10 rounded-full border border-line px-4 text-[13px] font-semibold text-body hover:text-ink">
          {t("importClients.more", { n: fmtNumber(shown.length - limit, lng) })}
        </button>
      )}
    </section>
  );
}
