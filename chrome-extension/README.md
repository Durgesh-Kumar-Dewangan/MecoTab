# ZaQDesk — Standalone Chrome Extension (Manifest V3)

Load this entire folder directly into Google Chrome, Edge, or Brave — **no terminal, no Node.js, and no server required** for all local-first features.

## Install in Chrome (30 Seconds)

1. Open Chrome and go to **`chrome://extensions`**.
2. Turn ON **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this **`chrome-extension`** folder.
4. **ZaQDesk automatically opens as a pinned full-view tab** (and reopens pinned every time Chrome starts). You can also pin the **ZaQDesk** icon in your toolbar for Side Panel, Quick Copy, and 1-Click Autofill access!

## What You Get Inside This Extension

- **Open Full ZaQDesk Workspace** — runs the complete ZaQDesk app in its own tab (Workspace, Jobs, Smart Paste-Parser `"Clean & Fill"`, Developer, Social, Gmail, Study PDF, Profile, Power Suite, Kanban, Clipboard Shelf, Command Palette `Ctrl/Cmd+K`, Quick Capture, Zen Mode, PDF Toolkit, Image Compressor, Whiteboard, Voice Memos, Encrypted Vault, CSV/ICS exports, etc.).
- **Open in Chrome Side Panel** — dock the entire ZaQDesk workspace right beside any job portal or website.
- **1-Click Autofill Active Tab** — fill LinkedIn, Greenhouse, Lever, Workday, Wellfound, and any web form straight from your synced ZaQDesk Candidate Profile & Custom Columns (also available via right-click menu).
- **Quick Copy Profile Chips** — copy Name, Email, Phone, LinkedIn, GitHub, Portfolio, and custom columns straight from the toolbar popup.
- **100% Local Persistence** — all workspace data stays inside Chrome's `localStorage`, `IndexedDB`, and `chrome.storage.local` with unlimited storage enabled.

> **Note:** Features that call server-side backend routes (`/api/proxy`, `/api/ai/*` server keys, live Google Search job grounding, and Python/Node execution in the Dev Runner) require running the local `server.ts` backend. Every local-first feature works 100% offline inside the extension!

## Rebuild After Editing Source Code

From the project root:
```bash
npm run build:chrome-ext
```
Then click the **reload** icon on ZaQDesk inside `chrome://extensions`.
