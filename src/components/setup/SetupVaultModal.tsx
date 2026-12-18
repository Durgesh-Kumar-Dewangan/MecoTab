import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FileDown,
  FileUp,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { AiBillingTier, AiSynthesisEngine, AppThemeMode } from "../../types/nexus";
import { AI_PROVIDER_PRESETS } from "../../data/seedData";
import { formatActiveAiLabel } from "../../utils/aiAndGmail";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

interface ProviderSecretStatus {
  gemini: boolean;
  groq: boolean;
  openai: boolean;
  customKey: boolean;
  customBaseUrl: string;
}

const PROVIDER_TABS: Array<{
  engine: AiSynthesisEngine;
  label: string;
  envVar: string;
}> = [
  { engine: AiSynthesisEngine.GEMINI_SERVER, label: "Google Gemini", envVar: "GEMINI_API_KEY" },
  { engine: AiSynthesisEngine.GROQ_SERVER, label: "Groq", envVar: "GROQ_API_KEY" },
  { engine: AiSynthesisEngine.OPENAI_SERVER, label: "OpenAI", envVar: "OPENAI_API_KEY" },
  {
    engine: AiSynthesisEngine.CUSTOM_COMPAT_SERVER,
    label: "Custom / Ollama",
    envVar: "CUSTOM_AI_API_KEY",
  },
  {
    engine: AiSynthesisEngine.LOCAL_DETERMINISTIC,
    label: "Offline Engine",
    envVar: "None Required",
  },
];

export const SetupVaultModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    settings,
    setThemeMode,
    setAiConfiguration,
    testActiveAiConnection,
    saveGmailOAuth,
    disconnectGmailOAuth,
    buildConsentUrl,
    exportVaultAsPdf,
    exportVaultAsJson,
    importVaultFile,
    exportCompletePlatformSnapshot,
    restoreCompletePlatformFromFile,
    resetPlatformLocalData,
    lastAutoSavedAt,
  } = useNexus();

  const [confirmReset, setConfirmReset] = useState(false);
  const fullRestoreRef = useRef<HTMLInputElement>(null);

  const [gmailClientId, setGmailClientId] = useState(settings.gmailClientId);
  const [gmailRedirectUri, setGmailRedirectUri] = useState(
    settings.gmailRedirectUri ||
      (typeof window !== "undefined" ? `${window.location.origin}/` : "http://localhost:3000/")
  );
  const [gmailEmail, setGmailEmail] = useState(settings.gmailConnectedEmail);
  const [gmailAccessToken, setGmailAccessToken] = useState(settings.gmailAccessToken);

  const [tierFilter, setTierFilter] = useState<"ALL" | AiBillingTier>("ALL");
  const [modelInput, setModelInput] = useState(settings.aiModel || "gemini-4-hydrogen");
  const [baseUrlInput, setBaseUrlInput] = useState(
    settings.aiCustomBaseUrl || "http://localhost:11434/v1"
  );
  const [testingAi, setTestingAi] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [secretStatus, setSecretStatus] = useState<ProviderSecretStatus | null>(null);

  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/providers")
      .then((r) => r.json())
      .then((data: ProviderSecretStatus) => {
        if (active) {
          setSecretStatus(data);
          if (data.customBaseUrl && !settings.aiCustomBaseUrl) {
            setBaseUrlInput(data.customBaseUrl);
          }
        }
      })
      .catch(() => {
        // Ignore readiness probe error when offline
      });
    return () => {
      active = false;
    };
  }, [settings.aiCustomBaseUrl]);

  useEffect(() => {
    setModelInput(settings.aiModel || "gemini-4-hydrogen");
    setBaseUrlInput(settings.aiCustomBaseUrl || "http://localhost:11434/v1");
  }, [settings.aiModel, settings.aiCustomBaseUrl]);

  const consentUrl = buildConsentUrl(gmailClientId, gmailRedirectUri);

  const isProviderReady = (engine: AiSynthesisEngine): boolean => {
    if (engine === AiSynthesisEngine.LOCAL_DETERMINISTIC) return true;
    if (!secretStatus) return false;
    if (engine === AiSynthesisEngine.GEMINI_SERVER) return secretStatus.gemini;
    if (engine === AiSynthesisEngine.GROQ_SERVER) return secretStatus.groq;
    if (engine === AiSynthesisEngine.OPENAI_SERVER) return secretStatus.openai;
    if (engine === AiSynthesisEngine.CUSTOM_COMPAT_SERVER) return true; // Ollama works without key
    return false;
  };

  const activeProviderMeta =
    PROVIDER_TABS.find((p) => p.engine === settings.aiEngine) ?? PROVIDER_TABS[0];

  const matchingPresets = AI_PROVIDER_PRESETS.filter(
    (p) =>
      p.provider === settings.aiEngine &&
      (tierFilter === "ALL" || p.tier === tierFilter)
  );

  const handleSelectProvider = (engine: AiSynthesisEngine) => {
    const firstMatching =
      AI_PROVIDER_PRESETS.find(
        (p) => p.provider === engine && (tierFilter === "ALL" || p.tier === tierFilter)
      ) ?? AI_PROVIDER_PRESETS.find((p) => p.provider === engine);
    const nextModel = firstMatching?.modelId || "gemini-4-hydrogen";
    setModelInput(nextModel);
    setTestResult(null);
    setAiConfiguration({
      engine,
      model: nextModel,
      tierPreference: firstMatching?.tier ?? settings.aiTierPreference,
      customBaseUrl: baseUrlInput,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[19px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
              Setup & AI Provider Settings
            </h2>
            <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
              Choose Paid or Unpaid AI Providers (Gemini, Groq, OpenAI, Custom/Ollama) & Local Backup
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup"
            className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Workspace Theme */}
        <GeminiCard subtle className="space-y-2.5 !p-4">
          <div className="flex items-center gap-2">
            <Sun className="w-4 h-4" />
            <h3 className="text-[14px] font-semibold">Workspace Theme</h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { mode: AppThemeMode.SYSTEM, label: "System" },
              { mode: AppThemeMode.LIGHT, label: "Light" },
              { mode: AppThemeMode.DARK, label: "Dark" },
            ].map((opt) => (
              <GeminiFilterPill
                key={opt.mode}
                label={opt.label}
                selected={settings.themeMode === opt.mode}
                onClick={() => setThemeMode(opt.mode)}
              />
            ))}
          </div>
        </GeminiCard>

        {/* Multi-Provider AI Choice (Paid & Unpaid) */}
        <GeminiCard subtle className="space-y-3 !p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C6F432]" />
              <h3 className="text-[14px] font-semibold">AI Provider & Tier Selection</h3>
            </div>
            <GeminiPill text={formatActiveAiLabel(settings)} tone="lime" />
          </div>

          <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
            Select any unpaid/free-tier or paid model across Google Gemini, Groq, OpenAI, local Ollama / OpenAI-compatible endpoints, or offline mode. All requests route statelessly through your server proxy (<code className="font-mono">/api/ai/*</code>) using your configured server Secrets (<code className="font-mono">{activeProviderMeta.envVar}</code>).
          </p>

          {/* Tier filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA] mr-1">
              Plan Tier:
            </span>
            {(
              [
                { id: "ALL", label: "All Models" },
                { id: "UNPAID", label: "Free / Unpaid Tier" },
                { id: "PAID", label: "Paid Tier" },
              ] as const
            ).map((t) => (
              <GeminiFilterPill
                key={t.id}
                label={t.label}
                selected={tierFilter === t.id}
                onClick={() => setTierFilter(t.id)}
              />
            ))}
          </div>

          {/* Provider selection pills with readiness */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PROVIDER_TABS.map((prov) => {
              const selected = settings.aiEngine === prov.engine;
              const ready = isProviderReady(prov.engine);
              return (
                <button
                  key={prov.engine}
                  type="button"
                  onClick={() => handleSelectProvider(prov.engine)}
                  className={`rounded-2xl p-2.5 text-left border transition-colors cursor-pointer ${
                    selected
                      ? "bg-[#111315] text-white dark:bg-white dark:text-[#111315] border-[#111315] dark:border-white"
                      : "bg-white dark:bg-[#16191D] border-[#E0E3E6] dark:border-[#2B313A] hover:border-[#111315]/40 dark:hover:border-[#C6F432]/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[12px] font-semibold truncate">{prov.label}</span>
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        ready ? "bg-[#10B981]" : "bg-[#F59E0B]"
                      }`}
                      title={ready ? "Server secret ready" : `Set ${prov.envVar} in Secrets`}
                    />
                  </div>
                  <p
                    className={`text-[10px] mt-0.5 truncate ${
                      selected ? "opacity-75" : "text-[#757B82] dark:text-[#98A0AA]"
                    }`}
                  >
                    {prov.engine === AiSynthesisEngine.LOCAL_DETERMINISTIC
                      ? "Zero API / Offline"
                      : prov.engine === AiSynthesisEngine.CUSTOM_COMPAT_SERVER
                        ? secretStatus?.customKey
                          ? "Key Ready / Local"
                          : "Ollama / Custom URL"
                        : ready
                          ? `${prov.envVar} Ready`
                          : `Needs ${prov.envVar}`}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Model Presets for chosen provider */}
          {matchingPresets.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">
                Recommended {activeProviderMeta.label} Models:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {matchingPresets.map((preset) => (
                  <GeminiFilterPill
                    key={preset.id}
                    label={`${preset.label} • ${preset.tier === "PAID" ? "Paid" : "Unpaid"}`}
                    selected={settings.aiModel === preset.modelId}
                    onClick={() => {
                      setModelInput(preset.modelId);
                      setTestResult(null);
                      setAiConfiguration({
                        engine: preset.provider,
                        model: preset.modelId,
                        tierPreference: preset.tier,
                        customBaseUrl: baseUrlInput,
                      });
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Custom Model ID + Optional OpenAI-Compatible Endpoint URL */}
          {settings.aiEngine !== AiSynthesisEngine.LOCAL_DETERMINISTIC && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <label className="space-y-1">
                <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                  Model ID (any paid or free model)
                </span>
                <input
                  type="text"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  placeholder="e.g. llama-3.3-70b-versatile, gpt-4o-mini, gemini-4-hydrogen"
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px] font-mono"
                />
              </label>

              {settings.aiEngine === AiSynthesisEngine.CUSTOM_COMPAT_SERVER ? (
                <label className="space-y-1">
                  <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                    OpenAI-Compatible Base URL
                  </span>
                  <input
                    type="url"
                    value={baseUrlInput}
                    onChange={(e) => setBaseUrlInput(e.target.value)}
                    placeholder="http://localhost:11434/v1"
                    className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px] font-mono"
                  />
                </label>
              ) : (
                <div className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white/60 dark:bg-[#16191D]/60 px-3 py-1.5 flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#757B82] shrink-0" />
                  <div className="text-[11px] leading-snug">
                    <p className="font-semibold">
                      Server Secret: <code className="font-mono">{activeProviderMeta.envVar}</code>
                    </p>
                    <p className="text-[#757B82] dark:text-[#98A0AA]">
                      {isProviderReady(settings.aiEngine)
                        ? "Configured on server runtime."
                        : "Add this variable in Settings > Secrets or .env."}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {settings.aiEngine !== AiSynthesisEngine.LOCAL_DETERMINISTIC && (
              <OrvionCapsuleButton
                label="Apply Model"
                limeFill
                onClick={() => {
                  setTestResult(null);
                  setAiConfiguration({
                    engine: settings.aiEngine,
                    model: modelInput,
                    customBaseUrl: baseUrlInput,
                  });
                }}
              />
            )}
            <OrvionCapsuleButton
              label={testingAi ? "Testing..." : `Test ${activeProviderMeta.label}`}
              filledDark
              disabled={testingAi}
              leadingIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
              onClick={async () => {
                setAiConfiguration({
                  engine: settings.aiEngine,
                  model: modelInput,
                  customBaseUrl: baseUrlInput,
                });
                setTestingAi(true);
                try {
                  const res = await testActiveAiConnection();
                  setTestResult(res);
                } finally {
                  setTestingAi(false);
                }
              }}
            />
            {testResult && (
              <GeminiPill
                text={testResult.message}
                tone={testResult.ok ? "lime" : "danger"}
              />
            )}
          </div>
        </GeminiCard>

        {/* Zero-Database Auto-Save, Full Platform Snapshot & One-Area Restore */}
        <GeminiCard subtle className="space-y-3 !p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C6F432]" />
              <h3 className="text-[14px] font-semibold">
                Local Auto-Save, Full Platform Backup & One-Area Restore
              </h3>
            </div>
            <GeminiPill
              text={`Auto-saved ${new Date(lastAutoSavedAt || Date.now()).toLocaleTimeString()}`}
              tone="lime"
            />
          </div>
          <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
            Every update autosaves automatically on your own device (zero external DB). Save one complete snapshot file before clearing/deleting or switching browsers, then upload that single file here anytime to bring back 100% of your jobs, applied history, developer folders, books, profile, and settings as normal.
          </p>

          {/* Single Drag/Click One-Area Restore Upload Box */}
          <div
            onClick={() => fullRestoreRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) void restoreCompletePlatformFromFile(f);
            }}
            className="rounded-2xl border-2 border-dashed border-[#C6F432]/70 bg-white/70 dark:bg-[#111315]/70 px-4 py-4 text-center cursor-pointer hover:border-[#C6F432] transition-colors"
          >
            <input
              ref={fullRestoreRef}
              type="file"
              accept=".json,.pdf,application/json,application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void restoreCompletePlatformFromFile(file);
                e.currentTarget.value = "";
              }}
            />
            <UploadCloud className="w-5 h-5 mx-auto mb-1 text-[#111315] dark:text-[#C6F432]" />
            <p className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
              One-Area Restore Upload (Full Platform Snapshot `.json` or Vault `.pdf`)
            </p>
            <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
              Click or drag your saved backup file here — updates and restores all info immediately
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <OrvionCapsuleButton
              label="Download Full Platform Snapshot (.json)"
              limeFill
              leadingIcon={<Download className="w-3.5 h-3.5" />}
              onClick={exportCompletePlatformSnapshot}
            />
            <input
              ref={importRef}
              type="file"
              accept=".pdf,.json,application/pdf,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void importVaultFile(file);
                e.currentTarget.value = "";
              }}
            />
            <OrvionCapsuleButton
              label="Import Profile Vault (PDF/JSON)"
              leadingIcon={<FileUp className="w-3.5 h-3.5" />}
              onClick={() => importRef.current?.click()}
            />
            <OrvionCapsuleButton
              label="Export Profile JSON"
              leadingIcon={<Download className="w-3.5 h-3.5" />}
              onClick={exportVaultAsJson}
            />
            <OrvionCapsuleButton
              label="Export Profile & Vault PDF"
              leadingIcon={<FileDown className="w-3.5 h-3.5" />}
              onClick={exportVaultAsPdf}
            />
          </div>

          {/* Delete / Reset local platform data (for clean fresh start or testing restore) */}
          <div className="pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A] flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
              Need to wipe local data? Download a Full Snapshot first so you can restore anytime.
            </span>
            {!confirmReset ? (
              <OrvionCapsuleButton
                label="Delete / Reset Local Platform"
                leadingIcon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => setConfirmReset(true)}
              />
            ) : (
              <div className="flex items-center gap-1.5">
                <OrvionCapsuleButton
                  label="Confirm Delete Data"
                  filledDark
                  leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => {
                    resetPlatformLocalData();
                    setConfirmReset(false);
                  }}
                />
                <OrvionCapsuleButton label="Cancel" onClick={() => setConfirmReset(false)} />
              </div>
            )}
          </div>
        </GeminiCard>

        {/* Gmail OAuth */}
        <GeminiCard subtle className="space-y-3 !p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4" />
              <h3 className="text-[14px] font-semibold">Gmail OAuth 2.0 Integration</h3>
            </div>
            <GeminiPill
              text={settings.gmailOAuthConnected ? "Connected" : "Local Simulation"}
              tone={settings.gmailOAuthConnected ? "lime" : "neutral"}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-[#757B82]">OAuth Client ID</span>
              <input
                type="text"
                value={gmailClientId}
                onChange={(e) => setGmailClientId(e.target.value)}
                placeholder="123456.apps.googleusercontent.com"
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#757B82]">Redirect URI</span>
              <input
                type="text"
                value={gmailRedirectUri}
                onChange={(e) => setGmailRedirectUri(e.target.value)}
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#757B82]">Connected Email</span>
              <input
                type="email"
                value={gmailEmail}
                onChange={(e) => setGmailEmail(e.target.value)}
                placeholder="alex@gmail.com"
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#757B82]">OAuth Access Token (optional paste)</span>
              <input
                type="password"
                value={gmailAccessToken}
                onChange={(e) => setGmailAccessToken(e.target.value)}
                placeholder="ya29...."
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {gmailClientId.trim() && (
              <a
                href={consentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] text-[12px] font-medium"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Launch Google OAuth Consent
              </a>
            )}
            <OrvionCapsuleButton
              label="Save OAuth"
              limeFill
              onClick={() =>
                saveGmailOAuth(
                  gmailClientId,
                  gmailRedirectUri,
                  gmailEmail,
                  gmailAccessToken,
                  Boolean(gmailAccessToken.trim())
                )
              }
            />
            {settings.gmailOAuthConnected && (
              <OrvionCapsuleButton label="Disconnect" onClick={disconnectGmailOAuth} />
            )}
          </div>
        </GeminiCard>
      </div>
    </div>
  );
};
