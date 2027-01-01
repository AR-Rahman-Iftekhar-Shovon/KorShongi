import { useTranslation } from "react-i18next";
import type { Repeats } from "../../api/works";
import { useLang } from "../../i18n/useLang";
import { fmtPeriod, periodChoices } from "../../utils/period";
import { Field } from "./Field";

/** Picks the month, three months or year a work is for. Nothing to pick for work done once. */
export function PeriodField({ repeats, value, onChange, error }: { repeats: Repeats; value: string; onChange: (v: string) => void; error?: string | null }) {
  const { t } = useTranslation();
  const lng = useLang();
  if (repeats === "once") return null;
  const { options } = periodChoices(repeats);
  const all = value && !options.includes(value) ? [...options, value] : options;
  return (
    <Field label={t(`workForm.period.${repeats}`)} error={error}>
      {(p) => (
        <select {...p} className={`${p.className} h-11`} value={value} onChange={(e) => onChange(e.target.value)}>
          {all.map((v) => (
            <option key={v} value={v}>
              {fmtPeriod(v, lng)}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
