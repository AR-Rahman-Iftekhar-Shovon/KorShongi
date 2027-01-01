import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { CaretLeft, CheckCircle } from "@phosphor-icons/react";
import { ApiError } from "../../api/client";
import { listWorkTypes, planStartMany, repeatsOptions, startMany, type ClientPlan, type Repeats, type StartedMany, type WorkType } from "../../api/works";
import { ChoiceChips } from "../../components/form/ChoiceChips";
import { Field } from "../../components/form/Field";
import { PeriodField } from "../../components/form/PeriodField";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { useLang } from "../../i18n/useLang";
import { fmtNumber, pickName } from "../../utils/format";
import { fmtPeriod, periodChoices } from "../../utils/period";
import { ClientPicker } from "./ClientPicker";

type Choice = { type: WorkType; repeats: Repeats; period: string };

/** /clients/start-work — start one kind of work for many clients at once. */
export function StartManyPage() {
  const { t } = useTranslation();
  const lng = useLang();
  const [types, setTypes] = useState<WorkType[] | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [target, setTarget] = useState("");
  const [plans, setPlans] = useState<ClientPlan[] | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"load" | "network" | "save" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<StartedMany | null>(null);

  useEffect(() => {
    let alive = true;
    listWorkTypes()
      .then((list) => alive && setTypes(list))
      .catch(() => alive && setError("load"));
    return () => {
      alive = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (!choice) return;
    let alive = true;
    setPlans(null);
    setPicked(new Set());
    setAsking(false);
    planStartMany(choice.type.id, choice.repeats, choice.period)
      .then((list) => {
        if (!alive) return;
        setPlans(list);
        // Whoever had it last time most likely needs it again.
        setPicked(new Set(list.filter((p) => p.had_before && p.labels.length > 0 && !p.other_repeats).map((p) => p.client_id)));
      })
      .catch(() => alive && setError("load"));
    return () => {
      alive = false;
    };
  }, [choice, attempt]);

  const choose = (type: WorkType, repeats: Repeats, period = periodChoices(repeats).likely) => {
    setError(null);
    setChoice({ type, repeats, period });
  };
  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };

  async function start() {
    if (!choice || busy) return;
    setBusy(true);
    setError(null);
    try {
      setResult(
        await startMany(choice.type.id, { repeats: choice.repeats, period: choice.period, target_date: target || null, client_ids: [...picked] }),
      );
    } catch (e) {
      setError(e instanceof ApiError && e.detail === "network" ? "network" : "save");
      setAsking(false);
    } finally {
      setBusy(false);
    }
  }

  const workText = choice && [pickName(choice.type.name_bn, choice.type.name_en, lng), fmtPeriod(choice.period, lng)].filter(Boolean).join(", ");
  const primary = "min-h-11 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60";

  if (result) {
    return (
      <section role="status" className="card mx-auto max-w-lg p-6">
        <CheckCircle size={32} weight="fill" className="text-ok" />
        <h1 className="mt-2 text-lg font-bold text-ink">{t("startMany.done", { clients: fmtNumber(result.clients, lng), works: fmtNumber(result.works, lng) })}</h1>
        <p className="mt-1 text-sm text-body">{workText}</p>
        {result.skipped > 0 && <p className="mt-2 text-sm text-body">{t("startMany.skipped", { n: fmtNumber(result.skipped, lng) })}</p>}
        <p className="mt-2 text-[13px] text-subtle">{t("startMany.nothingSent")}</p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Link to="/clients" className={`inline-flex items-center ${primary}`}>
            {t("startMany.toClients")}
          </Link>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setChoice(null);
              setPlans(null);
              setTarget("");
            }}
            className="min-h-11 rounded-full px-4 text-sm font-semibold text-subtle hover:text-ink"
          >
            {t("startMany.another")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <Link to="/clients" className="-ml-1 inline-flex min-h-9 items-center gap-1 text-[13px] font-semibold text-subtle hover:text-ink">
          <CaretLeft size={15} weight="bold" />
          {t("clients.title")}
        </Link>
        <h1 className="text-[22px] font-bold tracking-tight text-ink">{t("startMany.title")}</h1>
        <p className="mt-0.5 text-sm text-subtle">{t("startMany.subtitle")}</p>
      </div>

      {types && (
        <section className="card grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
          <div className="sm:col-span-2">
            <ChoiceChips
              label={t("workForm.kind")}
              options={types.map((x) => ({ value: String(x.id), label: pickName(x.name_bn, x.name_en, lng) }))}
              value={String(choice?.type.id ?? "")}
              onChange={(v) => {
                const type = types.find((x) => String(x.id) === v)!;
                choose(type, type.repeats);
              }}
            />
            {types.length === 0 && <p className="text-sm text-subtle">{t("workForm.noKinds")}</p>}
          </div>
          {choice && (
            <>
              <div className="sm:col-span-2">
                <ChoiceChips
                  label={t("workForm.repeats")}
                  options={repeatsOptions.map((v) => ({ value: v, label: t(`workForm.repeat.${v}`) }))}
                  value={choice.repeats}
                  onChange={(v) => choose(choice.type, v)}
                />
              </div>
              <PeriodField repeats={choice.repeats} value={choice.period} onChange={(v) => choose(choice.type, choice.repeats, v)} />
              <Field label={t("startMany.target")} hint={t("workForm.targetHint")}>
                {(p) => <input {...p} type="date" className={`${p.className} h-11`} value={target} onChange={(e) => setTarget(e.target.value)} />}
              </Field>
            </>
          )}
        </section>
      )}

      {choice && (
        <section className="card p-4 sm:p-6" aria-busy={!plans}>
          <h2 className="text-[15px] font-bold text-ink">{t("startMany.forWhom")}</h2>
          <p className="mb-3 mt-0.5 text-[12.5px] text-subtle">{t("startMany.forWhomHint")}</p>
          {plans ? (
            <ClientPicker plans={plans} picked={picked} onChange={(next) => { setPicked(next); setAsking(false); }} />
          ) : (
            error !== "load" && <p className="py-8 text-center text-sm text-subtle">{t("clients.loading")}</p>
          )}
        </section>
      )}

      {error && (
        <ErrorNotice action={error === "load" ? { label: t("clients.retry"), onClick: retry } : undefined}>{t(`startMany.errors.${error}`)}</ErrorNotice>
      )}
      {plans &&
        (asking ? (
          <div className="card p-4">
            <p className="text-sm font-semibold text-ink">{t("startMany.ask", { count: picked.size, n: fmtNumber(picked.size, lng), work: workText })}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={start} className={primary}>
                {t(busy ? "startMany.starting" : "startMany.yes")}
              </button>
              <button type="button" disabled={busy} onClick={() => setAsking(false)} className="min-h-11 rounded-full px-4 text-sm font-semibold text-subtle hover:text-ink">
                {t("works.goBack")}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <button type="button" disabled={picked.size === 0} onClick={() => setAsking(true)} className={primary}>
              {picked.size === 0 ? t("startMany.pickFirst") : t("startMany.start", { count: picked.size, n: fmtNumber(picked.size, lng) })}
            </button>
          </div>
        ))}
    </div>
  );
}
