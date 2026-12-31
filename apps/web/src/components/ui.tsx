import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  WhatsappLogo,
  EnvelopeSimple,
  WarningCircle,
  CircleHalfTilt,
  CalendarCheck,
  HourglassMedium,
  CheckCircle,
  type Icon,
} from "@phosphor-icons/react";
import type { Channel, Status } from "../mock/today";
import { fmtWeekday } from "../lib/format";
import { brand } from "../config/brand";

export function Logo({ withName = true }: { withName?: boolean }) {
  const { i18n } = useTranslation();
  return (
    <span className="flex items-center gap-2.5">
      <img src="/icon-192.png" alt="" width={36} height={36} className="size-9 rounded-[10px] shadow-sm" />
      {withName && (
        <span className="text-[17px] font-bold tracking-tight text-ink">
          {i18n.language === "bn" ? brand.productNameBn : brand.productName}
        </span>
      )}
    </span>
  );
}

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

export function Avatar({ name, channel, size = 40 }: { name: string; channel?: Channel; size?: number }) {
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

export function ChannelIcon({ channel, size = 16 }: { channel: Channel; size?: number }) {
  return channel === "whatsapp" ? (
    <WhatsappLogo size={size} weight="fill" className="text-[#25a35a]" />
  ) : (
    <EnvelopeSimple size={size} weight="fill" className="text-brand" />
  );
}

const statusStyle: Record<Status, { cls: string; icon: Icon }> = {
  needsAdviser: { cls: "bg-danger-50 text-danger", icon: WarningCircle },
  partly: { cls: "bg-warn-50 text-warn", icon: CircleHalfTilt },
  promised: { cls: "bg-info-50 text-info", icon: CalendarCheck },
  waiting: { cls: "bg-soft text-subtle", icon: HourglassMedium },
  ready: { cls: "bg-ok-50 text-ok", icon: CheckCircle },
};

export function StatusChip({ status, promisedOn }: { status: Status; promisedOn?: string }) {
  const { t, i18n } = useTranslation();
  const { cls, icon: I } = statusStyle[status];
  const label =
    status === "promised" && promisedOn
      ? t("status.promised", { date: fmtWeekday(promisedOn, i18n.language) })
      : t(`status.${status}`, { date: "" });
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>
      <I size={14} weight="bold" />
      {label}
    </span>
  );
}

export function CardHeader({ title, count, action }: { title: ReactNode; count?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-[15px] font-bold text-ink">
        {title}
        {count !== undefined && (
          <span className="num rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-subtle">{count}</span>
        )}
      </h2>
      {action}
    </div>
  );
}
