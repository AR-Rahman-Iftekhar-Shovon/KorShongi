import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  // Where /api goes in dev and preview. Override with KORSHONGI_API_URL to run a second backend side by side.
  const env = loadEnv(mode, ".", "KORSHONGI_");
  const proxy = { "/api": env.KORSHONGI_API_URL ?? "http://127.0.0.1:8000" };
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173, proxy },
    preview: { proxy },
  };
});
