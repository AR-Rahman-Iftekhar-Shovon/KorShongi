import { useTranslation } from "react-i18next";
import { LockSimple } from "@phosphor-icons/react";
import { clientTypes, type ClientType } from "../../api/clients";
import { importFields, type ImportField, type Sheet } from "../../api/importClients";
import { ChoiceChips } from "../../components/form/ChoiceChips";
import { inputClass } from "../../components/form/Field";
import { useLang } from "../../i18n/useLang";
import { fmtNumber } from "../../utils/format";
import { placeField } from "./rows";

/** Which column is what. The app guesses from the headings; the adviser corrects it here. */
export function ColumnMatcher({
  sheet,
  fields,
  onFields,
  otherwise,
  onOtherwise,
}: {
  sheet: Sheet;
  fields: (ImportField | null)[];
  onFields: (next: (ImportField | null)[]) => void;
  otherwise: ClientType;
  onOtherwise: (type: ClientType) => void;
}) {
  const { t } = useTranslation();
  const lng = useLang();
  const typeAt = fields.indexOf("type");
  const someWithoutType = typeAt === -1 || sheet.rows.some((r) => !r[typeAt]);
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="text-[15px] font-bold text-ink">{t("importClients.columns")}</h2>
      <p className="mt-0.5 text-[12.5px] text-subtle">{t("importClients.columnsHint")}</p>
      <ul className="mt-2 divide-y divide-line">
        {sheet.columns.map((c, i) => {
          const heading = c.heading || t("importClients.columnN", { n: fmtNumber(i + 1, lng) });
          const sample = sheet.rows.map((r) => r[i]).filter(Boolean).slice(0, 2).join(", ");
          return (
            <li key={i} className="grid grid-cols-2 items-center gap-3 py-2.5">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-ink">{heading}</div>
                {sample && <div className="truncate text-xs text-subtle">{sample}</div>}
              </div>
              {c.secret ? (
                <p className="flex items-start gap-1.5 text-[12.5px] text-body">
                  <LockSimple size={15} weight="fill" className="mt-0.5 shrink-0 text-subtle" />
                  {t("importClients.secret")}
                </p>
              ) : (
                <select
                  aria-label={heading}
                  value={fields[i] ?? ""}
                  onChange={(e) => onFields(placeField(fields, i, (e.target.value || null) as ImportField | null))}
                  className={`${inputClass} h-11 text-[14px] ${fields[i] ? "border-line font-semibold" : "border-line text-subtle"}`}
                >
                  <option value="">{t("importClients.skipColumn")}</option>
                  {importFields.map((f) => (
                    <option key={f} value={f}>
                      {t(`importClients.fields.${f}`)}
                    </option>
                  ))}
                </select>
              )}
            </li>
          );
        })}
      </ul>
      {someWithoutType && (
        <div className="mt-3 border-t border-line pt-4">
          <ChoiceChips label={t("importClients.otherwise")} options={clientTypes.map((v) => ({ value: v, label: t(`clients.types.${v}`) }))} value={otherwise} onChange={onOtherwise} />
        </div>
      )}
    </section>
  );
}
