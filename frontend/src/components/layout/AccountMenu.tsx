import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { DeviceMobile, ListChecks, SignOut } from "@phosphor-icons/react";
import { Avatar } from "../ui/Avatar";
import { useAuth } from "../../auth/AuthProvider";

export function AccountMenu({ size = 40 }: { size?: number }) {
  const { t } = useTranslation();
  const { me, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!me) return null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("auth.account")}
        className="rounded-full"
      >
        <Avatar name={me.display_name} size={size} />
      </button>
      {open && (
        <div role="menu" className="card absolute right-0 top-full z-40 mt-2 w-56 p-1.5">
          <div className="px-3 py-2">
            <div className="truncate text-sm font-semibold text-ink">{me.display_name}</div>
            <div className="truncate text-xs text-subtle">@{me.username}</div>
          </div>
          <div className="my-1 border-t border-line" />
          <Link
            to="/settings/work-types"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 rounded-sm px-3 py-2 text-sm font-medium text-body hover:bg-soft hover:text-ink"
          >
            <ListChecks size={18} />
            {t("workTypes.title")}
          </Link>
          <Link
            to="/settings/devices"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 rounded-sm px-3 py-2 text-sm font-medium text-body hover:bg-soft hover:text-ink"
          >
            <DeviceMobile size={18} />
            {t("devices.title")}
          </Link>
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await logout().finally(() => setBusy(false));
            }}
            className="flex w-full items-center gap-2.5 rounded-sm px-3 py-2 text-left text-sm font-medium text-body hover:bg-soft hover:text-ink disabled:opacity-60"
          >
            <SignOut size={18} />
            {t("auth.logout")}
          </button>
        </div>
      )}
    </div>
  );
}
