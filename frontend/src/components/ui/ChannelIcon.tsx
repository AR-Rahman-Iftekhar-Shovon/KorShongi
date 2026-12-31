import { WhatsappLogo, EnvelopeSimple } from "@phosphor-icons/react";
import type { Channel } from "../../demo-data/today";

export function ChannelIcon({ channel, size = 16 }: { channel: Channel; size?: number }) {
  return channel === "whatsapp" ? (
    <WhatsappLogo size={size} weight="fill" className="text-[#25a35a]" />
  ) : (
    <EnvelopeSimple size={size} weight="fill" className="text-brand" />
  );
}
