import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { PauseCircle, PlayCircle } from "@phosphor-icons/react";
import { getSending, setStopped, type Sending } from "../../api/followUps";
import { useAuth } from "../../auth/AuthProvider";
import { ErrorNotice } from "../ui/ErrorNotice";

type State = {
  sending: Sending | null;
  /** True only when the server said so. Until then it is not known. */
  on: boolean;
  failed: boolean;
  busy: boolean;
  setOn: (v: boolean) => void;
};
const Ctx = createContext<State>({ sending: null, on: false, failed: false, busy: false, setOn: () => {} });

/** "Stop all sending", kept on the server, so it holds on every device. */
export function SendingProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [sending, setSending] = useState<Sending | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status !== "in") return setSending(null);
    let alive = true;
    const load = () => void getSending().then((s) => alive && setSending(s)).catch(() => {});
    load();
    // It may have been stopped on another device meanwhile.
    window.addEventListener("focus", load);
    return () => {
      alive = false;
      window.removeEventListener("focus", load);
    };
  }, [status]);

  const setOn = useCallback(async (on: boolean) => {
    setBusy(true);
    setFailed(false);
    try {
      setSending(await setStopped(!on));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, []);

  const value = useMemo(() => ({ sending, on: sending?.stopped === false, failed, busy, setOn: (v: boolean) => void setOn(v) }), [sending, failed, busy, setOn]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSending = () => useContext(Ctx);

export function SendingToggle({ compact = false }: { compact?: boolean }) {
  const { sending, on, busy, setOn } = useSending();
  const { t } = useTranslation();
  // While the state is unknown, the button can still only stop.
  const stopped = sending?.stopped === true;
  const working = on && sending?.connected === true;
  const label = stopped ? t("sending.resume") : t("sending.stop");
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => setOn(stopped)}
      title={label}
      aria-label={label}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
        stopped ? "border-danger/30 bg-danger-50 text-danger" : "border-line bg-card text-ink hover:border-danger/40 hover:text-danger"
      }`}
    >
      <span className="relative flex size-2">
        {working && <span className="absolute inline-flex size-full animate-ping rounded-full bg-ok opacity-60 motion-reduce:hidden" />}
        <span className={`relative inline-flex size-2 rounded-full ${stopped ? "bg-danger" : working ? "bg-ok" : "bg-subtle"}`} />
      </span>
      {!compact && t(stopped ? "sending.off" : working ? "sending.on" : on ? "sending.notConnected" : "sending.unknown")}
    </button>
  );
}

export function StoppedBanner() {
  const { sending, failed, busy, setOn } = useSending();
  const { t } = useTranslation();
  return (
    <>
      {failed && (
        <div className="mb-2">
          <ErrorNotice>{t("sending.failed")}</ErrorNotice>
        </div>
      )}
      {sending?.stopped && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-md border border-danger/20 bg-danger-50 px-4 py-2.5 text-sm text-danger">
          <PauseCircle size={20} weight="fill" />
          <span className="flex-1 font-medium">{t("sending.stoppedBanner")}</span>
          <button
            type="button"
            disabled={busy}
            onClick={() => setOn(true)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-danger px-3 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            <PlayCircle size={16} weight="fill" />
            {t("sending.resume")}
          </button>
        </div>
      )}
    </>
  );
}
