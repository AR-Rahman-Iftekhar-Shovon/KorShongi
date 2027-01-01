import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "../../components/form/Field";
import { dhakaToday } from "../../utils/format";

/** The client said when the papers will come. */
export function PromiseForm({ busy, onSave, onClose }: { busy: boolean; onSave: (day: string) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [day, setDay] = useState("");
  const tooEarly = day !== "" && day <= dhakaToday();
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (day && !tooEarly && !busy) onSave(day);
      }}
      className="mt-3 grid gap-3 border-t border-line pt-3"
    >
      <Field label={t("followUp.promisedFor")} hint={t("followUp.promiseHint")} error={tooEarly ? t("followUp.errors.date_in_past") : null}>
        {(p) => <input {...p} autoFocus type="date" className={`${p.className} h-11 bg-card`} value={day} onChange={(e) => setDay(e.target.value)} />}
      </Field>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="submit" disabled={busy || !day || tooEarly} className="min-h-10 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
          {t("followUp.save")}
        </button>
        <button type="button" onClick={onClose} className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
          {t("followUp.close")}
        </button>
      </div>
    </form>
  );
}
