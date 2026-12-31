import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Where /api goes in dev and preview. Override with KORSHONGI_API_URL to run a second backend side by side.
const api = { "/api": process.env.KORSHONGI_API_URL ?? "http://127.0.0.1:8000" };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: api },
  preview: { proxy: api },
});
