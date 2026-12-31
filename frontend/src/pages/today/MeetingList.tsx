import { useTranslation } from "react-i18next";
import {
  MapPin,
  VideoCamera,
} from "@phosphor-icons/react";
import { CardHeader } from "../../components/ui/CardHeader";
import { meetings } from "../../demo-data/today";
import { fmtNumber, fmtTime } from "../../utils/format";
import { useLang } from "../../i18n/useLang";

export function MeetingList() {
  const { t } = useTranslation();
  const lng = useLang();
  return (
    <section className="card p-4 lg:p-5">
      <CardHeader title={t("meetings.title")} count={fmtNumber(meetings.length, lng)} />
      {meetings.length === 0 ? (
        <p className="mt-3 text-sm text-subtle">{t("meetings.empty")}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2.5">
          {meetings.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-md border border-line p-3">
              <span className="flex w-[88px] shrink-0 justify-center rounded-sm bg-brand-50 py-1.5 text-brand">
                <span className="num whitespace-nowrap text-[13px] font-bold">{fmtTime(m.at, lng)}</span>
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-ink">{m.client}</div>
                <div className="mt-0.5 flex items-center gap-1 text-xs text-subtle">
                  {m.online ? <VideoCamera size={13} /> : <MapPin size={13} />}
                  {m.place[lng]}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
