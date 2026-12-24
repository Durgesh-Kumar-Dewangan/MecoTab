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
  // 1. Prefer active non-extension http(s) tab in the current window
  const activeCurrent = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeCurrent[0] && isControllableWebUrl(activeCurrent[0].url)) {
    return activeCurrent[0];
  }
  // 2. Otherwise pick the most recently accessed non-extension http(s) tab in the current window
  const currentWinTabs = await chrome.tabs.query({ currentWindow: true });
  const webCurrent = currentWinTabs
    .filter((t) => typeof t.id === "number" && isControllableWebUrl(t.url))
    .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  if (webCurrent.length > 0) return webCurrent[0];

  // 3. Fallback across all windows
  const allTabs = await chrome.tabs.query({});
  const webAll = allTabs
    .filter((t) => typeof t.id === "number" && isControllableWebUrl(t.url))
    .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  return webAll[0] || null;
}

async function sendMessageWithInject(tabId, message) {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        files: ["content.js"],
      });
      return await chrome.tabs.sendMessage(tabId, message);
    } catch (err) {
      return { ok: false, filledCount: 0, filledFields: [], error: String(err?.message || err || "Restricted page") };
    }
  }
}

async function triggerAutofillOnTab(tabId, options = {}) {
  if (typeof tabId !== "number") {
    return { ok: false, filledCount: 0, filledFields: [], error: "No tab selected." };
  }
  const payload =
    options && Object.keys(options).length > 0
      ? { type: "MECOTAB_AGENT_AUTOFILL", ...options }
      : { type: "MECOTAB_AUTOFILL_NOW" };
  const res = await sendMessageWithInject(tabId, payload);
  return {
    ok: Boolean(res && res.error === undefined),
    filledCount: Number(res?.filledCount || 0),
    filledFields: Array.isArray(res?.filledFields) ? res.filledFields : [],
    matchedLogin: res?.matchedLogin || "",
    submitted: Boolean(res?.submitted),
    error: res?.error,
  };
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

  if (msg.type === "MECOTAB_OPEN_REAL_TAB" && typeof msg.url === "string" && /^https?:\/\//i.test(msg.url)) {
    chrome.tabs.create({ url: msg.url, active: true }).then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});
