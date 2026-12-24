# MecoTab — Standalone Chrome Extension (Manifest V3)

Load this entire folder directly into Google Chrome, Edge, or Brave — **no terminal, no Node.js, and no proxy server required**.

## Install in Chrome (30 Seconds)

1. Open Chrome and go to **`chrome://extensions`**.
2. Turn ON **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this **`chrome-extension`** folder.
4. **MecoTab automatically opens as a pinned full-view tab** (and reopens pinned on every Chrome startup). Pin the **MecoTab** icon in your toolbar for instant Side Panel, Quick Copy, and 1-Click Autofill access!

## Browser & Workspace Features Included

- **Live Built-In Multi-Tab Browser (No Proxy Server Needed!)** — Uses Chrome MV3 `declarativeNetRequest` (`rules.json`) so real websites (LinkedIn, Wellfound, GitHub, Google, Internshala, Unstop, Greenhouse, Lever, etc.) open directly inside MecoTab's multi-tab browser with Back, Forward, Reload, Zoom, Desktop/Mobile viewport, Reader Mode, Bookmarks, History, JD Capture, **1-Click Open in Real Chrome Tab**, and live tab thumbnails.
- **Real In-Frame & Active-Tab Autofill** — `content.js` runs with `all_frames: true` so 1-Click Autofill and signup credential capture work both inside MecoTab's embedded browser AND on any normal Chrome tab (popup + right-click menu).
- **Pinned Full-View Tab + Chrome Side Panel** — runs the complete workspace side-by-side with any website or pinned as your permanent browser home tab.
- **All Local-First Tools** — Workspace, Jobs, Smart Paste-Parser (`"Clean & Fill"`), Developer, Social, Gmail, Study PDF, Profile, Power Suite, Kanban, Clipboard Shelf, Command Palette (`Ctrl/Cmd+K`), Quick Capture, Zen Mode, PDF Toolkit, Image Compressor, Markdown Wiki, Whiteboard, Voice Memos, Encrypted Vault, CSV/ICS exports, Analytics, Flashcards, and DSA Tracker.

> **Note:** Only backend-key AI routes (`/api/ai/*`, live Google Search job grounding, and local `node`/`python3` execution in Dev Runner) require the optional `server.ts` backend. All browser, autofill, and local-first features run natively inside Chrome!

## Rebuild After Editing Source Code

From the project root:
```bash
npm run build:chrome-ext
```
Then click the **reload** icon on **MecoTab** inside `chrome://extensions`.
