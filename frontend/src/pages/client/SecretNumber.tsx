import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy, Eye, EyeSlash } from "@phosphor-icons/react";

/** TIN or BIN: hidden until asked for, so someone looking at the screen does not read it. */
export function SecretNumber({ value }: { value: string }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShown(true); // the browser refused; show it so it can be copied by hand
    }
  }

  const button = "inline-flex size-9 items-center justify-center rounded-full text-subtle hover:bg-soft hover:text-ink";
  return (
    <span className="flex items-center">
      <span className="num mr-auto text-sm font-semibold text-ink">{shown ? value : `•••• ${value.slice(-4)}`}</span>
      <button type="button" className={button} onClick={() => setShown(!shown)} aria-label={t(shown ? "client.hide" : "client.show")}>
        {shown ? <EyeSlash size={17} /> : <Eye size={17} />}
      </button>
      <button type="button" className={button} onClick={copy} aria-label={t(copied ? "client.copied" : "client.copy")}>
        {copied ? <Check size={17} weight="bold" className="text-ok" /> : <Copy size={17} />}
      </button>
    </span>
  );
}
