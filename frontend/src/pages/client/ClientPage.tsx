import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { CaretDown, CaretLeft, Folders, PencilSimple, Plus } from "@phosphor-icons/react";
import { getClient, type Client } from "../../api/clients";
import { listWorks, startNextWork, type Work } from "../../api/works";
import { Avatar } from "../../components/ui/Avatar";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { fmtPeriod } from "../../utils/period";
import { useLang } from "../../i18n/useLang";
import { fmtTaka } from "../../utils/money";
import { fmtNumber } from "../../utils/format";
import { ClientDetails } from "./ClientDetails";
import { LinkedClients } from "./LinkedClients";
import { MissingPapersMessage } from "./MissingPapersMessage";
import { NextPeriodNotice } from "./NextPeriodNotice";
import { Originals } from "./Originals";
import { WorkCard } from "./WorkCard";
import { workName } from "./workTitle";

/** /clients/:id — who the client is, and every work with its own papers. */
export function ClientPage() {
  const { id } = useParams();
  return <ClientView key={id} id={Number(id)} />;
}

function ClientView({ id }: { id: number }) {
  const { t } = useTranslation();
  const lng = useLang();
  const [client, setClient] = useState<Client | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [failed, setFailed] = useState(false);
  const [doneToggled, setShowDone] = useState<boolean | null>(null);

  const [finished, setFinished] = useState<Work | null>(null);
  const [started, setStarted] = useState<Work | null>(null);
  const [nextFailed, setNextFailed] = useState(false);

  /** Goes up when links, or papers of a linked client, change. */
  const [linksVersion, setLinksVersion] = useState(0);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [c, w] = await Promise.all([getClient(id), listWorks(id)]);
      setClient(c);
      setWorks(w);
    } catch {
      setFailed(true);
    }
  }, [id]);
  useEffect(() => void load(), [load]);

  // Coming from the follow-up list: show that work.
  const asked = Number(useSearchParams()[0].get("work"));
  const loaded = client !== null;
  useEffect(() => {
    if (loaded && asked) document.getElementById(`work-${asked}`)?.scrollIntoView({ block: "start" });
  }, [loaded, asked]);

  if (!client) {
    return failed ? (
      <ErrorNotice action={{ label: t("clients.retry"), onClick: load }}>{t("clientForm.loadError")}</ErrorNotice>
    ) : (
      <p className="py-10 text-center text-sm text-subtle">{t("clients.loading")}</p>
    );
  }

  const openWorks = works.filter((w) => w.status === "open");
  const askedIsOpen = openWorks.some((w) => w.id === asked);
  const done = works.filter((w) => w.status !== "open");
  const due = works.reduce((sum, w) => sum + w.due, 0);
  // Finished work with a fee still due must not stay out of sight.
  const showDone = doneToggled ?? done.some((w) => w.due > 0);
  // Changes when a paper arrives, so a message written before that is not copied by mistake.
  const missingIds = openWorks.flatMap((w) => w.items.filter((i) => i.status === "missing").map((i) => i.id)).join();
  const replace = (next: Work) => {
    if (next.client_id !== id) setLinksVersion((v) => v + 1);
    setWorks((all) => all.map((w) => (w.id === next.id ? next : w)));
  };
  const canStartNext = (w: Work) =>
    !client.archived &&
    w.status === "closed" &&
    w.next_period !== null &&
    !works.some((x) => x.work_type_id === w.work_type_id && x.label === w.label && x.period === w.next_period && x.status !== "cancelled");
  async function startNext(w: Work) {
    setNextFailed(false);
    try {
      setStarted(await startNextWork(w.id));
    } catch {
      setNextFailed(true);
    }
    setFinished(null);
    await load();
  }
  const onFinished = (w: Work) => {
    setStarted(null);
    setNextFailed(false);
    setFinished(w);
  };
  const addButton = (
    <Link to={`/clients/${id}/works/new`} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600">
      <Plus size={16} weight="bold" />
      {t("works.add")}
    </Link>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <Link to="/clients" className="-ml-1 inline-flex min-h-9 items-center gap-1 text-[13px] font-semibold text-subtle hover:text-ink">
          <CaretLeft size={15} weight="bold" />
          {t("clients.title")}
        </Link>
        <div className="mt-1 flex items-center gap-3.5">
          <Avatar name={client.name} size={52} />
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-[22px] font-bold leading-tight tracking-tight text-ink">{client.name}</h1>
            <p className="mt-0.5 break-words text-[13px] text-subtle">
              {[client.business_name, t(`clients.types.${client.type}`)].filter(Boolean).join(", ")}
            </p>
            {due > 0 && <p className="num mt-1 text-[13px] font-semibold text-ink">{t("fees.totalDue", { amount: fmtTaka(due, lng) })}</p>}
          </div>
          <Link
            to={`/clients/${id}/edit`}
            aria-label={t("clientForm.editTitle")}
            className="inline-flex size-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-card text-[13px] font-semibold text-body hover:text-ink sm:w-auto sm:px-4"
          >
            <PencilSimple size={17} />
            <span className="hidden sm:inline">{t("works.edit")}</span>
          </Link>
        </div>
      </div>

      {failed && <ErrorNotice action={{ label: t("clients.retry"), onClick: load }}>{t("works.loadError")}</ErrorNotice>}
      {client.archived && <p className="rounded-md border border-line bg-soft px-3.5 py-3 text-[13px] font-medium text-body">{t("client.archived")}</p>}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="lg:order-2">
          <div className="mb-3 flex min-h-10 items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-[17px] font-bold text-ink">
              {t("works.title")}
              {openWorks.length > 0 && (
                <span className="num rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand">{fmtNumber(openWorks.length, lng)}</span>
              )}
            </h2>
            {!client.archived && openWorks.length > 0 && addButton}
          </div>

          {finished?.next_period_started && canStartNext(finished) && (
            <NextPeriodNotice work={finished} onStart={() => startNext(finished)} onDismiss={() => setFinished(null)} />
          )}
          {started && (
            <p role="status" className="mb-3 rounded-lg border border-ok/20 bg-ok-50 px-4 py-3 text-[13px] font-medium text-ink">
              {t("nextPeriod.started", { work: workName(started, lng), period: fmtPeriod(started.period, lng) })}
            </p>
          )}
          {nextFailed && (
            <div className="mb-3">
              <ErrorNotice>{t("nextPeriod.failed")}</ErrorNotice>
            </div>
          )}
          {missingIds && !client.archived && <MissingPapersMessage key={`${missingIds}/${linksVersion}`} clientId={id} askPermission={!client.message_permission} printFirst={client.papers_by === "office"} />}

          {openWorks.length === 0 ? (
            <div className="card px-5 py-10 text-center">
              <Folders size={32} className="mx-auto text-subtle" />
              <p className="mx-auto mb-4 mt-2 max-w-sm text-sm text-body">{t("works.empty")}</p>
              {!client.archived && addButton}
            </div>
          ) : (
            <ul className="space-y-3">
              {openWorks.map((w, i) => (
                <WorkCard key={w.id} work={w} archived={client.archived} startOpen={(askedIsOpen ? w.id === asked : i === 0) || w.id === started?.id} onChanged={replace} onMoved={load} onFinished={onFinished} />
              ))}
            </ul>
          )}

          {done.length > 0 && (
            <div className="mt-4">
              <button type="button" aria-expanded={showDone} onClick={() => setShowDone(!showDone)} className="inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-subtle hover:text-ink">
                <CaretDown size={15} weight="bold" className={`transition-transform ${showDone ? "rotate-180" : ""}`} />
                {t("works.done", { n: fmtNumber(done.length, lng) })}
              </button>
              {showDone && (
                <ul className="mt-2 space-y-3">
                  {done.map((w) => (
                    <WorkCard
                      key={w.id}
                      work={w}
                      startOpen={false}
                      onChanged={replace}
                      onMoved={load}
                      onFinished={onFinished}
                      onStartNext={canStartNext(w) ? () => startNext(w) : undefined}
                    />
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <ClientDetails client={client} />
          <LinkedClients client={client} version={linksVersion} onChanged={() => setLinksVersion((v) => v + 1)} />
          <Originals clientId={id} />
        </div>
      </div>
    </div>
  );
}
