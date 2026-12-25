# NexusDesk (MecoTab)

**By ArizVed** — A local-first multi-pane workspace, smart autofill engine, job & developer tracker, analytics dashboard, PDF study studio, and Manifest V3 Chrome extension with Side Panel support.

> **Privacy & Ownership:** All user data stays locally on your device (`localStorage` and `IndexedDB`) with zero mandatory cloud database. This project is **proprietary and exclusively maintained by ArizVed** — see the [License](#-license) section at the bottom.

---

## Features

### Multi-Pane Workspace & Browser Hub
- **Multi-Tab Embedded Workspace:** Open job portals, coding platforms, docs, and web apps side-by-side inside a single interface.
- **Custom Auto-Grid Layouts:** Switch cleanly between 1, 2, 4, or custom pane grids that auto-balance to fit your screen size.
- **Per-Pane Resize & Hide Toggle:** Hide or resize individual mini-screens without disrupting the rest of your workspace grid.
- **Command Palette Search (`Ctrl/Cmd + K`):** Redesigned Spotlight-style search with instant category filters (`All`, `Actions`, `Navigate`, `Profile`, `Jobs`, `Dev & Docs`), grouped sections, keyboard navigation, and quick autofill mode switching.
- **Appearance & Wallpapers:** Quick Light/Dark mode toggle directly in the top bar, plus System/Light/Dark preferences and custom background wallpapers (ambient presets, image upload, or URL with blur, dim, and fit controls).

### Smart Autofill & Chrome Side Panel (v1.8.0)
- **Persona-Aware Form Modes:** Toggle between **Developer**, **Student**, **Professional Job**, and **All Fields** to automatically prioritize the right links, bio, education, and custom columns for every form.
- **Keyword-Intelligent Field Recognition:** Distinguishes `Name` vs. `First / Middle / Last Name`, `Father / Mother Name`, contact info, academic fields, URLs, and custom column-titled entries saved in your vault.
- **Works on Any Website via Chrome Side Panel:** Keep the **MecoTab Side Panel** open alongside any website (including iframes like Google Forms, Greenhouse, Lever, and Workday) and click **Fill Active Website** for instant all-frames autofill.
- **AI Smart-Fill Fallback (Optional):** When connected to the optional backend server with an AI secret configured, any remaining unusual form fields are inspected and mapped automatically via `/api/ai/autofill-map` without ever exposing API keys in the browser.
- **ArizVed Assistant Widget:** Bottom-corner chat & manual form assistant to inspect the active tab, save new facts via natural chat, fill websites directly, and trigger auto-login using your saved accounts.

### Jobs, Developer Hub, Social & Gmail
- **Job Scout & Pipeline:** Track applied roles, archive job descriptions, view ATS skill-gap heatmaps, compare offers, manage recruiter outreach, and export reports.
- **Developer & DSA Tracker:** Monitor coding platforms, DSA progress, and proof snippets; run quick micro-tools and scratchpads.
- **Social Publisher & Gmail Alerts:** Draft and schedule posts with pre-flight checks and correlate Gmail signals locally.

### Analytics & Activity History
- **Interactive Analytical Charts:** Line and Bar views across `24H`, `7D`, `14D`, and `30D` windows with hover tooltips, match score curve, donut breakdown, and radial progress gauges.
- **Complete Activity History:** Review every logged action across categories and export clean reports (`PDF` / `JSON` / `CSV`).

### Study PDF Studio & Local Backups
- **PDF Reader & Ink Canvas:** High-DPI rendering (`pdfjs-dist`), scan lighting controls, annotation tools, flashcards, Pomodoro focus timer, and PDF export (`jspdf`).
- **Zero-Database Portability:** Export/import full backups via `JSON` or `PDF`, save encrypted local snapshots, sync to a local OS folder, and restore instantly.
- **LaTeX Resume Builder:** Generate ATS-friendly PDF resumes straight from your saved profile.

---

## Download & Installation

### Prerequisites
- **Node.js** `v18+` (recommended `v20+`) and **npm** (or **Bun**)
- **Google Chrome**, **Edge**, or **Brave** (for the MecoTab Extension & Side Panel)

### 1. Download the Project
If you have private repository access:
```bash
git clone <your-private-repo-url>
cd <repo-folder>
```
Or extract the downloaded project archive into a folder on your computer.

### 2. Install Dependencies
```bash
npm install
```

### 3. Optional: Configure Server-Side AI Keys
The workspace runs **100% locally in Offline / Deterministic mode** without any API key. To enable live AI Smart-Fill mapping (`/api/ai/autofill-map`), answer synthesis, or job analysis:

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Add one or more provider keys inside `.env` (kept strictly server-side, never shipped to the browser):
   ```env
   GEMINI_API_KEY=your_gemini_key_here
   GROQ_API_KEY=
   OPENAI_API_KEY=
   CUSTOM_AI_API_KEY=
   CUSTOM_AI_BASE_URL=
   ```
   *(You can also run a local Ollama / OpenAI-compatible server using `CUSTOM_AI_BASE_URL`.)*

### 4. Run the Web App (Dev Mode)
```bash
npm run dev
```
Open **`http://localhost:3000`** in your browser.

### 5. Build & Run for Production
```bash
npm run build
npm start
```
The production server serves the compiled web app and optional `/api/*` backend routes on port **`3000`**.

---

## Chrome Extension & Side Panel Setup (v1.8.0)

You can use the **pre-built extension archive** (`mecotab-chrome-extension.zip`) or build it fresh from source:

### Build Fresh from Source
```bash
npm run build:chrome-ext
```
This compiles the standalone app into `chrome-extension/app/`.

### Load into Chrome / Edge / Brave
1. Open **`chrome://extensions`** (or `edge://extensions` / `brave://extensions`).
2. Toggle **Developer mode** ON (top-right corner).
3. Click **Load unpacked**.
4. Select the **`chrome-extension/`** folder (or extract `mecotab-chrome-extension.zip` and select the extracted folder).
5. Pin the **MecoTab** icon to your browser toolbar for one-click access to:
   - **Side Panel** (works side-by-side with any website)
   - **Pinned Full-View Workspace Tab**
   - **Quick Autofill & Right-Click Context Menu**

> **After updating code:** Run `npm run build:chrome-ext`, then click the **Reload** icon on **MecoTab** inside `chrome://extensions`.

---

## How to Use (Step-by-Step)

1. **Set Up Your Profile & Vault:**
   - Open the **Autofill / Profile** tab and fill in your core info (Full Name, Email, Phone, Location, GitHub, LinkedIn, Portfolio, Education, Skills, Experience).
   - Add **Custom Column Fields** for anything extra (e.g., Father's Name, Mother's Name, DOB, Roll No, CGPA, Notice Period, Expected CTC).
   - Optionally import an existing resume PDF or JSON backup to populate fields automatically.

2. **Choose Your Autofill Mode:**
   - Use the **Developer | Student | Professional Job | All Fields** toggle inside the Autofill tab, Autofill modal, Command Palette (`Ctrl/Cmd + K`), or Assistant widget.
   - Switching modes automatically prioritizes the most relevant bio, website link, and custom fields for that type of form.

3. **Autofill Any Website (with Side Panel Open):**
   - Navigate to any website or application form in Chrome (e.g., Google Forms, Greenhouse, Lever, Workday, LinkedIn).
   - Open the **MecoTab Side Panel** from the toolbar icon or right-click menu.
   - Click **Fill Active Website** (inside the Autofill tab, modal, or Assistant chat).
   - MecoTab fills every matching field across the main page **and** embedded iframes. If your local/hosted backend is connected with an AI key, remaining unmapped fields are smart-mapped automatically.

4. **Customize Your Workspace & Theme:**
   - Click the **Sun / Moon** icon in the top bar for instant Light/Dark switching.
   - Open **Settings** (click outside or press `Esc` to close) to set a **Background Wallpaper**, configure **AI Provider & Model**, manage **Local Sync / Backups**, or customize **Keyboard Shortcuts**.
   - Use the **Grid** icon on the workspace bar to switch between 1, 2, 4, or custom pane layouts.

5. **Track Progress & Analytics:**
   - Open **Analytics** to inspect Line/Bar trend charts across `24H / 7D / 14D / 30D`, review your complete **Activity History**, and export clean PDF/CSV summaries.

6. **Back Up Your Data Safely:**
   - Go to **Settings → Backup & Mail** to export a full `.json` snapshot or connect a local folder for automatic backups.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Express backend + Vite dev server on port `3000` |
| `npm run build` | Builds production web SPA into `dist/` |
| `npm start` | Runs production server (`node server.ts`) on port `3000` |
| `npm run build:chrome-ext` | Builds standalone MV3 extension app into `chrome-extension/app/` |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |

---

## Repository Structure

```text
.
├── chrome-extension/        # Manifest V3 Chrome Extension & Side Panel (v1.8.0)
│   ├── app/                 # Compiled extension SPA (generated by build:chrome-ext)
│   ├── background.js        # Service worker (tab targeting, all-frames autofill, side panel)
│   ├── content.js           # All-frames smart autofill & field inspection engine
│   ├── manifest.json        # Extension manifest (MV3)
│   ├── popup.html / .js     # Toolbar quick launcher
│   ├── rules.json           # DeclarativeNetRequest rules for embedded panes
│   └── runner.html          # Sandboxed helper page
├── public/                  # Static icons, brand logo, robots.txt & sitemap.xml
├── src/
│   ├── components/          # Workspace, Autofill, Analytics, Agent, Jobs, PDF, Settings UI
│   ├── context/             # Global state & local persistence (NexusContext)
│   ├── data/                # Seed workspace defaults
│   ├── types/               # TypeScript data models
│   └── utils/               # Autofill personas, Chrome sync, PDF/ZIP/SEO/Theme utilities
├── server.ts                # Express server & secure server-side /api/ai/* proxies
├── vite.config.ts           # Web & PWA Vite configuration
├── vite.extension.config.ts # Chrome extension Vite configuration
├── .env.example             # Template for optional server-side AI keys
├── LICENSE                  # Proprietary — All Rights Reserved license
└── README.md                # Project documentation
```

---

## License

**Proprietary Software — All Rights Reserved**

Copyright © 2026 **ArizVed** (Durgesh Kumar Dewangan) — `github.durgesh@gmail.com`

This project, including all source code, designs, workflows, assets, and documentation, is **exclusively owned and maintained by ArizVed**. No permission is granted to copy, modify, redistribute, publish, sublicense, reverse engineer, or create derivative works from this repository or its concepts without prior written permission from ArizVed.

See the full terms in the [`LICENSE`](./LICENSE) file.

> *Note: To keep your concept and source code strictly protected from copying, keep your Git repository **Private** (never public) and avoid distributing unminified source files.*
