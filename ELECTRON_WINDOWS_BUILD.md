# Building **ZaQDesk** as a Native Windows `.exe` App

ZaQDesk includes a complete **Electron desktop wrapper** that embeds the full Express backend (`server.ts`) inside a **frameless rounded (squircle) window** with:
- Rounded outer screen edges (`22px` squircle frame; automatically flattens when maximized)
- Minimal draggable title bar with **Launch on Windows Startup** toggle, Minimize, Maximize/Restore, and Close buttons
- **System Tray** icon (closing hides to tray; double-click to reopen)
- **Full features** inside the `.exe`: isolated proxy browser (`/api/proxy`), AI routes (`/api/ai/*`), Dev Folder runner, PDF Studio, QR scanner, and all local-first tools
- Single-instance lock (launching again brings the running window forward)

---

## Option A: Build `.exe` Directly on Your Windows PC (1 Click)

1. Make sure **Node.js LTS (20.6+)** is installed from https://nodejs.org (no `winget` needed).
2. Extract/clone this repo to a folder (e.g. `C:\ZaQDesk`).
3. Double-click **`build-windows-exe.bat`**.
4. When finished, your real Windows packages are saved right inside **`release\`**:
   - **`ZaQDesk-1.0.0-x64-nsis.exe`** — full Windows installer (Desktop & Start Menu shortcuts)
   - **`ZaQDesk-Portable-1.0.0.exe`** — single portable file you can run anywhere

*(To keep your `.exe` in the repo on GitHub, commit or upload the files in `release\` to **GitHub Releases** — GitHub blocks normal git pushes over 100 MB per file.)*

---

## Option B: Build `.exe` Automatically in the Cloud (GitHub Actions)

If you don't want to build locally:
1. Push this repo to GitHub.
2. Open the **Actions** tab → **Build ZaQDesk Windows EXE** → **Run workflow**.
3. Download **`ZaQDesk-Windows-EXE`** (contains the `.exe` installer and portable `.exe`).

---

## Optional AI Keys (`.env`) Inside the `.exe`

Place a `.env` file (see `.env.example`) containing `GEMINI_API_KEY=...` in:
```text
%APPDATA%\ZaQDesk\.env
```
ZaQDesk automatically loads it on launch.

---

## Enabling Windows Startup

Once running, either:
- Click the **power / rocket startup icon** in ZaQDesk's top-right window bar, **or**
- Right-click the **ZaQDesk tray icon** near the Windows clock → check **Launch on Windows Startup**.
