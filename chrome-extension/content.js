(function () {
  if (window.__mecotabContentLoaded) return;
  window.__mecotabContentLoaded = true;

  const isTopFrame = window === window.top;
  let lastReportedUrl = "";

  function reportNavigated() {
    if (isTopFrame) return;
    const href = window.location.href;
    if (!href || href === lastReportedUrl || href === "about:blank") return;
    lastReportedUrl = href;
    try {
      window.parent.postMessage(
        {
          type: "NEXUS_NAVIGATED",
          url: href,
          title: document.title || window.location.hostname,
        },
        "*"
      );
    } catch {
      // Parent unavailable
    }
  }

  function showToast(text) {
    if (!isTopFrame) return;
    const existing = document.getElementById("mecotab-toast-host");
    if (existing) existing.remove();

    const host = document.createElement("div");
    host.id = "mecotab-toast-host";
    host.style.cssText =
      "position:fixed;bottom:20px;right:20px;z-index:2147483647;pointer-events:none;";
    const shadow = host.attachShadow({ mode: "open" });
    const box = document.createElement("div");
    box.textContent = text;
    box.style.cssText =
      "background:#111315;color:#F3F5F7;border:1.5px solid #C6F432;border-radius:999px;padding:10px 16px;font-family:system-ui,-apple-system,sans-serif;font-size:12px;font-weight:600;box-shadow:0 12px 30px rgba(0,0,0,0.35);max-width:340px;";
    shadow.appendChild(box);
    document.documentElement.appendChild(host);
    setTimeout(() => host.remove(), 3200);
  }

  function cleanHost(rawUrl) {
    try {
      return new URL(rawUrl).hostname.replace(/^www\./i, "").toLowerCase();
    } catch {
      return "";
    }
  }

  function isElementVisible(el) {
    if (!el || el.disabled || el.readOnly) return false;
    if (el.type === "hidden") return false;
    try {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
        return false;
      }
    } catch {
      // Keep element
    }
    return true;
  }

  function setNativeValue(el, value) {
    const tag = el.tagName;
    if (tag === "SELECT") {
      const target = String(value).trim().toLowerCase();
      const targetTokens = target.split(/\s+/).filter((t) => t.length > 1);
      let matched = null;
      for (const opt of Array.from(el.options)) {
        const optVal = String(opt.value || "").trim().toLowerCase();
        const optText = String(opt.textContent || "").trim().toLowerCase();
        if (optVal === target || optText === target) {
          matched = opt;
          break;
        }
      }
      if (!matched) {
        for (const opt of Array.from(el.options)) {
          const optText = String(opt.textContent || "").trim().toLowerCase();
          if (
            optText &&
            (optText.includes(target) ||
              (target.length > 2 && target.includes(optText)) ||
              (targetTokens.length > 0 && targetTokens.every((t) => optText.includes(t))))
          ) {
            matched = opt;
            break;
          }
        }
      }
      if (!matched) return false;
      el.value = matched.value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      el.style.outline = "2px solid #C6F432";
      el.style.outlineOffset = "1px";
      return true;
    }

    if (el.isContentEditable) {
      el.focus();
      el.textContent = String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      el.style.outline = "2px solid #C6F432";
      el.style.outlineOffset = "2px";
      return true;
    }

    const proto =
      tag === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "value");
    if (desc && desc.set) {
      desc.set.call(el, String(value));
    } else {
      el.value = String(value);
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
    el.style.outline = "2px solid #C6F432";
    el.style.outlineOffset = "1px";
    return true;
  }

  function getFieldDescriptor(el) {
    let label = "";
    if (el.id) {
      try {
        const lbl = document.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]');
        if (lbl) label += " " + (lbl.textContent || "");
      } catch {
        // Ignore invalid selector
      }
    }
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent || "")
        .forEach((txt) => {
          if (txt) label += " " + txt;
        });
    }
    const parentLabel = el.closest("label");
    if (parentLabel) label += " " + (parentLabel.textContent || "");

    const fieldsetLegend = el.closest("fieldset")?.querySelector("legend")?.textContent || "";
    const prevText =
      el.previousElementSibling &&
      (el.previousElementSibling.tagName === "LABEL" || el.previousElementSibling.tagName === "SPAN")
        ? el.previousElementSibling.textContent || ""
        : "";

    const primaryLabel = (
      label.trim() ||
      el.getAttribute("aria-label") ||
      el.placeholder ||
      el.name ||
      el.id ||
      el.getAttribute("autocomplete") ||
      el.type ||
      "field"
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 48);

    const rawMeta = [
      label,
      fieldsetLegend,
      prevText,
      el.name || "",
      el.id || "",
      el.placeholder || "",
      el.getAttribute("aria-label") || "",
      el.getAttribute("autocomplete") || "",
      el.getAttribute("data-testid") || "",
      el.getAttribute("data-qa") || "",
      el.getAttribute("data-automation-id") || "",
      el.getAttribute("data-field") || "",
    ]
      .join(" ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .toLowerCase();

    return { meta: rawMeta, displayName: primaryLabel };
  }

  function collectInputsDeep(root) {
    const out = [];
    const seen = new Set();
    const walker = (node) => {
      if (!node || !node.querySelectorAll) return;
      node
        .querySelectorAll(
          'input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select, [contenteditable="true"]'
        )
        .forEach((el) => {
          if (!seen.has(el)) {
            seen.add(el);
            out.push(el);
          }
        });
      node.querySelectorAll("*").forEach((el) => {
        if (el.shadowRoot) walker(el.shadowRoot);
      });
    };
    walker(root);
    return out;
  }

  function scoreKeywordMatch(meta, phrase) {
    const clean = String(phrase || "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .replace(/[^a-z0-9\s]/gi, " ")
      .toLowerCase()
      .trim();
    if (!clean) return 0;
    if (meta.includes(clean)) return 100 + clean.length;
    const tokens = clean.split(/\s+/).filter((t) => t.length >= 2);
    if (tokens.length === 0) return 0;
    let hits = 0;
    for (const tk of tokens) {
      if (meta.includes(tk)) hits += 1;
    }
    if (hits === tokens.length) return 75 + hits * 6;
    if (tokens.length >= 2 && hits >= 2 && hits / tokens.length >= 0.6) return 45 + hits * 5;
    return 0;
  }

  function findMatchingSavedSignup(savedSignups, pageUrl) {
    if (!Array.isArray(savedSignups) || savedSignups.length === 0) return null;
    const pageHost = cleanHost(pageUrl);
    if (!pageHost) return null;

    for (const rec of savedSignups) {
      const recHost = cleanHost(rec.signupUrl || rec.domain || "");
      const recName = String(rec.platformName || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      if (recHost && (pageHost === recHost || pageHost.endsWith("." + recHost) || recHost.endsWith("." + pageHost))) {
        return rec;
      }
      if (recName && recName.length >= 3 && pageHost.replace(/\./g, "").includes(recName)) {
        return rec;
      }
    }
    return null;
  }

  function resolveFieldValue(el, meta, context) {
    const { fields, customColumns, answerVault, overrideFields, loginCredentials, matchedSignup, includePassword } =
      context;
    const isPassword = el.tagName === "INPUT" && el.type === "password";

    if (isPassword) {
      if (!includePassword) return "";
      if (loginCredentials?.password) return String(loginCredentials.password);
      if (overrideFields?.password) return String(overrideFields.password);
      return "";
    }

    // 1. Direct manual override key-value pairs from AI Agent Manual Form (highest priority)
    let bestScore = 0;
    let bestValue = "";

    if (overrideFields && typeof overrideFields === "object") {
      for (const [rawKey, rawVal] of Object.entries(overrideFields)) {
        const v = String(rawVal || "").trim();
        if (!v || rawKey.toLowerCase() === "password") continue;
        const sc = scoreKeywordMatch(meta, rawKey);
        if (sc > bestScore) {
          bestScore = sc;
          bestValue = v;
        }
      }
      if (bestValue && bestScore >= 70) return bestValue;
    }

    // 2. Domain-matched saved login / explicit loginCredentials for email/username inputs
    const activeEmail = loginCredentials?.usernameOrEmail || matchedSignup?.emailOrGmail || "";
    const activeHandle = loginCredentials?.usernameOrEmail || matchedSignup?.usernameOrHandle || "";
    if (
      activeEmail &&
      (el.type === "email" ||
        el.getAttribute("autocomplete") === "email" ||
        el.getAttribute("autocomplete") === "username" ||
        meta.includes("login email") ||
        meta.includes("sign in") ||
        meta.includes("signin"))
    ) {
      return activeEmail;
    }
    if (
      activeHandle &&
      (meta.includes("username") || meta.includes("user name") || meta.includes("userid") || meta.includes("user id"))
    ) {
      return activeHandle;
    }

    // 3. Saved Custom Columns (keyword-wise weighted match)
    if (Array.isArray(customColumns)) {
      for (const col of customColumns) {
        const title = String(col.title || col.columnTitle || "").trim();
        const colVal = String(col.value || "").trim();
        if (!title || !colVal) continue;
        const sc = scoreKeywordMatch(meta, title) + 5; // slight priority over generic fallbacks
        if (sc > bestScore) {
          bestScore = sc;
          bestValue = colVal;
        }
      }
      if (bestValue && bestScore >= 75) return bestValue;
    }

    // 4. Answer Vault pattern rules (ideal for application questions / textareas)
    if (Array.isArray(answerVault)) {
      for (const rule of answerVault) {
        const pattern = String(rule.questionPattern || rule.title || "").trim();
        const ans = String(rule.approvedAnswer || rule.value || "").trim();
        if (!pattern || !ans) continue;
        const sc = scoreKeywordMatch(meta, pattern);
        if (sc > bestScore && (el.tagName === "TEXTAREA" || el.isContentEditable || sc >= 90)) {
          bestScore = sc;
          bestValue = ans;
        }
      }
      if (bestValue && bestScore >= 70) return bestValue;
    }

    // 5. Weighted Standard Candidate Profile Alias Dictionary
    const fullName = String(fields.fullName || "").trim();
    const firstName = String(fields.firstName || fullName.split(/\s+/)[0] || "").trim();
    const lastName = String(fields.lastName || fullName.split(/\s+/).slice(1).join(" ") || "").trim();
    const githubUrl = String(fields.githubUrl || fields.github || "").trim();
    const linkedinUrl = String(fields.linkedinUrl || fields.linkedin || "").trim();
    const portfolioUrl = String(fields.portfolioUrl || fields.portfolio || "").trim();

    const aliases = [
      { keys: ["first name", "firstname", "given name", "fname"], val: firstName },
      { keys: ["last name", "lastname", "family name", "surname", "lname"], val: lastName },
      { keys: ["full name", "fullname", "your name", "candidate name", "applicant name", "name"], val: fullName, exactBonus: el.getAttribute("autocomplete") === "name" ? 50 : 0 },
      { keys: ["email", "e mail", "gmail", "mail address", "email address"], val: fields.email || activeEmail, exactBonus: el.type === "email" ? 80 : 0 },
      { keys: ["phone", "mobile", "telephone", "contact number", "phone number", "whatsapp"], val: fields.phone || "", exactBonus: el.type === "tel" ? 80 : 0 },
      { keys: ["linkedin", "linked in"], val: linkedinUrl },
      { keys: ["github", "git hub"], val: githubUrl },
      { keys: ["portfolio", "personal website", "personal site", "website", "blog url"], val: portfolioUrl },
      { keys: ["username", "user name", "handle", "login id", "login"], val: activeHandle || fields.githubHandle || fields.handle || fields.email || "" },
      { keys: ["location", "current city", "city", "address", "residence", "hometown"], val: fields.location || "" },
      { keys: ["headline", "current title", "job title", "designation", "current role"], val: fields.headline || "" },
      { keys: ["skills", "tech stack", "technologies", "expertise", "key skills"], val: fields.skillsCsv || "" },
      { keys: ["education", "college", "university", "school", "degree", "qualification"], val: fields.educationSummary || "" },
      { keys: ["experience", "work history", "background", "previous role"], val: fields.experienceSummary || "" },
      {
        keys: ["cover letter", "cover note", "why should we hire", "why this company", "about yourself", "summary", "bio", "additional information", "message"],
        val: el.tagName === "TEXTAREA" || el.isContentEditable ? fields.summary || "" : "",
      },
    ];

    // Guard against matching "company name" or "school name" with candidate's full name
    const isNonPersonName =
      meta.includes("company name") ||
      meta.includes("org name") ||
      meta.includes("organization") ||
      meta.includes("school name") ||
      meta.includes("college name") ||
      meta.includes("university name") ||
      meta.includes("project name") ||
      meta.includes("file name");

    for (const entry of aliases) {
      if (!entry.val) continue;
      if (entry.keys.includes("name") && isNonPersonName) continue;
      let sc = entry.exactBonus || 0;
      for (const k of entry.keys) {
        if (k === "name" && !/\bname\b/.test(meta)) continue;
        sc = Math.max(sc, scoreKeywordMatch(meta, k));
      }
      if (sc > bestScore && sc >= 70) {
        bestScore = sc;
        bestValue = String(entry.val);
      }
    }

    return bestValue;
  }

  function findSubmitButton() {
    const candidates = Array.from(
      document.querySelectorAll('button[type="submit"], input[type="submit"], form button')
    ).filter((btn) => {
      if (btn.disabled) return false;
      const txt = ((btn.textContent || btn.value || "") + " " + (btn.getAttribute("aria-label") || "")).toLowerCase();
      return /sign\s*in|log\s*in|login|submit|continue|next|apply/.test(txt);
    });
    return candidates[0] || document.querySelector('button[type="submit"], input[type="submit"]');
  }

  function applyAutofillValues(options) {
    const fields = options.fields || {};
    const customColumns = Array.isArray(options.customColumns) ? options.customColumns : [];
    const answerVault = Array.isArray(options.answerVault) ? options.answerVault : [];
    const savedSignups = Array.isArray(options.savedSignups) ? options.savedSignups : [];
    const overrideFields = options.overrideFields && typeof options.overrideFields === "object" ? options.overrideFields : null;
    const includePassword = Boolean(options.includePassword);
    const submitForm = Boolean(options.submitForm);
    const loginCredentials = options.loginCredentials || null;

    const matchedSignup = findMatchingSavedSignup(savedSignups, window.location.href);
    const inputs = collectInputsDeep(document);
    let filledCount = 0;
    const filledFields = [];

    inputs.forEach((el) => {
      if (!isElementVisible(el)) return;
      const { meta, displayName } = getFieldDescriptor(el);
      const val = resolveFieldValue(el, meta, {
        fields,
        customColumns,
        answerVault,
        overrideFields,
        loginCredentials,
        matchedSignup,
        includePassword,
      });

      if (val && setNativeValue(el, val)) {
        filledCount += 1;
        if (filledFields.length < 18) filledFields.push(displayName);
      }
    });

    let submitted = false;
    const btn = findSubmitButton();
    if (btn && filledCount > 0) {
      btn.style.outline = "2px solid #C6F432";
      btn.style.outlineOffset = "2px";
      if (submitForm) {
        setTimeout(() => btn.click(), 120);
        submitted = true;
      }
    }

    return {
      filledCount,
      filledFields,
      matchedLogin: matchedSignup ? matchedSignup.platformName || matchedSignup.emailOrGmail || "" : "",
      submitted,
      url: window.location.href,
      title: document.title || window.location.hostname,
    };
  }

  async function runAutofillFromStorage(extraOptions) {
    const data = await chrome.storage.local.get(["zaqdesk_autofill_profile"]);
    const profile = data.zaqdesk_autofill_profile || {};
    const extra = extraOptions || {};
    const hasOverrides = extra.overrideFields && Object.keys(extra.overrideFields).length > 0;
    const hasLoginCreds = extra.loginCredentials && (extra.loginCredentials.usernameOrEmail || extra.loginCredentials.password);

    if (!profile.email && !profile.fullName && !hasOverrides && !hasLoginCreds) {
      showToast("Open MecoTab once to sync your Candidate Profile first.");
      return { filledCount: 0, filledFields: [], matchedLogin: "", submitted: false };
    }

    const result = applyAutofillValues({
      fields: profile,
      customColumns: Array.isArray(extra.customColumns) && extra.customColumns.length > 0
        ? extra.customColumns
        : Array.isArray(profile.customColumns)
        ? profile.customColumns
        : [],
      answerVault: Array.isArray(extra.answerVault) && extra.answerVault.length > 0
        ? extra.answerVault
        : Array.isArray(profile.answerVault)
        ? profile.answerVault
        : [],
      savedSignups: Array.isArray(profile.savedSignups) ? profile.savedSignups : [],
      overrideFields: extra.overrideFields || null,
      loginCredentials: extra.loginCredentials || null,
      includePassword: Boolean(extra.includePassword),
      submitForm: Boolean(extra.submitForm),
    });

    showToast(
      result.filledCount > 0
        ? `MecoTab filled ${result.filledCount} field${result.filledCount === 1 ? "" : "s"}${
            result.submitted ? " & submitting" : ""
          }!`
        : "No matching form fields found on this page."
    );
    return result;
  }

  // Listen to Chrome popup / context menu / AI Agent background commands
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg.type !== "string") return false;
    if (
      msg.type === "MECOTAB_AUTOFILL_NOW" ||
      msg.type === "ZAQDESK_AUTOFILL_NOW" ||
      msg.type === "MECOTAB_AGENT_AUTOFILL"
    ) {
      runAutofillFromStorage(msg.type === "MECOTAB_AGENT_AUTOFILL" ? msg : {}).then((res) =>
        sendResponse(res)
      );
      return true;
    }
    return false;
  });

  // Listen to MecoTab built-in in-app browser iframe postMessage commands
  window.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || typeof data.type !== "string") return;

    if (data.type === "NEXUS_AUTOFILL" || data.type === "MECOTAB_AGENT_AUTOFILL") {
      const result = applyAutofillValues({
        fields: data.fields || {},
        customColumns: Array.isArray(data.columns)
          ? data.columns
          : Array.isArray(data.customColumns)
          ? data.customColumns
          : [],
        answerVault: Array.isArray(data.answerVault) ? data.answerVault : [],
        savedSignups: Array.isArray(data.savedSignups) ? data.savedSignups : [],
        overrideFields: data.overrideFields || null,
        loginCredentials: data.loginCredentials || null,
        includePassword: Boolean(data.includePassword),
        submitForm: Boolean(data.submitForm),
      });
      if (!isTopFrame) {
        window.parent.postMessage({ type: "NEXUS_AUTOFILL_RESULT", ...result }, "*");
      }
    } else if (data.type === "NEXUS_SCAN_SIGNUP" && !isTopFrame) {
      let email = "";
      let handle = "";
      collectInputsDeep(document).forEach((inp) => {
        if (inp.tagName !== "INPUT") return;
        const { meta } = getFieldDescriptor(inp);
        if (!email && inp.value && (inp.type === "email" || meta.includes("email"))) {
          email = inp.value;
        } else if (!handle && inp.value && (meta.includes("user") || meta.includes("handle") || meta.includes("name"))) {
          handle = inp.value;
        }
      });
      window.parent.postMessage(
        { type: "NEXUS_DETECTED_SIGNUP", email, handle, url: window.location.href, title: document.title },
        "*"
      );
    } else if (data.type === "NEXUS_GET_READER_TEXT" && !isTopFrame) {
      const rawText = (document.body?.innerText || "").replace(/\n{3,}/g, "\n\n").trim();
      window.parent.postMessage(
        {
          type: "NEXUS_READER_TEXT_RESULT",
          title: document.title || window.location.hostname,
          url: window.location.href,
          text: rawText.slice(0, 18000),
        },
        "*"
      );
    }
  });

  // Live iframe URL sync + signup/login form detection
  if (!isTopFrame) {
    reportNavigated();
    window.addEventListener("popstate", reportNavigated);
    window.addEventListener("hashchange", reportNavigated);

    try {
      const origPush = history.pushState.bind(history);
      history.pushState = function (...args) {
        const ret = origPush(...args);
        setTimeout(reportNavigated, 50);
        return ret;
      };
      const origReplace = history.replaceState.bind(history);
      history.replaceState = function (...args) {
        const ret = origReplace(...args);
        setTimeout(reportNavigated, 50);
        return ret;
      };
    } catch {
      // History API immutable in strict frames
    }

    document.addEventListener("click", () => setTimeout(reportNavigated, 120), true);
    setInterval(reportNavigated, 1500);

    document.addEventListener(
      "submit",
      (e) => {
        const form = e.target;
        if (!form || !form.querySelectorAll) return;
        let email = "";
        let handle = "";
        form.querySelectorAll("input").forEach((inp) => {
          const { meta } = getFieldDescriptor(inp);
          if (!email && (inp.type === "email" || meta.includes("email"))) {
            email = inp.value || "";
          } else if (!handle && (meta.includes("user") || meta.includes("handle") || meta.includes("login"))) {
            handle = inp.value || "";
          }
        });
        if (email || handle) {
          window.parent.postMessage(
            { type: "NEXUS_DETECTED_SIGNUP", email, handle, url: window.location.href, title: document.title },
            "*"
          );
        }
      },
      true
    );
  }
})();
