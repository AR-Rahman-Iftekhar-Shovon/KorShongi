import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ImportField } from "../../api/importClients";
import { Field } from "../../components/form/Field";
import { hasErrors, type Draft } from "./rows";

const KNOWN_ERRORS = ["name_required", "invalid_phone", "invalid_email", "invalid_tin", "invalid_bin", "too_long"] as const;

/** One client to add. What is wrong can be corrected right here, or emptied. */
export function DraftRow({ draft, busy, onPick, onFix }: { draft: Draft; busy: boolean; onPick: (on: boolean) => void; onFix: (values: Partial<Record<ImportField, string>>) => void }) {
  const { t } = useTranslation();
  const { row, check } = draft;
  const [typed, setTyped] = useState<Partial<Record<ImportField, string>>>({});
  const wrong = Object.entries(check.errors) as [ImportField, string][];
  const bad = hasErrors(draft);
  const details = [row.business_name, t(`clients.types.${check.type}`), row.person, check.phones.join(", ") || row.phone, row.email].filter(Boolean).join(", ");
  const numbers = [row.tin && `TIN ${row.tin}`, row.bin && `BIN ${row.bin}`].filter(Boolean).join(", ");
  const note = check.same_as
    ? t(check.same_in_list ? "importClients.twice" : "importClients.already", { name: check.same_as })
    : check.shares_with && t("importClients.shares", { name: check.shares_with });

  return (
    <li className="py-1">
      <label className={`flex min-h-12 items-start gap-3 py-2 ${bad ? "" : "cursor-pointer"}`}>
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-brand" disabled={bad} checked={draft.picked} onChange={(e) => onPick(e.target.checked)} />
        <span className="min-w-0">
          <span className={`block break-words text-sm font-semibold ${row.name ? "text-ink" : "text-subtle"}`}>{row.name || t("importClients.noName")}</span>
          <span className="block break-words text-xs text-subtle">{details}</span>
          {numbers && <span className="num block break-words text-xs text-subtle">{numbers}</span>}
          {note && <span className="mt-1 block break-words text-[12.5px] font-medium text-body">{note}</span>}
        </span>
      </label>
      {bad && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) onFix(Object.fromEntries(wrong.map(([f]) => [f, typed[f] ?? row[f]])));
          }}
          className="mb-3 ml-8 grid gap-3 rounded-md bg-soft p-3.5"
        >
          {wrong.map(([f, code]) => (
            <Field key={f} label={t(`importClients.fields.${f}`)} error={t(`importClients.errors.${(KNOWN_ERRORS as readonly string[]).includes(code) ? (code as (typeof KNOWN_ERRORS)[number]) : "unknown"}`)}>
              {(p) => <input {...p} className={`${p.className} h-11 bg-card`} value={typed[f] ?? row[f]} onChange={(e) => setTyped({ ...typed, [f]: e.target.value })} />}
            </Field>
          ))}
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="submit" disabled={busy} className="min-h-10 rounded-full border border-line bg-card px-4 text-[13px] font-semibold text-body hover:text-ink disabled:opacity-60">
              {t("importClients.fix")}
            </button>
            {wrong.some(([f]) => f !== "name") && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onFix(Object.fromEntries(wrong.filter(([f]) => f !== "name").map(([f]) => [f, ""])))}
                className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink"
              >
                {t("importClients.empty")}
              </button>
            )}
          </div>
        </form>
      )}
    </li>
  );
}
