import { useState } from "react";
import { useTranslation } from "react-i18next";
import { paymentMethods, type PaymentInput, type PaymentMethod } from "../../api/fees";
import { ChoiceChips } from "../../components/form/ChoiceChips";
import { Field } from "../../components/form/Field";
import { useLang } from "../../i18n/useLang";
import { dhakaToday } from "../../utils/format";
import { fmtTaka, parseTaka } from "../../utils/money";
import type { FormError } from "./WorkFee";

/** Note money that already came in. */
export function PaymentForm({ due, busy, error, onSave, onClose }: { due: number; busy: boolean; error: FormError; onSave: (data: PaymentInput) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const lng = useLang();
  const [typed, setTyped] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [day, setDay] = useState(dhakaToday());
  const [note, setNote] = useState("");
  const [typo, setTypo] = useState(false);
  const errorFor = (field: string) => (error?.field === field ? error.text : null);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || !day) return;
        const amount = parseTaka(typed);
        setTypo(!amount);
        if (amount) onSave({ amount, method, paid_on: day, note });
      }}
      className="grid gap-3.5"
    >
      <div className="grid grid-cols-2 gap-3.5">
        <Field label={t("fees.amount")} hint={t("fees.dueHint", { amount: fmtTaka(due, lng) })} error={typo ? t("fees.errors.invalid_amount") : errorFor("amount")}>
          {(p) => <input {...p} autoFocus inputMode="numeric" autoComplete="off" maxLength={15} className={`${p.className} num h-11`} placeholder="৳" value={typed} onChange={(e) => setTyped(e.target.value)} />}
        </Field>
        <Field label={t("fees.paidOn")} error={errorFor("paid_on")}>
          {(p) => <input {...p} type="date" max={dhakaToday()} className={`${p.className} h-11`} value={day} onChange={(e) => setDay(e.target.value)} />}
        </Field>
      </div>
      <ChoiceChips label={t("fees.how")} options={paymentMethods.map((m) => ({ value: m, label: t(`fees.methods.${m}`) }))} value={method} onChange={setMethod} />
      <Field label={t("fees.note")}>
        {(p) => <input {...p} className={`${p.className} h-11`} maxLength={200} placeholder={t("fees.noteExample")} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="submit" disabled={busy || !day} className="min-h-10 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
          {t("fees.save")}
        </button>
        <button type="button" onClick={onClose} className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
          {t("fees.close")}
        </button>
      </div>
    </form>
  );
}
