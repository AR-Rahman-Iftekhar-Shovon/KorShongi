import { NavLink, Outlet } from "react-router";
import { useTranslation } from "react-i18next";
import {
  House,
  UsersThree,
  ListChecks,
  Tray,
  CalendarBlank,
  Sparkle,
  DotsThreeOutline,
  Bell,
  MagnifyingGlass,
  type Icon,
} from "@phosphor-icons/react";
import { Logo } from "../ui/Logo";
import { Avatar } from "../ui/Avatar";
import { SendingToggle, StoppedBanner } from "./SendingControl";
import { LanguageSwitch } from "./LanguageSwitch";
import { brand } from "../../config/brand";

type Item = { to: string; key: string; icon: Icon; badge?: number };

const desktopItems: Item[] = [
  { to: "/", key: "today", icon: House },
  { to: "/clients", key: "clients", icon: UsersThree },
  { to: "/followups", key: "followups", icon: ListChecks },
  { to: "/inbox", key: "inbox", icon: Tray, badge: 2 },
  { to: "/calendar", key: "calendar", icon: CalendarBlank },
  { to: "/chat", key: "chat", icon: Sparkle },
];

const phoneItems: Item[] = [
  { to: "/", key: "today", icon: House },
  { to: "/clients", key: "clients", icon: UsersThree },
  { to: "/inbox", key: "inbox", icon: Tray, badge: 2 },
  { to: "/chat", key: "chat", icon: Sparkle },
  { to: "/more", key: "more", icon: DotsThreeOutline },
];

function IconButton({ label, children, dot }: { label: string; children: React.ReactNode; dot?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="relative inline-flex size-10 items-center justify-center rounded-full border border-line bg-card text-body transition-colors hover:text-ink"
    >
      {children}
      {dot && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-danger ring-2 ring-card" />}
    </button>
  );
}

export function AppShell() {
  const { t, i18n } = useTranslation();
  const me = brand.adviserName[i18n.language === "bn" ? "bn" : "en"];

  return (
    <div className="min-h-dvh lg:p-5">
      <div className="mx-auto flex min-h-dvh max-w-[1440px] flex-col lg:min-h-[calc(100dvh-40px)] lg:rounded-2xl lg:border lg:border-white/70 lg:bg-card/80 lg:shadow-[var(--shadow-frame)] lg:backdrop-blur-xl">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-line/70 bg-canvas/85 backdrop-blur-xl lg:static lg:rounded-t-2xl lg:bg-transparent">
          <div className="flex items-center gap-3 px-4 py-3 lg:px-7 lg:py-4">
            <Logo />

            <nav className="mx-auto hidden items-center gap-1 rounded-full border border-line bg-soft/70 p-1 lg:flex">
              {desktopItems.map(({ to, key, icon: I, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === "/"}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors ${
                      isActive ? "bg-card text-ink shadow-sm ring-1 ring-line" : "text-subtle hover:text-ink"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <I size={17} weight={isActive ? "fill" : "regular"} className={isActive ? "text-brand" : ""} />
                      <span className="hidden xl:inline">{t(`nav.${key}`)}</span>
                      {badge ? (
                        <span className="num rounded-full bg-brand px-1.5 text-[11px] font-bold leading-[18px] text-white">{badge}</span>
                      ) : null}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-2 lg:ml-0">
              <span className="hidden lg:inline-flex">
                <IconButton label={t("top.search")}>
                  <MagnifyingGlass size={18} />
                </IconButton>
              </span>
              <LanguageSwitch />
              <span className="hidden sm:inline-flex">
                <SendingToggle />
              </span>
              <span className="sm:hidden">
                <SendingToggle compact />
              </span>
              <IconButton label={t("top.notifications")} dot>
                <Bell size={18} />
              </IconButton>
              <span className="hidden lg:inline-flex">
                <Avatar name={me} size={40} />
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 pb-28 pt-5 lg:px-7 lg:pb-8 lg:pt-6">
          <div className="mb-4 empty:hidden">
            <StoppedBanner />
          </div>
          <Outlet />
        </main>
      </div>

      {/* Phone bottom bar */}
      <nav className="fixed inset-x-3 bottom-3 z-30 rounded-2xl border border-line bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[0_12px_40px_-12px_rgba(20,26,42,0.25)] backdrop-blur-xl lg:hidden">
        <ul className="grid grid-cols-5 p-1.5">
          {phoneItems.map(({ to, key, icon: I, badge }) => (
            <li key={to}>
              <NavLink to={to} end={to === "/"} className="group flex flex-col items-center gap-0.5 py-1 text-[11px] font-semibold">
                {({ isActive }) => (
                  <>
                    <span
                      className={`relative inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors ${
                        isActive ? "bg-brand-50 text-brand" : "text-subtle"
                      }`}
                    >
                      <I size={22} weight={isActive ? "fill" : "regular"} />
                      {badge ? (
                        <span className="num absolute right-1 top-0 rounded-full bg-brand px-1 text-[10px] font-bold leading-4 text-white ring-2 ring-card">
                          {badge}
                        </span>
                      ) : null}
                    </span>
                    <span className={isActive ? "text-ink" : "text-subtle"}>{t(`nav.${key}`)}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
