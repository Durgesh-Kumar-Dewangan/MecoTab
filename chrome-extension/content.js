(function () {
  if (window.__zaqdeskContentLoaded) return;
  window.__zaqdeskContentLoaded = true;

  function showToast(text) {
    const existing = document.getElementById("zaqdesk-toast-host");
    if (existing) existing.remove();

    const host = document.createElement("div");
    host.id = "zaqdesk-toast-host";
    host.style.cssText =
      "position:fixed;bottom:20px;right:20px;z-index:2147483647;pointer-events:none;";
    const shadow = host.attachShadow({ mode: "open" });
    const box = document.createElement("div");
    box.textContent = text;
    box.style.cssText =
      "background:#111315;color:#F3F5F7;border:1.5px solid #C6F432;border-radius:999px;padding:10px 16px;font-family:system-ui,-apple-system,sans-serif;font-size:12px;font-weight:600;box-shadow:0 12px 30px rgba(0,0,0,0.35);";
    shadow.appendChild(box);
    document.documentElement.appendChild(host);
    setTimeout(() => host.remove(), 2600);
  }

  function setNativeValue(el, value) {
    const proto =
      el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc && desc.set) {
      desc.set.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.style.outline = "2px solid #C6F432";
    el.style.outlineOffset = "1px";
  }

  function getFieldMeta(el) {
    let label = "";
    if (el.id) {
      const lbl = document.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]');
      if (lbl) label += " " + (lbl.textContent || "");
    }
    const parent = el.closest("label");
    if (parent) label += " " + (parent.textContent || "");
    return [
      label,
      el.name || "",
      el.id || "",
      el.placeholder || "",
      el.getAttribute("aria-label") || "",
      el.getAttribute("autocomplete") || "",
    ]
      .join(" ")
      .toLowerCase();
  }

  async function runAutofill() {
    const data = await chrome.storage.local.get(["zaqdesk_autofill_profile"]);
    const profile = data.zaqdesk_autofill_profile;
    if (!profile) {
      showToast("Open ZaQDesk once to sync your Candidate Profile first.");
      return { filledCount: 0 };
    }

    const customColumns = Array.isArray(profile.customColumns) ? profile.customColumns : [];
    const inputs = document.querySelectorAll(
      "input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea"
    );
    let filledCount = 0;

    inputs.forEach((el) => {
      if (el.disabled || el.readOnly || el.type === "password") return;
      const meta = getFieldMeta(el);
      let val = "";

      // 1. Custom columns first
      for (const col of customColumns) {
        const title = String(col.title || "").trim().toLowerCase();
        const colVal = String(col.value || "");
        if (!title || !colVal) continue;
        const tokens = title.split(/\s+/).filter((t) => t.length > 2);
        if (meta.includes(title) || (tokens.length > 0 && tokens.every((t) => meta.includes(t)))) {
          val = colVal;
          break;
        }
      }

      // 2. Standard Candidate Profile fields
      if (!val) {
        if (el.type === "email" || meta.includes("email") || meta.includes("e-mail")) {
          val = profile.email || "";
        } else if (el.type === "tel" || meta.includes("phone") || meta.includes("mobile")) {
          val = profile.phone || "";
        } else if (meta.includes("linkedin")) {
          val = profile.linkedinUrl || "";
        } else if (meta.includes("github")) {
          val = profile.githubUrl || "";
        } else if (meta.includes("portfolio") || meta.includes("website") || meta.includes("personal site")) {
          val = profile.portfolioUrl || "";
        } else if (meta.includes("first name") || meta.includes("firstname") || meta.includes("given-name")) {
          val = (profile.fullName || "").split(/\s+/)[0] || "";
        } else if (meta.includes("last name") || meta.includes("lastname") || meta.includes("family-name")) {
          val = (profile.fullName || "").split(/\s+/).slice(1).join(" ") || "";
        } else if (
          (meta.includes("full") && meta.includes("name")) ||
          meta.includes("your name") ||
          meta.includes("candidate name") ||
          el.getAttribute("autocomplete") === "name"
        ) {
          val = profile.fullName || "";
        } else if (meta.includes("location") || meta.includes("city")) {
          val = profile.location || "";
        } else if (meta.includes("headline") || meta.includes("current title")) {
          val = profile.headline || "";
        } else if (
          el.tagName === "TEXTAREA" &&
          (meta.includes("cover") || meta.includes("summary") || meta.includes("about") || meta.includes("why"))
        ) {
          val = profile.summary || "";
        }
      }

      if (val) {
        setNativeValue(el, val);
        filledCount += 1;
      }
    });

    showToast(
      filledCount > 0
        ? `ZaQDesk filled ${filledCount} field${filledCount === 1 ? "" : "s"}!`
        : "No matching form fields found on this page."
    );
    return { filledCount };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg && msg.type === "ZAQDESK_AUTOFILL_NOW") {
      runAutofill().then((res) => sendResponse(res));
      return true;
    }
    return false;
  });
})();
