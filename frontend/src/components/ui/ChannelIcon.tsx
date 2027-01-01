import { EnvelopeSimple, PersonSimpleWalk, Phone, WhatsappLogo } from "@phosphor-icons/react";
import type { ContactWay } from "../../api/clients";

export function ChannelIcon({ channel, size = 16 }: { channel: ContactWay; size?: number }) {
  switch (channel) {
    case "whatsapp":
      return <WhatsappLogo size={size} weight="fill" className="text-[#25a35a]" />;
    case "email":
      return <EnvelopeSimple size={size} weight="fill" className="text-brand" />;
    case "phone":
      return <Phone size={size} weight="fill" className="text-body" />;
    case "visit":
      return <PersonSimpleWalk size={size} weight="bold" className="text-body" />;
  }
}
