import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Original } from "../../api/originals";
import { Field } from "../../components/form/Field";
import { dhakaToday } from "../../utils/format";

/** Clients often take everything back at once, so more than one can be ticked. */
export function ReturnForm({
  held,
  first,
  busy,
  error,
  onReturn,
  onClose,
}: {
  held: Original[];
  first: number;
  busy: boolean;
  error: { text: string; field: string | null } | null;
  onReturn: (data: { ids: number[]; returned_on: string; returned_to: string }) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [ids, setIds] = useState([first]);
  const [day, setDay] = useState(dhakaToday());
  const [to, setTo] = useState("");
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && day && ids.length > 0) onReturn({ ids, returned_on: day, returned_to: to });
      }}
      className="my-2 grid gap-3.5 rounded-md border border-line p-3.5"
    >
      <fieldset>
        <legend className="text-[13px] font-semibold text-body">{t("originals.whichBack")}</legend>
        {held.map((p) => (
          <label key={p.id} className="flex min-h-10 cursor-pointer items-center gap-3 text-sm text-ink">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-brand"
              checked={ids.includes(p.id)}
              onChange={(e) => setIds(e.target.checked ? [...ids, p.id] : ids.filter((x) => x !== p.id))}
            />
            <span className="min-w-0 break-words">{p.name}</span>
          </label>
        ))}
      </fieldset>
      <Field label={t("originals.returnedTo")}>
        {(p) => <input {...p} className={`${p.className} h-11`} maxLength={200} placeholder={t("originals.returnedToExample")} value={to} onChange={(e) => setTo(e.target.value)} />}
      </Field>
      <Field label={t("originals.returnedOn")} error={error?.field === "returned_on" ? error.text : null}>
        {(p) => <input {...p} type="date" max={dhakaToday()} className={`${p.className} h-11`} value={day} onChange={(e) => setDay(e.target.value)} />}
      </Field>
      <div className="flex flex-wrap gap-1.5">
        <button type="submit" disabled={busy || !day || ids.length === 0} className="min-h-10 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
          {t("originals.giveBack")}
        </button>
        <button type="button" onClick={onClose} className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
          {t("originals.close")}
        </button>
      </div>
    </form>
  );
}
