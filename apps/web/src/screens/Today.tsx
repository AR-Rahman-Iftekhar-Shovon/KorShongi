import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  WarningOctagon,
  PaperPlaneTilt,
  FileArrowDown,
  DotsThree,
  MapPin,
  VideoCamera,
  ArrowUpRight,
  ClockCountdown,
  UserList,
  BellRinging,
  ChartLineUp,
  CalendarPlus,
  PaperPlaneRight,
  FileText,
  type Icon,
} from "@phosphor-icons/react";
import { Avatar, CardHeader, StatusChip } from "../components/ui";
import { useSending } from "../components/Sending";
import { brand } from "../config/brand";
import { approvals, followUps, meetings, replies, stats, type FollowUpRow, type Priority } from "../mock/today";
import { dhakaHour, fmtDay, fmtNumber, fmtTime } from "../lib/format";

type Lang = "en" | "bn";
const useLang = () => {
  const { i18n } = useTranslation();
  return (i18n.language === "bn" ? "bn" : "en") as Lang;
};

const priorityDot: Record<Priority, string> = {
  red: "bg-danger",
  orange: "bg-warn",
  yellow: "bg-caution",
  green: "bg-ok",
};

/* ---------- Stats ---------- */

function StatCard({
  icon: I,
  tone,
  label,
  value,
  chip,
  chipBad,
  note,
}: {
  icon: Icon;
  tone: string;
  label: string;
  value: string;
  chip?: string;
  chipBad?: boolean;
  note: string;
}) {
  return (
    <div className="card min-w-[220px] snap-start p-4 lg:min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5 text-[13px] font-semibold text-body">
          <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full ${tone}`}>
            <I size={17} weight="fill" />
          </span>
          {label}
        </span>
        {chip && (
          <span
            className={`num inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-bold ${
              chipBad ? "bg-danger-50 text-danger" : "bg-ok-50 text-ok"
            }`}
          >
            <ArrowUpRight size={12} weight="bold" />
            {chip}
          </span>
        )}
      </div>
      <div className="num mt-3 text-[30px] font-bold leading-none tracking-tight text-ink">{value}</div>
      <div className="mt-2 text-xs text-subtle">{note}</div>
    </div>
  );
}

function Stats() {
  const { t } = useTranslation();
  const lng = useLang();
  const n = (v: number) => fmtNumber(v, lng);
  return (
    <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0">
      <StatCard
        icon={WarningOctagon}
        tone="bg-danger-50 text-danger"
        label={t("stats.attention")}
        value={n(stats.attention.value)}
        chip={`+${n(stats.attention.delta)}`}
        chipBad
        note={t("stats.vsYesterday", { n: `+${n(stats.attention.delta)}` })}
      />
      <StatCard
        icon={PaperPlaneTilt}
        tone="bg-brand-50 text-brand"
        label={t("stats.approvals")}
        value={n(stats.approvals.value)}
        note={t("stats.oldest", { n: n(stats.approvals.oldestHours) })}
      />
      <StatCard
        icon={FileArrowDown}
        tone="bg-ok-50 text-ok"
        label={t("stats.received")}
        value={n(stats.received.value)}
        chip={`+${n(stats.received.value - stats.received.lastWeek)}`}
        note={t("stats.thisWeek", { n: n(stats.received.lastWeek) })}
      />
    </div>
  );
}

/* ---------- Follow-ups ---------- */

type Tab = "priority" | "waiting" | "promised" | "ready";
const tabFilter: Record<Tab, (f: FollowUpRow) => boolean> = {
  priority: (f) => f.priority === "red" || f.priority === "orange",
  waiting: (f) => f.status === "waiting" || f.status === "partly",
  promised: (f) => f.status === "promised",
  ready: (f) => f.status === "ready",
};
const order: Priority[] = ["red", "orange", "yellow", "green"];

function Due({ days, priority }: { days: number; priority: Priority }) {
  const { t } = useTranslation();
  const lng = useLang();
  const n = fmtNumber(Math.abs(days), lng);
  const label =
    days < 0 ? t("due.overdue", { count: -days, n }) : days === 0 ? t("due.today") : t("due.in", { count: days, n });
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap text-[13px] ${days <= 0 ? "font-semibold text-danger" : "text-body"}`}>
      <span className={`size-2 rounded-full ${priorityDot[priority]}`} />
      {label}
    </span>
  );
}

function Progress({ received, total }: { received: number; total: number }) {
  const lng = useLang();
  const pct = total ? (received / total) * 100 : 0;
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-line">
        <span className={`block h-full rounded-full ${pct === 100 ? "bg-ok" : "bg-brand"}`} style={{ width: `${pct}%` }} />
      </span>
      <span className="num text-xs font-semibold text-subtle">
        {fmtNumber(received, lng)}/{fmtNumber(total, lng)}
      </span>
    </span>
  );
}

function Missing({ f }: { f: FollowUpRow }) {
  const { t } = useTranslation();
  const lng = useLang();
  if (f.missing.length === 0) return <span className="text-[13px] font-semibold text-ok">{t("followups.allIn")}</span>;
  const extra = f.missing.length - 1;
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-body">
      <FileText size={15} className="shrink-0 text-subtle" />
      <span className="truncate">{f.missing[0][lng]}</span>
      {extra > 0 && (
        <span className="shrink-0 rounded-full bg-soft px-1.5 text-xs font-semibold text-subtle">
          {t("followups.more", { count: extra, n: fmtNumber(extra, lng) })}
        </span>
      )}
    </span>
  );
}

function FollowUps() {
  const { t } = useTranslation();
  const lng = useLang();
  const [tab, setTab] = useState<Tab>("priority");
  const rows = followUps
    .filter(tabFilter[tab])
    .sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority) || a.daysLeft - b.daysLeft);
  const tabs: Tab[] = ["priority", "waiting", "promised", "ready"];

  return (
    <section className="card p-4 lg:p-5">
      <CardHeader
        title={t("followups.title")}
        action={
          <a href="/followups" className="text-[13px] font-semibold text-brand hover:underline">
            {t("followups.seeAll")}
          </a>
        }
      />
      <div role="tablist" className="no-scrollbar -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1">
        {tabs.map((k) => {
          const count = followUps.filter(tabFilter[k]).length;
          const active = tab === k;
          return (
            <button
              key={k}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(k)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                active ? "border-brand/30 bg-brand-50 text-brand" : "border-line text-subtle hover:text-ink"
              }`}
            >
              {t(`followups.tabs.${k}`)}
              <span className={`num rounded-full px-1.5 text-[11px] leading-[18px] ${active ? "bg-brand text-white" : "bg-soft"}`}>
                {fmtNumber(count, lng)}
              </span>
            </button>
          );
        })}
      </div>

      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-subtle">{t("followups.empty")}</p>
      ) : (
        <>
          {/* Tablet / desktop table */}
          <table className="mt-4 hidden w-full table-fixed text-left md:table">
            <thead>
              <tr className="text-xs text-subtle">
                <th className="w-[30%] pb-2 font-semibold">{t("followups.col.client")}</th>
                <th className="w-[19%] pb-2 font-semibold">{t("followups.col.work")}</th>
                <th className="w-[22%] pb-2 font-semibold">{t("followups.col.missing")}</th>
                <th className="w-[13%] pb-2 font-semibold">{t("followups.col.due")}</th>
                <th className="pb-2 font-semibold">{t("followups.col.status")}</th>
                <th className="w-9 pb-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-t border-line">
              {rows.map((f) => (
                <tr key={f.id} className="cursor-pointer transition-colors hover:bg-soft/70">
                  <td className="py-3 pr-3">
                    <span className="flex items-center gap-3">
                      <Avatar name={f.client} channel={f.channel} size={38} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-ink">{f.client}</span>
                        <span className="block truncate text-xs text-subtle">{f.business[lng]}</span>
                      </span>
                    </span>
                  </td>
                  <td className="py-3 pr-3">
                    <span className="block truncate text-[13px] text-body">{f.work[lng]}</span>
                    <span className="mt-1 block">
                      <Progress received={f.received} total={f.total} />
                    </span>
                  </td>
                  <td className="py-3 pr-3">
                    <Missing f={f} />
                  </td>
                  <td className="py-3 pr-3">
                    <Due days={f.daysLeft} priority={f.priority} />
                  </td>
                  <td className="py-3">
                    <StatusChip status={f.status} promisedOn={f.promisedOn} />
                  </td>
                  <td className="py-3 text-right">
                    <button className="rounded-full p-1.5 text-subtle hover:bg-card hover:text-ink" aria-label="More">
                      <DotsThree size={20} weight="bold" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Phone list */}
          <ul className="mt-3 divide-y divide-line md:hidden">
            {rows.map((f) => (
              <li key={f.id} className="py-3.5">
                <div className="flex items-start gap-3">
                  <Avatar name={f.client} channel={f.channel} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-[15px] font-semibold text-ink">{f.client}</div>
                        <div className="truncate text-xs text-subtle">{f.work[lng]}</div>
                      </div>
                      <Due days={f.daysLeft} priority={f.priority} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <StatusChip status={f.status} promisedOn={f.promisedOn} />
                      <Progress received={f.received} total={f.total} />
                    </div>
                    <div className="mt-2">
                      <Missing f={f} />
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/* ---------- Approvals ---------- */

function Approvals() {
  const { t } = useTranslation();
  const lng = useLang();
  const { on } = useSending();
  const [decided, setDecided] = useState<Record<string, "approved" | "cancelled">>({});
  const open = approvals.filter((a) => !decided[a.id]).length;

  return (
    <section className="card p-4 lg:p-5">
      <CardHeader title={t("approvals.title")} count={fmtNumber(open, lng)} />
      <ul className="mt-3 flex flex-col gap-2.5">
        {approvals.map((a) => {
          const d = decided[a.id];
          return (
            <li key={a.id} className={`rounded-md border border-line bg-soft/60 p-3.5 transition-opacity ${d ? "opacity-60" : ""}`}>
              <div className="flex items-center gap-2.5">
                <Avatar name={a.client} channel={a.channel} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold text-ink">{a.client}</div>
                  <div className="flex items-center gap-1 text-[11px] text-subtle">
                    <ClockCountdown size={12} />
                    <span>
                      {fmtNumber(a.waitingHours, lng)} {lng === "bn" ? "ঘণ্টা আগে" : "h ago"}
                    </span>
                    <span aria-hidden>·</span>
                    <span>{t(`channel.${a.channel}`)}</span>
                  </div>
                </div>
              </div>
              <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-body">{a.text}</p>
              <div className="mt-3 flex items-center gap-1.5">
                {d ? (
                  <span className={`text-xs font-semibold ${d === "approved" ? "text-ok" : "text-subtle"}`}>{t(`approvals.${d}`)}</span>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={!on}
                      title={on ? undefined : t("approvals.blocked")}
                      onClick={() => setDecided((s) => ({ ...s, [a.id]: "approved" }))}
                      className="rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-subtle/50"
                    >
                      {t("approvals.approve")}
                    </button>
                    <button type="button" className="rounded-full border border-line bg-card px-3 py-1.5 text-xs font-semibold text-body hover:text-ink">
                      {t("approvals.edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecided((s) => ({ ...s, [a.id]: "cancelled" }))}
                      className="ml-auto rounded-full px-2 py-1.5 text-xs font-semibold text-subtle hover:text-danger"
                    >
                      {t("approvals.cancel")}
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
        {open === 0 && <li className="py-4 text-center text-sm text-subtle">{t("approvals.empty")}</li>}
      </ul>
    </section>
  );
}

/* ---------- AI assistant ---------- */

function Assistant() {
  const { t } = useTranslation();
  const lng = useLang();
  const quick: { key: string; icon: Icon; tone: string }[] = [
    { key: "late", icon: UserList, tone: "text-brand bg-brand-50" },
    { key: "remind", icon: BellRinging, tone: "text-warn bg-warn-50" },
    { key: "summary", icon: ChartLineUp, tone: "text-ok bg-ok-50" },
    { key: "meeting", icon: CalendarPlus, tone: "text-[#6b3fc4] bg-[#f1e9fd]" },
  ];
  return (
    <section className="ai-surface overflow-hidden rounded-xl border border-white p-5 shadow-[var(--shadow-card)]">
      <div className="text-center">
        <div className="text-[13px] font-medium text-body">{t("ai.hello", { name: brand.adviserName[lng] })} 👋</div>
        <h2 className="mt-1 text-[22px] font-bold tracking-tight text-ink">{t("ai.ask")}</h2>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {quick.map(({ key, icon: I, tone }) => (
          <button
            key={key}
            type="button"
            className="flex flex-col items-start gap-2.5 rounded-md border border-white bg-card/90 p-3 text-left text-[13px] font-semibold leading-snug text-ink shadow-sm transition-transform hover:-translate-y-0.5"
          >
            <span className={`inline-flex size-7 items-center justify-center rounded-sm ${tone}`}>
              <I size={16} weight="fill" />
            </span>
            {t(`ai.quick.${key}`)}
          </button>
        ))}
      </div>
      <form
        className="mt-3 flex items-center gap-2 rounded-full border border-white bg-card p-1.5 pl-4 shadow-sm"
        onSubmit={(e) => e.preventDefault()}
      >
        <input
          className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-subtle"
          placeholder={t("ai.placeholder")}
          aria-label={t("ai.ask")}
        />
        <button type="submit" aria-label={t("ai.send")} className="ai-gradient inline-flex size-9 items-center justify-center rounded-full text-white shadow-sm">
          <PaperPlaneRight size={16} weight="fill" />
        </button>
      </form>
    </section>
  );
}

/* ---------- Meetings & replies ---------- */

function Meetings() {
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

function Replies() {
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

/* ---------- Screen ---------- */

export function Today() {
  const { t } = useTranslation();
  const lng = useLang();
  const h = dhakaHour();
  const greeting = h < 12 ? t("greeting.morning") : h < 17 ? t("greeting.afternoon") : t("greeting.evening");

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:grid-rows-[auto_auto_auto_1fr] lg:gap-5 lg:[grid-template-areas:'head_side''stats_side''fu_side''bottom_side']">
      <header className="lg:[grid-area:head]">
        <h1 className="text-[24px] font-bold tracking-tight text-ink lg:text-[28px]">
          {greeting}, {brand.adviserName[lng]}
        </h1>
        <p className="mt-0.5 text-[13px] text-subtle">{fmtDay(new Date().toISOString(), lng)}</p>
      </header>

      <div className="lg:[grid-area:stats]">
        <Stats />
      </div>

      <div className="flex flex-col gap-4 lg:gap-5 lg:[grid-area:side]">
        <Approvals />
        <Assistant />
      </div>

      <div className="lg:[grid-area:fu]">
        <FollowUps />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:gap-5 lg:self-start lg:[grid-area:bottom]">
        <Meetings />
        <Replies />
      </div>
    </div>
  );
}
