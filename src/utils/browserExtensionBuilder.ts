import {
  AnswerVaultEntity,
  CandidateProfileEntity,
  CustomAutofillColumn,
  PlatformEntity,
  PlatformSignupRecord,
  ProofSnippetEntity,
} from "../types/nexus";
import { buildZipBlob } from "./zipExporter";

export type ExtensionBrowserTarget = "CHROME_EDGE" | "FIREFOX" | "SAFARI";

export interface ExtensionSyncBundle {
  version: 1;
  exportedAt: string;
  appUrl: string;
  profile: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    headline: string;
    summary: string;
    skillsCsv: string;
    experienceSummary: string;
    educationSummary: string;
    githubHandle: string;
    linkedinUrl: string;
    portfolioUrl: string;
  };
  customColumns: CustomAutofillColumn[];
  platformSignups: PlatformSignupRecord[];
  platforms: Array<{ name: string; url: string; category: string }>;
  answers: Array<{ question: string; answer: string }>;
  proofs: Array<{ title: string; metric: string; url: string }>;
}

export function buildExtensionSyncBundle(params: {
  profile: CandidateProfileEntity;
  customColumns: CustomAutofillColumn[];
  platformSignups: PlatformSignupRecord[];
  platforms: PlatformEntity[];
  answerVault: AnswerVaultEntity[];
  proofSnippets: ProofSnippetEntity[];
  appUrl: string;
}): ExtensionSyncBundle {
  const { profile, customColumns, platformSignups, platforms, answerVault, proofSnippets, appUrl } =
    params;
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    appUrl,
    profile: {
      fullName: profile.fullName,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      headline: profile.headline,
      summary: profile.aiGeneratedSummary || profile.summary,
      skillsCsv: profile.skillsCsv,
      experienceSummary: profile.experienceSummary,
      educationSummary: profile.educationSummary,
      githubHandle: profile.githubHandle,
      linkedinUrl: profile.linkedinUrl,
      portfolioUrl: profile.portfolioUrl,
    },
    customColumns,
    platformSignups,
    platforms: platforms
      .filter((p) => p.isEnabled)
      .slice(0, 12)
      .map((p) => ({ name: p.name, url: p.url, category: p.category })),
    answers: answerVault.slice(0, 10).map((a) => ({
      question: a.questionPattern,
      answer: a.approvedAnswer,
    })),
    proofs: proofSnippets.slice(0, 8).map((p) => ({
      title: p.title,
      metric: p.metricHighlight,
      url: p.url,
    })),
  };
}

function buildExtensionManifest(target: ExtensionBrowserTarget): string {
  const base: Record<string, unknown> = {
    manifest_version: 3,
    name: "NexusDesk Floating Autofill & Jumper",
    version: "1.0.0",
    description:
      "Floating draggable autofill companion, per-data tap-to-copy vault, and 1-click website jumper synced from NexusDesk.",
    permissions: ["activeTab", "storage", "scripting", "tabs"],
    host_permissions: ["<all_urls>"],
    action: {
      default_title: "NexusDesk Floating Companion",
      default_popup: "popup.html",
    },
    content_scripts: [
      {
        matches: ["<all_urls>"],
        js: ["content.js"],
        run_at: "document_idle",
      },
    ],
    web_accessible_resources: [
      {
        resources: ["nexus-data.json"],
        matches: ["<all_urls>"],
      },
    ],
  };

  if (target === "FIREFOX") {
    base.background = { scripts: ["background.js"] };
    base.browser_specific_settings = {
      gecko: {
        id: "nexusdesk-companion@local.extension",
        strict_min_version: "109.0",
      },
    };
  } else {
    base.background = { service_worker: "background.js" };
  }

  return JSON.stringify(base, null, 2);
}

function buildContentScriptJs(initialBundle: ExtensionSyncBundle): string {
  return `/* NexusDesk Floating Extension Companion (Shadow DOM + Drag/Hold + Minimize-to-Icon + Autofill) */
(function () {
  if (window.__NEXUS_EXT_MOUNTED__) return;
  window.__NEXUS_EXT_MOUNTED__ = true;

  const DEFAULT_DATA = ${JSON.stringify(initialBundle)};
  const STORAGE_DATA_KEY = "nexusdesk_ext_sync_bundle_v1";
  const STORAGE_POS_KEY = "nexusdesk_ext_pos_v1";
  const STORAGE_MIN_KEY = "nexusdesk_ext_min_v1";

  let data = DEFAULT_DATA;
  let minimized = true;
  let activeSection = "AUTOFILL";
  let pos = { x: Math.max(16, window.innerWidth - 76), y: Math.max(90, window.innerHeight - 160) };

  function loadPersistedState(cb) {
    try {
      const api = typeof chrome !== "undefined" && chrome.storage?.local ? chrome.storage.local : null;
      if (api) {
        api.get([STORAGE_DATA_KEY, STORAGE_POS_KEY, STORAGE_MIN_KEY], function (res) {
          if (res && res[STORAGE_DATA_KEY]) data = res[STORAGE_DATA_KEY];
          if (res && res[STORAGE_POS_KEY]) pos = res[STORAGE_POS_KEY];
          if (res && typeof res[STORAGE_MIN_KEY] === "boolean") minimized = res[STORAGE_MIN_KEY];
          cb();
        });
        return;
      }
    } catch {}
    try {
      const raw = localStorage.getItem(STORAGE_DATA_KEY);
      if (raw) data = JSON.parse(raw);
      const rawPos = localStorage.getItem(STORAGE_POS_KEY);
      if (rawPos) pos = JSON.parse(rawPos);
      const rawMin = localStorage.getItem(STORAGE_MIN_KEY);
      if (rawMin !== null) minimized = rawMin === "1";
    } catch {}
    cb();
  }

  function saveState() {
    try {
      const api = typeof chrome !== "undefined" && chrome.storage?.local ? chrome.storage.local : null;
      if (api) {
        api.set({
          [STORAGE_DATA_KEY]: data,
          [STORAGE_POS_KEY]: pos,
          [STORAGE_MIN_KEY]: minimized,
        });
      }
    } catch {}
    try {
      localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(data));
      localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(pos));
      localStorage.setItem(STORAGE_MIN_KEY, minimized ? "1" : "0");
    } catch {}
  }

  function setNativeInputValue(el, value) {
    if (!el || value == null) return false;
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function smartAutofillPage() {
    const p = data.profile || {};
    const host = location.hostname.toLowerCase();
    const matchedSignup = (data.platformSignups || []).find((s) =>
      host.includes((s.accountLabel || "").toLowerCase()) ||
      (s.signupUrl || "").toLowerCase().includes(host)
    );
    const activeEmail = matchedSignup?.emailOrGmail || p.email || "";
    const activeHandle = matchedSignup?.usernameOrHandle || p.githubHandle || "";

    const inputs = Array.from(document.querySelectorAll("input, textarea"));
    let filled = 0;

    inputs.forEach((el) => {
      if (el.disabled || el.readOnly) return;
      const type = (el.type || "").toLowerCase();
      if (["hidden", "submit", "button", "checkbox", "radio", "file"].includes(type)) return;
      const sig = [
        el.name,
        el.id,
        el.placeholder,
        el.getAttribute("aria-label"),
        el.getAttribute("autocomplete"),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (/email|e-mail/.test(sig) || type === "email") {
        if (activeEmail && setNativeInputValue(el, activeEmail)) filled++;
      } else if (/phone|mobile|tel/.test(sig) || type === "tel") {
        if (p.phone && setNativeInputValue(el, p.phone)) filled++;
      } else if (/first.*name|given/.test(sig)) {
        const first = (p.fullName || "").split(/\\s+/)[0] || "";
        if (first && setNativeInputValue(el, first)) filled++;
      } else if (/last.*name|family|surname/.test(sig)) {
        const parts = (p.fullName || "").split(/\\s+/);
        const last = parts.slice(1).join(" ") || parts[0] || "";
        if (last && setNativeInputValue(el, last)) filled++;
      } else if (/name|full.?name/.test(sig)) {
        if (p.fullName && setNativeInputValue(el, p.fullName)) filled++;
      } else if (/linkedin/.test(sig)) {
        if (p.linkedinUrl && setNativeInputValue(el, p.linkedinUrl)) filled++;
      } else if (/github/.test(sig)) {
        if (p.githubHandle && setNativeInputValue(el, "https://github.com/" + p.githubHandle.replace(/^@/, ""))) filled++;
      } else if (/portfolio|website|blog|url/.test(sig)) {
        if (p.portfolioUrl && setNativeInputValue(el, p.portfolioUrl)) filled++;
      } else if (/location|city|country|address/.test(sig)) {
        if (p.location && setNativeInputValue(el, p.location)) filled++;
      } else if (/headline|title|role/.test(sig)) {
        if (p.headline && setNativeInputValue(el, p.headline)) filled++;
      } else if (/user|handle/.test(sig)) {
        if (activeHandle && setNativeInputValue(el, activeHandle)) filled++;
      } else if (/skill/.test(sig)) {
        if (p.skillsCsv && setNativeInputValue(el, p.skillsCsv)) filled++;
      } else if (/summary|about|cover|note|message|bio|why/.test(sig) || el.tagName === "TEXTAREA") {
        if (p.summary && setNativeInputValue(el, p.summary)) filled++;
      } else {
        const customMatch = (data.customColumns || []).find((col) => {
          const t = (col.columnTitle || "").toLowerCase();
          return t && sig.includes(t);
        });
        if (customMatch && customMatch.value && setNativeInputValue(el, customMatch.value)) filled++;
      }
    });

    return filled;
  }

  function buildMount() {
    const hostEl = document.createElement("div");
    hostEl.id = "nexusdesk-extension-root";
    hostEl.style.cssText = "position:fixed;z-index:2147483647;top:0;left:0;pointer-events:none;";
    document.documentElement.appendChild(hostEl);
    const shadow = hostEl.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = \`
      * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      .dock { position: fixed; pointer-events: auto; color: #F3F5F7; user-select: none; }
      .icon-btn {
        width: 48px; height: 48px; border-radius: 9999px;
        background: #0E1012; border: 2px solid #C6F432;
        box-shadow: 0 10px 28px rgba(0,0,0,0.45);
        display: flex; align-items: center; justify-content: center;
        cursor: grab; touch-action: none;
      }
      .icon-btn:active { cursor: grabbing; }
      .panel {
        width: 310px; max-width: 92vw; max-height: 78vh;
        background: #111315; border: 1px solid #2B313A; border-radius: 20px;
        box-shadow: 0 18px 46px rgba(0,0,0,0.55); overflow: hidden;
        display: flex; flex-direction: column;
      }
      .hdr {
        padding: 10px 12px; background: #16191D; border-bottom: 1px solid #2B313A;
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        cursor: grab; touch-action: none;
      }
      .hdr:active { cursor: grabbing; }
      .brand { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; }
      .dot { width: 10px; height: 10px; border-radius: 9999px; background: #C6F432; }
      .hbtns { display: flex; gap: 6px; }
      .hbtn {
        border: 1px solid #2B313A; background: #1D2126; color: #F3F5F7;
        border-radius: 9999px; padding: 3px 9px; font-size: 11px; cursor: pointer;
      }
      .tabs { display: flex; gap: 6px; padding: 8px 10px; background: #16191D; border-bottom: 1px solid #2B313A; }
      .tab {
        flex: 1; padding: 5px 8px; border-radius: 9999px; font-size: 11px; font-weight: 600;
        border: 1px solid #2B313A; background: #1D2126; color: #98A0AA; cursor: pointer;
      }
      .tab.active { background: #C6F432; color: #111315; border-color: #C6F432; }
      .body { padding: 10px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; max-height: 55vh; }
      .primary {
        width: 100%; padding: 9px 12px; border-radius: 9999px; border: 0;
        background: #C6F432; color: #111315; font-weight: 700; font-size: 12px; cursor: pointer;
      }
      .item {
        background: #1D2126; border: 1px solid #2B313A; border-radius: 12px;
        padding: 7px 9px; display: flex; align-items: center; justify-content: space-between; gap: 8px;
      }
      .lbl { font-size: 10px; color: #98A0AA; text-transform: uppercase; }
      .val { font-size: 11px; color: #F3F5F7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 185px; }
      .copy {
        background: #111315; border: 1px solid #2B313A; color: #C6F432;
        border-radius: 9999px; padding: 3px 9px; font-size: 10px; font-weight: 600; cursor: pointer; shrink: 0;
      }
      .grid { display: flex; flex-wrap: wrap; gap: 6px; }
      .chip {
        background: #1D2126; border: 1px solid #2B313A; color: #F3F5F7;
        border-radius: 9999px; padding: 5px 10px; font-size: 11px; cursor: pointer; text-decoration: none;
      }
      .chip:hover { border-color: #C6F432; color: #C6F432; }
      .status { font-size: 11px; color: #C6F432; min-height: 15px; }
      textarea {
        width: 100%; background: #0E1012; color: #F3F5F7; border: 1px solid #2B313A;
        border-radius: 10px; padding: 6px; font-size: 10px;
      }
    \`;
    shadow.appendChild(style);

    const wrap = document.createElement("div");
    wrap.className = "dock";
    shadow.appendChild(wrap);

    function clampPosition() {
      const maxX = Math.max(12, window.innerWidth - (minimized ? 58 : 322));
      const maxY = Math.max(12, window.innerHeight - (minimized ? 58 : 420));
      pos.x = Math.min(Math.max(8, pos.x), maxX);
      pos.y = Math.min(Math.max(8, pos.y), maxY);
      wrap.style.left = pos.x + "px";
      wrap.style.top = pos.y + "px";
    }

    function attachDrag(handleEl, onClickWithoutDrag) {
      let dragging = false, moved = false, startX = 0, startY = 0, origX = 0, origY = 0;
      handleEl.addEventListener("pointerdown", function (e) {
        if (e.target && e.target.closest && e.target.closest("button,a,input,textarea")) {
          if (!minimized) return;
        }
        dragging = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        origX = pos.x;
        origY = pos.y;
        handleEl.setPointerCapture(e.pointerId);
      });
      handleEl.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
        pos.x = origX + dx;
        pos.y = origY + dy;
        clampPosition();
      });
      handleEl.addEventListener("pointerup", function () {
        if (!dragging) return;
        dragging = false;
        saveState();
        if (!moved && onClickWithoutDrag) onClickWithoutDrag();
      });
    }

    function render(statusText) {
      wrap.innerHTML = "";
      clampPosition();

      if (minimized) {
        const iconBtn = document.createElement("div");
        iconBtn.className = "icon-btn";
        iconBtn.title = "Open NexusDesk Floating Autofill & Jumper";
        iconBtn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="5" r="2.2" fill="#F3F5F7"/><circle cx="6.5" cy="9" r="2.2" fill="#F3F5F7"/><circle cx="17.5" cy="9" r="2.2" fill="#F3F5F7"/><circle cx="12" cy="11" r="2.2" fill="#C6F432"/><circle cx="8.5" cy="14" r="2.2" fill="#F3F5F7"/><circle cx="15.5" cy="14" r="2.2" fill="#F3F5F7"/><circle cx="12" cy="19" r="2.2" fill="#F3F5F7"/></svg>';
        attachDrag(iconBtn, function () {
          minimized = false;
          saveState();
          render("");
        });
        wrap.appendChild(iconBtn);
        return;
      }

      const panel = document.createElement("div");
      panel.className = "panel";

      const hdr = document.createElement("div");
      hdr.className = "hdr";
      hdr.innerHTML = '<div class="brand"><span class="dot"></span><span>NexusDesk Extension</span></div><div class="hbtns"><button class="hbtn" id="nx-min">Hide Icon</button></div>';
      hdr.querySelector("#nx-min").addEventListener("click", function () {
        minimized = true;
        saveState();
        render("");
      });
      attachDrag(hdr);
      panel.appendChild(hdr);

      const tabs = document.createElement("div");
      tabs.className = "tabs";
      [
        { id: "AUTOFILL", label: "Autofill & Data" },
        { id: "JUMP", label: "Jump Sites" },
        { id: "SYNC", label: "Sync Data" },
      ].forEach(function (t) {
        const b = document.createElement("button");
        b.className = "tab" + (activeSection === t.id ? " active" : "");
        b.textContent = t.label;
        b.addEventListener("click", function () {
          activeSection = t.id;
          render("");
        });
        tabs.appendChild(b);
      });
      panel.appendChild(tabs);

      const body = document.createElement("div");
      body.className = "body";

      const status = document.createElement("div");
      status.className = "status";
      status.textContent = statusText || "";

      if (activeSection === "AUTOFILL") {
        const fillBtn = document.createElement("button");
        fillBtn.className = "primary";
        fillBtn.textContent = "1-Click Smart Autofill Page";
        fillBtn.addEventListener("click", function () {
          const count = smartAutofillPage();
          status.textContent = count ? "Filled " + count + " field(s) on this site!" : "No editable fields matched — use Copy buttons below.";
        });
        body.appendChild(fillBtn);
        body.appendChild(status);

        const p = data.profile || {};
        const rows = [
          { label: "Full Name", val: p.fullName },
          { label: "Email", val: p.email },
          { label: "Phone", val: p.phone },
          { label: "Location", val: p.location },
          { label: "Headline", val: p.headline },
          { label: "GitHub", val: p.githubHandle ? "https://github.com/" + p.githubHandle.replace(/^@/, "") : "" },
          { label: "LinkedIn", val: p.linkedinUrl },
          { label: "Portfolio", val: p.portfolioUrl },
          { label: "Skills", val: p.skillsCsv },
        ];
        (data.customColumns || []).forEach(function (c) {
          rows.push({ label: c.columnTitle, val: c.value });
        });
        (data.platformSignups || []).slice(0, 6).forEach(function (s) {
          rows.push({ label: s.accountLabel + " Account", val: s.emailOrGmail || s.usernameOrHandle });
        });

        rows.filter((r) => r.val).forEach(function (r) {
          const item = document.createElement("div");
          item.className = "item";
          item.innerHTML = '<div><div class="lbl"></div><div class="val"></div></div><button class="copy">Copy</button>';
          item.querySelector(".lbl").textContent = r.label;
          item.querySelector(".val").textContent = r.val;
          item.querySelector(".copy").addEventListener("click", function () {
            navigator.clipboard.writeText(r.val).then(function () {
              status.textContent = "Copied " + r.label;
            });
          });
          body.appendChild(item);
        });
      } else if (activeSection === "JUMP") {
        const grid = document.createElement("div");
        grid.className = "grid";
        if (data.appUrl) {
          const home = document.createElement("a");
          home.className = "chip";
          home.href = data.appUrl;
          home.target = "_blank";
          home.textContent = "Open NexusDesk";
          grid.appendChild(home);
        }
        (data.platforms || []).forEach(function (pl) {
          const a = document.createElement("a");
          a.className = "chip";
          a.href = pl.url;
          a.target = "_blank";
          a.textContent = pl.name;
          grid.appendChild(a);
        });
        body.appendChild(grid);
        body.appendChild(status);
      } else {
        const ta = document.createElement("textarea");
        ta.rows = 5;
        ta.placeholder = "Paste updated Extension JSON copied from NexusDesk Settings -> Browser Extension...";
        const saveBtn = document.createElement("button");
        saveBtn.className = "primary";
        saveBtn.textContent = "Apply Synced Profile & Vault";
        saveBtn.addEventListener("click", function () {
          try {
            const parsed = JSON.parse(ta.value);
            if (!parsed || !parsed.profile) throw new Error("Invalid bundle");
            data = parsed;
            saveState();
            render("Updated extension data from NexusDesk!");
          } catch {
            status.textContent = "Invalid NexusDesk JSON payload.";
          }
        });
        body.appendChild(ta);
        body.appendChild(saveBtn);
        body.appendChild(status);
      }

      panel.appendChild(body);
      wrap.appendChild(panel);
    }

    try {
      if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
        chrome.runtime.onMessage.addListener(function (msg) {
          if (msg && msg.type === "NEXUS_TOGGLE_DOCK") {
            minimized = !minimized;
            saveState();
            render("");
          } else if (msg && msg.type === "NEXUS_RUN_AUTOFILL") {
            const count = smartAutofillPage();
            minimized = false;
            saveState();
            render("Filled " + count + " field(s)!");
          } else if (msg && msg.type === "NEXUS_UPDATE_DATA" && msg.bundle) {
            data = msg.bundle;
            saveState();
            render("Synced new NexusDesk data!");
          }
        });
      }
    } catch {}

    window.addEventListener("resize", clampPosition);
    loadPersistedState(function () {
      render("");
    });
  }

  buildMount();
})();`;
}

export function buildBrowserExtensionZip(
  target: ExtensionBrowserTarget,
  syncBundle: ExtensionSyncBundle
): Blob {
  const popupHtml = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { width: 260px; margin: 0; padding: 12px; background: #111315; color: #F3F5F7; font-family: sans-serif; }
  h3 { margin: 0 0 6px; font-size: 14px; color: #C6F432; }
  p { margin: 0 0 10px; font-size: 11px; color: #98A0AA; }
  button { width: 100%; padding: 8px 10px; margin-bottom: 6px; border-radius: 999px; border: 0; font-weight: 700; cursor: pointer; }
  .lime { background: #C6F432; color: #111315; }
  .dark { background: #1D2126; color: #F3F5F7; border: 1px solid #2B313A; }
</style>
</head>
<body>
  <h3>NexusDesk Companion</h3>
  <p>Profile: ${syncBundle.profile.fullName} (${syncBundle.customColumns.length} custom columns)</p>
  <button class="lime" id="fill">Autofill Active Tab</button>
  <button class="dark" id="toggle">Toggle Floating Dock / Icon</button>
  <button class="dark" id="openApp">Open NexusDesk Workspace</button>
  <script src="popup.js"></script>
</body>
</html>`;

  const popupJs = `function sendToActive(msg) {
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (tabs[0]?.id) chrome.tabs.sendMessage(tabs[0].id, msg);
  });
}
document.getElementById("fill").addEventListener("click", function () { sendToActive({ type: "NEXUS_RUN_AUTOFILL" }); });
document.getElementById("toggle").addEventListener("click", function () { sendToActive({ type: "NEXUS_TOGGLE_DOCK" }); });
document.getElementById("openApp").addEventListener("click", function () {
  chrome.tabs.create({ url: ${JSON.stringify(syncBundle.appUrl)} });
});`;

  const backgroundJs = `chrome.runtime.onInstalled.addListener(function () {
  // Initialized NexusDesk Browser Extension
});`;

  const readmeTxt = `NexusDesk Multi-Browser Floating Companion (${target})
===================================================
Install in 3 steps (no cloud server required):
1. Unzip this folder onto your computer.
2. Open:
   - Chrome / Edge / Brave: chrome://extensions (enable Developer Mode -> Load Unpacked)
   - Firefox: about:debugging#/runtime/this-firefox (Load Temporary Add-on -> manifest.json)
   - Safari (macOS): run "xcrun safari-web-extension-converter <folder>"
3. Visit ANY job portal or website! You'll see the draggable NexusDesk circular logo icon.
   - Drag & hold anywhere on screen
   - Tap to expand the floating Autofill + Per-Data Copy + Site Jumper window
   - Tap "Hide Icon" anytime to collapse back into the floating logo button.
`;

  const enc = new TextEncoder();
  return buildZipBlob([
    { name: "manifest.json", data: enc.encode(buildExtensionManifest(target)) },
    { name: "content.js", data: enc.encode(buildContentScriptJs(syncBundle)) },
    { name: "popup.html", data: enc.encode(popupHtml) },
    { name: "popup.js", data: enc.encode(popupJs) },
    { name: "background.js", data: enc.encode(backgroundJs) },
    { name: "nexus-data.json", data: enc.encode(JSON.stringify(syncBundle, null, 2)) },
    { name: "README.txt", data: enc.encode(readmeTxt) },
  ]);
}

export function buildBookmarkletHref(syncBundle: ExtensionSyncBundle): string {
  const script = buildContentScriptJs(syncBundle)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ");
  return `javascript:${encodeURIComponent(script)}`;
}
