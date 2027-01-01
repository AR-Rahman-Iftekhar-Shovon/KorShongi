import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { clientTypes, type ClientType } from "../../api/clients";
import type { ClientPlan } from "../../api/works";
import { inputClass } from "../../components/form/Field";
import { useLang } from "../../i18n/useLang";
import { fmtNumber } from "../../utils/format";

/** Tick the clients. Ticks stay when the search or type filter hides a row, and the line below says so. */
export function ClientPicker({ plans, picked, onChange }: { plans: ClientPlan[]; picked: Set<number>; onChange: (next: Set<number>) => void }) {
  const { t } = useTranslation();
  const lng = useLang();
  const [search, setSearch] = useState("");
  const [type, setType] = useState<ClientType | null>(null);

  const words = search.trim().toLowerCase();
  const shown = plans.filter((p) => (!type || p.type === type) && `${p.name} ${p.business_name}`.toLowerCase().includes(words));
  const free = shown.filter((p) => p.labels.length > 0);
  const shownIds = new Set(shown.map((p) => p.client_id));
  const hidden = [...picked].filter((id) => !shownIds.has(id)).length;
  const allPicked = free.length > 0 && free.every((p) => picked.has(p.client_id));

  const set = (ids: number[], on: boolean) => {
    const next = new Set(picked);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    onChange(next);
  };

  const note = (p: ClientPlan) => {
    if (p.labels.length === 0) return t("startMany.already");
    if (p.other_repeats) return t("startMany.otherRhythm", { repeats: t(`workForm.repeat.${p.other_repeats}`) });
    const named = p.labels.filter(Boolean).join(", ");
    return [p.had_before && t("startMany.hadBefore"), named].filter(Boolean).join(": ");
  };

  const usedTypes = clientTypes.filter((k) => plans.some((p) => p.type === k));
  return (
    <>
      <div className="relative">
        <MagnifyingGlass size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          maxLength={200}
          autoComplete="off"
          aria-label={t("startMany.search")}
          placeholder={t("startMany.search")}
          className={`${inputClass} h-11 border-line pl-10`}
        />
      </div>
      {usedTypes.length > 1 && (
        <div className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 py-0.5">
          {[null, ...usedTypes].map((k) => (
            <button
              key={k ?? "all"}
              type="button"
              aria-pressed={type === k}
              onClick={() => setType(k)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-semibold ${type === k ? "border-brand/30 bg-brand-50 text-brand" : "border-line text-subtle hover:text-ink"}`}
            >
              {t(k ? `clients.types.${k}` : "clients.all")}
            </button>
          ))}
        </div>
      )}

      {free.length > 0 && (
        <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 border-b border-line text-[13px] font-semibold text-body">
          <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={allPicked} onChange={(e) => set(free.map((p) => p.client_id), e.target.checked)} />
          {t("startMany.pickShown", { n: fmtNumber(free.length, lng) })}
        </label>
      )}
      <ul className="divide-y divide-line">
        {shown.map((p) => {
          const can = p.labels.length > 0;
          const text = note(p);
          return (
            <li key={p.client_id}>
              <label className={`flex min-h-12 items-center gap-3 py-2 ${can ? "cursor-pointer" : ""}`}>
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-brand"
                  disabled={!can}
                  checked={picked.has(p.client_id)}
                  onChange={(e) => set([p.client_id], e.target.checked)}
                />
                <span className="min-w-0">
                  <span className={`block break-words text-sm font-semibold ${can ? "text-ink" : "text-subtle"}`}>{p.name}</span>
                  {text && <span className="block break-words text-xs text-subtle">{text}</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="py-8 text-center text-sm text-subtle">{t(plans.length === 0 ? "clients.empty" : "clients.noResults")}</p>}
      {hidden > 0 && <p className="mt-2 text-[13px] text-body">{t("startMany.hidden", { n: fmtNumber(hidden, lng) })}</p>}
    </>
  );
}
