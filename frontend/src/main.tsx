import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import "./index.css";
import "./i18n";
import { AppShell } from "./components/layout/AppShell";
import { SendingProvider } from "./components/layout/SendingControl";
import { AuthProvider } from "./auth/AuthProvider";
import { RequireLogin } from "./auth/RequireLogin";
import { LoginPage } from "./pages/login/LoginPage";
import { DevicesPage } from "./pages/devices/DevicesPage";
import { TodayPage } from "./pages/today/TodayPage";
import { ClientsPage } from "./pages/clients/ClientsPage";
import { ClientPage } from "./pages/client/ClientPage";
import { WorkFormPage } from "./pages/work-form/WorkFormPage";
import { PaperListPage } from "./pages/paper-list/PaperListPage";
import { FollowUpsPage } from "./pages/follow-ups/FollowUpsPage";
import { DuesPage } from "./pages/dues/DuesPage";
import { ImportClientsPage } from "./pages/import-clients/ImportClientsPage";
import { StartManyPage } from "./pages/start-many/StartManyPage";
import { WorkTypesPage } from "./pages/work-types/WorkTypesPage";
import { WorkTypeFormPage } from "./pages/work-type-form/WorkTypeFormPage";
import { ClientFormPage } from "./pages/client-form/ClientFormPage";
import { ComingSoonPage } from "./pages/placeholder/ComingSoonPage";

const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    element: <RequireLogin />,
    children: [
      // On its own, without menus, so only the sheet is printed.
      { path: "/clients/:id/paper-list", element: <PaperListPage /> },
      {
        element: <AppShell />,
        children: [
          { index: true, element: <TodayPage /> },
          { path: "clients", element: <ClientsPage /> },
          { path: "clients/new", element: <ClientFormPage /> },
          { path: "clients/dues", element: <DuesPage /> },
          { path: "clients/import", element: <ImportClientsPage /> },
          { path: "clients/start-work", element: <StartManyPage /> },
          { path: "clients/:id", element: <ClientPage /> },
          { path: "clients/:id/works/new", element: <WorkFormPage /> },
          { path: "clients/:id/works/:workId/edit", element: <WorkFormPage /> },
          { path: "clients/:id/edit", element: <ClientFormPage /> },
          { path: "followups", element: <FollowUpsPage /> },
          { path: "calendar", element: <ComingSoonPage area="calendar" /> },
          { path: "inbox", element: <ComingSoonPage area="inbox" /> },
          { path: "chat", element: <ComingSoonPage area="chat" /> },
          { path: "more", element: <ComingSoonPage area="more" /> },
          { path: "settings/work-types", element: <WorkTypesPage /> },
          { path: "settings/work-types/new", element: <WorkTypeFormPage /> },
          { path: "settings/work-types/:id", element: <WorkTypeFormPage /> },
          { path: "settings/devices", element: <DevicesPage /> },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <SendingProvider>
        <RouterProvider router={router} />
      </SendingProvider>
    </AuthProvider>
  </StrictMode>,
);
