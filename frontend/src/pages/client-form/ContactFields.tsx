import { useTranslation } from "react-i18next";
import { Plus, Trash, UsersThree } from "@phosphor-icons/react";
import type { ContactInput } from "../../api/clients";
import { Field } from "../../components/form/Field";

/** `key` keeps each row's inputs in place when another row is removed. */
export type ContactDraft = ContactInput & { key: number; /** Added with the relative button. */ relative: boolean };

let nextKey = 0;
export const newContact = (is_main: boolean, relative = false): ContactDraft => ({
  key: nextKey++,
  relative,
  id: null,
  name: "",
  role: "",
  phone: "",
  email: "",
  is_main,
});

export function ContactFields({
  contacts,
  onChange,
  errorFor,
}: {
  contacts: ContactDraft[];
  onChange: (next: ContactDraft[]) => void;
  errorFor: (field: string) => string | null;
}) {
  const { t } = useTranslation();
  const patch = (key: number, change: Partial<ContactDraft>) =>
    onChange(contacts.map((c) => (c.key === key ? { ...c, ...change } : c)));
  const makeMain = (key: number) => onChange(contacts.map((c) => ({ ...c, is_main: c.key === key })));
  const remove = (key: number) => {
    const rest = contacts.filter((c) => c.key !== key);
    if (rest.length > 0 && !rest.some((c) => c.is_main)) rest[0] = { ...rest[0], is_main: true };
    onChange(rest);
  };

  return (
    <>
      <ul className="space-y-3">
        {contacts.map((c, i) => (
          <li key={c.key} className={`rounded-md border p-3.5 ${c.is_main && contacts.length > 1 ? "border-brand/40" : "border-line"}`}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-body">
                <input type="radio" name="main-contact" className="size-4 accent-brand" checked={c.is_main} onChange={() => makeMain(c.key)} />
                {t("clientForm.mainContact")}
              </label>
              <button
                type="button"
                onClick={() => remove(c.key)}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12.5px] font-semibold text-subtle hover:text-danger"
              >
                <Trash size={15} />
                {t("clientForm.removeContact")}
              </button>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label={t("clientForm.contactName")} error={errorFor(`contacts.${i}.name`)}>
                {(p) => <input {...p} autoFocus={c.relative} className={`${p.className} h-11`} maxLength={200} value={c.name} onChange={(e) => patch(c.key, { name: e.target.value })} />}
              </Field>
              <Field label={t("clientForm.role")}>
                {(p) => (
                  <input
                    {...p}
                    className={`${p.className} h-11`}
                    maxLength={100}
                    placeholder={t(c.relative ? "clientForm.relativeExample" : "clientForm.roleExample")}
                    value={c.role}
                    onChange={(e) => patch(c.key, { role: e.target.value })}
                  />
                )}
              </Field>
              <Field label={t("clientForm.phone")} error={errorFor(`contacts.${i}.phone`)}>
                {(p) => (
                  <input
                    {...p}
                    className={`${p.className} num h-11`}
                    type="tel"
                    maxLength={40}
                    placeholder="01XXXXXXXXX"
                    value={c.phone}
                    onChange={(e) => patch(c.key, { phone: e.target.value })}
                  />
                )}
              </Field>
              <Field label={t("clientForm.email")} error={errorFor(`contacts.${i}.email`)}>
                {(p) => (
                  <input
                    {...p}
                    className={`${p.className} h-11`}
                    type="email"
                    maxLength={254}
                    value={c.email}
                    onChange={(e) => patch(c.key, { email: e.target.value })}
                  />
                )}
              </Field>
            </div>
          </li>
        ))}
      </ul>
      {contacts.length < 20 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChange([...contacts.map((c) => ({ ...c, is_main: false })), newContact(true, true)])}
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-[13px] font-semibold text-body hover:text-ink"
          >
            <UsersThree size={17} />
            {t("clientForm.addRelative")}
          </button>
          <button
            type="button"
            onClick={() => onChange([...contacts, newContact(contacts.length === 0)])}
            className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-[13px] font-semibold text-body hover:text-ink"
          >
            <Plus size={15} weight="bold" />
            {t("clientForm.addContact")}
          </button>
          <p className="w-full text-[12.5px] text-subtle">{t("clientForm.relativeHelp")}</p>
        </div>
      )}
    </>
  );
}
