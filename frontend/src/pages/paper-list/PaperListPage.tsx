import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { CaretLeft, Printer } from "@phosphor-icons/react";
import { getClient, type Client } from "../../api/clients";
import { listLinked } from "../../api/links";
import { listWorks, type Work } from "../../api/works";
import { useAuth } from "../../auth/AuthProvider";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { dhakaToday, fmtDate, pickName } from "../../utils/format";
import { workDetail, workName } from "../client/workTitle";

type Sheet = { client: Client; parts: { id: number; name: string; works: Work[] }[] };

/** This client's missing papers, and those of linked clients whose messages reach the same person. */
async function loadSheet(id: number): Promise<Sheet> {
  const [client, linked] = await Promise.all([getClient(id), listLinked(id)]);
  const people = [{ id, name: client.name }, ...linked.filter((c) => c.asked_together)];
  const parts = await Promise.all(
    people.map(async (p) => ({ id: p.id, name: p.name, works: (await listWorks(p.id)).filter((w) => w.status === "open" && w.missing_count > 0) })),
  );
  return { client, parts: parts.filter((p) => p.works.length > 0) };
}

/**
 * /clients/:id/paper-list — the missing papers on one sheet, to hand to a client who comes to the office.
 * Written in the client's language. Never shows TIN, BIN or the adviser's notes.
 */
export function PaperListPage() {
  const { t, i18n } = useTranslation();
  const { me } = useAuth();
  const id = Number(useParams().id);
  const [data, setData] = useState<Sheet | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    loadSheet(id)
      .then((sheet) => alive && setData(sheet))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  const lng = data?.client.language ?? "bn";
  const ct = i18n.getFixedT(lng);

  return (
    <div className="mx-auto min-h-dvh max-w-3xl px-4 py-5 print:max-w-none print:p-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to={`/clients/${id}`} className="inline-flex min-h-10 items-center gap-1 text-[13px] font-semibold text-subtle hover:text-ink">
          <CaretLeft size={15} weight="bold" />
          {t("works.goBack")}
        </Link>
        {data && data.parts.length > 0 && (
          <button type="button" onClick={() => window.print()} className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-600">
            <Printer size={18} />
            {t("paperList.print")}
          </button>
        )}
      </div>

      {failed && <ErrorNotice action={{ label: t("clients.retry"), onClick: () => setAttempt((n) => n + 1) }}>{t("works.loadError")}</ErrorNotice>}
      {!data && !failed && <p className="py-10 text-center text-sm text-subtle">{t("clients.loading")}</p>}
      {data && data.parts.length === 0 && <p className="card px-5 py-10 text-center text-sm text-body">{t("paperList.nothing")}</p>}
      {data && data.parts.length > 0 && (
        <article lang={lng} className="card p-6 text-ink sm:p-9 print:border-0 print:p-0 print:shadow-none">
          <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-ink pb-3">
            <h1 className="text-xl font-bold">{ct("paperList.title")}</h1>
            <p className="text-sm">{fmtDate(dhakaToday(), lng)}</p>
          </header>
          <p className="mt-4 text-sm">{ct("paperList.ask")}</p>
          {data.parts.map((part) => (
            <div key={part.id} className="mt-5">
              <p className="break-words text-base font-semibold">{part.name}</p>
              {part.works.map((w) => (
                <section key={w.id} className="mt-3 break-inside-avoid">
                  <h2 className="break-words text-[15px] font-bold">{[workName(w, lng), workDetail(w, lng)].filter(Boolean).join(", ")}</h2>
                  <ul className="mt-2 space-y-2">
                    {w.items
                      .filter((i) => i.status === "missing")
                      .map((i) => (
                        <li key={i.id} className="flex items-start gap-3 text-[15px]">
                          <span aria-hidden className="mt-1 size-4 shrink-0 rounded-[3px] border-[1.5px] border-ink" />
                          <span className="min-w-0 break-words">
                            {pickName(i.name_bn, i.name_en, lng)}
                            {i.note && ` (${i.note})`}
                          </span>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
            </div>
          ))}
          {me && <p className="mt-8 text-right text-sm font-semibold">{me.display_name}</p>}
        </article>
      )}
    </div>
  );
}
