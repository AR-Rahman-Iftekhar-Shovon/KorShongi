import { Navigate, Outlet, useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "./AuthProvider";
import { Logo } from "../components/ui/Logo";

/** Wraps every app screen: shows a short check while the session is confirmed, else sends to /login. */
export function RequireLogin() {
  const { status } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  if (status === "checking") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3" role="status">
        <Logo withName={false} />
        <p className="text-sm text-subtle">{t("auth.checking")}</p>
      </div>
    );
  }
  if (status === "out") return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
