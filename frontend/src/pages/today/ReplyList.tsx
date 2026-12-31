import { useTranslation } from "react-i18next";
import { Avatar } from "../../components/ui/Avatar";
import { CardHeader } from "../../components/ui/CardHeader";
import { replies } from "../../demo-data/today";
import { fmtNumber, fmtTime } from "../../utils/format";
import { useLang } from "../../i18n/useLang";

export function ReplyList() {
  const { t } = useTranslation();
  const lng = useLang();
  return (
    <section className="card p-4 lg:p-5">
      <CardHeader title={t("replies.title")} count={fmtNumber(replies.filter((r) => r.unread).length, lng)} />
      <ul className="mt-2 divide-y divide-line">
        {replies.map((r) => (
          <li key={r.id} className="flex items-center gap-3 py-2.5">
            <Avatar name={r.client} channel={r.channel} size={34} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className={`truncate text-[13px] ${r.unread ? "font-bold text-ink" : "font-semibold text-body"}`}>{r.client}</span>
                <span className="num shrink-0 text-[11px] text-subtle">{fmtTime(r.at, lng)}</span>
              </div>
              <p className={`truncate text-[13px] ${r.unread ? "text-ink" : "text-subtle"}`}>{r.text}</p>
            </div>
            {r.unread && <span className="size-2 shrink-0 rounded-full bg-brand" />}
          </li>
        ))}
      </ul>
    </section>
  );
}
