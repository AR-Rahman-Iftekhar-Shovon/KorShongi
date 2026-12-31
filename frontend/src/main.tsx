import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import "./index.css";
import "./i18n";
import { AppShell } from "./components/layout/AppShell";
import { SendingProvider } from "./components/layout/SendingControl";
import { TodayPage } from "./pages/today/TodayPage";
import { ComingSoonPage } from "./pages/placeholder/ComingSoonPage";

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <TodayPage /> },
      { path: "clients", element: <ComingSoonPage area="clients" /> },
      { path: "followups", element: <ComingSoonPage area="followups" /> },
      { path: "calendar", element: <ComingSoonPage area="calendar" /> },
      { path: "inbox", element: <ComingSoonPage area="inbox" /> },
      { path: "chat", element: <ComingSoonPage area="chat" /> },
      { path: "more", element: <ComingSoonPage area="more" /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SendingProvider>
      <RouterProvider router={router} />
    </SendingProvider>
  </StrictMode>,
);
