# ZaQDesk — Responsive Web & Windows Desktop Workspace

ZaQDesk is a responsive, web-deployable and Electron-ready React + Express workspace rewritten from the original Android project (`Durgesh-Kumar-Dewangan/MOAB`). All candidate data, custom column-titled autofill entries, saved images, job archives, social drafts, and study PDF annotations live locally on your own device (`localStorage` & `IndexedDB`) with zero external database required.

## Key Capabilities

- **Zero-Database Local Autofill Vault & Portable PDF/JSON**:
  - Save structured Candidate Profile & Resume settings locally on your system.
  - Add **Custom Column-Titled Fields** (e.g., `Primary Gmail ID`, `Alternate Gmail ID`, `Notice Period`, `Expected Compensation`, `University & GPA`) and select which columns to copy or feed into form autofills.
  - Store **Images** (Profile Photo, Signature, Gmail/ID Card, Resume Scan) locally and embed them into exported Resume PDFs.
  - **Export to PDF or JSON** and **Import any PDF (ZaQDesk export or standard resume PDF) or JSON backup** to auto-extract Gmail IDs, links, columns, and resume text for instant autofill.
- **Stateless AI Form & Application Synthesis**:
  - Uses server-side `/api/gemini/synthesize` and `/api/gemini/answer` proxy routes (`@google/genai` Interactions API, `store: false`) when `GEMINI_API_KEY` is configured in the server environment, or runs 100% offline with the Local Deterministic Engine.
- **Multi-Pane Workspace, Pipeline & Social Publisher**:
  - Broadcast search across isolated platform panes, saved layout presets, JD Markdown + JSON archiving, JD version diffing, stage pipeline tracking, and staggered multi-network social publishing with pre-flight character checks.
- **Codolio Developer Hub & Gmail Signal Correlation**:
  - Track DSA, Competitive Programming, and GitHub metrics with cooldown-guarded sync, Proof Snippet promotion, Gmail OAuth 2.0 thread correlation, and Quiet Hours delivery rules.
- **Study PDF Studio & Ink Canvas**:
  - High-DPI PDF rendering (`pdfjs-dist`), single/facing spread pages with cover offset, Scan Lighting HUD, draggable ROI clarity lens, 9 ink tools with shape snap & palm rejection, detached clone tabs, bookmark strips, and PNG/PDF export (`jspdf`).

## Development & Web Deployment

```bash
npm install
npm run dev        # Runs Express + Vite dev server on http://0.0.0.0:3000
npm run build      # Builds production SPA into dist/
npm start          # Serves production bundle via server.ts on port 3000
```

Configure `GEMINI_API_KEY` in your server environment (`.env`, see `.env.example`) for live Gemini synthesis, or toggle **Local Deterministic** mode in **Setup & Security** to run completely offline.

## Windows Desktop App (`.exe` Installer & Portable)

See [`ELECTRON_WINDOWS_BUILD.md`](./ELECTRON_WINDOWS_BUILD.md) or double-click **`build-windows-exe.bat`** on Windows to package ZaQDesk as a rounded frameless `.exe` desktop app with Windows startup support. Built installers are saved into the `release/` folder.
