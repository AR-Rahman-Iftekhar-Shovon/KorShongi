import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { FileXls, HandCoins, ListPlus, Plus, UsersThree, WarningCircle } from "@phosphor-icons/react";
import { clientTypes, type ClientType } from "../../api/clients";
import { useLang } from "../../i18n/useLang";
import { fmtNumber } from "../../utils/format";
import { ClientFilters } from "./ClientFilters";
import { ClientRows } from "./ClientRows";
import { useClientList } from "./useClientList";

const TYPING_PAUSE_MS = 250;

export function ClientsPage() {
  const { t } = useTranslation();
  const lng = useLang();

  // Filters live in the address, so Back and reload keep them.
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const type = clientTypes.find((k) => k === params.get("type")) ?? null;
  const archived = params.get("archived") === "1";
  const setParam = (key: string, value: string | null) =>
    setParams(
      (p) => {
        if (value) p.set(key, value);
        else p.delete(key);
        return p;
      },
      { replace: true },
    );

  const [search, setSearch] = useState(q);
  useEffect(() => {
    if (search.trim() === q) return;
    const timer = setTimeout(() => setParam("q", search.trim()), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  });

  const { items, total, status, reload, loadMore } = useClientList(q, type, archived);
  const filtered = q !== "" || type !== null;
  const emptyText = filtered ? "clients.noResults" : archived ? "clients.noArchived" : "clients.empty";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        <h1 className="mr-auto flex items-center gap-2.5 text-[22px] font-bold tracking-tight text-ink">
          {t("clients.title")}
          <span className="num rounded-full bg-brand-50 px-2.5 py-0.5 text-[13px] font-semibold text-brand">{fmtNumber(total, lng)}</span>
        </h1>
        <Link to="/clients/start-work" className="order-last inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-card px-4 text-[13px] font-semibold text-body hover:text-ink sm:order-none">
          <ListPlus size={17} />
          {t("startMany.open")}
        </Link>
        <Link to="/clients/dues" className="order-last inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-card px-4 text-[13px] font-semibold text-body hover:text-ink sm:order-none">
          <HandCoins size={17} />
          {t("dues.open")}
        </Link>
        <Link to="/clients/import" aria-label={t("importClients.open")} className="order-last inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-card px-4 text-[13px] font-semibold text-body hover:text-ink sm:order-none">
          <FileXls size={17} />
          <span className="sm:hidden">Excel</span>
          <span className="hidden sm:inline">{t("importClients.open")}</span>
        </Link>
        <Link to="/clients/new" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600">
          <Plus size={16} weight="bold" />
          {t("clients.add")}
        </Link>
      </div>

      <section className="card p-4 lg:p-5" aria-busy={status === "loading"}>
        <ClientFilters
          search={search}
          onSearch={setSearch}
          type={type}
          onType={(v: ClientType | null) => setParam("type", v)}
          archived={archived}
          onArchived={(v) => setParam("archived", v ? "1" : null)}
        />

        {status === "failed" && (
          <div role="alert" className="mt-4 flex items-center gap-2.5 rounded-md border border-danger/20 bg-danger-50 px-3.5 py-3 text-[13px] font-medium text-danger">
            <WarningCircle size={18} weight="fill" className="shrink-0" />
            <span className="flex-1">{t("clients.loadError")}</span>
            <button type="button" onClick={reload} className="font-semibold underline underline-offset-2">
              {t("clients.retry")}
            </button>
          </div>
        )}

        {items.length > 0 && <ClientRows clients={items} />}
        {items.length === 0 && status === "loading" && (
          <p className="py-10 text-center text-sm text-subtle">{t("clients.loading")}</p>
        )}
        {items.length === 0 && status === "ready" && (
          <div className="py-12 text-center">
            <UsersThree size={32} className="mx-auto text-subtle" />
            <p className="mt-2 text-sm text-subtle">{t(emptyText)}</p>
          </div>
        )}

        {items.length > 0 && items.length < total && (
          <div className="mt-3 text-center">
            <button
              type="button"
              disabled={status === "loading"}
              onClick={loadMore}
              className="rounded-full border border-line px-4 py-2 text-[13px] font-semibold text-body hover:text-ink disabled:opacity-60"
            >
              {t("clients.more")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
