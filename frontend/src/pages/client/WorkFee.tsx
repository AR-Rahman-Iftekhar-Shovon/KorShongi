import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { ApiError } from "../../api/client";
import { addPayment, deletePayment, setFee } from "../../api/fees";
import type { Work } from "../../api/works";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { useLang } from "../../i18n/useLang";
import { fmtDate } from "../../utils/format";
import { fmtTaka } from "../../utils/money";
import { FeeForm } from "./FeeForm";
import { PaymentForm } from "./PaymentForm";

export type FormError = { text: string; field: string | null } | null;
const KNOWN_ERRORS: readonly string[] = ["invalid_amount", "discount_over_fee", "fee_below_paid", "more_than_due", "future_date", "work_cancelled", "network"];

/** The adviser's own fee for one work: agreed, received, still due. One small button until a fee is written. */
export function WorkFee({ work, onChanged }: { work: Work; onChanged: (w: Work) => void }) {
  const { t } = useTranslation();
  const lng = useLang();
  const [editing, setEditing] = useState<"fee" | "payment" | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FormError>(null);

  async function run(action: () => Promise<Work>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onChanged(await action());
      setEditing(null);
      setDeleting(null);
    } catch (e) {
      const code = e instanceof ApiError && KNOWN_ERRORS.includes(e.detail) ? e.detail : "unknown";
      setError({ text: t(`fees.errors.${code}`), field: e instanceof ApiError ? e.field : null });
    } finally {
      setBusy(false);
    }
  }
  const show = (next: typeof editing) => {
    setError(null);
    setDeleting(null);
    setEditing(next);
  };

  const cancelled = work.status === "cancelled";
  if (work.fee === null && !editing) {
    return cancelled ? null : (
      <button type="button" onClick={() => show("fee")} className="mt-1 inline-flex min-h-10 items-center gap-2 text-[13px] font-semibold text-subtle hover:text-ink">
        <Plus size={14} weight="bold" />
        {t("fees.write")}
      </button>
    );
  }

  const inField = editing !== null && error?.field && ["fee", "discount", "amount", "paid_on"].includes(error.field);
  const parts = [
    work.discount > 0 && t("fees.discountIs", { amount: fmtTaka(work.discount, lng) }),
    t("fees.paidIs", { amount: fmtTaka(work.paid, lng) }),
  ].filter(Boolean);
  return (
    <section aria-label={t("fees.title")} className="mt-3 rounded-md bg-soft p-3.5">
      {editing === "fee" ? (
        <FeeForm work={work} busy={busy} error={error} onSave={(data) => void run(() => setFee(work.id, data))} onClose={() => show(null)} />
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="num text-sm font-semibold text-ink">{t("fees.feeIs", { amount: fmtTaka(work.fee ?? 0, lng) })}</p>
              <p className="num mt-0.5 text-[12.5px] text-subtle">{parts.join(", ")}</p>
            </div>
            {!cancelled && (
              <div className="flex shrink-0 items-center gap-1">
                <p className={`num text-sm font-bold ${work.due > 0 ? "text-ink" : "text-ok"}`}>
                  {work.due > 0 ? (
                    t("fees.dueIs", { amount: fmtTaka(work.due, lng) })
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Check size={15} weight="bold" />
                      {t("fees.settled")}
                    </span>
                  )}
                </p>
                <button type="button" onClick={() => show("fee")} aria-label={t("fees.edit")} className="-my-2 -mr-2 inline-flex size-10 items-center justify-center rounded-full text-subtle hover:text-ink">
                  <PencilSimple size={16} />
                </button>
              </div>
            )}
          </div>

          {work.payments.length > 0 && (
            <ul className="mt-2.5 divide-y divide-line border-t border-line">
              {work.payments.map((p) => (
                <li key={p.id} className="py-1.5">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="num text-[13px] font-semibold text-ink">{fmtTaka(p.amount, lng)}</span>
                      <span className="ml-2 break-words text-xs text-subtle">{[t(`fees.methods.${p.method}`), fmtDate(p.paid_on, lng), p.note].filter(Boolean).join(", ")}</span>
                    </div>
                    {!cancelled && (
                      <button
                        type="button"
                        onClick={() => {
                          show(null);
                          setDeleting(p.id);
                        }}
                        aria-label={t("fees.deleteOne", { amount: fmtTaka(p.amount, lng) })}
                        className="-mr-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-subtle hover:text-danger"
                      >
                        <Trash size={15} />
                      </button>
                    )}
                  </div>
                  {deleting === p.id && (
                    <div className="mb-1.5">
                      <p className="text-[13px] font-semibold text-ink">{t("fees.askDelete")}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button type="button" disabled={busy} onClick={() => void run(() => deletePayment(work.id, p.id))} className="min-h-10 rounded-full bg-danger px-4 text-[13px] font-semibold text-white hover:bg-danger/90 disabled:opacity-60">
                          {t("fees.yesDelete")}
                        </button>
                        <button type="button" onClick={() => setDeleting(null)} className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
                          {t("works.goBack")}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {editing === "payment" ? (
            <div className="mt-2.5 border-t border-line pt-3">
              <PaymentForm due={work.due} busy={busy} error={error} onSave={(data) => void run(() => addPayment(work.id, data))} onClose={() => show(null)} />
            </div>
          ) : (
            work.due > 0 && (
              <button type="button" onClick={() => show("payment")} className="mt-2.5 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-card px-4 text-[13px] font-semibold text-body hover:text-ink">
                <Plus size={14} weight="bold" />
                {t("fees.received")}
              </button>
            )
          )}
        </>
      )}
      {error && !inField && (
        <div className="mt-3">
          <ErrorNotice>{error.text}</ErrorNotice>
        </div>
      )}
    </section>
  );
}
