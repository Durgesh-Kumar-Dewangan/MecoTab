# MecoTab — Standalone Chrome Extension (Manifest V3 • v1.8.0)

Load this folder directly into Google Chrome, Edge, or Brave to use MecoTab as a **pinned workspace tab** and **Side Panel** alongside any website.

## Install in Chrome

1. Open **`chrome://extensions`**.
2. Turn ON **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this **`chrome-extension/`** folder.
4. Pin **MecoTab** to your browser toolbar for one-click access to the **Side Panel**, popup launcher, and **Fill Active Website**.

## Highlights (v1.8.0)

- **Side Panel Autofill on Any Website:** Keep the Side Panel open on any site (including embedded iframes) and click **Fill Active Website**.
- **Persona-Aware Form Modes:** Toggle **Developer**, **Student**, **Professional Job**, or **All Fields** to prioritize the right fields, links, and bio.
- **Optional AI Smart-Fill Fallback:** When connected to the `server.ts` backend with an AI key configured in `.env`, remaining custom form fields are mapped securely via `/api/ai/autofill-map`.
- **Full Local-First Workspace:** Multi-tab browser, Command Palette (`Ctrl/Cmd+K`), Analytics & Activity graphs, Job Scout, PDF Study Studio, and local backups.

## Rebuild After Source Changes

From the repository root:

```bash
npm run build:chrome-ext
```

Then click the **Reload** icon on **MecoTab** inside `chrome://extensions`.

## License

Copyright © 2026 **ArizVed** (`github.durgesh@gmail.com`). All rights reserved. Proprietary — see root `LICENSE` for full terms.
