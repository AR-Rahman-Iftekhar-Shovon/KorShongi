import type { ReactNode } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import type { ClientListItem } from "../../api/clients";
import { Avatar } from "../../components/ui/Avatar";

function Pill({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-full bg-soft px-2 py-0.5 text-[11.5px] font-semibold text-subtle">{children}</span>;
}

const contactLine = (c: ClientListItem) => c.main_contact?.phone ?? c.main_contact?.email ?? null;

/** Table on tablet and desktop, list on phones. */
export function ClientRows({ clients }: { clients: ClientListItem[] }) {
  const { t } = useTranslation();
  return (
    <>
      <table className="mt-4 hidden w-full table-fixed text-left md:table">
        <thead>
          <tr className="text-xs text-subtle">
            <th className="w-[36%] pb-2 font-semibold">{t("clients.col.client")}</th>
            <th className="w-[18%] pb-2 font-semibold">{t("clients.col.type")}</th>
            <th className="w-[26%] pb-2 font-semibold">{t("clients.col.contact")}</th>
            <th className="pb-2 font-semibold">{t("clients.col.messages")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-t border-line">
          {clients.map((c) => (
            <tr key={c.id} className="relative transition-colors hover:bg-soft/70">
              <td className="py-3 pr-3">
                <span className="flex items-center gap-3">
                  <Avatar name={c.name} channel={c.preferred_channel} size={38} />
                  <span className="min-w-0">
                    <Link to={`/clients/${c.id}`} className="block truncate text-sm font-semibold text-ink after:absolute after:inset-0">
                      {c.name}
                    </Link>
                    <span className="block truncate text-xs text-subtle">{c.business_name}</span>
                  </span>
                </span>
              </td>
              <td className="truncate py-3 pr-3 text-[13px] text-body">{t(`clients.types.${c.type}`)}</td>
              <td className="py-3 pr-3">
                <span className="block truncate text-[13px] text-body">{c.main_contact?.name ?? t("clients.noContact")}</span>
                <span className="num block truncate text-xs text-subtle">{contactLine(c)}</span>
              </td>
              <td className="py-3">
                {c.message_permission ? (
                  <span className="text-[13px] text-body">{t(`channel.${c.preferred_channel}`)}</span>
                ) : (
                  <Pill>{t("clients.noPermission")}</Pill>
                )}
                {c.papers_by === "office" && <span className="block text-xs text-subtle">{t("clients.bringsPapers")}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="mt-2 divide-y divide-line md:hidden">
        {clients.map((c) => (
          <li key={c.id} className="relative flex items-start gap-3 py-3.5">
            <Avatar name={c.name} channel={c.preferred_channel} size={42} />
            <div className="min-w-0 flex-1">
              <Link to={`/clients/${c.id}`} className="block truncate text-[15px] font-semibold text-ink after:absolute after:inset-0">
                {c.name}
              </Link>
              <div className="truncate text-xs text-subtle">{c.business_name || t(`clients.types.${c.type}`)}</div>
              <div className="num mt-1 truncate text-[13px] text-body">{contactLine(c) ?? t("clients.noContact")}</div>
              {(!c.message_permission || c.papers_by === "office") && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {c.papers_by === "office" && <Pill>{t("clients.bringsPapers")}</Pill>}
                  {!c.message_permission && <Pill>{t("clients.noPermission")}</Pill>}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
