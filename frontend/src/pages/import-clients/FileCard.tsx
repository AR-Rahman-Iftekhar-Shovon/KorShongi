import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { DownloadSimple, FileXls, LockSimple } from "@phosphor-icons/react";
import { templateUrl } from "../../api/importClients";
import { ChoiceChips } from "../../components/form/ChoiceChips";
import { useLang } from "../../i18n/useLang";

/** Pick the file, and the sheet inside it when there are several. */
export function FileCard({
  file,
  sheets,
  sheet,
  busy,
  onPick,
}: {
  file: File | null;
  sheets: string[];
  sheet: string;
  busy: boolean;
  onPick: (file: File, sheet?: string) => void;
}) {
  const { t } = useTranslation();
  const lng = useLang();
  const input = useRef<HTMLInputElement>(null);
  return (
    <section className="card grid gap-4 p-4 sm:p-6">
      <input
        ref={input}
        type="file"
        accept=".xlsx,.xlsm,.csv"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = ""; // so the same file can be picked again after correcting it
          if (picked) onPick(picked);
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="flex w-full items-center gap-3.5 rounded-md border border-dashed border-brand/40 bg-brand-50/50 p-4 text-left transition-colors hover:bg-brand-50 disabled:opacity-60"
      >
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-md bg-ok-50 text-ok">
          <FileXls size={24} weight="fill" />
        </span>
        <span className="min-w-0">
          <span className="block break-words text-[15px] font-bold text-ink">{busy ? t("importClients.reading") : (file?.name ?? t("importClients.pick"))}</span>
          <span className="mt-0.5 block text-[12.5px] text-subtle">{t(file ? "importClients.pickOther" : "importClients.pickHint")}</span>
        </span>
      </button>
      {file && sheets.length > 1 && (
        <ChoiceChips label={t("importClients.sheet")} options={sheets.map((s) => ({ value: s, label: s }))} value={sheet} onChange={(s) => onPick(file, s)} />
      )}
      {!file && (
        <>
          <a href={templateUrl(lng)} download="client-list.xlsx" className="inline-flex min-h-10 items-center gap-2 justify-self-start text-[13px] font-semibold text-brand hover:text-brand-600">
            <DownloadSimple size={17} />
            {t("importClients.template")}
          </a>
          <p className="flex items-start gap-2 text-[12.5px] text-subtle">
            <LockSimple size={16} className="mt-px shrink-0" />
            {t("importClients.safe")}
          </p>
        </>
      )}
    </section>
  );
}
