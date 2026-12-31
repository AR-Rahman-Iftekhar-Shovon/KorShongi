import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Eye, EyeSlash, ShieldCheck, WarningCircle } from "@phosphor-icons/react";
import { useAuth } from "../../auth/AuthProvider";
import { ApiError } from "../../api/client";
import { Logo } from "../../components/ui/Logo";
import { LanguageSwitch } from "../../components/layout/LanguageSwitch";
import { brand } from "../../config/brand";
import { toAsciiDigits } from "../../utils/format";

const KNOWN_ERRORS = ["invalid_credentials", "locked", "network"] as const;

const inputClass =
  "h-11 w-full rounded-md border border-line bg-soft px-3.5 text-[15px] text-ink outline-none transition-colors placeholder:text-subtle/70 focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand-50";

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "in") return <Navigate to={from} replace />;

  const product = i18n.language === "bn" ? brand.productNameBn : brand.productName;
  const canSubmit = username.trim() !== "" && password !== "" && code.length === 6 && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password, code);
      navigate(from, { replace: true });
    } catch (err) {
      const detail = err instanceof ApiError ? err.detail : "unknown";
      setError((KNOWN_ERRORS as readonly string[]).includes(detail) ? detail : "unknown");
      setCode(""); // a code is only valid for 30 seconds; ask for a fresh one
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8 sm:py-6">
        <Logo />
        <LanguageSwitch />
      </header>

      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-6 sm:items-center sm:pt-0">
        <div className="w-full max-w-[420px]">
          <form onSubmit={submit} noValidate className="card p-6 sm:p-8" aria-describedby={error ? "login-error" : undefined}>
            <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink">{t("auth.title")}</h1>
            <p className="mt-1.5 text-sm text-subtle">{t("auth.subtitle", { product })}</p>

            {error && (
              <div
                id="login-error"
                role="alert"
                className="mt-5 flex gap-2.5 rounded-md border border-danger/20 bg-danger-50 px-3.5 py-3 text-[13px] font-medium text-danger"
              >
                <WarningCircle size={18} weight="fill" className="mt-px shrink-0" />
                <span>{t(`auth.errors.${error}`)}</span>
              </div>
            )}

            <div className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-semibold text-body">{t("auth.username")}</span>
                <input
                  className={inputClass}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[13px] font-semibold text-body">{t("auth.password")}</span>
                <span className="relative block">
                  <input
                    className={`${inputClass} pr-11`}
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={t(showPassword ? "auth.hidePassword" : "auth.showPassword")}
                    title={t(showPassword ? "auth.hidePassword" : "auth.showPassword")}
                    className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-md text-subtle hover:text-ink"
                  >
                    {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[13px] font-semibold text-body">{t("auth.code")}</span>
                <input
                  className={`${inputClass} num h-14 text-center indent-[0.45em] text-[24px] font-bold tracking-[0.45em] placeholder:tracking-[0.45em]`}
                  value={code}
                  onChange={(e) => setCode(toAsciiDigits(e.target.value).replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="••••••"
                  aria-describedby="code-help"
                  required
                />
                <span id="code-help" className="mt-1.5 block text-[12.5px] text-subtle">
                  {t("auth.codeHelp", { product })}
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-brand text-[15px] font-semibold text-white transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-brand/40"
            >
              {busy ? t("auth.submitting") : t("auth.submit")}
            </button>
          </form>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[12.5px] text-subtle">
            <ShieldCheck size={16} weight="fill" className="text-leaf" />
            {t("auth.stayNote")}
          </p>
        </div>
      </main>
    </div>
  );
}
