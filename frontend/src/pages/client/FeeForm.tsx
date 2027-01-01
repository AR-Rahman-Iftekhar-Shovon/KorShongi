import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { FeeInput } from "../../api/fees";
import type { Work } from "../../api/works";
import { Field } from "../../components/form/Field";
import { fmtTaka, parseTaka } from "../../utils/money";
import { useLang } from "../../i18n/useLang";
import type { FormError } from "./WorkFee";

/** What the adviser agreed with the client. Both amounts are theirs to decide; nothing is suggested. */
export function FeeForm({ work, busy, error, onSave, onClose }: { work: Work; busy: boolean; error: FormError; onSave: (data: FeeInput) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const lng = useLang();
  const [fee, setFee] = useState(work.fee === null ? "" : String(work.fee));
  const [discount, setDiscount] = useState(work.discount ? String(work.discount) : "");
  const [typo, setTypo] = useState<string | null>(null);
  const amount = parseTaka(fee);
  const less = discount.trim() ? parseTaka(discount) : 0;
  const errorFor = (field: string) => (typo === field ? t("fees.errors.invalid_amount") : error?.field === field ? error.text : null);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        // An emptied fee means no fee is written down any more.
        const wrong = fee.trim() && amount === null ? "fee" : less === null ? "discount" : null;
        setTypo(wrong);
        if (!wrong) onSave({ fee: amount, discount: less ?? 0 });
      }}
      className="grid grid-cols-2 gap-3.5"
    >
      <Field label={t("fees.fee")} error={errorFor("fee")}>
        {(p) => <input {...p} autoFocus inputMode="numeric" autoComplete="off" maxLength={15} className={`${p.className} num h-11`} placeholder="৳" value={fee} onChange={(e) => setFee(e.target.value)} />}
      </Field>
      <Field label={t("fees.discount")} error={errorFor("discount")}>
        {(p) => <input {...p} inputMode="numeric" autoComplete="off" maxLength={15} className={`${p.className} num h-11`} placeholder={t("fees.ifAny")} value={discount} onChange={(e) => setDiscount(e.target.value)} />}
      </Field>
      {amount !== null && less !== null && less > 0 && less <= amount && (
        <p className="col-span-2 text-[13px] text-body">{t("fees.willPay", { amount: fmtTaka(amount - less, lng) })}</p>
      )}
      <div className="col-span-2 flex flex-wrap items-center gap-1.5">
        <button type="submit" disabled={busy} className="min-h-10 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
          {t("fees.save")}
        </button>
        <button type="button" onClick={onClose} className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
          {t("fees.close")}
        </button>
      </div>
    </form>
  );
}
