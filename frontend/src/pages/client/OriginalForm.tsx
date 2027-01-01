import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Original, OriginalInput } from "../../api/originals";
import { Field } from "../../components/form/Field";
import { dhakaToday } from "../../utils/format";

/** Write down an original, or correct one. Fields clear after adding, so several can go in one after another. */
export function OriginalForm({
  original,
  busy,
  error,
  onSave,
  onDelete,
  onClose,
}: {
  original: Original | null;
  busy: boolean;
  error: { text: string; field: string | null } | null;
  onSave: (data: OriginalInput) => Promise<boolean>;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(original?.name ?? "");
  const [note, setNote] = useState(original?.note ?? "");
  const [day, setDay] = useState(original?.received_on ?? dhakaToday());
  const [deleting, setDeleting] = useState(false);
  const errorFor = (field: string) => (error?.field === field ? error.text : null);

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !day) return;
        if ((await onSave({ name, note, received_on: day })) && !original) {
          setName("");
          setNote("");
        }
      }}
      className="my-2 grid gap-3.5 rounded-md border border-line p-3.5"
    >
      <Field label={t("originals.name")} error={errorFor("name")}>
        {(p) => <input {...p} autoFocus className={`${p.className} h-11`} maxLength={200} placeholder={t("originals.nameExample")} value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <Field label={t("originals.receivedOn")} error={errorFor("received_on")}>
        {(p) => <input {...p} type="date" max={dhakaToday()} className={`${p.className} h-11`} value={day} onChange={(e) => setDay(e.target.value)} />}
      </Field>
      <Field label={t("originals.note")}>
        {(p) => <input {...p} className={`${p.className} h-11`} maxLength={200} placeholder={t("originals.noteExample")} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>
      {deleting ? (
        <div className="rounded-md bg-soft p-3">
          <p className="text-[13px] font-semibold text-ink">{t("originals.askDelete")}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" disabled={busy} onClick={onDelete} className="min-h-10 rounded-full bg-danger px-4 text-[13px] font-semibold text-white hover:bg-danger/90 disabled:opacity-60">
              {t("originals.yesDelete")}
            </button>
            <button type="button" onClick={() => setDeleting(false)} className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
              {t("works.goBack")}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="submit" disabled={busy || !day} className="min-h-10 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
            {t(original ? "workForm.save" : "originals.write")}
          </button>
          <button type="button" onClick={onClose} className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-ink">
            {t("originals.close")}
          </button>
          {onDelete && (
            <button type="button" onClick={() => setDeleting(true)} className="ml-auto min-h-10 rounded-full px-3 text-[13px] font-semibold text-subtle hover:text-danger">
              {t("originals.delete")}
            </button>
          )}
        </div>
      )}
    </form>
  );
}
