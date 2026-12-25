const APP_URL = chrome.runtime.getURL("app/index.html");
const EXT_ORIGIN = chrome.runtime.getURL("");
const GLOBAL_UA_RULE_ID = 9001;
const DESKTOP_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MOBILE_USER_AGENT =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

function hostFromUrl(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

function ruleIdForHost(host) {
  let h = 0;
  for (let i = 0; i < host.length; i += 1) {
    h = (h * 31 + host.charCodeAt(i)) >>> 0;
  }
  return 9002 + (h % 800);
}

function isControllableWebUrl(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url) && !url.startsWith(EXT_ORIGIN);
}

function setupContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "mecotab-open-tab",
      title: "Open MecoTab Pinned Workspace",
      contexts: ["all"],
    });
    chrome.contextMenus.create({
      id: "mecotab-open-sidepanel",
      title: "Open MecoTab in Side Panel",
      contexts: ["all"],
    });
    chrome.contextMenus.create({
      id: "mecotab-open-window",
      title: "Open MecoTab Standalone App Window",
      contexts: ["all"],
    });
    chrome.contextMenus.create({
      id: "mecotab-autofill-page",
      title: "MecoTab: Smart Keyword Autofill This Page",
      contexts: ["page", "editable"],
    });
    chrome.contextMenus.create({
      id: "mecotab-autologin-page",
      title: "MecoTab: Fill Saved Site Login",
      contexts: ["page", "editable"],
    });
  });
}

async function applySubframeUserAgent(mode, rawUrl) {
  if (!chrome.declarativeNetRequest?.updateSessionRules) return false;
  try {
    const host = rawUrl ? hostFromUrl(rawUrl) : "";
    const ruleId = host ? ruleIdForHost(host) : GLOBAL_UA_RULE_ID;
    const condition = host
      ? { requestDomains: [host], resourceTypes: ["sub_frame"] }
      : { urlFilter: "|http*", resourceTypes: ["sub_frame"] };

    await chrome.declarativeNetRequest.updateSessionRules({
      removeRuleIds: [ruleId],
      addRules:
        mode === "desktop" || mode === "mobile"
          ? [
              {
                id: ruleId,
                priority: host ? 5 : 2,
                action: {
                  type: "modifyHeaders",
                  requestHeaders: [
                    {
                      header: "user-agent",
                      operation: "set",
                      value: mode === "desktop" ? DESKTOP_USER_AGENT : MOBILE_USER_AGENT,
                    },
                  ],
                },
                condition,
              },
            ]
          : [],
    });
    return true;
  } catch {
    return false;
  }
}

chrome.runtime.onInstalled.addListener(() => {
  setupContextMenus();
  void openOrFocusWorkspaceTab({ pinned: true, active: true });
});

chrome.runtime.onStartup.addListener(() => {
  setupContextMenus();
  void openOrFocusWorkspaceTab({ pinned: true, active: false });
});

async function openOrFocusWorkspaceTab(options = { pinned: true, active: true }) {
  const shouldPin = options.pinned !== false;
  const shouldActivate = options.active !== false;
  const tabs = await chrome.tabs.query({ url: APP_URL });
  if (tabs.length > 0 && tabs[0].id !== undefined) {
    await chrome.tabs.update(tabs[0].id, {
      pinned: shouldPin || Boolean(tabs[0].pinned),
      ...(shouldActivate ? { active: true } : {}),
    });
    if (shouldActivate && tabs[0].windowId !== undefined) {
      await chrome.windows.update(tabs[0].windowId, { focused: true });
    }
    return;
  }
  await chrome.tabs.create({ url: APP_URL, pinned: shouldPin, active: shouldActivate });
}

async function openStandaloneAppWindow() {
  if (!chrome.windows?.create) {
    await openOrFocusWorkspaceTab({ pinned: true, active: true });
    return;
  }
  await chrome.windows.create({
    url: APP_URL,
    type: "popup",
    width: 1280,
    height: 820,
    focused: true,
  });
}

async function findTargetWebTab() {
  // 1. Prefer active controllable http(s) tab in the last focused normal browser window (works cleanly with Side Panel!)
  try {
    const activeFocused = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true,
      windowType: "normal",
    });
    if (activeFocused[0] && isControllableWebUrl(activeFocused[0].url)) {
      return activeFocused[0];
    }
  } catch {
    // Fallback below
  }

  // 2. Check active tab in current window
  try {
    const activeCurrent = await chrome.tabs.query({ active: true, currentWindow: true });
    if (activeCurrent[0] && isControllableWebUrl(activeCurrent[0].url)) {
      return activeCurrent[0];
    }
  } catch {
    // Fallback below
  }

  // 3. Most recently active controllable tab across normal windows
  const allNormal = await chrome.tabs.query({ windowType: "normal" });
  const activeNormal = allNormal
    .filter((t) => t.active && typeof t.id === "number" && isControllableWebUrl(t.url))
    .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  if (activeNormal.length > 0) return activeNormal[0];

  // 4. Most recently accessed controllable http(s) tab anywhere
  const allTabs = await chrome.tabs.query({});
  const webAll = allTabs
    .filter((t) => typeof t.id === "number" && isControllableWebUrl(t.url))
    .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  return webAll[0] || null;
}

async function ensureContentScriptAllFrames(tabId) {
  try {
    const check = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: () => Boolean(window.__mecotabRunAutofill),
    });
    const missingAny = !check || check.some((entry) => !entry.result);
    if (missingAny) {
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        files: ["content.js"],
      });
    }
    return true;
  } catch (err) {
    return String(err?.message || err || "Restricted page");
  }
}

async function triggerAutofillOnTab(tabId, options = {}) {
  if (typeof tabId !== "number") {
    return { ok: false, filledCount: 0, filledFields: [], error: "No tab selected." };
  }
  const injected = await ensureContentScriptAllFrames(tabId);
  if (injected !== true) {
    return { ok: false, filledCount: 0, filledFields: [], error: injected };
  }
  try {
    const execResults = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: async (opts) => {
        if (typeof window.__mecotabRunAutofill !== "function") return null;
        return await window.__mecotabRunAutofill(opts || {});
      },
      args: [options || {}],
    });
    let totalFilled = 0;
    const fieldsSet = new Set();
    let matchedLogin = "";
    let submitted = false;
    for (const item of execResults || []) {
      const r = item?.result;
      if (!r || typeof r !== "object") continue;
      totalFilled += Number(r.filledCount || 0);
      if (Array.isArray(r.filledFields)) {
        for (const name of r.filledFields) {
          if (name && fieldsSet.size < 25) fieldsSet.add(String(name));
        }
      }
      if (!matchedLogin && r.matchedLogin) matchedLogin = String(r.matchedLogin);
      if (r.submitted) submitted = true;
    }
    return {
      ok: true,
      filledCount: totalFilled,
      filledFields: Array.from(fieldsSet),
      matchedLogin,
      submitted,
    };
  } catch (err) {
    return {
      ok: false,
      filledCount: 0,
      filledFields: [],
      error: String(err?.message || err || "Autofill failed on this page."),
    };
  }
}

async function inspectUnfilledFieldsOnTab(tabId) {
  const injected = await ensureContentScriptAllFrames(tabId);
  if (injected !== true) return { ok: false, fields: [], error: injected };
  try {
    const execResults = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: () => (typeof window.__mecotabInspectFields === "function" ? window.__mecotabInspectFields() : []),
    });
    const merged = [];
    for (const item of execResults || []) {
      const list = Array.isArray(item?.result) ? item.result : [];
      for (const f of list) {
        if (f && f.id && merged.length < 35) {
          merged.push({ ...f, frameId: item.frameId });
        }
      }
    }
    return { ok: true, fields: merged };
  } catch (err) {
    return { ok: false, fields: [], error: String(err?.message || err) };
  }
}

async function applyFieldMapOnTab(tabId, mapping) {
  const injected = await ensureContentScriptAllFrames(tabId);
  if (injected !== true) return { ok: false, filledCount: 0, filledFields: [], error: injected };
  try {
    const execResults = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: (mapObj) =>
        typeof window.__mecotabApplyFieldMap === "function"
          ? window.__mecotabApplyFieldMap(mapObj)
          : { filledCount: 0, filledFields: [] },
      args: [mapping || {}],
    });
    let totalFilled = 0;
    const names = [];
    for (const item of execResults || []) {
      const r = item?.result;
      if (!r) continue;
      totalFilled += Number(r.filledCount || 0);
      if (Array.isArray(r.filledFields)) names.push(...r.filledFields);
    }
    return { ok: true, filledCount: totalFilled, filledFields: names.slice(0, 20) };
  } catch (err) {
    return { ok: false, filledCount: 0, filledFields: [], error: String(err?.message || err) };
  }
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "mecotab-open-tab") {
    await openOrFocusWorkspaceTab({ pinned: true, active: true });
  } else if (info.menuItemId === "mecotab-open-window") {
    await openStandaloneAppWindow();
  } else if (info.menuItemId === "mecotab-open-sidepanel" && tab?.windowId !== undefined) {
    if (chrome.sidePanel?.open) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } else {
      await openOrFocusWorkspaceTab({ pinned: true, active: true });
    }
  } else if (info.menuItemId === "mecotab-autofill-page" && tab?.id !== undefined) {
    await triggerAutofillOnTab(tab.id);
  } else if (info.menuItemId === "mecotab-autologin-page" && tab?.id !== undefined) {
    await triggerAutofillOnTab(tab.id, { autoLogin: true, includePassword: false, submitForm: false });
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg.type !== "string") return false;

  if (msg.type === "MECOTAB_OPEN_FULL_TAB" || msg.type === "ZAQDESK_OPEN_FULL_TAB") {
    openOrFocusWorkspaceTab({ pinned: true, active: true }).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === "MECOTAB_OPEN_POPUP_WINDOW") {
    openStandaloneAppWindow().then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === "MECOTAB_SET_DESKTOP_MODE") {
    const mode =
      msg.mode === "mobile"
        ? "mobile"
        : msg.enabled
        ? "desktop"
        : msg.mode === "desktop"
        ? "desktop"
        : "default";
    applySubframeUserAgent(mode, typeof msg.url === "string" ? msg.url : "").then((ok) =>
      sendResponse({ ok, mode })
    );
    return true;
  }

  if (msg.type === "MECOTAB_OPEN_INCOGNITO_TAB" && typeof msg.url === "string" && /^https?:\/\//i.test(msg.url)) {
    chrome.windows
      .create({ url: msg.url, incognito: true, focused: true })
      .then(() => sendResponse({ ok: true }))
      .catch(() => {
        chrome.tabs.create({ url: msg.url, active: true }).then(() => sendResponse({ ok: false, fallback: true }));
      });
    return true;
  }

  if (msg.type === "MECOTAB_AUTOFILL_ACTIVE" || msg.type === "ZAQDESK_AUTOFILL_ACTIVE") {
    findTargetWebTab().then(async (target) => {
      if (!target?.id) {
        sendResponse({ ok: false, filledCount: 0, error: "No open website tab found." });
        return;
      }
      const res = await triggerAutofillOnTab(target.id);
      sendResponse({ ...res, tabUrl: target.url || "", tabTitle: target.title || "" });
    });
    return true;
  }

  if (msg.type === "MECOTAB_AGENT_GET_ACTIVE_TAB") {
    findTargetWebTab().then((target) => {
      if (!target) {
        sendResponse({ ok: false, tabId: null, url: "", title: "" });
        return;
      }
      sendResponse({
        ok: true,
        tabId: target.id ?? null,
        url: target.url || "",
        title: target.title || "",
      });
    });
    return true;
  }

  if (msg.type === "MECOTAB_AGENT_FILL_TAB") {
    findTargetWebTab().then(async (target) => {
      if (!target?.id) {
        sendResponse({
          ok: false,
          tabId: null,
          tabUrl: "",
          tabTitle: "",
          filledCount: 0,
          filledFields: [],
          error: "No open website tab found. Open a website in Chrome or inside MecoTab first.",
        });
        return;
      }
      const res = await triggerAutofillOnTab(target.id, {
        overrideFields: msg.overrideFields && typeof msg.overrideFields === "object" ? msg.overrideFields : undefined,
        customColumns: Array.isArray(msg.customColumns) ? msg.customColumns : undefined,
        answerVault: Array.isArray(msg.answerVault) ? msg.answerVault : undefined,
        autofillPersona: typeof msg.autofillPersona === "string" ? msg.autofillPersona : undefined,
        autoLogin: Boolean(msg.autoLogin),
        includePassword: Boolean(msg.includePassword),
        submitForm: Boolean(msg.submitForm),
        loginCredentials:
          msg.loginCredentials && typeof msg.loginCredentials === "object" ? msg.loginCredentials : undefined,
      });
      sendResponse({
        ...res,
        tabId: target.id,
        tabUrl: target.url || "",
        tabTitle: target.title || "",
      });
    });
    return true;
  }

  if (msg.type === "MECOTAB_AGENT_INSPECT_FIELDS") {
    findTargetWebTab().then(async (target) => {
      if (!target?.id) {
        sendResponse({ ok: false, tabId: null, tabUrl: "", tabTitle: "", fields: [], error: "No open website tab found." });
        return;
      }
      const res = await inspectUnfilledFieldsOnTab(target.id);
      sendResponse({
        ...res,
        tabId: target.id,
        tabUrl: target.url || "",
        tabTitle: target.title || "",
      });
    });
    return true;
  }

  if (msg.type === "MECOTAB_AGENT_APPLY_FIELD_MAP") {
    findTargetWebTab().then(async (target) => {
      if (!target?.id) {
        sendResponse({ ok: false, filledCount: 0, filledFields: [], error: "No open website tab found." });
        return;
      }
      const mapping = msg.mapping && typeof msg.mapping === "object" ? msg.mapping : {};
      const res = await applyFieldMapOnTab(target.id, mapping);
      sendResponse({
        ...res,
        tabId: target.id,
        tabUrl: target.url || "",
        tabTitle: target.title || "",
      });
    });
    return true;
  }

  if (msg.type === "MECOTAB_OPEN_REAL_TAB" && typeof msg.url === "string" && /^https?:\/\//i.test(msg.url)) {
    chrome.tabs.create({ url: msg.url, active: true }).then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});
