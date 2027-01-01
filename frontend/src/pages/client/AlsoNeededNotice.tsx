import { useState } from "react";
import { useTranslation } from "react-i18next";
import { X } from "@phosphor-icons/react";
import type { AlsoNeeded } from "../../api/works";
import { useLang } from "../../i18n/useLang";
import { workDetail, workName } from "./workTitle";

/** Offers to mark the same paper in this client's other works and in linked clients' works. The adviser decides: it may be for another year. */
export function AlsoNeededNotice({
  paper,
  works,
  clientId,
  onMark,
  onDismiss,
}: {
  paper: string;
  clientId: number;
  works: AlsoNeeded[];
  onMark: (w: AlsoNeeded) => Promise<void>;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const lng = useLang();
  const [busy, setBusy] = useState(false);
  return (
    <div role="status" className="mb-2 rounded-md border border-brand/20 bg-brand-50 p-3.5">
      <div className="flex items-start gap-2">
        <p className="flex-1 text-[13px] font-semibold text-ink">{t("works.alsoNeeded", { paper })}</p>
        <button type="button" onClick={onDismiss} aria-label={t("works.dismiss")} className="-m-2 inline-flex size-9 items-center justify-center text-subtle hover:text-ink">
          <X size={16} />
        </button>
      </div>
      <ul className="mt-1.5 space-y-1.5">
        {works.map((w) => (
          <li key={w.item_id} className="flex items-center gap-3">
            <span className="min-w-0 flex-1 text-[13px] text-body">
              {w.client_id !== clientId && <span className="block break-words font-semibold text-ink">{w.client_name}</span>}
              {workName(w, lng)} <span className="text-subtle">{workDetail(w, lng)}</span>
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onMark(w);
                setBusy(false);
              }}
              className="min-h-9 shrink-0 rounded-full bg-brand px-3.5 text-[12.5px] font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
            >
              {t("works.markThereToo")}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
