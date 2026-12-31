import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DeviceMobile, DeviceTablet, Desktop } from "@phosphor-icons/react";
import { describeDevice, type DeviceKind } from "../../utils/device";
import { fmtDayMonth, fmtTime } from "../../utils/format";

export type Device = {
  id: number;
  device: string;
  ip_address: string;
  created_at: string;
  last_seen_at: string;
  current: boolean;
};

const kindIcon: Record<DeviceKind, typeof Desktop> = { phone: DeviceMobile, tablet: DeviceTablet, computer: Desktop };

function useWhen() {
  const { i18n } = useTranslation();
  return (iso: string) => `${fmtDayMonth(iso, i18n.language)}, ${fmtTime(iso, i18n.language)}`;
}

export function DeviceRow({ device, onLogOut }: { device: Device; onLogOut?: () => Promise<void> }) {
  const { t } = useTranslation();
  const when = useWhen();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const { browser, os, kind } = describeDevice(device.device);
  const Icon = kindIcon[kind];
  const name =
    browser && os ? t("devices.browserOn", { browser, os }) : (browser ?? os ?? t("devices.unknown"));

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md px-3 py-3">
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand">
        <Icon size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-semibold text-ink">{name}</span>
          {device.current && (
            <span className="rounded-full bg-ok-50 px-2 py-0.5 text-[11px] font-semibold text-ok">{t("devices.thisDevice")}</span>
          )}
        </div>
        <div className="mt-0.5 text-xs text-subtle">
          {device.current
            ? t("devices.since", { when: when(device.created_at) })
            : t("devices.lastUsed", { when: when(device.last_seen_at) })}
        </div>
      </div>
      {onLogOut &&
        (confirming ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onLogOut();
              }}
              className="rounded-full bg-danger px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-danger/90 disabled:opacity-60"
            >
              {t("devices.confirm")}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-subtle hover:text-ink"
            >
              {t("devices.cancel")}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="rounded-full border border-line px-3 py-1.5 text-[12.5px] font-semibold text-body hover:border-danger/40 hover:text-danger"
          >
            {t("devices.logOut")}
          </button>
        ))}
    </div>
  );
}
