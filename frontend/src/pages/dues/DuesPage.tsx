import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { CaretLeft, CaretRight, HandCoins } from "@phosphor-icons/react";
import { listDues, type ClientDue } from "../../api/fees";
import { Avatar } from "../../components/ui/Avatar";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { useLang } from "../../i18n/useLang";
import { fmtNumber } from "../../utils/format";
import { fmtTaka } from "../../utils/money";
import { workDetail, workName } from "../client/workTitle";

/** /clients/dues — who still owes the adviser, and for which work. */
export function DuesPage() {
  const { t } = useTranslation();
  const lng = useLang();
  const [dues, setDues] = useState<ClientDue[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setDues(await listDues());
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <Link to="/clients" className="-ml-1 inline-flex min-h-9 items-center gap-1 text-[13px] font-semibold text-subtle hover:text-ink">
          <CaretLeft size={15} weight="bold" />
          {t("clients.title")}
        </Link>
        <h1 className="mt-1 text-[22px] font-bold tracking-tight text-ink">{t("dues.title")}</h1>
      </div>
      {failed && <ErrorNotice action={{ label: t("clients.retry"), onClick: load }}>{t("dues.loadError")}</ErrorNotice>}
      {!dues && !failed && <p className="py-10 text-center text-sm text-subtle">{t("clients.loading")}</p>}
      {dues?.length === 0 && (
        <div className="card px-5 py-12 text-center">
          <HandCoins size={32} className="mx-auto text-subtle" />
          <p className="mx-auto mt-2 max-w-sm text-sm text-body">{t("dues.empty")}</p>
        </div>
      )}
      {dues && dues.length > 0 && (
        <section className="card px-4 pb-1 pt-4 lg:px-5">
          <p className="text-[13px] text-subtle">{t("dues.total", { count: dues.length, n: fmtNumber(dues.length, lng) })}</p>
          <p className="num text-[26px] font-bold tracking-tight text-ink">{fmtTaka(dues.reduce((sum, d) => sum + d.due, 0), lng)}</p>
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {dues.map((d) => (
              <li key={d.client_id}>
                <Link to={`/clients/${d.client_id}`} className="group flex items-start gap-3 py-3.5">
                  <Avatar name={d.name} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-[15px] font-semibold text-ink group-hover:text-brand">{d.name}</span>
                    {(d.business_name || d.archived) && (
                      <span className="block break-words text-xs text-subtle">{[d.business_name, d.archived && t("dues.archived")].filter(Boolean).join(", ")}</span>
                    )}
                    {d.works.map((w) => (
                      <span key={w.work_id} className="mt-1 block break-words text-[13px] text-body">
                        {[workName(w, lng), workDetail(w, lng)].filter(Boolean).join(", ")}
                        {d.works.length > 1 && <span className="num text-subtle"> ({fmtTaka(w.due, lng)})</span>}
                      </span>
                    ))}
                  </span>
                  <span className="num shrink-0 text-[15px] font-bold text-ink">{fmtTaka(d.due, lng)}</span>
                  <CaretRight size={15} className="mt-1 shrink-0 text-subtle" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
