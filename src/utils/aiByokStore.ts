import { AiSynthesisEngine } from "../types/nexus";

export type ByokProviderKey = "gemini" | "groq" | "openai" | "custom";

export interface ByokKeysMap {
  gemini: string;
  groq: string;
  openai: string;
  custom: string;
  customBaseUrl: string;
}

const STORAGE_KEY = "mecotab_ai_byok_keys_v1";
const EVENT_NAME = "mecotab-byok-updated";

export const EMPTY_BYOK_KEYS: ByokKeysMap = {
  gemini: "",
  groq: "",
  openai: "",
  custom: "",
  customBaseUrl: "",
};

export function engineToByokProvider(engine?: string | AiSynthesisEngine): ByokProviderKey | null {
  switch (engine) {
    case AiSynthesisEngine.GEMINI_SERVER:
    case "GEMINI_SERVER":
      return "gemini";
    case AiSynthesisEngine.GROQ_SERVER:
    case "GROQ_SERVER":
      return "groq";
    case AiSynthesisEngine.OPENAI_SERVER:
    case "OPENAI_SERVER":
      return "openai";
    case AiSynthesisEngine.CUSTOM_COMPAT_SERVER:
    case "CUSTOM_COMPAT_SERVER":
      return "custom";
    default:
      return null;
  }
}

export const BYOK_PROVIDER_DOCS: Record<
  ByokProviderKey,
  { label: string; keyHint: string; keyUrl: string; envVar: string }
> = {
  gemini: {
    label: "Google Gemini",
    keyHint: "AIzaSy...",
    keyUrl: "https://aistudio.google.com/apikey",
    envVar: "GEMINI_API_KEY",
  },
  groq: {
    label: "Groq",
    keyHint: "gsk_...",
    keyUrl: "https://console.groq.com/keys",
    envVar: "GROQ_API_KEY",
  },
  openai: {
    label: "OpenAI",
    keyHint: "sk-...",
    keyUrl: "https://platform.openai.com/api-keys",
    envVar: "OPENAI_API_KEY",
  },
  custom: {
    label: "Custom / Ollama",
    keyHint: "Optional bearer token (sk-or-...)",
    keyUrl: "https://openrouter.ai/keys",
    envVar: "CUSTOM_AI_API_KEY",
  },
};

export function getByokKeys(): ByokKeysMap {
  if (typeof window === "undefined") return { ...EMPTY_BYOK_KEYS };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_BYOK_KEYS };
    const parsed = JSON.parse(raw) as Partial<ByokKeysMap>;
    return {
      gemini: typeof parsed.gemini === "string" ? parsed.gemini.trim() : "",
      groq: typeof parsed.groq === "string" ? parsed.groq.trim() : "",
      openai: typeof parsed.openai === "string" ? parsed.openai.trim() : "",
      custom: typeof parsed.custom === "string" ? parsed.custom.trim() : "",
      customBaseUrl: typeof parsed.customBaseUrl === "string" ? parsed.customBaseUrl.trim() : "",
    };
  } catch {
    return { ...EMPTY_BYOK_KEYS };
  }
}

export function setByokKey(provider: ByokProviderKey, value: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = getByokKeys();
    current[provider] = value.trim();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore storage errors
  }
}

export function setByokCustomBaseUrl(baseUrl: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = getByokKeys();
    current.customBaseUrl = baseUrl.trim();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore storage errors
  }
}

export function clearByokKey(provider: ByokProviderKey): void {
  setByokKey(provider, "");
}

export function clearAllByokKeys(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore storage errors
  }
}

export function getByokKeyForEngine(engine?: string | AiSynthesisEngine): string {
  const provider = engineToByokProvider(engine);
  if (!provider) return "";
  return getByokKeys()[provider];
}

export function hasByokKeyForEngine(engine?: string | AiSynthesisEngine): boolean {
  return Boolean(getByokKeyForEngine(engine));
}

export function subscribeByokKeys(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => cb();
  window.addEventListener(EVENT_NAME, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVENT_NAME, handler);
    window.removeEventListener("storage", handler);
  };
}

/**
 * Returns HTTP headers attaching the user's local BYOK key (if configured)
 * for per-request stateless proxy forwarding. Never persisted server-side.
 */
export function buildByokRequestHeaders(
  engine?: string | AiSynthesisEngine,
  explicitBaseUrl?: string
): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const keys = getByokKeys();
  const provider = engineToByokProvider(engine);

  if (provider) {
    const activeKey = keys[provider];
    if (activeKey) headers["x-byok-api-key"] = activeKey;
    if (provider === "custom") {
      const resolvedUrl = (explicitBaseUrl || keys.customBaseUrl || "").trim();
      if (resolvedUrl) headers["x-byok-base-url"] = resolvedUrl;
    }
  } else {
    // When no specific engine is passed (e.g. jobs/discover, company/intel), forward Gemini BYOK if set
    if (keys.gemini) headers["x-byok-api-key"] = keys.gemini;
  }

  return headers;
}

/**
 * Direct browser-side BYOK completion used inside the standalone Chrome Extension
 * when no companion server.ts backend URL is configured.
 */
export async function runDirectByokCompletion(params: {
  engine: AiSynthesisEngine | string;
  model: string;
  baseUrl?: string;
  systemInstruction: string;
  userPrompt: string;
}): Promise<{ text: string; providerLabel: string; model: string }> {
  const keys = getByokKeys();
  const provider = engineToByokProvider(params.engine);

  if (!provider) {
    throw new Error("Offline engine selected.");
  }

  if (provider === "gemini") {
    const apiKey = keys.gemini;
    if (!apiKey) throw new Error("Add your Gemini BYOK API key in Settings → AI Provider.");
    const model = (params.model || "gemini-2.0-flash").trim();
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: params.systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: params.userPrompt }] }],
        }),
      }
    );
    const data = (await res.json().catch(() => ({}))) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(data.error?.message || `Gemini returned HTTP ${res.status}`);
    }
    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("")
        .trim() || "";
    if (!text) throw new Error("Empty response from Gemini.");
    return { text, providerLabel: "Google Gemini (BYOK)", model };
  }

  const baseUrl =
    provider === "groq"
      ? "https://api.groq.com/openai/v1"
      : provider === "openai"
      ? "https://api.openai.com/v1"
      : (params.baseUrl || keys.customBaseUrl || "http://localhost:11434/v1").replace(/\/+$/, "");

  const apiKey = keys[provider];
  const label =
    provider === "groq"
      ? "Groq (BYOK)"
      : provider === "openai"
      ? "OpenAI (BYOK)"
      : "Custom AI (BYOK)";

  if ((provider === "groq" || provider === "openai") && !apiKey) {
    throw new Error(`Add your ${BYOK_PROVIDER_DOCS[provider].label} BYOK API key in Settings → AI Provider.`);
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const model =
    (params.model || "").trim() ||
    (provider === "groq"
      ? "llama-3.3-70b-versatile"
      : provider === "openai"
      ? "gpt-4o-mini"
      : "llama3.2");

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: params.systemInstruction },
        { role: "user", content: params.userPrompt },
      ],
      temperature: 0.4,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data.error?.message || `${label} returned HTTP ${res.status}`);
  }
  const text = data.choices?.[0]?.message?.content?.trim() || "";
  if (!text) throw new Error(`Empty response from ${label}.`);
  return { text, providerLabel: label, model };
}
