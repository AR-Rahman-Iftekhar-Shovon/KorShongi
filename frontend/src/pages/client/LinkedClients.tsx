import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Plus, X } from "@phosphor-icons/react";
import type { Client } from "../../api/clients";
import { linkClient, listLinked, unlinkClient, type LinkedClient } from "../../api/links";
import { Avatar } from "../../components/ui/Avatar";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { useLang } from "../../i18n/useLang";
import { fmtNumber } from "../../utils/format";
import { LinkPicker } from "./LinkPicker";

/** The owner's other businesses, or the family. `version` changes when their papers or links may have changed. */
export function LinkedClients({ client, version, onChanged }: { client: Client; version: number; onChanged: () => void }) {
  const { t } = useTranslation();
  const lng = useLang();
  const [linked, setLinked] = useState<LinkedClient[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<"load" | "save" | null>(null);

  useEffect(() => {
    let alive = true;
    listLinked(client.id)
      .then((list) => {
        if (!alive) return;
        setLinked(list);
        setFailed((f) => (f === "load" ? null : f));
      })
      .catch(() => alive && setFailed("load"));
    return () => {
      alive = false;
    };
  }, [client.id, version]);

  async function change(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setFailed(null);
    try {
      await action();
      setAdding(false);
      onChanged();
    } catch {
      setFailed("save");
    } finally {
      setBusy(false);
    }
  }

  if (linked?.length === 0 && !adding) {
    return client.archived ? null : (
      <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-10 items-center gap-2 justify-self-start rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
        <Plus size={14} weight="bold" />
        {t("linked.ask")}
      </button>
    );
  }
  if (!linked && !failed) return null;

  return (
    <section className="card p-4 lg:px-5">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold text-ink">{t("linked.title")}</h2>
        {linked && !adding && !client.archived && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-[12.5px] font-semibold text-body hover:text-ink">
            <Plus size={14} weight="bold" />
            {t("linked.link")}
          </button>
        )}
      </div>
      <p className="mt-0.5 text-[12.5px] text-subtle">{t("linked.help")}</p>
      {failed && (
        <div className="mt-2">
          <ErrorNotice action={failed === "load" ? { label: t("clients.retry"), onClick: onChanged } : undefined}>{t(`linked.errors.${failed}`)}</ErrorNotice>
        </div>
      )}
      {adding && <LinkPicker client={client} linkedIds={linked?.map((c) => c.id) ?? []} busy={busy} onPick={(id) => void change(() => linkClient(client.id, id))} onClose={() => setAdding(false)} />}
      {linked && linked.length > 0 && (
        <ul className="mt-1 divide-y divide-line">
          {linked.map((c) => (
            <li key={c.id} className="flex items-center gap-1 py-2">
              <Link to={`/clients/${c.id}`} className="group flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={c.name} size={36} />
                <span className="min-w-0">
                  <span className="block break-words text-sm font-semibold text-ink group-hover:text-brand">{c.name}</span>
                  <span className="block break-words text-xs text-subtle">
                    {c.archived
                      ? t("dues.archived")
                      : [c.missing_count > 0 && t("works.missing", { count: c.missing_count, n: fmtNumber(c.missing_count, lng) }), t(c.asked_together ? "linked.together" : "linked.apart")].filter(Boolean).join(", ")}
                  </span>
                </span>
              </Link>
              <button type="button" disabled={busy} onClick={() => void change(() => unlinkClient(client.id, c.id))} aria-label={t("linked.unlink", { name: c.name })} title={t("linked.unlink", { name: c.name })} className="-mr-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-subtle hover:text-ink disabled:opacity-60">
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
