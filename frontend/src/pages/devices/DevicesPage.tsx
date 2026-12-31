import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { WarningCircle } from "@phosphor-icons/react";
import { api } from "../../api/client";
import { DeviceRow, type Device } from "./DeviceRow";

export function DevicesPage() {
  const { t } = useTranslation();
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    api<Device[]>("/auth/devices")
      .then(setDevices)
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);

  async function logOut(id: number) {
    await api<void>(`/auth/devices/${id}`, { method: "DELETE" }).catch(() => undefined);
    load();
  }

  const current = devices?.find((d) => d.current);
  const others = devices?.filter((d) => !d.current) ?? [];

  return (
    <section className="mx-auto max-w-2xl">
      <h1 className="text-[22px] font-bold tracking-tight text-ink">{t("devices.title")}</h1>
      <p className="mt-1 text-sm text-subtle">{t("devices.subtitle")}</p>

      {failed && (
        <div role="alert" className="mt-5 flex items-center gap-2.5 rounded-md border border-danger/20 bg-danger-50 px-3.5 py-3 text-[13px] font-medium text-danger">
          <WarningCircle size={18} weight="fill" className="shrink-0" />
          <span className="flex-1">{t("devices.loadError")}</span>
          <button type="button" onClick={load} className="font-semibold underline underline-offset-2">
            {t("devices.retry")}
          </button>
        </div>
      )}

      {devices === null && !failed && <p className="mt-6 text-sm text-subtle">{t("devices.loading")}</p>}

      {current && (
        <div className="card mt-5 p-2">
          <DeviceRow device={current} />
        </div>
      )}

      {devices && (
        <>
          <h2 className="mt-7 px-1 text-[13px] font-semibold text-subtle">{t("devices.others")}</h2>
          <div className="card mt-2 p-2">
            {others.length === 0 ? (
              <p className="px-3 py-4 text-sm text-subtle">{t("devices.noOthers")}</p>
            ) : (
              <ul className="divide-y divide-line">
                {others.map((d) => (
                  <li key={d.id}>
                    <DeviceRow device={d} onLogOut={() => logOut(d.id)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="mt-4 px-1 text-[12.5px] text-subtle">{t("devices.lostPhone")}</p>
        </>
      )}
    </section>
  );
}
