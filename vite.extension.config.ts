import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Dedicated Vite build config for the standalone Chrome Extension (Manifest V3).
 * Outputs the complete ZaQDesk SPA into chrome-extension/app/ with relative paths
 * and without Workbox/VitePWA service worker conflicts.
 */
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "chrome-extension/app",
    emptyOutDir: true,
    sourcemap: false,
  },
});
