import { useTranslation } from "react-i18next";
import { Archive, MagnifyingGlass, X } from "@phosphor-icons/react";
import { clientTypes, type ClientType } from "../../api/clients";

type Props = {
  search: string;
  onSearch: (v: string) => void;
  type: ClientType | null;
  onType: (v: ClientType | null) => void;
  archived: boolean;
  onArchived: (v: boolean) => void;
};

const chip = (active: boolean) =>
  `inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
    active ? "border-brand/30 bg-brand-50 text-brand" : "border-line text-subtle hover:text-ink"
  }`;

export function ClientFilters({ search, onSearch, type, onType, archived, onArchived }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <div className="relative">
        <MagnifyingGlass size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          maxLength={200}
          enterKeyHint="search"
          autoComplete="off"
          aria-label={t("clients.search")}
          placeholder={t("clients.search")}
          className="h-11 w-full rounded-md border border-line bg-soft pl-10 pr-11 text-[15px] text-ink outline-none transition-colors placeholder:text-subtle focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-50"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearch("")}
            aria-label={t("clients.clearSearch")}
            className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-subtle hover:text-ink"
          >
            <X size={16} />
          </button>
        )}
      </div>
      <div className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 py-0.5">
        {[null, ...clientTypes].map((k) => (
          <button key={k ?? "all"} type="button" aria-pressed={type === k} onClick={() => onType(k)} className={chip(type === k)}>
            {t(k ? `clients.types.${k}` : "clients.all")}
          </button>
        ))}
        <span className="mx-1 w-px shrink-0 bg-line" />
        <button type="button" aria-pressed={archived} onClick={() => onArchived(!archived)} className={chip(archived)}>
          <Archive size={15} />
          {t("clients.archived")}
        </button>
      </div>
    </>
  );
}
