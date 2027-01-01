import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Archive, CaretRight, Plus } from "@phosphor-icons/react";
import { listWorkTypes, type WorkType } from "../../api/works";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { useLang } from "../../i18n/useLang";
import { fmtNumber, pickName } from "../../utils/format";

/** /settings/work-types — the kinds of work and how many papers each one asks for. */
export function WorkTypesPage() {
  const { t } = useTranslation();
  const lng = useLang();
  const [archived, setArchived] = useState(false);
  const [types, setTypes] = useState<WorkType[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let alive = true;
    setTypes(null);
    setFailed(false);
    listWorkTypes(archived)
      .then((list) => alive && setTypes(list))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [archived, attempt]);

  return (
    <section className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-bold tracking-tight text-ink">{t("workTypes.title")}</h1>
        <Link to="/settings/work-types/new" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600">
          <Plus size={16} weight="bold" />
          {t("workTypes.add")}
        </Link>
      </div>
      <p className="mt-1 text-sm text-subtle">{t("workTypes.subtitle")}</p>

      <div className="mt-4 space-y-3">
        {failed && <ErrorNotice action={{ label: t("clients.retry"), onClick: retry }}>{t("workTypes.loadError")}</ErrorNotice>}
        {!types && !failed && <p className="py-10 text-center text-sm text-subtle">{t("clients.loading")}</p>}
        {types?.length === 0 && <p className="card px-5 py-10 text-center text-sm text-body">{t(archived ? "workTypes.noArchived" : "workTypes.empty")}</p>}
        {types && types.length > 0 && (
          <ul className="card divide-y divide-line px-4">
            {types.map((x) => {
              const usual = x.papers.filter((p) => p.usual).length;
              const sometimes = x.papers.length - usual;
              return (
                <li key={x.id} className="relative flex items-center gap-3 py-3.5">
                  <div className="min-w-0 flex-1">
                    <Link to={`/settings/work-types/${x.id}`} className="block break-words text-[15px] font-semibold text-ink after:absolute after:inset-0">
                      {pickName(x.name_bn, x.name_en, lng)}
                    </Link>
                    <p className="mt-0.5 text-[13px] text-subtle">
                      {[
                        t(`workForm.repeat.${x.repeats}`),
                        t("workTypes.usualCount", { count: usual, n: fmtNumber(usual, lng) }),
                        sometimes > 0 && t("workTypes.sometimesCount", { n: fmtNumber(sometimes, lng) }),
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                  <CaretRight size={17} className="shrink-0 text-subtle" />
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <button
        type="button"
        aria-pressed={archived}
        onClick={() => setArchived(!archived)}
        className="mt-3 inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-subtle hover:text-ink"
      >
        <Archive size={16} />
        {t(archived ? "workTypes.showActive" : "workTypes.showArchived")}
      </button>
    </section>
  );
}
