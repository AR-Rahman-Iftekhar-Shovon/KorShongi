import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { listClients, type Client } from "../../api/clients";
import { inputClass } from "../../components/form/Field";

type Choice = { id: number; name: string; note: string };
const TYPING_PAUSE_MS = 250;
const SHOWN = 6;

/** Find the client to link. Clients with the same phone or email come first, as they are the likely ones. */
export function LinkPicker({ client, linkedIds, busy, onPick, onClose }: { client: Client; linkedIds: number[]; busy: boolean; onPick: (id: number) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<Choice[] | null>(null);
  const [failed, setFailed] = useState(false);
  const words = search.trim();

  useEffect(() => {
    setFailed(false);
    setFound(null);
    if (!words) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      listClients({ q: words, type: null, archived: false }, 0, stop.signal)
        .then((r) => setFound(r.items.map((c) => ({ id: c.id, name: c.name, note: c.business_name || (c.main_contact?.phone ?? "") }))))
        .catch(() => !stop.signal.aborted && setFailed(true));
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [words]);

  const likely = [...new Map(client.shared_details.map((s) => [s.client_id, { id: s.client_id, name: s.client_name, note: t("linked.sameContact", { value: s.value }) }])).values()];
  const choices = (words ? found : likely)?.filter((c) => c.id !== client.id && !linkedIds.includes(c.id)).slice(0, SHOWN);
  return (
    <div className="mt-3 rounded-md border border-line p-3">
      <div className="relative">
        <MagnifyingGlass size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle" />
        <input
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          maxLength={200}
          autoComplete="off"
          aria-label={t("linked.search")}
          placeholder={t("linked.search")}
          className={`${inputClass} h-11 border-line pl-10`}
        />
      </div>
      <ul className="divide-y divide-line">
        {choices?.map((c) => (
          <li key={c.id} className="flex items-center gap-2 py-2">
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-semibold text-ink">{c.name}</span>
              {c.note && <span className="block break-words text-xs text-subtle">{c.note}</span>}
            </span>
            <button type="button" disabled={busy} onClick={() => onPick(c.id)} aria-label={`${c.name}: ${t("linked.link")}`} className="min-h-10 shrink-0 rounded-full bg-brand px-3.5 text-[12.5px] font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
              {t("linked.link")}
            </button>
          </li>
        ))}
      </ul>
      {failed && <p role="alert" className="mt-2 text-[13px] font-medium text-danger">{t("clients.loadError")}</p>}
      {words && choices?.length === 0 && <p className="mt-2 text-[13px] text-subtle">{t("clients.noResults")}</p>}
      <button type="button" onClick={onClose} className="mt-1 min-h-10 rounded-full px-2 text-[13px] font-semibold text-subtle hover:text-ink">
        {t("linked.close")}
      </button>
    </div>
  );
}
