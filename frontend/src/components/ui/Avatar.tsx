import type { ContactWay } from "../../api/clients";
import { ChannelIcon } from "./ChannelIcon";

// Soft, stable avatar colours derived from the name — no photos of real people.
const hues = [
  "bg-[#e7eefe] text-[#2450c9]",
  "bg-[#e5f6ec] text-[#1d7f42]",
  "bg-[#fdeedf] text-[#b45f0a]",
  "bg-[#f1e9fd] text-[#6b3fc4]",
  "bg-[#e2f4f7] text-[#16707f]",
  "bg-[#fde8ef] text-[#b3305e]",
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

export function Avatar({ name, channel, size = 40 }: { name: string; channel?: ContactWay; size?: number }) {
  const hue = hues[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % hues.length];
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span
        className={`inline-flex size-full items-center justify-center rounded-full font-semibold ${hue}`}
        style={{ fontSize: size * 0.34, letterSpacing: "-0.02em" }}
      >
        {initials(name)}
      </span>
      {channel && (
        <span
          className="absolute inline-flex items-center justify-center rounded-full bg-card ring-2 ring-card"
          style={{ width: size * 0.4, height: size * 0.4, right: -size * 0.12, bottom: -size * 0.08 }}
        >
          <ChannelIcon channel={channel} size={Math.round(size * 0.32)} />
        </span>
      )}
    </span>
  );
}
