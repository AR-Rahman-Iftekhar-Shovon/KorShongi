import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Check, Copy, Printer, X } from "@phosphor-icons/react";
import { getMissingPapersMessage } from "../../api/works";
import { inputClass } from "../../components/form/Field";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { copyFrom } from "../../utils/clipboard";

/** Two ways to ask for what is missing: a printed sheet for clients who visit, or a message. One tap copies a message listing everything missing, for the adviser to paste into WhatsApp. The app sends nothing. */
export function MissingPapersMessage({ clientId, askPermission, printFirst }: { clientId: number; askPermission: boolean; printFirst: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState<string | null>(null);
  const [alsoFor, setAlsoFor] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState<"load" | "copy" | null>(null);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const fresh = useRef(false);

  async function copy() {
    if (!box.current) return;
    const ok = await copyFrom(box.current);
    setCopied(ok);
    setFailed(ok ? null : "copy");
  }

  // Copy as soon as the freshly written text is on screen. A browser may refuse; the button below then does it.
  useEffect(() => {
    if (text === null || !fresh.current || !box.current) return;
    fresh.current = false;
    void copyFrom(box.current).then(setCopied);
  }, [text]);

  async function open() {
    if (busy) return;
    setBusy(true);
    setFailed(null);
    setCopied(false);
    try {
      const message = await getMissingPapersMessage(clientId);
      fresh.current = true;
      setAlsoFor(message.also_for);
      setText(message.text);
    } catch {
      setFailed("load");
    } finally {
      setBusy(false);
    }
  }

  const tile = "flex min-h-14 w-full items-center gap-2.5 rounded-md border border-line bg-card p-3 text-left text-[13px] font-semibold leading-snug text-ink shadow-[var(--shadow-card)] transition-colors hover:border-brand/40 disabled:opacity-60";

  if (text === null) {
    return (
      <div className="mb-3 space-y-2">
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" disabled={busy} onClick={open} className={tile}>
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm bg-brand-50 text-brand">
              <Copy size={17} weight="fill" />
            </span>
            {t("missingMessage.open")}
          </button>
          <Link to={`/clients/${clientId}/paper-list`} className={`${tile} ${printFirst ? "order-first" : ""}`}>
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm bg-ok-50 text-ok">
              <Printer size={17} weight="fill" />
            </span>
            {t("paperList.open")}
          </Link>
        </div>
        {failed === "load" && <ErrorNotice action={{ label: t("clients.retry"), onClick: open }}>{t("missingMessage.loadError")}</ErrorNotice>}
      </div>
    );
  }

  return (
    <section className="card mb-3 p-4" aria-label={t("missingMessage.title")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold text-ink">{t("missingMessage.title")}</h3>
          <p className="mt-0.5 text-[12.5px] text-subtle">{t("missingMessage.help")}</p>
        </div>
        <button type="button" onClick={() => setText(null)} aria-label={t("missingMessage.hide")} className="-m-2 inline-flex size-10 shrink-0 items-center justify-center text-subtle hover:text-ink">
          <X size={17} />
        </button>
      </div>
      {askPermission && <p className="mt-3 rounded-md bg-soft px-3 py-2 text-[13px] text-body">{t("missingMessage.noPermission")}</p>}
      {alsoFor.length > 0 && <p className="mt-3 break-words rounded-md bg-brand-50 px-3 py-2 text-[13px] text-ink">{t("missingMessage.alsoFor", { names: alsoFor.join(", ") })}</p>}
      <textarea
        ref={box}
        aria-label={t("missingMessage.title")}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setCopied(false);
        }}
        className={`${inputClass} mt-3 field-sizing-content max-h-[60vh] min-h-40 border-line py-2.5 text-[14px]`}
      />
      <div className="mt-2.5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-600">
          <Copy size={16} />
          {t(copied ? "missingMessage.copyAgain" : "missingMessage.copy")}
        </button>
        <span role="status" className="text-[13px] font-semibold text-ok">
          {copied && (
            <span className="inline-flex items-center gap-1.5">
              <Check size={16} weight="bold" />
              {t("missingMessage.copied")}
            </span>
          )}
        </span>
      </div>
      {failed === "copy" && <p role="alert" className="mt-2 text-[13px] font-medium text-danger">{t("missingMessage.copyError")}</p>}
    </section>
  );
}
