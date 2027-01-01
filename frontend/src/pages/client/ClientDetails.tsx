import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { EnvelopeSimple, Phone } from "@phosphor-icons/react";
import type { Client } from "../../api/clients";
import { SecretNumber } from "./SecretNumber";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-subtle">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-ink">{children}</dd>
    </div>
  );
}

export function ClientDetails({ client }: { client: Client }) {
  const { t } = useTranslation();
  const contacts = [...client.contacts].sort((a, b) => Number(b.is_main) - Number(a.is_main));
  const link = "inline-flex min-h-9 max-w-full items-center gap-2 text-[13px] font-semibold text-brand hover:underline";
  return (
    <section className="card divide-y divide-line px-4 lg:px-5">
      <div className="py-4">
        <h2 className="text-[15px] font-bold text-ink">{t("clientForm.contacts")}</h2>
        {contacts.length === 0 && <p className="mt-2 text-sm text-subtle">{t("clients.noContact")}</p>}
        <ul className="mt-2 space-y-3">
          {contacts.map((c) => (
            <li key={c.id}>
              {c.name && <span className="text-sm font-semibold text-ink">{c.name}</span>}
              {c.role && <span className={`text-xs text-subtle ${c.name ? "ml-2" : ""}`}>{c.role}</span>}
              {c.is_main && contacts.length > 1 && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[11.5px] font-semibold text-brand">{t("client.getsMessages")}</span>}
              {c.phone && (
                <div>
                  <a href={`tel:${c.phone}`} className={`num ${link}`}>
                    <Phone size={16} className="shrink-0" />
                    {c.phone}
                  </a>
                </div>
              )}
              {c.email && (
                <div>
                  <a href={`mailto:${c.email}`} className={link}>
                    <EnvelopeSimple size={16} className="shrink-0" />
                    <span className="truncate">{c.email}</span>
                  </a>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
      <dl className="space-y-3 py-4">
        {client.tin && (
          <Row label={t("clientForm.tin")}>
            <SecretNumber value={client.tin} />
          </Row>
        )}
        {client.bin && (
          <Row label={t("clientForm.bin")}>
            <SecretNumber value={client.bin} />
          </Row>
        )}
        {client.address && (
          <Row label={t("clientForm.address")}>
            <span className="whitespace-pre-line">{client.address}</span>
          </Row>
        )}
        <Row label={t("clientForm.channel")}>
          {t(`channel.${client.preferred_channel}`)}
          {!client.message_permission && <span className="block text-xs text-subtle">{t("clients.noPermission")}</span>}
        </Row>
        <Row label={t("clientForm.papersBy")}>{t(`clientForm.papers.${client.papers_by}`)}</Row>
      </dl>
      {client.private_notes && (
        <div className="py-4">
          <h2 className="text-[15px] font-bold text-ink">{t("clientForm.privateNotes")}</h2>
          <p className="mt-1.5 whitespace-pre-line break-words text-sm text-body">{client.private_notes}</p>
        </div>
      )}
    </section>
  );
}
