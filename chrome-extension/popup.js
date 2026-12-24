const statusEl = document.getElementById("status");
const chipsEl = document.getElementById("copyChips");

function setStatus(msg) {
  if (statusEl) statusEl.textContent = msg;
  setTimeout(() => {
    if (statusEl && statusEl.textContent === msg) statusEl.textContent = "";
  }, 2200);
}

document.getElementById("openFull").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "ZAQDESK_OPEN_FULL_TAB" });
  window.close();
});

document.getElementById("openSide").addEventListener("click", async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (chrome.sidePanel?.open && tab?.windowId !== undefined) {
      await chrome.sidePanel.open({ windowId: tab.windowId });
      window.close();
      return;
    }
  } catch {
    // Fallback to full tab
  }
  chrome.runtime.sendMessage({ type: "ZAQDESK_OPEN_FULL_TAB" });
  window.close();
});

document.getElementById("autofillTab").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "ZAQDESK_AUTOFILL_ACTIVE" }, () => {
    setStatus("Triggered autofill on active tab!");
  });
});

chrome.storage.local.get(["zaqdesk_autofill_profile"]).then((res) => {
  const p = res.zaqdesk_autofill_profile;
  if (!p) {
    chipsEl.innerHTML =
      '<div style="font-size:11px;color:#98A0AA;">Open ZaQDesk once to sync your profile fields here.</div>';
    return;
  }

  const items = [
    { label: "Name", value: p.fullName },
    { label: "Email", value: p.email },
    { label: "Phone", value: p.phone },
    { label: "LinkedIn", value: p.linkedinUrl },
    { label: "GitHub", value: p.githubUrl },
    { label: "Portfolio", value: p.portfolioUrl },
    ...(Array.isArray(p.customColumns)
      ? p.customColumns.slice(0, 6).map((c) => ({ label: c.title, value: c.value }))
      : []),
  ].filter((x) => x.label && x.value);

  if (items.length === 0) {
    chipsEl.innerHTML =
      '<div style="font-size:11px;color:#98A0AA;">Fill your Profile inside ZaQDesk to enable 1-click copy.</div>';
    return;
  }

  items.forEach((item) => {
    const btn = document.createElement("button");
    btn.className = "chip";
    btn.textContent = item.label;
    btn.title = item.value;
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(item.value);
        setStatus(`Copied ${item.label}!`);
      } catch {
        setStatus("Clipboard copy failed.");
      }
    });
    chipsEl.appendChild(btn);
  });
});
