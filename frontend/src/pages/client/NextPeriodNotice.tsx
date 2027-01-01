import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLang } from "../../i18n/useLang";
import type { Work } from "../../api/works";
import { fmtPeriod } from "../../utils/period";
import { workName } from "./workTitle";

/** Shown right after a repeating work is finished, when its next period has already begun. */
export function NextPeriodNotice({ work, onStart, onDismiss }: { work: Work; onStart: () => Promise<void>; onDismiss: () => void }) {
  const { t } = useTranslation();
  const lng = useLang();
  const [busy, setBusy] = useState(false);
  const period = fmtPeriod(work.next_period ?? "", lng);
  return (
    <div role="status" className="mb-3 rounded-lg border border-brand/20 bg-brand-50 p-4">
      <p className="text-sm font-semibold text-ink">{t("nextPeriod.ask", { work: [workName(work, lng), work.label].filter(Boolean).join(", "), period })}</p>
      <p className="mt-0.5 text-[13px] text-body">{t("nextPeriod.help")}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onStart();
            setBusy(false);
          }}
          className="min-h-10 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
        >
          {t("nextPeriod.start", { period })}
        </button>
        <button type="button" disabled={busy} onClick={onDismiss} className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
          {t("nextPeriod.later")}
        </button>
      </div>
    </div>
  );
}
