import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function mecotabTitlePlugin(): Plugin {
  return {
    name: "mecotab-html-brand",
    transformIndexHtml(html) {
      return html
        .replace(/<title>.*?<\/title>/i, "<title>MecoTab — Full Local-First Workspace & Browser Studio</title>")
        .replace(/content="ZaQDesk"/g, 'content="MecoTab"');
    },
  };
}

/**
 * Dedicated Vite build config for the standalone MecoTab Chrome Extension (Manifest V3).
 * Outputs the complete SPA into chrome-extension/app/ with relative paths
 * and without Workbox/VitePWA service worker conflicts.
 */
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), mecotabTitlePlugin()],
  build: {
    outDir: "chrome-extension/app",
    emptyOutDir: true,
    sourcemap: false,
  },
});
