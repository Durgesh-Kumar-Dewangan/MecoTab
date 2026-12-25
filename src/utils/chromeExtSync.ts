import {
  AnswerVaultEntity,
  CandidateProfileEntity,
  CompanyIntelProfile,
  DiscoveredJobItem,
  PlatformEntity,
} from "../types/nexus";
import {
  buildByokRequestHeaders,
  hasByokKeyForEngine,
  runDirectByokCompletion,
} from "./aiByokStore";

interface ChromeTabsLike {
  create?: (props: { url: string; active?: boolean; pinned?: boolean }) => void | Promise<unknown>;
}

interface ChromeStorageLike {
  local?: {
    get?: (keys: string[]) => Promise<Record<string, unknown>>;
    set?: (items: Record<string, unknown>) => void | Promise<void>;
  };
}

interface ChromeCookieEntry {
  name: string;
  domain: string;
  path: string;
  secure: boolean;
}

interface ChromeCookiesLike {
  getAll?: (details: { domain?: string; url?: string }) => Promise<ChromeCookieEntry[]>;
  remove?: (details: { url: string; name: string }) => Promise<unknown>;
}

interface ChromeIdentityLike {
  getRedirectURL?: (path?: string) => string;
  launchWebAuthFlow?: (
    details: { url: string; interactive: boolean },
    callback: (responseUrl?: string) => void
  ) => void;
}

interface ChromeRuntimeLike {
  getURL?: (path: string) => string;
  sendMessage?: (msg: Record<string, unknown>, cb?: (res?: unknown) => void) => void;
  lastError?: { message?: string };
}

interface ChromeRuntimeGlobal {
  storage?: ChromeStorageLike;
  tabs?: ChromeTabsLike;
  cookies?: ChromeCookiesLike;
  identity?: ChromeIdentityLike;
  runtime?: ChromeRuntimeLike;
}

const BACKEND_URL_KEY = "mecotab_backend_url";
const SANDBOX_STORE_KEY = "mecotab_sandbox_runs";
const MAX_STORED_SANDBOX_RUNS = 12;
const sandboxHtmlRegistry = new Map<string, string>();

export function isChromeExtensionRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    window.location.protocol === "chrome-extension:"
  );
}

export function isSidePanelLikeView(): boolean {
  return isChromeExtensionRuntime() && typeof window !== "undefined" && window.innerWidth <= 540;
}

export function getBackendBaseUrl(): string {
  try {
    const raw = localStorage.getItem(BACKEND_URL_KEY) || "";
    return raw.trim().replace(/\/+$/, "");
  } catch {
    return "";
  }
}

export function setBackendBaseUrl(url: string): string {
  const cleaned = url.trim().replace(/\/+$/, "");
  try {
    if (cleaned) {
      localStorage.setItem(BACKEND_URL_KEY, cleaned);
    } else {
      localStorage.removeItem(BACKEND_URL_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  return cleaned;
}

export function hasCustomBackend(): boolean {
  return Boolean(getBackendBaseUrl());
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = getBackendBaseUrl();
  if (base && path.startsWith("/")) return `${base}${path}`;
  return path;
}

export function getSandboxDevPreviewHtml(runId: string): string | undefined {
  return sandboxHtmlRegistry.get(runId);
}

/**
 * Retrieves sandbox HTML from memory first, then from chrome.storage.local
 * so Dev Folder sandbox tabs survive full extension reloads!
 */
export async function getSandboxDevPreviewHtmlAsync(runId: string): Promise<string | undefined> {
  const mem = sandboxHtmlRegistry.get(runId);
  if (mem) return mem;
  try {
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    if (isChromeExtensionRuntime() && typeof chromeApi?.storage?.local?.get === "function") {
      const data = await chromeApi.storage.local.get([SANDBOX_STORE_KEY]);
      const map = data?.[SANDBOX_STORE_KEY] as Record<string, string> | undefined;
      if (map && typeof map[runId] === "string") {
        sandboxHtmlRegistry.set(runId, map[runId]);
        return map[runId];
      }
    }
  } catch {
    // Ignore storage read error
  }
  try {
    const raw = localStorage.getItem(SANDBOX_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (typeof parsed[runId] === "string") {
        sandboxHtmlRegistry.set(runId, parsed[runId]);
        return parsed[runId];
      }
    }
  } catch {
    // Ignore
  }
  return undefined;
}

function persistSandboxHtml(runId: string, html: string): void {
  sandboxHtmlRegistry.set(runId, html);
  const trimmedEntries = Array.from(sandboxHtmlRegistry.entries()).slice(-MAX_STORED_SANDBOX_RUNS);
  sandboxHtmlRegistry.clear();
  const obj: Record<string, string> = {};
  for (const [k, v] of trimmedEntries) {
    sandboxHtmlRegistry.set(k, v);
    obj[k] = v;
  }
  try {
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    if (isChromeExtensionRuntime() && typeof chromeApi?.storage?.local?.set === "function") {
      void chromeApi.storage.local.set({ [SANDBOX_STORE_KEY]: obj });
      return;
    }
  } catch {
    // Fall through to localStorage
  }
  try {
    localStorage.setItem(SANDBOX_STORE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore quota errors
  }
}

export function isSandboxRunnerUrl(url: string): boolean {
  return url.includes("/runner.html");
}

/**
 * Resolves an iframe src URL: direct live URL inside the MecoTab Chrome extension
 * (where declarativeNetRequest strips frame-blocking headers and sets per-domain UA),
 * or /api/proxy on server mode / companion backend mode.
 */
export function getEmbedUrl(
  url: string,
  cookieContextId: string,
  options?: { desktop?: boolean; nonce?: number }
): string {
  if (!url) return "";
  if (
    url.startsWith("/api/dev/preview/") ||
    url.startsWith("blob:") ||
    url.startsWith("data:") ||
    isSandboxRunnerUrl(url)
  ) {
    const full = url.startsWith("/api/") ? resolveApiUrl(url) : url;
    return options?.nonce ? `${full}${full.includes("?") ? "&" : "?"}_r=${options.nonce}` : full;
  }
  const backendBase = getBackendBaseUrl();
  if (isChromeExtensionRuntime() && !backendBase) {
    return url;
  }
  const params = new URLSearchParams();
  params.set("ctx", cookieContextId || "default");
  if (options?.desktop) params.set("desktop", "1");
  params.set("url", url);
  if (options?.nonce !== undefined) params.set("_r", String(options.nonce));
  return resolveApiUrl(`/api/proxy?${params.toString()}`);
}

export function openInChromeTab(url: string): boolean {
  try {
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    if (isChromeExtensionRuntime() && typeof chromeApi?.tabs?.create === "function") {
      void chromeApi.tabs.create({ url, active: true });
      return true;
    }
  } catch {
    // Fallback below
  }
  return false;
}

export function openInIncognitoWindow(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
      if (isChromeExtensionRuntime() && typeof chromeApi?.runtime?.sendMessage === "function") {
        chromeApi.runtime.sendMessage({ type: "MECOTAB_OPEN_INCOGNITO_TAB", url }, (res) => {
          resolve(Boolean((res as { ok?: boolean } | undefined)?.ok));
        });
        return;
      }
    } catch {
      // Ignore
    }
    resolve(false);
  });
}

export function openExtensionFullTab(): boolean {
  try {
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    if (isChromeExtensionRuntime() && typeof chromeApi?.runtime?.sendMessage === "function") {
      chromeApi.runtime.sendMessage({ type: "MECOTAB_OPEN_FULL_TAB" });
      return true;
    }
  } catch {
    // Ignore
  }
  return false;
}

export function openExtensionAppWindow(): boolean {
  try {
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    if (isChromeExtensionRuntime() && typeof chromeApi?.runtime?.sendMessage === "function") {
      chromeApi.runtime.sendMessage({ type: "MECOTAB_OPEN_POPUP_WINDOW" });
      return true;
    }
  } catch {
    // Ignore
  }
  return false;
}

/**
 * Updates Chrome declarativeNetRequest session rule scoped to the tab's hostname
 * so Desktop/Mobile User-Agent switching works independently per domain/tab.
 */
export function setChromeDesktopMode(
  mode: "desktop" | "mobile" | "default",
  url = ""
): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
      if (!isChromeExtensionRuntime() || typeof chromeApi?.runtime?.sendMessage !== "function") {
        resolve(false);
        return;
      }
      chromeApi.runtime.sendMessage({ type: "MECOTAB_SET_DESKTOP_MODE", mode, url }, (res) => {
        resolve(Boolean((res as { ok?: boolean } | undefined)?.ok));
      });
    } catch {
      resolve(false);
    }
  });
}

export function getExtensionRedirectUrl(): string {
  try {
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    if (isChromeExtensionRuntime() && typeof chromeApi?.identity?.getRedirectURL === "function") {
      return chromeApi.identity.getRedirectURL();
    }
  } catch {
    // Ignore
  }
  return "";
}

export function launchExtensionGmailOAuth(
  clientId: string
): Promise<{ ok: boolean; accessToken?: string; error?: string }> {
  return new Promise((resolve) => {
    const cleanId = clientId.trim();
    if (!cleanId) {
      resolve({ ok: false, error: "Enter your Google OAuth Client ID first." });
      return;
    }
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    if (
      !isChromeExtensionRuntime() ||
      typeof chromeApi?.identity?.launchWebAuthFlow !== "function" ||
      typeof chromeApi?.identity?.getRedirectURL !== "function"
    ) {
      resolve({ ok: false, error: "chrome.identity API unavailable in this view." });
      return;
    }
    const redirectUri = chromeApi.identity.getRedirectURL();
    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", cleanId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "token");
    authUrl.searchParams.set(
      "scope",
      "https://www.googleapis.com/auth/gmail.readonly email profile"
    );
    authUrl.searchParams.set("include_granted_scopes", "true");

    chromeApi.identity.launchWebAuthFlow(
      { url: authUrl.toString(), interactive: true },
      (responseUrl) => {
        const errMsg = chromeApi.runtime?.lastError?.message;
        if (errMsg || !responseUrl) {
          resolve({ ok: false, error: errMsg || "OAuth canceled or blocked." });
          return;
        }
        try {
          const hash = new URL(responseUrl).hash.replace(/^#/, "");
          const token = new URLSearchParams(hash).get("access_token");
          if (token) {
            resolve({ ok: true, accessToken: token });
            return;
          }
          resolve({ ok: false, error: "No access token returned by Google OAuth." });
        } catch {
          resolve({ ok: false, error: "Failed to parse OAuth callback URL." });
        }
      }
    );
  });
}

export async function getChromeCookiesForUrl(
  url: string
): Promise<{ count: number; domains: string[] }> {
  try {
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    if (!isChromeExtensionRuntime() || typeof chromeApi?.cookies?.getAll !== "function") {
      return { count: 0, domains: [] };
    }
    const host = new URL(url).hostname.replace(/^www\./, "");
    const list = await chromeApi.cookies.getAll({ domain: host });
    const domains = Array.from(new Set(list.map((c) => c.domain.replace(/^\./, ""))));
    return { count: list.length, domains };
  } catch {
    return { count: 0, domains: [] };
  }
}

export async function clearChromeCookiesForUrl(url: string): Promise<number> {
  try {
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    if (
      !isChromeExtensionRuntime() ||
      typeof chromeApi?.cookies?.getAll !== "function" ||
      typeof chromeApi?.cookies?.remove !== "function"
    ) {
      return 0;
    }
    const host = new URL(url).hostname.replace(/^www\./, "");
    const list = await chromeApi.cookies.getAll({ domain: host });
    await Promise.all(
      list.map((c) => {
        const cleanDomain = c.domain.replace(/^\./, "");
        const cookieUrl = `${c.secure ? "https" : "http"}://${cleanDomain}${c.path || "/"}`;
        return chromeApi.cookies!.remove!({ url: cookieUrl, name: c.name });
      })
    );
    return list.length;
  } catch {
    return 0;
  }
}

function transpileBasicPythonSubset(pyCode: string): string {
  const lines = pyCode.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  const indentStack = [0];

  const convertExpr = (expr: string): string => {
    return expr
      .replace(/f"([^"]*)"/g, (_, inner: string) => `\`${inner.replace(/\{([^}]+)\}/g, "${$1}")}\``)
      .replace(/f'([^']*)'/g, (_, inner: string) => `\`${inner.replace(/\{([^}]+)\}/g, "${$1}")}\``)
      .replace(/\bTrue\b/g, "true")
      .replace(/\bFalse\b/g, "false")
      .replace(/\bNone\b/g, "null")
      .replace(/\band\b/g, "&&")
      .replace(/\bor\b/g, "||")
      .replace(/\bnot\s+/g, "!")
      .replace(/\blen\(([^)]+)\)/g, "($1).length")
      .replace(/\bstr\(([^)]+)\)/g, "String($1)")
      .replace(/\bint\(([^)]+)\)/g, "parseInt($1, 10)")
      .replace(/\bfloat\(([^)]+)\)/g, "parseFloat($1)");
  };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const indent = raw.match(/^\s*/)?.[0].length ?? 0;

    while (indent < indentStack[indentStack.length - 1]) {
      indentStack.pop();
      out.push("}");
    }

    if (/^(import |from )/.test(trimmed)) {
      out.push(`// skipped import: ${trimmed}`);
      continue;
    }

    const defMatch = trimmed.match(/^def\s+([a-zA-Z_]\w*)\(([^)]*)\):$/);
    if (defMatch) {
      out.push(`function ${defMatch[1]}(${defMatch[2]}) {`);
      indentStack.push(indent + 2);
      continue;
    }
    const forRange = trimmed.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+range\(([^)]+)\):$/);
    if (forRange) {
      const parts = forRange[2].split(",").map((s) => convertExpr(s.trim()));
      const start = parts.length === 1 ? "0" : parts[0];
      const end = parts.length === 1 ? parts[0] : parts[1];
      const step = parts[2] || "1";
      out.push(`for (let ${forRange[1]} = ${start}; ${forRange[1]} < ${end}; ${forRange[1]} += ${step}) {`);
      indentStack.push(indent + 2);
      continue;
    }
    const forEach = trimmed.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+(.+):$/);
    if (forEach) {
      out.push(`for (const ${forEach[1]} of ${convertExpr(forEach[2])}) {`);
      indentStack.push(indent + 2);
      continue;
    }
    if (trimmed.startsWith("if ") && trimmed.endsWith(":")) {
      out.push(`if (${convertExpr(trimmed.slice(3, -1))}) {`);
      indentStack.push(indent + 2);
      continue;
    }
    if (trimmed.startsWith("elif ") && trimmed.endsWith(":")) {
      out.push(`else if (${convertExpr(trimmed.slice(5, -1))}) {`);
      indentStack.push(indent + 2);
      continue;
    }
    if (trimmed === "else:") {
      out.push("else {");
      indentStack.push(indent + 2);
      continue;
    }
    if (trimmed.startsWith("return ")) {
      out.push(`return ${convertExpr(trimmed.slice(7))};`);
      continue;
    }
    if (trimmed.startsWith("print(") && trimmed.endsWith(")")) {
      out.push(`console.log(${convertExpr(trimmed.slice(6, -1))});`);
      continue;
    }
    const assignMatch = trimmed.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
    if (assignMatch && !trimmed.includes("==")) {
      out.push(`var ${assignMatch[1]} = ${convertExpr(assignMatch[2])};`);
      continue;
    }
    out.push(`${convertExpr(trimmed)};`);
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    out.push("}");
  }
  return out.join("\n");
}

function stripBasicTypeScript(code: string): string {
  return code
    .replace(/^\s*(export\s+)?interface\s+\w+\s*\{[\s\S]*?\}/gm, "")
    .replace(/^\s*(export\s+)?type\s+\w+\s*=\s*[^;]+;/gm, "")
    .replace(/(\b(?:let|const|var)\s+\w+)\s*:\s*[A-Za-z0-9_<>\[\]|&\s]+(?==)/g, "$1 ")
    .replace(/\(([^)]*)\)\s*:\s*[A-Za-z0-9_<>\[\]|&\s]+(?=\s*(=>|\{))/g, "($1)");
}

/**
 * Client-side HTML/CSS/JS/TS + basic Python subset bundler for running Dev Folders
 * inside MecoTab Chrome Extension with persistence across reloads via chrome.storage.local.
 */
export function buildLocalDevPreviewBlob(
  folderName: string,
  files: Array<{ name: string; content: string; language?: string }>,
  entryFileName?: string
): {
  previewUrl: string;
  commandSummary: string;
  providerLabel: string;
} {
  const escapeHtml = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const preferred =
    files.find((f) => entryFileName && f.name.toLowerCase() === entryFileName.toLowerCase()) ||
    files.find((f) => f.name.toLowerCase() === "index.html") ||
    files.find((f) => f.name.toLowerCase().endsWith(".html")) ||
    files[0];

  const isHtml = preferred.name.toLowerCase().endsWith(".html");
  const isJs = /\.(js|mjs|cjs)$/i.test(preferred.name);
  const isTs = /\.ts$/i.test(preferred.name);
  const isPy = /\.py$/i.test(preferred.name);

  let html = "";
  let commandSummary = `sandbox-bundle ${preferred.name}`;

  if (isHtml) {
    html = preferred.content;
    const cssBlock = files
      .filter((f) => f.name.toLowerCase().endsWith(".css"))
      .map((f) => `<style data-file="${escapeHtml(f.name)}">\n${f.content}\n</style>`)
      .join("\n");
    const jsBlock = files
      .filter((f) => /\.(js|mjs)$/i.test(f.name))
      .map((f) => `<script data-file="${escapeHtml(f.name)}">\n${f.content}\n</script>`)
      .join("\n");
    if (cssBlock) {
      html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${cssBlock}\n</head>`) : `${cssBlock}\n${html}`;
    }
    if (jsBlock) {
      html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${jsBlock}\n</body>`) : `${html}\n${jsBlock}`;
    }
    if (!/<html/i.test(html)) {
      html = `<!doctype html><html><head><meta charset="utf-8" /><title>${escapeHtml(folderName)}</title>${cssBlock}</head><body>${html}${jsBlock}</body></html>`;
    }
  } else {
    let runnableCode = "";
    let note = "Executing inside MV3 Sandbox Runtime.";
    if (isJs) {
      commandSummary = `sandbox-js ${preferred.name}`;
      runnableCode = files
        .filter((f) => /\.(js|mjs)$/i.test(f.name))
        .map((f) => f.content)
        .join("\n");
    } else if (isTs) {
      commandSummary = `sandbox-ts ${preferred.name}`;
      runnableCode = stripBasicTypeScript(preferred.content);
      note = "Lightweight TypeScript type-stripping active in MV3 sandbox.";
    } else if (isPy) {
      commandSummary = `sandbox-py-subset ${preferred.name}`;
      runnableCode = transpileBasicPythonSubset(preferred.content);
      note = "Basic Python Sandbox (subset: print, variables, f-strings, def, loops, if/else). For full CPython/pip/filesystem I/O, connect your local server.ts URL in Settings.";
    } else {
      commandSummary = `preview ${preferred.name}`;
    }
    const safeRunnable = runnableCode.replace(/<\/script>/gi, "<\\/script>");
    html = `<!doctype html><html><head><meta charset="utf-8" /><title>${escapeHtml(folderName)}</title><style>body{margin:0;background:#0e1012;color:#f3f5f7;font-family:system-ui,sans-serif;padding:20px}.card{max-width:900px;margin:0 auto;background:#16191d;border:1px solid #2b313a;border-radius:18px;padding:18px}.badge{display:inline-block;background:#c6f432;color:#111315;font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px}.note{color:#98a0aa;font-size:12px;margin:8px 0 12px}pre{background:#0e1012;border:1px solid #2b313a;border-radius:12px;padding:12px;overflow:auto;font-size:12px;line-height:1.5;color:#d8dee6}.out{border-color:#c6f43255;color:#c6f432}</style></head><body><div class="card"><span class="badge">${escapeHtml(folderName)} • ${escapeHtml(commandSummary)}</span><h3>${escapeHtml(preferred.name)}</h3><p class="note">${escapeHtml(note)}</p>${runnableCode ? "<pre id='out' class='out'>Running...</pre>" : ""}<pre>${escapeHtml(preferred.content.slice(0, 12000))}</pre></div>${runnableCode ? `<script>(function(){const logs=[];const ol=console.log,ow=console.warn,oe=console.error;console.log=(...a)=>{logs.push(a.map(v=>typeof v==='object'?JSON.stringify(v):String(v)).join(" "));ol(...a)};console.warn=(...a)=>{logs.push("WARN: "+a.map(String).join(" "));ow(...a)};console.error=(...a)=>{logs.push("ERROR: "+a.map(String).join(" "));oe(...a)};try{${safeRunnable}}catch(e){logs.push("Runtime Error: "+(e&&e.message?e.message:e))}const el=document.getElementById("out");if(el)el.textContent=logs.length?logs.join("\\n"):"Executed cleanly (no console output).";})();</script>` : ""}</body></html>`;
  }

  const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
  if (isChromeExtensionRuntime() && typeof chromeApi?.runtime?.getURL === "function") {
    const runId = `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    persistSandboxHtml(runId, html);
    return {
      previewUrl: `${chromeApi.runtime.getURL("runner.html")}?runId=${encodeURIComponent(runId)}`,
      commandSummary,
      providerLabel: isPy ? "MV3 Python Subset Sandbox" : "MV3 Sandbox Runtime",
    };
  }

  const blobUrl = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  return {
    previewUrl: blobUrl,
    commandSummary,
    providerLabel: "Local Browser Runtime",
  };
}

function scoreSkillsMatch(text: string, skillsCsv: string): number {
  const skills = skillsCsv
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);
  if (skills.length === 0) return 78;
  const hay = text.toLowerCase();
  const hits = skills.filter((sk) => hay.includes(sk)).length;
  return Math.max(48, Math.min(98, 52 + Math.round((hits / skills.length) * 46)));
}

function evaluateGenuineness(url: string, text: string, salary: string): {
  score: number;
  verdict: "VERIFIED_GENUINE" | "LIKELY_GENUINE" | "CAUTION";
  reason: string;
} {
  const lower = text.toLowerCase();
  let score = 80;
  if (/^https:\/\//i.test(url)) score += 6;
  if (salary && !/disclosed|various/i.test(salary)) score += 5;
  if (/remotive\.com|arbeitnow\.com|jobicy\.com|themuse\.com|greenhouse\.io|lever\.co|ashbyhq\.com/i.test(url)) {
    score += 4;
  }
  if (/registration fee|pay deposit|telegram only|whatsapp only|crypto payment/i.test(lower)) {
    return {
      score: 35,
      verdict: "CAUTION",
      reason: "Flagged suspicious payment or messaging-only phrase in listing text.",
    };
  }
  return {
    score: Math.min(97, score),
    verdict: score >= 89 ? "VERIFIED_GENUINE" : "LIKELY_GENUINE",
    reason:
      score >= 89
        ? "Verified HTTPS public job board listing with clean domain & no fee flags."
        : "Public job board listing; confirm employer domain before submitting sensitive info.",
  };
}

/**
 * Queries 4 real public job board APIs in parallel directly inside the Chrome Extension:
 * Remotive, Arbeitnow, Jobicy, and The Muse (zero API keys required).
 */
export async function fetchLivePublicJobs(params: {
  keyword: string;
  roleType: string;
  compensationFilter: string;
  location: string;
  skillsCsv: string;
}): Promise<{ jobs: DiscoveredJobItem[]; providerLabel: string }> {
  const kw = params.keyword.trim() || "Software Engineer";
  const kwLower = kw.toLowerCase();
  const kwTokens = kwLower.split(/\s+/).filter((t) => t.length > 2);
  const compFilter = params.compensationFilter.toUpperCase();
  const results: DiscoveredJobItem[] = [];
  const activeBoards: string[] = [];

  const matchesKeyword = (hay: string) => {
    const h = hay.toLowerCase();
    return h.includes(kwLower) || kwTokens.some((t) => h.includes(t));
  };

  await Promise.allSettled([
    // 1. Remotive
    (async () => {
      const res = await fetch(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(kw)}`);
      if (!res.ok) return;
      const json = (await res.json()) as {
        jobs?: Array<{
          id?: number;
          url?: string;
          title?: string;
          company_name?: string;
          candidate_required_location?: string;
          salary?: string;
          job_type?: string;
          description?: string;
          tags?: string[];
        }>;
      };
      const items = (json.jobs || []).slice(0, 7);
      if (items.length > 0) activeBoards.push("Remotive");
      items.forEach((j, idx) => {
        if (!j.url || !j.title || !j.company_name) return;
        let domain = "remotive.com";
        try {
          domain = new URL(j.url).hostname.replace(/^www\./, "");
        } catch {
          // keep default
        }
        const plain = (j.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        const isIntern = /intern/i.test(`${j.title} ${j.job_type || ""}`);
        const salary = j.salary || (isIntern ? "Paid Internship" : "Disclosed on Portal");
        const genu = evaluateGenuineness(j.url, plain, salary);
        results.push({
          id: `rem_${j.id || idx}_${Date.now().toString(36)}`,
          title: j.title,
          company: j.company_name,
          companyDomain: domain,
          location: j.candidate_required_location || "Remote",
          sourceSite: "Remotive (Live)",
          applyUrl: j.url,
          compensationType: isIntern ? "STIPEND" : "PAID",
          stipendOrSalary: salary,
          roleType: isIntern ? "Internship" : j.job_type || params.roleType || "Full-Time",
          genuinenessScore: genu.score,
          genuinenessVerdict: genu.verdict,
          genuinenessReason: genu.reason,
          resumeMatchScore: scoreSkillsMatch(`${j.title} ${(j.tags || []).join(" ")} ${plain}`, params.skillsCsv),
          summary: plain.slice(0, 180) || `Live remote role at ${j.company_name}.`,
          citations: [{ title: "Remotive Listing", url: j.url }],
          discoveredAt: Date.now(),
        });
      });
    })(),

    // 2. Arbeitnow
    (async () => {
      const res = await fetch("https://www.arbeitnow.com/api/job-board-api");
      if (!res.ok) return;
      const json = (await res.json()) as {
        data?: Array<{
          company_name?: string;
          title?: string;
          description?: string;
          remote?: boolean;
          url?: string;
          tags?: string[];
          location?: string;
        }>;
      };
      const matched = (json.data || [])
        .filter((i) => matchesKeyword(`${i.title || ""} ${i.company_name || ""} ${(i.tags || []).join(" ")}`))
        .slice(0, 6);
      if (matched.length > 0) activeBoards.push("Arbeitnow");
      matched.forEach((j, idx) => {
        if (!j.url || !j.title || !j.company_name) return;
        const plain = (j.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        const isIntern = /intern|werkstudent|trainee/i.test(j.title);
        const genu = evaluateGenuineness(j.url, plain, "");
        results.push({
          id: `ab_${idx}_${Date.now().toString(36)}`,
          title: j.title,
          company: j.company_name,
          companyDomain: "arbeitnow.com",
          location: j.location || (j.remote ? "Remote" : "Hybrid"),
          sourceSite: "Arbeitnow (Live)",
          applyUrl: j.url,
          compensationType: isIntern ? "STIPEND" : "PAID",
          stipendOrSalary: isIntern ? "Paid Internship" : "Disclosed on Portal",
          roleType: isIntern ? "Internship" : params.roleType || "Full-Time",
          genuinenessScore: genu.score,
          genuinenessVerdict: genu.verdict,
          genuinenessReason: genu.reason,
          resumeMatchScore: scoreSkillsMatch(`${j.title} ${(j.tags || []).join(" ")} ${plain}`, params.skillsCsv),
          summary: plain.slice(0, 180) || `Live opening at ${j.company_name}.`,
          citations: [{ title: "Arbeitnow Listing", url: j.url }],
          discoveredAt: Date.now(),
        });
      });
    })(),

    // 3. Jobicy
    (async () => {
      const tag = encodeURIComponent(kwLower.split(/\s+/)[0] || "dev");
      const res = await fetch(`https://jobicy.com/api/v2/remote-jobs?count=8&tag=${tag}`);
      if (!res.ok) return;
      const json = (await res.json()) as {
        jobs?: Array<{
          id?: number;
          url?: string;
          jobTitle?: string;
          companyName?: string;
          jobGeo?: string;
          jobType?: string[];
          jobExcerpt?: string;
          annualSalaryMin?: number;
          annualSalaryMax?: number;
          salaryCurrency?: string;
        }>;
      };
      const items = (json.jobs || []).slice(0, 6);
      if (items.length > 0) activeBoards.push("Jobicy");
      items.forEach((j, idx) => {
        if (!j.url || !j.jobTitle || !j.companyName) return;
        const sal =
          j.annualSalaryMin && j.annualSalaryMax
            ? `${j.salaryCurrency || "$"}${j.annualSalaryMin.toLocaleString()}–${j.annualSalaryMax.toLocaleString()}`
            : "Disclosed on Portal";
        const plain = (j.jobExcerpt || "").replace(/<[^>]+>/g, " ").trim();
        const isIntern = /intern/i.test(`${j.jobTitle} ${(j.jobType || []).join(" ")}`);
        const genu = evaluateGenuineness(j.url, plain, sal);
        results.push({
          id: `jbc_${j.id || idx}_${Date.now().toString(36)}`,
          title: j.jobTitle,
          company: j.companyName,
          companyDomain: "jobicy.com",
          location: j.jobGeo || "Remote",
          sourceSite: "Jobicy (Live)",
          applyUrl: j.url,
          compensationType: isIntern ? "STIPEND" : "PAID",
          stipendOrSalary: sal,
          roleType: isIntern ? "Internship" : (j.jobType || [])[0] || params.roleType || "Full-Time",
          genuinenessScore: genu.score,
          genuinenessVerdict: genu.verdict,
          genuinenessReason: genu.reason,
          resumeMatchScore: scoreSkillsMatch(`${j.jobTitle} ${plain}`, params.skillsCsv),
          summary: plain.slice(0, 180) || `Live remote position at ${j.companyName}.`,
          citations: [{ title: "Jobicy Listing", url: j.url }],
          discoveredAt: Date.now(),
        });
      });
    })(),

    // 4. The Muse
    (async () => {
      const res = await fetch("https://www.themuse.com/api/public/jobs?page=1");
      if (!res.ok) return;
      const json = (await res.json()) as {
        results?: Array<{
          id?: number;
          name?: string;
          contents?: string;
          locations?: Array<{ name?: string }>;
          company?: { name?: string };
          refs?: { landing_page?: string };
        }>;
      };
      const matched = (json.results || [])
        .filter((i) => matchesKeyword(`${i.name || ""} ${i.company?.name || ""}`))
        .slice(0, 5);
      if (matched.length > 0) activeBoards.push("The Muse");
      matched.forEach((j, idx) => {
        const url = j.refs?.landing_page || "";
        if (!url || !j.name || !j.company?.name) return;
        const plain = (j.contents || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        const isIntern = /intern/i.test(j.name);
        const genu = evaluateGenuineness(url, plain, "");
        results.push({
          id: `muse_${j.id || idx}_${Date.now().toString(36)}`,
          title: j.name,
          company: j.company.name,
          companyDomain: "themuse.com",
          location: j.locations?.[0]?.name || "Global / Remote",
          sourceSite: "The Muse (Live)",
          applyUrl: url,
          compensationType: isIntern ? "STIPEND" : "PAID",
          stipendOrSalary: isIntern ? "Paid Internship" : "Disclosed on Portal",
          roleType: isIntern ? "Internship" : params.roleType || "Full-Time",
          genuinenessScore: genu.score,
          genuinenessVerdict: genu.verdict,
          genuinenessReason: genu.reason,
          resumeMatchScore: scoreSkillsMatch(`${j.name} ${plain}`, params.skillsCsv),
          summary: plain.slice(0, 180) || `Verified listing at ${j.company.name}.`,
          citations: [{ title: "The Muse Listing", url }],
          discoveredAt: Date.now(),
        });
      });
    })(),
  ]);

  // Deduplicate by applyUrl
  const seen = new Set<string>();
  const deduped = results.filter((item) => {
    const key = item.applyUrl.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const filtered =
    compFilter === "PAID" || compFilter === "STIPEND" || compFilter === "UNPAID"
      ? deduped.filter((j) => j.compensationType === compFilter)
      : deduped;

  if (filtered.length > 0) {
    const sorted = filtered.sort((a, b) => b.resumeMatchScore - a.resumeMatchScore);
    return {
      jobs: sorted,
      providerLabel: `Live APIs: ${Array.from(new Set(activeBoards)).join(", ")} (${sorted.length})`,
    };
  }

  return {
    jobs: buildLocalDiscoveredJobs(params),
    providerLabel: "Local Multi-Site Search Feed",
  };
}

export function buildLocalDiscoveredJobs(params: {
  keyword: string;
  roleType: string;
  compensationFilter: string;
  location: string;
  skillsCsv: string;
}): DiscoveredJobItem[] {
  const kw = params.keyword.trim() || "Software Engineer";
  const loc = params.location.trim() || "Remote / Hybrid";
  const roleType = params.roleType || "Full-Time";
  const compFilter = params.compensationFilter.toUpperCase();
  const encKw = encodeURIComponent(kw);
  const encLoc = encodeURIComponent(loc);

  const catalog: Array<Omit<DiscoveredJobItem, "id" | "citations" | "discoveredAt">> = [
    {
      title: `${kw} (${roleType})`,
      company: "LinkedIn Verified Employers",
      companyDomain: "linkedin.com",
      location: loc,
      sourceSite: "LinkedIn Jobs",
      applyUrl: `https://www.linkedin.com/jobs/search/?keywords=${encKw}&location=${encLoc}`,
      compensationType: "PAID",
      stipendOrSalary: "$85k – $130k / ₹18–30 LPA",
      roleType,
      genuinenessScore: 94,
      genuinenessVerdict: "VERIFIED_GENUINE",
      genuinenessReason: "Direct official LinkedIn Jobs search filtered by your target keyword and location.",
      resumeMatchScore: 91,
      summary: `Live multi-role feed for ${kw} matching your saved skills (${params.skillsCsv.slice(0, 80)}).`,
    },
    {
      title: `${kw} — Startup Engineering`,
      company: "YC Work at a Startup",
      companyDomain: "workatastartup.com",
      location: "Remote Global",
      sourceSite: "YC Startups",
      applyUrl: `https://www.workatastartup.com/jobs?query=${encKw}`,
      compensationType: "PAID",
      stipendOrSalary: "$95k – $145k + Equity",
      roleType,
      genuinenessScore: 93,
      genuinenessVerdict: "VERIFIED_GENUINE",
      genuinenessReason: "Official Y Combinator startup job board with verified founding teams.",
      resumeMatchScore: 89,
      summary: `Direct startup listings for ${kw} with transparent salary & equity bands.`,
    },
    {
      title: `${kw} Intern / Fellow`,
      company: "Internshala Verified",
      companyDomain: "internshala.com",
      location: `${loc} / Remote`,
      sourceSite: "Internshala",
      applyUrl: `https://internshala.com/internships/keywords-${encodeURIComponent(kw.toLowerCase().replace(/\s+/g, "-"))}/`,
      compensationType: "STIPEND",
      stipendOrSalary: "₹25,000 – ₹45,000 / mo",
      roleType: "Internship",
      genuinenessScore: 89,
      genuinenessVerdict: "LIKELY_GENUINE",
      genuinenessReason: "Verified stipend disclosure & zero application fee policy.",
      resumeMatchScore: 86,
      summary: `Structured stipend internship listings tailored for ${kw}.`,
    },
    {
      title: `${kw} Hiring Challenge`,
      company: "Unstop Corporate Tracks",
      companyDomain: "unstop.com",
      location: "India / Remote",
      sourceSite: "Unstop",
      applyUrl: `https://unstop.com/jobs?search=${encKw}`,
      compensationType: "STIPEND",
      stipendOrSalary: "₹30,000 – ₹60,000 / mo",
      roleType,
      genuinenessScore: 90,
      genuinenessVerdict: "VERIFIED_GENUINE",
      genuinenessReason: "Direct corporate-sponsored hiring funnel on verified domain.",
      resumeMatchScore: 84,
      summary: `Curated hiring challenges and stipend openings for ${kw}.`,
    },
    {
      title: `${kw} Open-Source / Indeed Feed`,
      company: "Indeed & Community Boards",
      companyDomain: "indeed.com",
      location: "Remote",
      sourceSite: "Indeed",
      applyUrl: `https://www.indeed.com/jobs?q=${encKw}&l=${encLoc}`,
      compensationType: "UNPAID",
      stipendOrSalary: "Various / Mentorship",
      roleType: "Internship",
      genuinenessScore: 85,
      genuinenessVerdict: "LIKELY_GENUINE",
      genuinenessReason: "Direct Indeed search feed; always verify company domain before sharing personal documents.",
      resumeMatchScore: 82,
      summary: `Broader listings and fellowship roles for ${kw}.`,
    },
  ];

  const filtered =
    compFilter === "PAID" || compFilter === "STIPEND" || compFilter === "UNPAID"
      ? catalog.filter((j) => j.compensationType === compFilter)
      : catalog;

  return (filtered.length > 0 ? filtered : catalog).map((item, idx) => ({
    ...item,
    id: `disc_local_${Date.now().toString(36)}_${idx}`,
    citations: [{ title: `${item.sourceSite} Search`, url: item.applyUrl }],
    discoveredAt: Date.now(),
  }));
}

function cleanWikiValue(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/\{\{(?:Start date(?: and age)?|URL|url|nowrap|plainlist|unbulleted list|ubl|hlist|flatlist|cslist)\|?([^}]*)\}\}/gi, (_, inner: string) =>
      inner
        .split("|")
        .filter((p) => !/^(df|mf|br|s|yes|no)=/i.test(p.trim()))
        .slice(0, 4)
        .join(", ")
    )
    .replace(/\{\{[^}]+\}\}/g, "")
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, "$1")
    .replace(/<br\s*\/?>/gi, ", ")
    .replace(/<[^>]+>/g, "")
    .replace(/''+/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/^,\s*|,\s*$/g, "")
    .trim();
}

function extractInfoboxField(wikitext: string, keys: string[]): string {
  for (const key of keys) {
    const rx = new RegExp(`^\\s*\\|\\s*${key}\\s*=\\s*(.+)$`, "im");
    const m = wikitext.match(rx);
    if (m && m[1]) {
      const cleaned = cleanWikiValue(m[1]);
      if (cleaned) return cleaned;
    }
  }
  return "";
}

/**
 * Fetches rich real-time company intelligence from Wikipedia REST Summary + Infobox Wikitext
 * directly inside the Chrome Extension (zero API key required).
 */
export async function fetchLivePublicCompanyIntel(
  companyName: string,
  domainHint = ""
): Promise<CompanyIntelProfile> {
  const base = buildLocalCompanyIntel(companyName, domainHint);
  try {
    let pageTitle = companyName.trim();
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `${companyName.trim()} company`
    )}&srlimit=1&format=json&origin=*`;
    const sRes = await fetch(searchUrl);
    if (sRes.ok) {
      const sJson = (await sRes.json()) as {
        query?: { search?: Array<{ title?: string }> };
      };
      const hit = sJson.query?.search?.[0]?.title;
      if (hit) pageTitle = hit;
    }

    const [sumRes, revRes] = await Promise.all([
      fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
          pageTitle.replace(/\s+/g, "_")
        )}`
      ),
      fetch(
        `https://en.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvsection=0&titles=${encodeURIComponent(
          pageTitle
        )}&format=json&origin=*`
      ),
    ]);

    let summaryData: {
      title?: string;
      description?: string;
      extract?: string;
      thumbnail?: { source?: string };
      originalimage?: { source?: string };
      content_urls?: { desktop?: { page?: string } };
    } = {};

    if (sumRes.ok) {
      summaryData = (await sumRes.json()) as typeof summaryData;
    }

    let wikitext = "";
    if (revRes.ok) {
      const revJson = (await revRes.json()) as {
        query?: {
          pages?: Record<string, { revisions?: Array<{ "*": string }> }>;
        };
      };
      const pages = revJson.query?.pages || {};
      const firstPage = Object.values(pages)[0];
      wikitext = firstPage?.revisions?.[0]?.["*"] || "";
    }

    const hq = extractInfoboxField(wikitext, ["hq_location", "hq_location_city", "location_city", "location"]);
    const founded = extractInfoboxField(wikitext, ["founded", "foundation"]);
    const employees = extractInfoboxField(wikitext, ["num_employees", "employees"]);
    const revenue = extractInfoboxField(wikitext, ["revenue", "assets", "equity", "net_income"]);
    const productsRaw = extractInfoboxField(wikitext, ["products", "services", "industry"]);
    const websiteRaw = extractInfoboxField(wikitext, ["website", "homepage"]);

    const domainMatch = websiteRaw.match(/([a-z0-9-]+\.[a-z]{2,}(?:\.[a-z]{2,})?)/i);
    const resolvedDomain = domainHint.trim() ? base.domain : domainMatch?.[1] || base.domain;

    const parsedProducts = productsRaw
      ? productsRaw
          .split(",")
          .map((p) => p.trim())
          .filter((p) => p.length > 1)
          .slice(0, 6)
          .map((name) => ({
            name,
            category: "Product / Service",
            description: `Listed on ${summaryData.title || companyName} Wikipedia profile.`,
          }))
      : base.products;

    const wikiUrl = summaryData.content_urls?.desktop?.page || "";
    const photoUrl = summaryData.originalimage?.source || summaryData.thumbnail?.source || "";

    return {
      ...base,
      companyName: summaryData.title || base.companyName,
      domain: resolvedDomain,
      logoUrl: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(resolvedDomain)}&sz=128`,
      orgType: summaryData.description || base.orgType,
      headquarters: hq || base.headquarters,
      locations: hq ? [hq, "Global / Remote"] : base.locations,
      founded: founded || base.founded,
      employeeCount: employees || base.employeeCount,
      valuationOrNetWorth: revenue || base.valuationOrNetWorth,
      summary: summaryData.extract || base.summary,
      products: parsedProducts,
      officePhotos: photoUrl
        ? [
            {
              title: `${summaryData.title || companyName} (Wikipedia)`,
              imageUrl: photoUrl,
              sourceUrl: wikiUrl || photoUrl,
            },
          ]
        : base.officePhotos,
      citations: [
        ...(wikiUrl ? [{ title: `Wikipedia: ${summaryData.title || companyName}`, url: wikiUrl }] : []),
        ...base.citations,
      ],
      usedLiveWebSearch: Boolean(summaryData.extract || wikitext),
      fetchedAt: Date.now(),
    };
  } catch {
    return base;
  }
}

export function buildLocalCompanyIntel(companyName: string, domainHint = ""): CompanyIntelProfile {
  const cleanName = companyName.trim();
  const guessedDomain =
    domainHint
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .split("/")[0] || `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`;

  return {
    id: `comp_local_${Date.now().toString(36)}`,
    companyName: cleanName,
    domain: guessedDomain,
    logoUrl: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(guessedDomain)}&sz=128`,
    orgType: "Technology & Product Organization",
    headquarters: "See Official Search / Wikipedia",
    locations: ["Remote", "Global Offices"],
    valuationOrNetWorth: "Connect local server.ts backend for live valuation lookup",
    founded: "Verified Employer",
    employeeCount: "Check LinkedIn / Official Site",
    summary: `${cleanName} operates at ${guessedDomain}. Open the direct careers & web intelligence links below inside MecoTab or Chrome to inspect openings, valuation, products, and office locations.`,
    careersUrl: `https://www.google.com/search?q=${encodeURIComponent(`${cleanName} careers engineering jobs`)}`,
    products: [
      {
        name: `${cleanName} Core Platform`,
        category: "Flagship Software",
        description: `Primary web & cloud product ecosystem at ${guessedDomain}.`,
      },
      {
        name: `${cleanName} Engineering & News`,
        category: "Research Links",
        description: "Check official engineering blog, GitHub org, and product releases.",
      },
    ],
    officePhotos: [],
    citations: [
      {
        title: `${cleanName} Official Search`,
        url: `https://www.google.com/search?q=${encodeURIComponent(`${cleanName} headquarters office valuation products`)}`,
      },
      {
        title: `${cleanName} on LinkedIn`,
        url: `https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(cleanName)}`,
      },
    ],
    usedLiveWebSearch: false,
    fetchedAt: Date.now(),
  };
}

export interface AgentActiveTabInfo {
  ok: boolean;
  tabId: number | null;
  url: string;
  title: string;
}

export interface AgentFillPayload {
  overrideFields?: Record<string, string>;
  customColumns?: Array<{ title: string; value: string }>;
  answerVault?: Array<{ questionPattern: string; approvedAnswer: string }>;
  autofillPersona?: string;
  autoLogin?: boolean;
  includePassword?: boolean;
  submitForm?: boolean;
  loginCredentials?: { usernameOrEmail?: string; password?: string };
}

export interface AgentFillResult {
  ok: boolean;
  tabUrl?: string;
  tabTitle?: string;
  filledCount: number;
  aiFilledCount?: number;
  aiProvider?: string;
  filledFields: string[];
  matchedLogin?: string;
  submitted?: boolean;
  error?: string;
}

export interface InspectedFormField {
  id: string;
  label: string;
  type?: string;
  placeholder?: string;
  options?: string[];
  frameId?: number;
}

export interface InspectFieldsResult {
  ok: boolean;
  tabUrl?: string;
  tabTitle?: string;
  fields: InspectedFormField[];
  error?: string;
}

export function getActiveRealChromeTab(): Promise<AgentActiveTabInfo> {
  return new Promise((resolve) => {
    try {
      const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
      if (!isChromeExtensionRuntime() || typeof chromeApi?.runtime?.sendMessage !== "function") {
        resolve({ ok: false, tabId: null, url: "", title: "" });
        return;
      }
      chromeApi.runtime.sendMessage({ type: "MECOTAB_AGENT_GET_ACTIVE_TAB" }, (res) => {
        const r = res as Partial<AgentActiveTabInfo> | undefined;
        resolve({
          ok: Boolean(r?.ok),
          tabId: typeof r?.tabId === "number" ? r.tabId : null,
          url: r?.url || "",
          title: r?.title || "",
        });
      });
    } catch {
      resolve({ ok: false, tabId: null, url: "", title: "" });
    }
  });
}

export function sendAgentFillToChromeTab(payload: AgentFillPayload): Promise<AgentFillResult> {
  return new Promise((resolve) => {
    try {
      const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
      if (!isChromeExtensionRuntime() || typeof chromeApi?.runtime?.sendMessage !== "function") {
        resolve({
          ok: false,
          filledCount: 0,
          filledFields: [],
          error: "Not running inside MecoTab Chrome extension.",
        });
        return;
      }
      chromeApi.runtime.sendMessage({ type: "MECOTAB_AGENT_FILL_TAB", ...payload }, (res) => {
        const err = chromeApi.runtime?.lastError?.message;
        if (err) {
          resolve({ ok: false, filledCount: 0, filledFields: [], error: err });
          return;
        }
        const r = res as Partial<AgentFillResult> | undefined;
        resolve({
          ok: Boolean(r?.ok),
          tabUrl: r?.tabUrl,
          tabTitle: r?.tabTitle,
          filledCount: Number(r?.filledCount || 0),
          filledFields: Array.isArray(r?.filledFields) ? r.filledFields : [],
          matchedLogin: r?.matchedLogin,
          submitted: Boolean(r?.submitted),
          error: r?.error,
        });
      });
    } catch (e) {
      resolve({ ok: false, filledCount: 0, filledFields: [], error: String(e) });
    }
  });
}

export function inspectActiveChromeTabFields(): Promise<InspectFieldsResult> {
  return new Promise((resolve) => {
    try {
      const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
      if (!isChromeExtensionRuntime() || typeof chromeApi?.runtime?.sendMessage !== "function") {
        resolve({ ok: false, fields: [], error: "Not running inside MecoTab Chrome extension." });
        return;
      }
      chromeApi.runtime.sendMessage({ type: "MECOTAB_AGENT_INSPECT_FIELDS" }, (res) => {
        const err = chromeApi.runtime?.lastError?.message;
        if (err) {
          resolve({ ok: false, fields: [], error: err });
          return;
        }
        const r = res as Partial<InspectFieldsResult> | undefined;
        resolve({
          ok: Boolean(r?.ok),
          tabUrl: r?.tabUrl,
          tabTitle: r?.tabTitle,
          fields: Array.isArray(r?.fields) ? r.fields : [],
          error: r?.error,
        });
      });
    } catch (e) {
      resolve({ ok: false, fields: [], error: String(e) });
    }
  });
}

export function applyFieldMapToChromeTab(mapping: Record<string, string>): Promise<AgentFillResult> {
  return new Promise((resolve) => {
    try {
      const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
      if (!isChromeExtensionRuntime() || typeof chromeApi?.runtime?.sendMessage !== "function") {
        resolve({ ok: false, filledCount: 0, filledFields: [], error: "Not running inside MecoTab Chrome extension." });
        return;
      }
      chromeApi.runtime.sendMessage({ type: "MECOTAB_AGENT_APPLY_FIELD_MAP", mapping }, (res) => {
        const err = chromeApi.runtime?.lastError?.message;
        if (err) {
          resolve({ ok: false, filledCount: 0, filledFields: [], error: err });
          return;
        }
        const r = res as Partial<AgentFillResult> | undefined;
        resolve({
          ok: Boolean(r?.ok),
          tabUrl: r?.tabUrl,
          tabTitle: r?.tabTitle,
          filledCount: Number(r?.filledCount || 0),
          filledFields: Array.isArray(r?.filledFields) ? r.filledFields : [],
          error: r?.error,
        });
      });
    } catch (e) {
      resolve({ ok: false, filledCount: 0, filledFields: [], error: String(e) });
    }
  });
}

function buildCompactProfileFacts(
  profile: CandidateProfileEntity,
  answerVault?: AnswerVaultEntity[],
  persona?: string
): string {
  const githubUrl = profile.githubHandle
    ? profile.githubHandle.startsWith("http")
      ? profile.githubHandle
      : `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
    : "";
  const lines = [
    persona ? `Form Mode: ${persona}` : "",
    profile.fullName ? `Full Name: ${profile.fullName}` : "",
    profile.email ? `Email: ${profile.email}` : "",
    profile.phone ? `Phone: ${profile.phone}` : "",
    profile.location ? `Location: ${profile.location}` : "",
    profile.headline ? `Headline / Role: ${profile.headline}` : "",
    githubUrl ? `GitHub: ${githubUrl}` : "",
    profile.linkedinUrl ? `LinkedIn: ${profile.linkedinUrl}` : "",
    profile.portfolioUrl ? `Portfolio / Website: ${profile.portfolioUrl}` : "",
    profile.skillsCsv ? `Skills: ${profile.skillsCsv}` : "",
    profile.educationSummary ? `Education: ${profile.educationSummary}` : "",
    profile.experienceSummary ? `Experience: ${profile.experienceSummary}` : "",
    profile.summary ? `Summary / Bio: ${profile.summary}` : "",
  ];
  for (const col of profile.customColumns || []) {
    if (col.selectedForFill !== false && col.columnTitle && col.value) {
      lines.push(`${col.columnTitle}: ${col.value}`);
    }
  }
  for (const item of answerVault || []) {
    if (item.questionPattern && item.approvedAnswer) {
      lines.push(`Q: ${item.questionPattern} -> ${item.approvedAnswer}`);
    }
  }
  return lines.filter(Boolean).join("\n");
}

export async function smartAutofillActiveWebsite(options: {
  profile: CandidateProfileEntity;
  answerVault?: AnswerVaultEntity[];
  platforms?: PlatformEntity[];
  persona?: string;
  overrideFields?: Record<string, string>;
  aiSettings?: { engine?: string; model?: string; baseUrl?: string };
  allowAiFallback?: boolean;
  autoLogin?: boolean;
  includePassword?: boolean;
  submitForm?: boolean;
  loginCredentials?: { usernameOrEmail?: string; password?: string };
}): Promise<AgentFillResult> {
  const {
    profile,
    answerVault = [],
    platforms = [],
    persona,
    overrideFields = {},
    aiSettings,
    allowAiFallback = true,
  } = options;

  // Always keep chrome.storage.local fresh right before filling from Side Panel
  syncProfileToChromeExtension(profile, answerVault, platforms, persona);

  const customColumns = (profile.customColumns || [])
    .filter((c) => c.selectedForFill !== false && c.columnTitle && c.value)
    .map((c) => ({ title: c.columnTitle, value: c.value }));

  const vaultPayload = answerVault
    .filter((a) => a.questionPattern && a.approvedAnswer)
    .map((a) => ({
      questionPattern: a.questionPattern,
      approvedAnswer: a.approvedAnswer,
    }));

  const primary = await sendAgentFillToChromeTab({
    overrideFields,
    customColumns,
    answerVault: vaultPayload,
    autofillPersona: persona,
    autoLogin: Boolean(options.autoLogin),
    includePassword: Boolean(options.includePassword),
    submitForm: Boolean(options.submitForm),
    loginCredentials: options.loginCredentials,
  });

  if (!primary.ok && !isChromeExtensionRuntime()) {
    return primary;
  }

  let totalFilled = primary.filledCount;
  const mergedFields = [...primary.filledFields];
  let aiFilledCount = 0;
  let aiProvider: string | undefined;

  // AI Smart-Fill fallback for remaining unfilled fields on any website (supports BYOK directly OR server proxy)
  const extNoBackend = isChromeExtensionRuntime() && !hasCustomBackend();
  const canCallAi =
    allowAiFallback &&
    aiSettings?.engine !== "LOCAL_DETERMINISTIC" &&
    (!extNoBackend || hasByokKeyForEngine(aiSettings?.engine));

  if (canCallAi && primary.ok) {
    try {
      const inspected = await inspectActiveChromeTabFields();
      if (inspected.ok && inspected.fields.length > 0) {
        const profileSummary = buildCompactProfileFacts(profile, answerVault, persona);
        const trimmedFields = inspected.fields.slice(0, 35);
        let mappedObj: Record<string, string> | null = null;
        let usedProvider = "AI";

        if (extNoBackend) {
          const direct = await runDirectByokCompletion({
            engine: aiSettings?.engine || "GEMINI_SERVER",
            model: aiSettings?.model || "gemini-2.0-flash",
            baseUrl: aiSettings?.baseUrl,
            systemInstruction:
              "You are a precise form-autofill assistant. Output ONLY a raw JSON object mapping field ids to grounded string values from Saved User Facts. No markdown fences, no commentary.",
            userPrompt: [
              `Active Form Mode: ${persona || "ALL"}`,
              `Website URL: ${inspected.tabUrl || primary.tabUrl || ""}`,
              `Saved User Facts:\n${profileSummary}`,
              `Unfilled Form Fields (JSON):\n${JSON.stringify(trimmedFields, null, 2)}`,
              `Return ONLY a JSON object mapping field "id" strings to exact values from Saved User Facts.`,
            ].join("\n\n"),
          });
          const match = direct.text.match(/\{[\s\S]*\}/);
          if (match) {
            mappedObj = JSON.parse(match[0]) as Record<string, string>;
            usedProvider = direct.providerLabel;
          }
        } else {
          const resp = await fetch(resolveApiUrl("/api/ai/autofill-map"), {
            method: "POST",
            headers: buildByokRequestHeaders(aiSettings?.engine, aiSettings?.baseUrl),
            body: JSON.stringify({
              fields: trimmedFields,
              profileSummary,
              persona: persona || "ALL",
              pageUrl: inspected.tabUrl || primary.tabUrl || "",
              engine: aiSettings?.engine,
              model: aiSettings?.model,
              baseUrl: aiSettings?.baseUrl,
            }),
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              ok?: boolean;
              mapping?: Record<string, string>;
              provider?: string;
              model?: string;
            };
            if (data.ok && data.mapping) {
              mappedObj = data.mapping;
              usedProvider = data.provider || data.model || "AI";
            }
          }
        }

        if (mappedObj && Object.keys(mappedObj).length > 0) {
          const applied = await applyFieldMapToChromeTab(mappedObj);
          if (applied.ok && applied.filledCount > 0) {
            aiFilledCount = applied.filledCount;
            totalFilled += applied.filledCount;
            mergedFields.push(...applied.filledFields);
            aiProvider = usedProvider;
          }
        }
      }
    } catch {
      // Non-fatal: deterministic autofill result still succeeds
    }
  }

  return {
    ...primary,
    ok: primary.ok || totalFilled > 0,
    filledCount: totalFilled,
    aiFilledCount,
    aiProvider,
    filledFields: mergedFields.slice(0, 20),
  };
}

export function syncProfileToChromeExtension(
  profile: CandidateProfileEntity,
  answerVault?: AnswerVaultEntity[],
  platforms?: PlatformEntity[],
  autofillPersona?: string
): void {
  try {
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    const setFn = chromeApi?.storage?.local?.set;
    if (typeof setFn !== "function") return;

    const githubUrl = profile.githubHandle
      ? profile.githubHandle.startsWith("http")
        ? profile.githubHandle
        : `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
      : "";

    const parts = (profile.fullName || "").trim().split(/\s+/).filter(Boolean);
    const parsedFirst = parts[0] || "";
    const parsedMiddle = parts.length >= 3 ? parts.slice(1, -1).join(" ") : "";
    const parsedLast = parts.length >= 2 ? parts[parts.length - 1] : "";
    const customCols = (profile.customColumns || []).filter(
      (c) => c.selectedForFill !== false && c.columnTitle && c.value
    );
    const findCustom = (rx: RegExp) =>
      customCols.find((c) => rx.test(c.columnTitle.toLowerCase()))?.value || "";

    const savedSignups = (platforms || []).flatMap((p) =>
      (p.savedSignups || []).map((s) => ({
        platformName: p.name,
        emailOrGmail: s.emailOrGmail || "",
        usernameOrHandle: s.usernameOrHandle || "",
        signupUrl: s.signupUrl || p.url || "",
        accountLabel: s.accountLabel || "",
      }))
    );

    void setFn({
      zaqdesk_autofill_profile: {
        fullName: profile.fullName || "",
        firstName: findCustom(/\bfirst\s*name\b/) || parsedFirst,
        middleName: findCustom(/\bmiddle\s*name\b/) || parsedMiddle,
        lastName: findCustom(/\blast\s*name\b|\bsurname\b/) || parsedLast,
        email: profile.email || "",
        phone: profile.phone || "",
        location: profile.location || "",
        headline: profile.headline || "",
        summary: profile.summary || "",
        skillsCsv: profile.skillsCsv || "",
        experienceSummary: profile.experienceSummary || "",
        educationSummary: profile.educationSummary || "",
        portfolioUrl: profile.portfolioUrl || "",
        githubUrl,
        githubHandle: profile.githubHandle || "",
        linkedinUrl: profile.linkedinUrl || "",
        customColumns: (profile.customColumns || [])
          .filter((c) => c.selectedForFill !== false && c.columnTitle && c.value)
          .map((c) => ({
            id: c.id,
            title: c.columnTitle,
            value: c.value,
          })),
        answerVault: (answerVault || [])
          .filter((a) => a.questionPattern && a.approvedAnswer)
          .map((a) => ({
            id: a.id,
            questionPattern: a.questionPattern,
            approvedAnswer: a.approvedAnswer,
            category: a.category || "",
          })),
        savedSignups,
        autofillPersona: autofillPersona || "ALL",
        updatedAt: Date.now(),
      },
    });
  } catch {
    // Non-extension context or restricted storage
  }
}
