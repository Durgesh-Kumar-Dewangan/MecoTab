const APP_URL = chrome.runtime.getURL("app/index.html");

function setupContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "zaqdesk-open-tab",
      title: "Open ZaQDesk Full Workspace",
      contexts: ["all"],
    });
    chrome.contextMenus.create({
      id: "zaqdesk-open-sidepanel",
      title: "Open ZaQDesk in Side Panel",
      contexts: ["all"],
    });
    chrome.contextMenus.create({
      id: "zaqdesk-autofill-page",
      title: "ZaQDesk: 1-Click Autofill This Page",
      contexts: ["page", "editable"],
    });
  });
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

async function triggerAutofillOnTab(tabId) {
  if (typeof tabId !== "number") return;
  try {
    await chrome.tabs.sendMessage(tabId, { type: "ZAQDESK_AUTOFILL_NOW" });
  } catch {
    // Inject content script lazily if page was open before extension reload
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ["content.js"],
      });
      await chrome.tabs.sendMessage(tabId, { type: "ZAQDESK_AUTOFILL_NOW" });
    } catch {
      // Restricted chrome:// or Web Store page
    }
  }
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "zaqdesk-open-tab") {
    await openOrFocusWorkspaceTab();
  } else if (info.menuItemId === "zaqdesk-open-sidepanel" && tab?.windowId !== undefined) {
    if (chrome.sidePanel?.open) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } else {
      await openOrFocusWorkspaceTab();
    }
  } else if (info.menuItemId === "zaqdesk-autofill-page" && tab?.id !== undefined) {
    await triggerAutofillOnTab(tab.id);
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg.type !== "string") return false;
  if (msg.type === "ZAQDESK_OPEN_FULL_TAB") {
    openOrFocusWorkspaceTab().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.type === "ZAQDESK_AUTOFILL_ACTIVE") {
    chrome.tabs.query({ active: true, currentWindow: true }).then(async (tabs) => {
      if (tabs[0]?.id !== undefined) {
        await triggerAutofillOnTab(tabs[0].id);
      }
      sendResponse({ ok: true });
    });
    return true;
  }
  return false;
});
