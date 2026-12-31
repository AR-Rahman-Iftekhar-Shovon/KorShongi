import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import "./index.css";
import "./i18n";
import { AppShell } from "./components/AppShell";
import { SendingProvider } from "./components/Sending";
import { Today } from "./screens/Today";
import { ComingSoon } from "./screens/ComingSoon";

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <Today /> },
      { path: "clients", element: <ComingSoon area="clients" /> },
      { path: "followups", element: <ComingSoon area="followups" /> },
      { path: "calendar", element: <ComingSoon area="calendar" /> },
      { path: "inbox", element: <ComingSoon area="inbox" /> },
      { path: "chat", element: <ComingSoon area="chat" /> },
      { path: "more", element: <ComingSoon area="more" /> },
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
