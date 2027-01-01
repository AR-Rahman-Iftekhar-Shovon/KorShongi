import { useTranslation } from "react-i18next";
import { PaperPlaneTilt, WarningCircle } from "@phosphor-icons/react";
import type { ContactWay } from "../../api/clients";
import type { ContactDraft } from "./ContactFields";

/** Says in one line who will get the reminders and where, so a wrong number is seen before saving. */
export function ReceiverLine({ contacts, channel, clientName }: { contacts: ContactDraft[]; channel: ContactWay; clientName: string }) {
  const { t } = useTranslation();
  const person = contacts.find((c) => c.is_main);
  const address = (channel === "email" ? person?.email : person?.phone)?.trim();
  const name = person?.name.trim() || clientName.trim();
  const who = person?.role.trim() && name ? `${name} (${person.role.trim()})` : name;
  return (
    <p role="status" className="flex items-start gap-2.5 rounded-md bg-soft px-3.5 py-3 text-[13px] text-body">
      {address ? <PaperPlaneTilt size={18} weight="fill" className="shrink-0 text-brand" /> : <WarningCircle size={18} className="shrink-0 text-subtle" />}
      <span className="min-w-0 break-words">
        {address ? (
          <>
            {t("clientForm.goesTo", { channel: t(`channel.${channel}`) })} <strong className="font-semibold text-ink">{[who, address].filter(Boolean).join(", ")}</strong>
          </>
        ) : (
          t(channel === "email" ? "clientForm.goesNowhereEmail" : "clientForm.goesNowherePhone")
        )}
      </span>
    </p>
  );
}
