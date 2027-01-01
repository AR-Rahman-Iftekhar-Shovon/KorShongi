import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Archive, ArrowCounterClockwise, Buildings, ChatText, DeviceMobile, EnvelopeSimple, WarningCircle, WhatsappLogo } from "@phosphor-icons/react";
import { ApiError } from "../../api/client";
import { clientTypes, contactWays, saveClient, sendingModes, setClientArchived, type Client, type ClientInput, type SendingMode } from "../../api/clients";
import { ChoiceChips } from "../../components/form/ChoiceChips";
import { Field } from "../../components/form/Field";
import { OptionTiles } from "../../components/form/OptionTiles";
import { useLang } from "../../i18n/useLang";
import { fmtNumber } from "../../utils/format";
import { ContactFields, newContact, type ContactDraft } from "./ContactFields";
import { ReceiverLine } from "./ReceiverLine";

type Draft = Omit<ClientInput, "contacts"> & { contacts: ContactDraft[] };

const wayIcon = { whatsapp: WhatsappLogo, sms: ChatText, email: EnvelopeSimple };

const KNOWN_ERRORS = [
  "name_required",
  "invalid_tin",
  "invalid_bin",
  "invalid_phone",
  "invalid_email",
  "contact_needs_name",
  "receiver_needs_phone",
  "receiver_needs_email",
  "network",
] as const;

function draftFrom(client: Client | null): Draft {
  return {
    name: client?.name ?? "",
    business_name: client?.business_name ?? "",
    type: client?.type ?? "individual",
    address: client?.address ?? "",
    tin: client?.tin ?? "",
    bin: client?.bin ?? "",
    language: client?.language ?? "bn",
    preferred_channel: client?.preferred_channel ?? "whatsapp",
    papers_by: client?.papers_by ?? "online",
    private_notes: client?.private_notes ?? "",
    sending_mode: client?.sending_mode ?? null,
    message_permission: client?.message_permission ?? false,
    contacts: client
      ? client.contacts.map((c) => ({ ...newContact(c.is_main), id: c.id, name: c.name, role: c.role, phone: c.phone ?? "", email: c.email ?? "" }))
      : [newContact(true)],
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="mb-4 text-[15px] font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

export function ClientForm({ client }: { client: Client | null }) {
  const { t } = useTranslation();
  const lng = useLang();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => draftFrom(client));
  const [error, setError] = useState<{ code: string; field: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState<Client | null>(null);
  const form = useRef<HTMLFormElement>(null);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const errorText = error && t(`clientForm.errors.${(KNOWN_ERRORS as readonly string[]).includes(error.code) ? error.code : "unknown"}`);
  const errorFor = (field: string) => (error?.field === field ? errorText : null);

  useEffect(() => {
    if (error?.field) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [error]);

  // The server counts only the contacts it was sent; `sent` turns its "contacts.0.phone" back into the row on screen.
  const fail = (e: unknown, sent: ContactDraft[] = draft.contacts) => {
    if (!(e instanceof ApiError)) return setError({ code: "unknown", field: null });
    const field = e.field?.replace(/^contacts\.(\d+)/, (_, i) => `contacts.${draft.contacts.indexOf(sent[Number(i)])}`) ?? null;
    setError({ code: e.detail, field });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    // A contact row left completely empty is not a contact, so it is not sent.
    const sent = draft.contacts.filter((c) => c.id !== null || c.name.trim() || c.role.trim() || c.phone.trim() || c.email.trim());
    const contacts = sent.map(({ key: _key, relative: _relative, ...c }) => c);
    if (contacts.length > 0 && !contacts.some((c) => c.is_main)) contacts[0].is_main = true;
    setBusy(true);
    setError(null);
    try {
      const saved = await saveClient(client?.id ?? null, { ...draft, contacts });
      if (saved.shared_details.length > 0) setShared(saved);
      else navigate(`/clients/${saved.id}`);
    } catch (err) {
      fail(err, sent);
    } finally {
      setBusy(false);
    }
  }

  async function toggleArchived() {
    if (!client || busy) return;
    setBusy(true);
    setError(null);
    try {
      await setClientArchived(client.id, !client.archived);
      navigate("/clients");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  if (shared) {
    return (
      <section className="card mx-auto max-w-lg p-6" role="status">
        <h1 className="text-lg font-bold text-ink">{t("clientForm.savedShared", { name: shared.name })}</h1>
        <p className="mt-1.5 text-sm text-body">{t("clientForm.sharedHelp")}</p>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {shared.shared_details.map((s) => (
            <li key={`${s.client_id}-${s.value}`} className="flex flex-wrap justify-between gap-2 py-2.5 text-sm">
              <span className="num font-semibold text-ink">{s.value}</span>
              <span className="text-subtle">{s.client_name}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => navigate(`/clients/${shared.id}`)} className="mt-5 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-600">
          {t("clientForm.understood")}
        </button>
      </section>
    );
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-4">
      <h1 className="text-[22px] font-bold tracking-tight text-ink">{t(client ? "clientForm.editTitle" : "clientForm.addTitle")}</h1>

      <Section title={t("clientForm.details")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("clientForm.name")} error={errorFor("name")}>
            {(p) => <input {...p} className={`${p.className} h-11`} maxLength={200} required value={draft.name} onChange={(e) => set("name", e.target.value)} />}
          </Field>
          <Field label={t("clientForm.business")}>
            {(p) => (
              <input {...p} className={`${p.className} h-11`} maxLength={200} value={draft.business_name} onChange={(e) => set("business_name", e.target.value)} />
            )}
          </Field>
          <div className="sm:col-span-2">
            <ChoiceChips
              label={t("clientForm.type")}
              options={clientTypes.map((v) => ({ value: v, label: t(`clients.types.${v}`) }))}
              value={draft.type}
              onChange={(v) => set("type", v)}
            />
          </div>
          <Field label={t("clientForm.tin")} hint={t("clientForm.tinHint")} error={errorFor("tin")}>
            {(p) => (
              <input {...p} className={`${p.className} num h-11`} inputMode="numeric" autoComplete="off" maxLength={40} value={draft.tin} onChange={(e) => set("tin", e.target.value)} />
            )}
          </Field>
          <Field label={t("clientForm.bin")} hint={t("clientForm.binHint")} error={errorFor("bin")}>
            {(p) => (
              <input {...p} className={`${p.className} num h-11`} inputMode="numeric" autoComplete="off" maxLength={40} value={draft.bin} onChange={(e) => set("bin", e.target.value)} />
            )}
          </Field>
          <Field label={t("clientForm.address")} className="sm:col-span-2">
            {(p) => <textarea {...p} className={`${p.className} py-2.5`} rows={2} maxLength={1000} value={draft.address} onChange={(e) => set("address", e.target.value)} />}
          </Field>
        </div>
      </Section>

      <Section title={t("clientForm.contacts")}>
        <ContactFields contacts={draft.contacts} onChange={(c) => set("contacts", c)} errorFor={errorFor} />
      </Section>

      <Section title={t("clientForm.messages")}>
        <div className="grid gap-5">
          <OptionTiles
            label={t("clientForm.channel")}
            options={contactWays.map((v) => ({ value: v, label: t(`channel.${v}`), icon: wayIcon[v] }))}
            value={draft.preferred_channel}
            onChange={(v) => set("preferred_channel", v)}
          />
          <ReceiverLine contacts={draft.contacts} channel={draft.preferred_channel} clientName={draft.name} />
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-brand"
              checked={draft.message_permission}
              onChange={(e) => set("message_permission", e.target.checked)}
            />
            <span>
              <span className="block text-sm font-semibold text-ink">{t("clientForm.permission")}</span>
              <span className="block text-[12.5px] text-subtle">{t("clientForm.permissionHelp")}</span>
            </span>
          </label>
          <OptionTiles
            label={t("clientForm.papersBy")}
            options={[
              { value: "online", label: t("clientForm.papers.online"), hint: t("clientForm.papers.onlineHint"), icon: DeviceMobile },
              { value: "office", label: t("clientForm.papers.office"), hint: t("clientForm.papers.officeHint"), icon: Buildings },
            ]}
            value={draft.papers_by}
            onChange={(v) => set("papers_by", v)}
          />
          <ChoiceChips
            label={t("clientForm.language")}
            options={[
              { value: "bn", label: "বাংলা" },
              { value: "en", label: "English" },
            ]}
            value={draft.language}
            onChange={(v) => set("language", v)}
          />
          <ChoiceChips
            label={t("clientForm.sendingMode")}
            options={[
              { value: "default", label: t("clientForm.modes.default") },
              ...sendingModes.map((v) => ({ value: v, label: t(`clientForm.modes.${v}`) })),
            ]}
            value={draft.sending_mode ?? "default"}
            onChange={(v) => set("sending_mode", v === "default" ? null : (v as SendingMode))}
          />
        </div>
      </Section>

      <Section title={t("clientForm.notes")}>
        <Field label={t("clientForm.privateNotes")} hint={t("clientForm.notesHint")}>
          {(p) => (
            <textarea {...p} className={`${p.className} py-2.5`} rows={4} maxLength={10000} value={draft.private_notes} onChange={(e) => set("private_notes", e.target.value)} />
          )}
        </Field>
      </Section>

      {errorText && (
        <div role="alert" className="flex items-center gap-2.5 rounded-md border border-danger/20 bg-danger-50 px-3.5 py-3 text-[13px] font-medium text-danger">
          <WarningCircle size={18} weight="fill" className="shrink-0" />
          {errorText}
        </div>
      )}

      {client && !client.archived && client.originals_held > 0 && (
        <p className="rounded-md border border-line bg-soft px-3.5 py-3 text-[13px] font-medium text-body">
          {t("originals.beforeArchive", { count: client.originals_held, n: fmtNumber(client.originals_held, lng) })}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="h-11 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
          {t(busy ? "clientForm.saving" : "clientForm.save")}
        </button>
        <button type="button" onClick={() => navigate(client ? `/clients/${client.id}` : "/clients")} className="h-11 rounded-full px-4 text-sm font-semibold text-subtle hover:text-ink">
          {t("clientForm.cancel")}
        </button>
        {client && (
          <button
            type="button"
            disabled={busy}
            onClick={toggleArchived}
            className="ml-auto inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold text-body hover:text-ink disabled:opacity-60"
          >
            {client.archived ? <ArrowCounterClockwise size={17} /> : <Archive size={17} />}
            {t(client.archived ? "clientForm.restore" : "clientForm.archive")}
          </button>
        )}
      </div>
    </form>
  );
}
