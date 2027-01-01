import { ChatText, EnvelopeSimple, WhatsappLogo } from "@phosphor-icons/react";
import type { ContactWay } from "../../api/clients";

export function ChannelIcon({ channel, size = 16 }: { channel: ContactWay; size?: number }) {
  switch (channel) {
    case "whatsapp":
      return <WhatsappLogo size={size} weight="fill" className="text-[#25a35a]" />;
    case "email":
      return <EnvelopeSimple size={size} weight="fill" className="text-brand" />;
    case "sms":
      return <ChatText size={size} weight="fill" className="text-body" />;
  }
}
