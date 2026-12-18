import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProd = process.env.NODE_ENV === "production";

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

// Per-context isolated cookie jar: cookieContextId -> (originHost -> cookieName=value map)
const isolatedCookieJars = new Map<string, Map<string, Map<string, string>>>();

function isBlockedPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function getContextCookiesHeader(ctxId: string, host: string): string {
  const ctxJar = isolatedCookieJars.get(ctxId);
  if (!ctxJar) return "";
  const hostCookies = ctxJar.get(host);
  if (!hostCookies || hostCookies.size === 0) return "";
  return Array.from(hostCookies.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

function storeSetCookies(ctxId: string, host: string, headers: Headers) {
  const rawList: string[] =
    typeof (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie === "function"
      ? (headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
      : headers.get("set-cookie")
        ? [headers.get("set-cookie")!]
        : [];
  if (rawList.length === 0) return;
  let ctxJar = isolatedCookieJars.get(ctxId);
  if (!ctxJar) {
    ctxJar = new Map();
    isolatedCookieJars.set(ctxId, ctxJar);
  }
  let hostJar = ctxJar.get(host);
  if (!hostJar) {
    hostJar = new Map();
    ctxJar.set(host, hostJar);
  }
  for (const raw of rawList) {
    const pair = raw.split(";")[0]?.trim();
    if (!pair || !pair.includes("=")) continue;
    const eqIdx = pair.indexOf("=");
    const name = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (name) hostJar.set(name, val);
  }
}

function buildAutofillBridgeScript(targetOriginUrl: string, ctxId: string): string {
  return `
<script>
(function(){
  const PROXY_BASE = "/api/proxy?ctx=${encodeURIComponent(ctxId)}&url=";
  const ORIGIN_URL = ${JSON.stringify(targetOriginUrl)};

  function resolveUrl(href) {
    try { return new URL(href, ORIGIN_URL).toString(); } catch { return href; }
  }

  // Keep link clicks inside internal proxy pane
  document.addEventListener("click", function(e) {
    const anchor = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!anchor) return;
    const href = anchor.getAttribute("href") || "";
    if (!href || href.startsWith("#") || href.startsWith("javascript:")) return;
    e.preventDefault();
    const resolved = resolveUrl(href);
    window.parent.postMessage({ type: "NEXUS_NAVIGATED", url: resolved, title: document.title }, "*");
    window.location.href = PROXY_BASE + encodeURIComponent(resolved);
  }, true);

  // Detect signup / login email + handle before submission
  document.addEventListener("submit", function(e) {
    const form = e.target;
    if (!form || !form.querySelectorAll) return;
    let emailVal = "";
    let handleVal = "";
    form.querySelectorAll("input").forEach(function(inp) {
      const meta = ((inp.name || "") + " " + (inp.id || "") + " " + (inp.type || "") + " " + (inp.placeholder || "")).toLowerCase();
      if (!emailVal && (meta.includes("email") || meta.includes("gmail") || inp.type === "email")) {
        emailVal = inp.value || "";
      } else if (!handleVal && (meta.includes("user") || meta.includes("handle") || meta.includes("login") || meta.includes("name"))) {
        handleVal = inp.value || "";
      }
    });
    if (emailVal || handleVal) {
      window.parent.postMessage({
        type: "NEXUS_DETECTED_SIGNUP",
        email: emailVal,
        handle: handleVal,
        url: ORIGIN_URL,
        title: document.title
      }, "*");
    }
  }, true);

  function setNativeValue(el, value) {
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.style.outline = "2px solid #C6F432";
    el.style.outlineOffset = "1px";
  }

  function findLabelText(el) {
    let txt = "";
    if (el.id) {
      const lbl = document.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]');
      if (lbl) txt += " " + lbl.textContent;
    }
    const parentLbl = el.closest("label");
    if (parentLbl) txt += " " + parentLbl.textContent;
    return (txt + " " + (el.name || "") + " " + (el.id || "") + " " + (el.placeholder || "") + " " + (el.getAttribute("aria-label") || "")).toLowerCase();
  }

  window.addEventListener("message", function(event) {
    const data = event.data;
    if (!data || !data.type) return;

    if (data.type === "NEXUS_AUTOFILL") {
      const fields = data.fields || {};
      const columns = Array.isArray(data.columns) ? data.columns : [];
      const inputs = document.querySelectorAll("input:not([type=hidden]):not([type=submit]):not([type=button]), textarea");
      let filledCount = 0;

      inputs.forEach(function(el) {
        if (el.type === "password" && !data.includePassword) return;
        const meta = findLabelText(el);
        let matchedVal = "";

        // 1. Custom selected column titles first
        for (let i = 0; i < columns.length; i++) {
          const col = columns[i];
          const titleLower = (col.title || "").toLowerCase();
          if (!titleLower || !col.value) continue;
          const tokens = titleLower.split(/\\s+/).filter(function(t){ return t.length > 2; });
          if (meta.includes(titleLower) || tokens.some(function(t){ return meta.includes(t); })) {
            matchedVal = col.value;
            break;
          }
        }

        // 2. Standard profile fields
        if (!matchedVal) {
          if (el.type === "email" || meta.includes("email") || meta.includes("gmail") || meta.includes("e-mail")) {
            matchedVal = fields.email || "";
          } else if (meta.includes("phone") || meta.includes("mobile") || el.type === "tel") {
            matchedVal = fields.phone || "";
          } else if (meta.includes("github")) {
            matchedVal = fields.github || "";
          } else if (meta.includes("linkedin")) {
            matchedVal = fields.linkedin || "";
          } else if (meta.includes("portfolio") || meta.includes("website")) {
            matchedVal = fields.portfolio || "";
          } else if (meta.includes("user") || meta.includes("handle")) {
            matchedVal = fields.handle || fields.email || "";
          } else if (meta.includes("full") && meta.includes("name") || meta === "name" || meta.includes("your name")) {
            matchedVal = fields.fullName || "";
          } else if (meta.includes("location") || meta.includes("city")) {
            matchedVal = fields.location || "";
          } else if (el.tagName === "TEXTAREA" || meta.includes("cover") || meta.includes("about") || meta.includes("summary")) {
            matchedVal = fields.summary || "";
          }
        }

        if (matchedVal) {
          setNativeValue(el, matchedVal);
          filledCount++;
        }
      });

      window.parent.postMessage({ type: "NEXUS_AUTOFILL_RESULT", filledCount: filledCount, url: ORIGIN_URL }, "*");
    }

    if (data.type === "NEXUS_SCAN_SIGNUP") {
      let email = "";
      let handle = "";
      document.querySelectorAll("input").forEach(function(inp) {
        const meta = findLabelText(inp);
        if (!email && inp.value && (meta.includes("email") || meta.includes("gmail") || inp.type === "email")) {
          email = inp.value;
        } else if (!handle && inp.value && (meta.includes("user") || meta.includes("handle") || meta.includes("name"))) {
          handle = inp.value;
        }
      });
      window.parent.postMessage({
        type: "NEXUS_DETECTED_SIGNUP",
        email: email,
        handle: handle,
        url: ORIGIN_URL,
        title: document.title
      }, "*");
    }
  });
})();
</script>`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "4mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  // Return count of stored cookies for a platform's isolated cookieContextId
  app.get("/api/proxy/session", (req, res) => {
    const ctx = typeof req.query.ctx === "string" ? req.query.ctx : "default";
    const ctxJar = isolatedCookieJars.get(ctx);
    let cookieCount = 0;
    const domains: string[] = [];
    if (ctxJar) {
      ctxJar.forEach((hostMap, host) => {
        cookieCount += hostMap.size;
        domains.push(host);
      });
    }
    res.json({ ctx, cookieCount, domains });
  });

  // Clear isolated session cookies for a context
  app.delete("/api/proxy/session", (req, res) => {
    const ctx = typeof req.query.ctx === "string" ? req.query.ctx : "default";
    isolatedCookieJars.delete(ctx);
    res.json({ ok: true, ctx });
  });

  // Server-side isolated Web Proxy for internal platform panes
  app.all("/api/proxy", async (req, res) => {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    const ctxId = typeof req.query.ctx === "string" ? req.query.ctx.trim() || "default" : "default";

    if (!rawUrl) {
      res.status(400).send("Missing url parameter");
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).send("Invalid target URL");
      return;
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol) || isBlockedPrivateHost(parsedUrl.hostname)) {
      res.status(403).send("Blocked protocol or private host");
      return;
    }

    try {
      const cookieHeader = getContextCookiesHeader(ctxId, parsedUrl.hostname);
      const upstreamRes = await fetch(parsedUrl.toString(), {
        method: req.method === "POST" ? "POST" : "GET",
        redirect: "follow",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
      });

      const finalUrl = upstreamRes.url || parsedUrl.toString();
      const finalHost = new URL(finalUrl).hostname;
      storeSetCookies(ctxId, finalHost, upstreamRes.headers);

      const contentType = upstreamRes.headers.get("content-type") || "text/html; charset=utf-8";

      if (contentType.includes("text/html")) {
        let html = await upstreamRes.text();
        const originBase = new URL(finalUrl).origin;
        const baseTag = `<base href="${finalUrl.replace(/"/g, "&quot;")}" />`;
        const bridge = buildAutofillBridgeScript(finalUrl, ctxId);

        // Strip CSP meta tags that block inline bridge or framing
        html = html.replace(/<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, "");

        if (/<head[^>]*>/i.test(html)) {
          html = html.replace(/<head[^>]*>/i, (m) => `${m}\n${baseTag}`);
        } else {
          html = `<head>${baseTag}</head>${html}`;
        }

        if (/<\/body>/i.test(html)) {
          html = html.replace(/<\/body>/i, `${bridge}\n</body>`);
        } else {
          html = `${html}\n${bridge}`;
        }

        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("X-NexusDesk-Final-Url", finalUrl);
        res.setHeader("X-NexusDesk-Origin", originBase);
        res.status(upstreamRes.status).send(html);
        return;
      }

      const arrayBuf = await upstreamRes.arrayBuffer();
      res.setHeader("Content-Type", contentType);
      res.status(upstreamRes.status).send(Buffer.from(arrayBuf));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not reach website";
      res.status(502).setHeader("Content-Type", "text/html; charset=utf-8").send(`
        <!doctype html>
        <html>
          <body style="font-family: system-ui, sans-serif; background:#16191D; color:#F3F5F7; padding:24px; margin:0;">
            <div style="max-width:520px; margin:20px auto; border:1px solid #2B313A; border-radius:18px; padding:20px; background:#1D2126;">
              <div style="display:inline-block; background:#C6F432; color:#111315; font-weight:700; font-size:11px; padding:4px 10px; border-radius:999px; margin-bottom:10px;">
                ISOLATED CONTEXT: ${ctxId}
              </div>
              <h3 style="margin:0 0 8px 0; font-size:16px;">Interactive Preview Fallback</h3>
              <p style="margin:0 0 12px 0; font-size:13px; color:#98A0AA;">
                ${parsedUrl.hostname} declined server proxy embedding (${msg}). You can open it directly in a full external window or still use Saved Signups & 1-Click Autofill below.
              </p>
              <a href="${parsedUrl.toString()}" target="_blank" rel="noopener noreferrer" style="display:inline-block; background:#C6F432; color:#111315; font-weight:600; font-size:13px; padding:8px 16px; border-radius:999px; text-decoration:none;">
                Open ${parsedUrl.hostname} Externally
              </a>
            </div>
          </body>
        </html>
      `);
    }
  });

  type ServerAiProvider =
    | "GEMINI_SERVER"
    | "GROQ_SERVER"
    | "OPENAI_SERVER"
    | "CUSTOM_COMPAT_SERVER";

  const ALLOWED_GEMINI_MODELS = new Set([
    "gemini-4-hydrogen",
    "gemini-3.5-flash-lite",
    "gemini-4-neon",
    "gemini-4-carbon",
    "gemini-4-argon",
  ]);

  function normalizeCustomAiBaseUrl(rawBaseUrl?: string): string {
    const candidate = (rawBaseUrl || process.env.CUSTOM_AI_BASE_URL || "http://localhost:11434/v1").trim();
    const parsed = new URL(candidate);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Custom AI base URL must use http:// or https://");
    }
    const host = parsed.hostname.toLowerCase();
    if (host.startsWith("169.254.") || host === "metadata.google.internal") {
      throw new Error("Blocked metadata host for Custom AI base URL");
    }
    return candidate.replace(/\/+$/, "");
  }

  async function callOpenAiCompatibleChat(options: {
    baseUrl: string;
    apiKey?: string;
    model: string;
    systemInstruction: string;
    userPrompt: string;
    providerLabel: string;
  }): Promise<string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (options.apiKey && options.apiKey.trim()) {
      headers.Authorization = `Bearer ${options.apiKey.trim()}`;
    }

    const upstreamRes = await fetch(`${options.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: options.model,
        messages: [
          { role: "system", content: options.systemInstruction },
          { role: "user", content: options.userPrompt },
        ],
        temperature: 0.4,
      }),
    });

    const data = (await upstreamRes.json().catch(() => ({}))) as {
      choices?: { message?: { content?: string } }[];
      error?: { message?: string };
    };

    if (!upstreamRes.ok) {
      throw new Error(data.error?.message || `${options.providerLabel} returned HTTP ${upstreamRes.status}`);
    }

    const content = data.choices?.[0]?.message?.content?.trim() || "";
    if (!content) {
      throw new Error(`Empty response returned from ${options.providerLabel}.`);
    }
    return content;
  }

  async function runMultiProviderCompletion(params: {
    engine?: string;
    model?: string;
    baseUrl?: string;
    systemInstruction: string;
    userPrompt: string;
    lowLatency?: boolean;
  }): Promise<{ text: string; providerLabel: string; model: string }> {
    const engine = (params.engine || "GEMINI_SERVER") as ServerAiProvider;

    if (engine === "GROQ_SERVER") {
      const apiKey = process.env.GROQ_API_KEY;
      if (!apiKey || !apiKey.trim()) {
        throw new Error("GROQ_API_KEY is not configured in server Secrets / .env.");
      }
      const model = (params.model || "llama-3.3-70b-versatile").trim();
      const text = await callOpenAiCompatibleChat({
        baseUrl: "https://api.groq.com/openai/v1",
        apiKey,
        model,
        systemInstruction: params.systemInstruction,
        userPrompt: params.userPrompt,
        providerLabel: "Groq",
      });
      return { text, providerLabel: "Groq", model };
    }

    if (engine === "OPENAI_SERVER") {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey || !apiKey.trim()) {
        throw new Error("OPENAI_API_KEY is not configured in server Secrets / .env.");
      }
      const model = (params.model || "gpt-4o-mini").trim();
      const text = await callOpenAiCompatibleChat({
        baseUrl: "https://api.openai.com/v1",
        apiKey,
        model,
        systemInstruction: params.systemInstruction,
        userPrompt: params.userPrompt,
        providerLabel: "OpenAI",
      });
      return { text, providerLabel: "OpenAI", model };
    }

    if (engine === "CUSTOM_COMPAT_SERVER") {
      const resolvedBase = normalizeCustomAiBaseUrl(params.baseUrl);
      const apiKey = process.env.CUSTOM_AI_API_KEY;
      const model = (params.model || "llama3.2").trim();
      const text = await callOpenAiCompatibleChat({
        baseUrl: resolvedBase,
        apiKey,
        model,
        systemInstruction: params.systemInstruction,
        userPrompt: params.userPrompt,
        providerLabel: "Custom OpenAI-Compatible",
      });
      return { text, providerLabel: "Custom AI", model };
    }

    // Default: Google Gemini via @google/genai Interactions API
    const ai = getGeminiClient();
    if (!ai) {
      throw new Error("GEMINI_API_KEY is not configured in server Secrets / .env.");
    }
    const requestedModel = (params.model || "gemini-4-hydrogen").trim();
    const model = ALLOWED_GEMINI_MODELS.has(requestedModel)
      ? requestedModel
      : "gemini-4-hydrogen";

    const interaction = await ai.interactions.create({
      model,
      input: params.userPrompt,
      system_instruction: params.systemInstruction,
      ...(params.lowLatency ? { generation_config: { thinking_level: "low" } } : {}),
      store: false,
    });

    const text = interaction.output_text?.trim() || "";
    if (!text) {
      throw new Error("Empty response returned from Gemini.");
    }
    return { text, providerLabel: "Google Gemini", model };
  }

  // Expose ONLY boolean secret readiness flags (never actual keys)
  app.get("/api/ai/providers", (_req, res) => {
    res.json({
      gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
      groq: Boolean(process.env.GROQ_API_KEY?.trim()),
      openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
      customKey: Boolean(process.env.CUSTOM_AI_API_KEY?.trim()),
      customBaseUrl: process.env.CUSTOM_AI_BASE_URL?.trim() || "",
    });
  });

  // Unified multi-provider AI synthesis route
  app.post("/api/ai/synthesize", async (req, res) => {
    const { prompt, engine, model, baseUrl } = req.body as {
      prompt?: string;
      engine?: string;
      model?: string;
      baseUrl?: string;
    };
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      res.status(400).json({ error: "Missing prompt text." });
      return;
    }

    try {
      const result = await runMultiProviderCompletion({
        engine,
        model,
        baseUrl,
        systemInstruction:
          "You are an executive technical career strategist. Draft crisp, high-signal 110-word tailored cover notes grounded strictly in the candidate's provided proof and stack. Return plain text only.",
        userPrompt: prompt.trim(),
      });
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "AI synthesis failed";
      console.error("[/api/ai/synthesize]", message);
      const isMissingKey = message.includes("is not configured");
      res.status(isMissingKey ? 503 : 502).json({
        error: message,
        fallbackRecommended: true,
      });
    }
  });

  // Unified multi-provider form-question & column-grounded answer generator
  app.post("/api/ai/answer", async (req, res) => {
    const { question, resumeText, profileText, columnsText, targetRole, engine, model, baseUrl } =
      req.body as {
        question?: string;
        resumeText?: string;
        profileText?: string;
        columnsText?: string;
        targetRole?: string;
        engine?: string;
        model?: string;
        baseUrl?: string;
      };

    if (!question || typeof question !== "string" || !question.trim()) {
      res.status(400).json({ error: "Missing question prompt." });
      return;
    }

    const combinedInput = [
      `Form Question / Column Request: ${question.trim()}`,
      targetRole ? `Target Role: ${targetRole.trim()}` : "",
      profileText ? `Candidate Profile:\n${profileText.trim()}` : "",
      columnsText ? `Selected Saved Columns:\n${columnsText.trim()}` : "",
      resumeText ? `Resume Context:\n${resumeText.trim().slice(0, 3500)}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      const result = await runMultiProviderCompletion({
        engine,
        model,
        baseUrl,
        systemInstruction:
          "You help a job applicant autofill web forms accurately. Answer the question clearly and concisely using only facts from the provided Candidate Profile, Selected Saved Columns, and Resume Context. Do not invent credentials. Return plain text ready to paste into a form field.",
        userPrompt: combinedInput,
      });
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "AI answer generation failed";
      console.error("[/api/ai/answer]", message);
      const isMissingKey = message.includes("is not configured");
      res.status(isMissingKey ? 503 : 502).json({
        error: message,
        fallbackRecommended: true,
      });
    }
  });

  // Unified multi-provider connection verification route
  app.post("/api/ai/test", async (req, res) => {
    const { engine, model, baseUrl } = (req.body || {}) as {
      engine?: string;
      model?: string;
      baseUrl?: string;
    };
    const started = Date.now();
    try {
      const result = await runMultiProviderCompletion({
        engine,
        model,
        baseUrl,
        systemInstruction: "Respond briefly with OK.",
        userPrompt: "Reply with OK.",
        lowLatency: true,
      });
      res.json({
        ok: true,
        providerLabel: result.providerLabel,
        model: result.model,
        reply: result.text,
        latencyMs: Date.now() - started,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Connection test failed";
      const isMissingKey = message.includes("is not configured");
      res.status(isMissingKey ? 503 : 502).json({ ok: false, error: message });
    }
  });

  // Server-side Gemini AI synthesis route via Interactions API (legacy alias)
  app.post("/api/gemini/synthesize", async (req, res) => {
    const { prompt, model } = req.body as { prompt?: string; model?: string };
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      res.status(400).json({ error: "Missing prompt text." });
      return;
    }
    try {
      const result = await runMultiProviderCompletion({
        engine: "GEMINI_SERVER",
        model,
        systemInstruction:
          "You are an executive technical career strategist. Draft crisp, high-signal 110-word tailored cover notes grounded strictly in the candidate's provided proof and stack. Return plain text only.",
        userPrompt: prompt.trim(),
      });
      res.json({ text: result.text, model: result.model });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gemini synthesis failed";
      const isMissingKey = message.includes("is not configured");
      res.status(isMissingKey ? 503 : 502).json({ error: message, fallbackRecommended: true });
    }
  });

  // Stateless Gemini form-question & column-grounded answer generator (legacy alias)
  app.post("/api/gemini/answer", async (req, res) => {
    const { question, resumeText, profileText, columnsText, targetRole, model } = req.body as {
      question?: string;
      resumeText?: string;
      profileText?: string;
      columnsText?: string;
      targetRole?: string;
      model?: string;
    };
    if (!question || typeof question !== "string" || !question.trim()) {
      res.status(400).json({ error: "Missing question prompt." });
      return;
    }
    const combinedInput = [
      `Form Question / Column Request: ${question.trim()}`,
      targetRole ? `Target Role: ${targetRole.trim()}` : "",
      profileText ? `Candidate Profile:\n${profileText.trim()}` : "",
      columnsText ? `Selected Saved Columns:\n${columnsText.trim()}` : "",
      resumeText ? `Resume Context:\n${resumeText.trim().slice(0, 3500)}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      const result = await runMultiProviderCompletion({
        engine: "GEMINI_SERVER",
        model,
        systemInstruction:
          "You help a job applicant autofill web forms accurately. Answer the question clearly and concisely using only facts from the provided Candidate Profile, Selected Saved Columns, and Resume Context. Do not invent credentials. Return plain text ready to paste into a form field.",
        userPrompt: combinedInput,
      });
      res.json({ text: result.text, model: result.model });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gemini answer generation failed";
      const isMissingKey = message.includes("is not configured");
      res.status(isMissingKey ? 503 : 502).json({ error: message, fallbackRecommended: true });
    }
  });

  // Server-side Gemini connection verification route (legacy alias)
  app.post("/api/gemini/test", async (_req, res) => {
    try {
      const result = await runMultiProviderCompletion({
        engine: "GEMINI_SERVER",
        systemInstruction: "Respond briefly with OK.",
        userPrompt: "Reply with OK.",
        lowLatency: true,
      });
      res.json({ ok: true, model: result.model, reply: result.text });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Connection test failed";
      const isMissingKey = message.includes("is not configured");
      res.status(isMissingKey ? 503 : 502).json({ ok: false, error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`NexusDesk server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
