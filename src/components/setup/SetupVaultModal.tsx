import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  BellRing,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  FileUp,
  FolderSync,
  Globe,
  HardDrive,
  History,
  Image as ImageIcon,
  Keyboard,
  KeyRound,
  Lock,
  Monitor,
  Moon,
  QrCode,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  UploadCloud,
  X,
} from "lucide-react";
import { AiBillingTier, AiSynthesisEngine, AppThemeMode } from "../../types/nexus";
import { AI_PROVIDER_PRESETS } from "../../data/seedData";
import { formatActiveAiLabel } from "../../utils/aiAndGmail";
import {
  BYOK_PROVIDER_DOCS,
  ByokKeysMap,
  clearByokKey,
  engineToByokProvider,
  getByokKeys,
  setByokCustomBaseUrl,
  setByokKey,
  subscribeByokKeys,
} from "../../utils/aiByokStore";
import {
  getBackendBaseUrl,
  getExtensionRedirectUrl,
  hasCustomBackend,
  isChromeExtensionRuntime,
  isSidePanelLikeView,
  launchExtensionGmailOAuth,
  openExtensionFullTab,
  resolveApiUrl,
  setBackendBaseUrl,
} from "../../utils/chromeExtSync";
import {
  compressImageFileToDataUrl,
  DEFAULT_WALLPAPER_PREFS,
  getWallpaperPrefs,
  LIVE_BACKGROUNDS,
  saveWallpaperPrefs,
  WALLPAPER_PRESETS,
  WallpaperFitMode,
  WallpaperPrefs,
} from "../../utils/wallpaperTheme";
import {
  acceptWebRtcSyncOffer,
  createWebRtcSyncSender,
  isFileSystemAccessSupported,
  WebRtcSenderSession,
} from "../../utils/localSystemTools";
import { PWAInstallButton } from "./PWAStatusWidgets";
import { QrQuickTransferModal } from "./QrQuickTransferModal";
import { KeyboardShortcutsTab } from "./KeyboardShortcutsTab";
import { AiModelLogo, AiProviderLogo } from "./AiProviderLogos";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

type SettingsTab =
  | "AI_THEME"
  | "LOCAL_SYSTEM"
  | "BACKUP_GMAIL"
  | "SHORTCUTS";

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
    exportCompleteWorkspaceZip,
    restoreMultipleFilesInOneArea,
    recoverFromLocalMirror,
    setBackupAutoDownload,
    simulateOverdueBackupPrompt,
    resetPlatformLocalData,
    lastAutoSavedAt,
    folderSyncName,
    folderAutoSyncEnabled,
    lastFolderSyncAt,
    setFolderAutoSyncEnabled,
    connectOsSyncFolder,
    syncNowToOsFolder,
    localQuota,
    refreshLocalQuota,
    syncSnapshotToOpfs,
    restoreSnapshotFromOpfs,
    exportEncryptedBackup,
    importEncryptedBackupText,
    exportInterviewsCalendarIcs,
    triggerInterviewLocalNotification,
    getRawSnapshotJsonText,
    mergeSyncedSnapshotJson,
    timeMachineCheckpoints,
    createTimeMachineCheckpoint,
    restoreTimeMachineCheckpoint,
    deleteTimeMachineCheckpointById,
    notifyStatus,
  } = useNexus();

  const [activeSettingsTab, setActiveSettingsTab] =
    useState<SettingsTab>("AI_THEME");

  const [confirmReset, setConfirmReset] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreFeedback, setRestoreFeedback] = useState<{
    count: number;
    summary: string;
  } | null>(null);
  const fullRestoreRef = useRef<HTMLInputElement>(null);

  // Local System Sync Tab State
  const [encPassphrase, setEncPassphrase] = useState("");
  const [decPassphrase, setDecPassphrase] = useState("");
  const encFileRef = useRef<HTMLInputElement>(null);
  const [webrtcRole, setWebrtcRole] = useState<"SEND" | "RECEIVE">("SEND");
  const [webrtcStatus, setWebrtcStatus] = useState("");
  const [offerCodeOut, setOfferCodeOut] = useState("");
  const [answerCodeIn, setAnswerCodeIn] = useState("");
  const [offerCodeIn, setOfferCodeIn] = useState("");
  const [answerCodeOut, setAnswerCodeOut] = useState("");
  const senderSessionRef = useRef<WebRtcSenderSession | null>(null);
  const [qrModalState, setQrModalState] = useState<{
    open: boolean;
    mode: "VCARD" | "WORKSPACE" | "PORTFOLIO" | "LINKEDIN" | "CUSTOM";
    customText: string;
    tab?: "GENERATE" | "SCAN";
    scanTarget?: "OFFER" | "ANSWER" | null;
  }>({ open: false, mode: "WORKSPACE", customText: "", tab: "GENERATE", scanTarget: null });
  const [checkpointLabel, setCheckpointLabel] = useState("");
  const [isSavingCheckpoint, setIsSavingCheckpoint] = useState(false);

  useEffect(() => {
    void refreshLocalQuota();
    return () => {
      senderSessionRef.current?.close();
    };
  }, [refreshLocalQuota]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !qrModalState.open) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, qrModalState.open]);

  const handleOneAreaRestore = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setIsRestoring(true);
    try {
      const result = await restoreMultipleFilesInOneArea(files);
      setRestoreFeedback({ count: result.restoredCount, summary: result.summary });
    } finally {
      setIsRestoring(false);
    }
  };

  const [gmailClientId, setGmailClientId] = useState(settings.gmailClientId);
  const [gmailRedirectUri, setGmailRedirectUri] = useState(
    settings.gmailRedirectUri ||
      (isChromeExtensionRuntime() ? getExtensionRedirectUrl() : "") ||
      (typeof window !== "undefined" ? `${window.location.origin}/` : "http://localhost:3000/")
  );
  const [gmailEmail, setGmailEmail] = useState(settings.gmailConnectedEmail);
  const [gmailAccessToken, setGmailAccessToken] = useState(settings.gmailAccessToken);
  const [backendUrlInput, setBackendUrlInput] = useState(() => getBackendBaseUrl());
  const [wallpaper, setWallpaper] = useState<WallpaperPrefs>(() => getWallpaperPrefs());
  const [wallpaperUrlInput, setWallpaperUrlInput] = useState(() =>
    getWallpaperPrefs().imageUrl.startsWith("http") ? getWallpaperPrefs().imageUrl : ""
  );
  const [wallpaperError, setWallpaperError] = useState("");
  const updateWallpaper = (patch: Partial<WallpaperPrefs>) => {
    setWallpaper((prev) => {
      const next = { ...prev, ...patch };
      saveWallpaperPrefs(next);
      return next;
    });
  };
  const [backendProbeKey, setBackendProbeKey] = useState(0);

  const [tierFilter, setTierFilter] = useState<"ALL" | AiBillingTier>("ALL");
  const [modelInput, setModelInput] = useState(settings.aiModel || "gemini-4-hydrogen");
  const [baseUrlInput, setBaseUrlInput] = useState(
    settings.aiCustomBaseUrl || "http://localhost:11434/v1"
  );
  const [testingAi, setTestingAi] = useState(false);
  const [refreshingSecrets, setRefreshingSecrets] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [secretStatus, setSecretStatus] = useState<ProviderSecretStatus | null>(null);
  const [byokKeys, setByokKeys] = useState<ByokKeysMap>(() => getByokKeys());
  const [byokDraft, setByokDraft] = useState<string>("");
  const [showByokPlain, setShowByokPlain] = useState(false);

  useEffect(() => {
    const sync = () => setByokKeys(getByokKeys());
    return subscribeByokKeys(sync);
  }, []);

  useEffect(() => {
    const pk = engineToByokProvider(settings.aiEngine);
    setByokDraft(pk ? byokKeys[pk] : "");
    setShowByokPlain(false);
  }, [settings.aiEngine, byokKeys]);

  const refreshSecretStatus = async (notify = false) => {
    if (isChromeExtensionRuntime() && !hasCustomBackend()) {
      setSecretStatus({
        gemini: false,
        groq: false,
        openai: false,
        customKey: false,
        customBaseUrl: "",
      });
      if (notify) notifyStatus("Connect a companion backend URL to use server AI secrets.");
      return;
    }
    setRefreshingSecrets(true);
    try {
      const r = await fetch(resolveApiUrl("/api/ai/providers"));
      if (r.ok) {
        const data = (await r.json()) as ProviderSecretStatus;
        setSecretStatus(data);
        if (notify) notifyStatus("Refreshed AI secret status from server.");
      }
    } catch {
      if (notify) notifyStatus("Could not reach server secret status endpoint.");
    } finally {
      setRefreshingSecrets(false);
    }
  };

  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isChromeExtensionRuntime() && !hasCustomBackend()) {
      setSecretStatus({
        gemini: false,
        groq: false,
        openai: false,
        customKey: false,
        customBaseUrl: "",
      });
      return;
    }
    let active = true;
    fetch(resolveApiUrl("/api/ai/providers"))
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
  }, [settings.aiCustomBaseUrl, backendProbeKey]);

  useEffect(() => {
    setModelInput(settings.aiModel || "gemini-4-hydrogen");
    setBaseUrlInput(settings.aiCustomBaseUrl || "http://localhost:11434/v1");
  }, [settings.aiModel, settings.aiCustomBaseUrl]);

  const consentUrl = buildConsentUrl(gmailClientId, gmailRedirectUri);

  const isProviderByokReady = (engine: AiSynthesisEngine): boolean => {
    const pk = engineToByokProvider(engine);
    if (!pk) return false;
    return Boolean(byokKeys[pk]?.trim());
  };

  const isProviderServerReady = (engine: AiSynthesisEngine): boolean => {
    if (!secretStatus) return false;
    if (engine === AiSynthesisEngine.GEMINI_SERVER) return secretStatus.gemini;
    if (engine === AiSynthesisEngine.GROQ_SERVER) return secretStatus.groq;
    if (engine === AiSynthesisEngine.OPENAI_SERVER) return secretStatus.openai;
    if (engine === AiSynthesisEngine.CUSTOM_COMPAT_SERVER) return secretStatus.customKey;
    return false;
  };

  const isProviderReady = (engine: AiSynthesisEngine): boolean => {
    if (engine === AiSynthesisEngine.LOCAL_DETERMINISTIC) return true;
    if (isProviderByokReady(engine)) return true;
    if (engine === AiSynthesisEngine.CUSTOM_COMPAT_SERVER) return true; // Ollama works without key
    return isProviderServerReady(engine);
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
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[92dvh] sm:max-h-[88vh] flex flex-col rounded-[24px] bg-[#F4F5F7] dark:bg-[#0D1014] border border-[#DFE2E7] dark:border-[#232830] shadow-2xl overflow-hidden">
        {/* Clean Fixed Header & Segmented Tabs */}
        <div className="shrink-0 px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 border-b border-[#E3E6EA] dark:border-[#1E232B] bg-white/80 dark:bg-[#0D1014] space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#C6F432] text-[#111315] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[18px] sm:text-[19px] font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7] truncate">
                  Settings
                </h2>
                <p className="text-[12px] text-[#6C737C] dark:text-[#8A929D] truncate">
                  Appearance, AI models, local sync, extensions &amp; backups
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="w-9 h-9 rounded-xl bg-[#ECEEF1] dark:bg-[#191D24] border border-[#E0E3E6] dark:border-[#2A303A] hover:bg-[#E2E5E9] dark:hover:bg-[#222832] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Segmented Tab Bar — all 5 fit cleanly without clipping */}
          <div className="overflow-x-auto no-scrollbar">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EAECEF] dark:bg-[#15191F] border border-[#E0E3E6] dark:border-[#232933] min-w-full sm:min-w-0">
              {(
                [
                  { id: "AI_THEME", label: "Appearance & AI", icon: <Sparkles className="w-3.5 h-3.5" /> },
                  { id: "LOCAL_SYSTEM", label: "Local Sync", icon: <HardDrive className="w-3.5 h-3.5" /> },
                  { id: "BACKUP_GMAIL", label: "Backup & Mail", icon: <Archive className="w-3.5 h-3.5" /> },
                  { id: "SHORTCUTS", label: "Shortcuts", icon: <Keyboard className="w-3.5 h-3.5" /> },
                ] as Array<{ id: SettingsTab; label: string; icon: React.ReactNode }>
              ).map((tab) => {
                const active = activeSettingsTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveSettingsTab(tab.id)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer transition-all whitespace-nowrap ${
                      active
                        ? "bg-white dark:bg-[#232933] text-[#111315] dark:text-white shadow-sm"
                        : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-[#E6E9ED]"
                    }`}
                  >
                    <span className={active ? "text-[#5D7E00] dark:text-[#C6F432]" : ""}>
                      {tab.icon}
                    </span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Inner Scrollable Content Area (keeps scrollbar neatly inside rounded corners) */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
        {activeSettingsTab === "AI_THEME" && (
        <>
        {/* Clean Appearance Card: Theme + Wallpaper */}
        <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-4 sm:p-5 space-y-5">
          {/* Theme Mode Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EEF0F3] dark:border-[#1E232B]">
            <div>
              <h3 className="text-[14px] font-bold text-[#111315] dark:text-[#F3F5F7]">
                Workspace Theme
              </h3>
              <p className="text-[11.5px] text-[#757B82] dark:text-[#8A929D] mt-0.5">
                Also toggle anytime from the sun/moon icon in the top bar
              </p>
            </div>
            <div className="inline-flex items-center p-1 rounded-xl bg-[#F0F2F5] dark:bg-[#1B2028] border border-[#E3E6EA] dark:border-[#262C36]">
              {(
                [
                  { mode: AppThemeMode.SYSTEM, label: "System", icon: <Monitor className="w-3.5 h-3.5" /> },
                  { mode: AppThemeMode.LIGHT, label: "Light", icon: <Sun className="w-3.5 h-3.5" /> },
                  { mode: AppThemeMode.DARK, label: "Dark", icon: <Moon className="w-3.5 h-3.5" /> },
                ] as const
              ).map((opt) => {
                const selected = settings.themeMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => setThemeMode(opt.mode)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition cursor-pointer ${
                      selected
                        ? "bg-[#C6F432] text-[#111315] shadow-sm"
                        : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-white"
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Background Wallpaper Section */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />
                <h3 className="text-[14px] font-bold text-[#111315] dark:text-[#F3F5F7]">
                  Background Wallpaper
                </h3>
              </div>
              <span
                className={`text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full ${
                  wallpaper.mode === "none"
                    ? "bg-[#ECEEF1] dark:bg-[#20262F] text-[#6C737C] dark:text-[#98A1AE]"
                    : "bg-[#C6F432]/25 text-[#455F00] dark:bg-[#C6F432]/15 dark:text-[#C6F432]"
                }`}
              >
                {wallpaper.mode === "none"
                  ? "Default Solid"
                  : wallpaper.mode === "image"
                  ? "Custom Image"
                  : wallpaper.mode === "live"
                  ? `Live • ${LIVE_BACKGROUNDS.find((b) => b.id === wallpaper.liveBgId)?.label || "Motion"}`
                  : WALLPAPER_PRESETS.find((p) => p.id === wallpaper.presetId)?.label || "Preset"}
              </span>
            </div>

            {/* Vivid Preset Swatches */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              <button
                type="button"
                onClick={() => {
                  setWallpaperError("");
                  updateWallpaper({ mode: "none" });
                }}
                className={`relative h-14 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-1 cursor-pointer transition-all bg-[#ECEEEF] dark:bg-[#0D1014] text-[#454C55] dark:text-[#CBD2DC] ${
                  wallpaper.mode === "none"
                    ? "border-[#C6F432] ring-2 ring-[#C6F432]/50"
                    : "border-[#DFE2E7] dark:border-[#2A303A] hover:border-[#C6F432]/50"
                }`}
              >
                {wallpaper.mode === "none" && (
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#C6F432] text-[#111315] flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
                <span>Solid</span>
              </button>
              {WALLPAPER_PRESETS.map((preset) => {
                const selected = wallpaper.mode === "preset" && wallpaper.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setWallpaperError("");
                      updateWallpaper({ mode: "preset", presetId: preset.id });
                    }}
                    style={{
                      backgroundColor: preset.bgColor,
                      backgroundImage: preset.previewCss,
                      backgroundSize: preset.id === "cyber-grid" ? "10px 10px, 10px 10px, 100% 100%" : "cover",
                      backgroundRepeat: preset.id === "cyber-grid" ? "repeat, repeat, no-repeat" : "no-repeat",
                    }}
                    className={`relative h-14 rounded-xl border overflow-hidden cursor-pointer transition-all ${
                      selected
                        ? "border-[#C6F432] ring-2 ring-[#C6F432]/65"
                        : "border-[#DFE2E7] dark:border-[#2A303A] hover:border-[#C6F432]/60"
                    }`}
                  >
                    {selected && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#C6F432] text-[#111315] flex items-center justify-center shadow-sm">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent text-white text-[10px] font-semibold px-1.5 pt-2.5 pb-1 truncate text-left">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 12 Live Cursor-Interactive Motion Backgrounds */}
            <div className="space-y-2 pt-2 border-t border-[#ECEEF1] dark:border-[#20262F]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-[#111315] dark:text-[#F3F5F7] inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#5D7E00] dark:text-[#C6F432]" />
                  <span>Live Interactive Motion Backgrounds (12)</span>
                </span>
                <span className="text-[10px] text-[#757B82] dark:text-[#8A929D]">
                  Reacts to cursor &amp; clicks
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {LIVE_BACKGROUNDS.map((bg) => {
                  const selected = wallpaper.mode === "live" && wallpaper.liveBgId === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => {
                        setWallpaperError("");
                        updateWallpaper({ mode: "live", liveBgId: bg.id });
                      }}
                      style={{
                        backgroundColor: bg.bgColor,
                        backgroundImage: bg.previewCss,
                        backgroundSize:
                          bg.id === "neon-grid"
                            ? "10px 10px, 10px 10px, 100% 100%"
                            : bg.id === "magnetic-dots"
                            ? "100% 100%, 9px 9px"
                            : "cover",
                      }}
                      className={`relative h-14 rounded-xl border overflow-hidden cursor-pointer transition-all ${
                        selected
                          ? "border-[#C6F432] ring-2 ring-[#C6F432]/70"
                          : "border-[#DFE2E7] dark:border-[#2A303A] hover:border-[#C6F432]/65"
                      }`}
                    >
                      {selected && (
                        <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#C6F432] text-[#111315] flex items-center justify-center shadow-sm">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent text-white text-[10px] font-semibold px-1.5 pt-2.5 pb-1 truncate text-left">
                        {bg.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

          {/* Upload or Image URL */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315] text-[11.5px] font-semibold cursor-pointer hover:opacity-90 shrink-0">
              <FileUp className="w-3.5 h-3.5" />
              Upload Image
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    setWallpaperError("");
                    const dataUrl = await compressImageFileToDataUrl(file);
                    updateWallpaper({ mode: "image", imageUrl: dataUrl });
                  } catch (err) {
                    setWallpaperError(err instanceof Error ? err.message : "Failed to load image.");
                  }
                }}
              />
            </label>
            <input
              type="url"
              value={wallpaperUrlInput}
              onChange={(e) => setWallpaperUrlInput(e.target.value)}
              placeholder="Or paste wallpaper image URL (https://...)"
              className="flex-1 min-w-[180px] h-9 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 text-[12px]"
            />
            <OrvionCapsuleButton
              label="Apply URL"
              filledDark
              onClick={() => {
                const clean = wallpaperUrlInput.trim();
                if (!/^https?:\/\//i.test(clean)) {
                  setWallpaperError("Enter a valid http:// or https:// image URL.");
                  return;
                }
                setWallpaperError("");
                updateWallpaper({ mode: "image", imageUrl: clean });
              }}
            />
            {wallpaper.mode !== "none" && (
              <OrvionCapsuleButton
                label="Reset"
                onClick={() => {
                  setWallpaperError("");
                  setWallpaperUrlInput("");
                  updateWallpaper({ ...DEFAULT_WALLPAPER_PREFS });
                }}
              />
            )}
          </div>
          {wallpaperError && (
            <p className="text-[11px] text-red-500 font-medium">{wallpaperError}</p>
          )}

          {/* Sliders & Fit Mode */}
          {wallpaper.mode !== "none" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <label className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-[#757B82]">Blur</span>
                  <span className="font-mono font-semibold">{wallpaper.blurPx}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={1}
                  value={wallpaper.blurPx}
                  onChange={(e) => updateWallpaper({ blurPx: Number(e.target.value) })}
                  className="w-full accent-[#C6F432] cursor-pointer"
                />
              </label>

              <label className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-[#757B82]">Dim Overlay</span>
                  <span className="font-mono font-semibold">
                    {Math.round(wallpaper.dimOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={85}
                  step={5}
                  value={Math.round(wallpaper.dimOpacity * 100)}
                  onChange={(e) => updateWallpaper({ dimOpacity: Number(e.target.value) / 100 })}
                  className="w-full accent-[#C6F432] cursor-pointer"
                />
              </label>

              <div className="space-y-1 text-[11px]">
                <span className="text-[#757B82] block">Fit Mode</span>
                <div className="flex items-center gap-1">
                  {(["cover", "contain", "repeat"] as WallpaperFitMode[]).map((fit) => (
                    <button
                      key={fit}
                      type="button"
                      onClick={() => updateWallpaper({ fit })}
                      className={`flex-1 h-7 rounded-lg text-[10.5px] font-semibold capitalize cursor-pointer border ${
                        wallpaper.fit === fit
                          ? "bg-[#C6F432] text-[#111315] border-transparent"
                          : "bg-white dark:bg-[#16191D] border-[#E0E3E6] dark:border-[#2B313A]"
                      }`}
                    >
                      {fit}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          </div>
        </div>

        {/* Optional Local Companion Backend Bridge (Extension Mode) */}
        {isChromeExtensionRuntime() && (
          <GeminiCard subtle className="space-y-2.5 !p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#C6F432]" />
                <h3 className="text-[14px] font-semibold">Optional Local Server Bridge</h3>
              </div>
              <GeminiPill
                text={hasCustomBackend() ? "Connected URL Set" : "Standalone Mode"}
                tone={hasCustomBackend() ? "lime" : undefined}
              />
            </div>
            <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
              Running <code className="font-mono">npm run dev</code> locally? Paste your server URL (e.g.{" "}
              <code className="font-mono">http://localhost:3000</code>) to unlock live server AI keys, Python execution, and isolated cookie jars inside MecoTab without storing any keys in the extension.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="url"
                value={backendUrlInput}
                onChange={(e) => setBackendUrlInput(e.target.value)}
                placeholder="http://localhost:3000"
                className="flex-1 min-w-[200px] h-9 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3.5 text-[12px]"
              />
              <OrvionCapsuleButton
                label="Save & Probe"
                limeFill
                onClick={() => {
                  const saved = setBackendBaseUrl(backendUrlInput);
                  setBackendUrlInput(saved);
                  setBackendProbeKey((k) => k + 1);
                  notifyStatus(
                    saved
                      ? `Companion backend set to ${saved}`
                      : "Switched back to standalone extension mode."
                  );
                }}
              />
              {hasCustomBackend() && (
                <OrvionCapsuleButton
                  label="Clear"
                  onClick={() => {
                    setBackendBaseUrl("");
                    setBackendUrlInput("");
                    setBackendProbeKey((k) => k + 1);
                    notifyStatus("Cleared companion backend URL.");
                  }}
                />
              )}
            </div>
          </GeminiCard>
        )}

        {/* Multi-Provider AI Choice (Paid & Unpaid) */}
        <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />
                <h3 className="text-[14px] font-bold text-[#111315] dark:text-[#F3F5F7]">
                  AI Provider &amp; Model
                </h3>
              </div>
              <p className="text-[11.5px] text-[#757B82] dark:text-[#8A929D] mt-0.5">
                Bring Your Own Key (BYOK) directly below for all AI providers, agents &amp; smart autofill — stored locally in your browser.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold px-2.5 py-1 rounded-full bg-[#C6F432]/25 text-[#455F00] dark:bg-[#C6F432]/15 dark:text-[#C6F432]">
              <AiProviderLogo engine={settings.aiEngine} size={13} />
              <span>{formatActiveAiLabel(settings)}</span>
            </span>
          </div>

          {/* Clean Tier Segmented Filter */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F0F2F5] dark:bg-[#1B2028] border border-[#E3E6EA] dark:border-[#262C36]">
            {(
              [
                { id: "ALL", label: "All Models" },
                { id: "UNPAID", label: "Free Tier" },
                { id: "PAID", label: "Paid Tier" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTierFilter(t.id)}
                className={`px-3 py-1 rounded-lg text-[11.5px] font-semibold transition cursor-pointer ${
                  tierFilter === t.id
                    ? "bg-white dark:bg-[#2A313C] text-[#111315] dark:text-white shadow-sm"
                    : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Balanced 5-up Provider Grid with Original Logos */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {PROVIDER_TABS.map((prov) => {
              const selected = settings.aiEngine === prov.engine;
              const ready = isProviderReady(prov.engine);
              return (
                <button
                  key={prov.engine}
                  type="button"
                  onClick={() => handleSelectProvider(prov.engine)}
                  className={`rounded-xl p-2.5 text-left border transition-all cursor-pointer flex flex-col gap-1.5 ${
                    selected
                      ? "bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315] border-transparent shadow-sm"
                      : "bg-[#F7F8FA] dark:bg-[#1A1F26] border-[#E3E6EA] dark:border-[#262C36] hover:border-[#C6F432]/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        selected
                          ? "bg-white/15 dark:bg-[#111315]/12 text-white dark:text-[#111315]"
                          : "bg-white dark:bg-[#12161B] border border-[#E3E6EA] dark:border-[#262C36] text-[#111315] dark:text-[#F3F5F7]"
                      }`}
                    >
                      <AiProviderLogo engine={prov.engine} size={17} />
                    </span>
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        ready ? "bg-[#10B981]" : "bg-[#F59E0B]"
                      }`}
                      title={ready ? "Ready" : `Set ${prov.envVar} in Settings > Secrets`}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11.5px] font-bold truncate leading-tight">{prov.label}</p>
                    <p
                      className={`text-[10px] mt-0.5 truncate ${
                        selected ? "opacity-80" : "text-[#757B82] dark:text-[#8A929D]"
                      }`}
                    >
                      {prov.engine === AiSynthesisEngine.LOCAL_DETERMINISTIC
                        ? "Offline"
                        : isProviderByokReady(prov.engine)
                          ? "BYOK ready"
                          : isProviderServerReady(prov.engine)
                            ? "Server key"
                            : prov.engine === AiSynthesisEngine.CUSTOM_COMPAT_SERVER
                              ? "Ollama / BYOK"
                              : "Add key"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Model Presets with Original Model Logos */}
          {matchingPresets.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">
                Recommended {activeProviderMeta.label} Models:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {matchingPresets.map((preset) => {
                  const active = settings.aiModel === preset.modelId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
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
                      className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-full text-[12px] border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? "bg-[#111315] text-white dark:bg-[#F3F5F7] dark:text-[#111315] border-transparent font-semibold"
                          : "bg-white dark:bg-[#16191D] text-[#5E656D] dark:text-[#A4ACB6] border-[#E0E3E6] dark:border-[#2B313A] hover:border-[#C6F432]/70 font-medium"
                      }`}
                    >
                      <AiModelLogo modelId={preset.modelId} provider={preset.provider} size={14} />
                      <span>{preset.label}</span>
                      <span className={`text-[10px] ${active ? "opacity-75" : "text-[#8A929D]"}`}>
                        • {preset.tier === "PAID" ? "Paid" : "Free"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Model ID + Optional Base URL + Direct BYOK Key Manager */}
          {settings.aiEngine !== AiSynthesisEngine.LOCAL_DETERMINISTIC && (() => {
            const pk = engineToByokProvider(settings.aiEngine);
            const docs = pk ? BYOK_PROVIDER_DOCS[pk] : null;
            const hasByok = isProviderByokReady(settings.aiEngine);
            const hasServer = isProviderServerReady(settings.aiEngine);
            return (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">
                      Model ID (any free or paid model)
                    </span>
                    <input
                      type="text"
                      value={modelInput}
                      onChange={(e) => setModelInput(e.target.value)}
                      placeholder="e.g. llama-3.3-70b-versatile, gpt-4o-mini, gemini-4-hydrogen"
                      className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-2 text-[12px] font-mono"
                    />
                  </label>

                  {settings.aiEngine === AiSynthesisEngine.CUSTOM_COMPAT_SERVER ? (
                    <label className="space-y-1">
                      <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">
                        OpenAI-Compatible Base URL
                      </span>
                      <input
                        type="url"
                        value={baseUrlInput}
                        onChange={(e) => {
                          setBaseUrlInput(e.target.value);
                          setByokCustomBaseUrl(e.target.value);
                        }}
                        placeholder="http://localhost:11434/v1"
                        className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-2 text-[12px] font-mono"
                      />
                    </label>
                  ) : (
                    <div className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F7F8FA] dark:bg-[#16191D]/70 px-3 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <AiProviderLogo engine={settings.aiEngine} size={18} className="shrink-0" />
                        <div className="text-[11px] leading-snug min-w-0">
                          <p className="font-semibold flex items-center gap-1.5 flex-wrap">
                            <span>{docs?.label}</span>
                            <span
                              className={`text-[9.5px] font-semibold px-1.5 py-0.5 rounded-full ${
                                hasByok
                                  ? "bg-[#C6F432]/25 text-[#3F5700] dark:text-[#C6F432]"
                                  : hasServer
                                    ? "bg-[#10B981]/15 text-[#047857] dark:text-[#34D399]"
                                    : "bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24]"
                              }`}
                            >
                              {hasByok ? "BYOK Active" : hasServer ? "Server Secret" : "Not set"}
                            </span>
                          </p>
                          <p className="text-[#757B82] dark:text-[#98A0AA] truncate">
                            {hasByok
                              ? "Using your personal browser key across all AI tools."
                              : hasServer
                                ? `Fallback: server env ${docs?.envVar}`
                                : `Paste your ${docs?.label} API key below to enable.`}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        title="Refresh server secret status"
                        disabled={refreshingSecrets}
                        onClick={() => void refreshSecretStatus(true)}
                        className="w-7 h-7 rounded-lg bg-[#EAECEF] dark:bg-[#232933] hover:bg-[#DFE2E7] dark:hover:bg-[#2D3440] flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${refreshingSecrets ? "animate-spin" : ""}`} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Direct BYOK Key Input Card */}
                {pk && docs && (
                  <div className="rounded-xl border border-[#DFE2E7] dark:border-[#262D38] bg-[#F7F8FA] dark:bg-[#11151B] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#111315] dark:text-[#F3F5F7]">
                        <KeyRound className="w-3.5 h-3.5 text-[#5D7E00] dark:text-[#C6F432]" />
                        <span>{docs.label} BYOK API Key</span>
                      </span>
                      <a
                        href={docs.keyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#5D7E00] dark:text-[#C6F432] hover:underline"
                      >
                        <span>Get key</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                      <div className="relative flex-1 min-w-[180px]">
                        <input
                          type={showByokPlain ? "text" : "password"}
                          value={byokDraft}
                          onChange={(e) => setByokDraft(e.target.value)}
                          placeholder={docs.keyHint}
                          autoComplete="off"
                          spellCheck={false}
                          className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] pl-3 pr-9 py-2 text-[12px] font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowByokPlain((v) => !v)}
                          title={showByokPlain ? "Hide key" : "Show key"}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg flex items-center justify-center text-[#757B82] hover:text-[#111315] dark:hover:text-white cursor-pointer"
                        >
                          {showByokPlain ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setByokKey(pk, byokDraft);
                          setAiConfiguration({
                            engine: settings.aiEngine,
                            model: modelInput,
                            customBaseUrl: baseUrlInput,
                          });
                          notifyStatus(
                            byokDraft.trim()
                              ? `Saved ${docs.label} BYOK key locally in this browser.`
                              : `Cleared ${docs.label} BYOK key.`
                          );
                        }}
                        className="h-[36px] px-3.5 rounded-xl bg-[#C6F432] text-[#111315] text-[11.5px] font-bold hover:bg-[#D7FA66] cursor-pointer shrink-0"
                      >
                        Save Key
                      </button>

                      {hasByok && (
                        <button
                          type="button"
                          onClick={() => {
                            clearByokKey(pk);
                            setByokDraft("");
                            notifyStatus(`Removed ${docs.label} BYOK key from this browser.`);
                          }}
                          title="Clear saved BYOK key"
                          className="h-[36px] px-2.5 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] text-rose-500 hover:bg-rose-500/10 text-[11.5px] font-semibold cursor-pointer shrink-0 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#757B82] dark:text-[#8A929D]">
                      <span>Stored locally in browser (localStorage) • Never saved on server or code.</span>
                      <span className="inline-flex items-center gap-2">
                        {(["gemini", "groq", "openai", "custom"] as const).map((k) => (
                          <span key={k} className="inline-flex items-center gap-1 capitalize">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                byokKeys[k] ? "bg-[#10B981]" : "bg-[#9CA3AF]/50"
                              }`}
                            />
                            {k}
                          </span>
                        ))}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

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
        </div>
        </>
        )}

        {/* TAB 2: LOCAL SYSTEM SYNC (ZERO CLOUD DB — ALL ON USER'S OWN SYSTEM) */}
        {activeSettingsTab === "LOCAL_SYSTEM" && (
          <div className="space-y-3.5">
            {/* 1. PWA Offline Install + OPFS Disk Storage */}
            <GeminiCard subtle className="space-y-2.5 !p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-[#C6F432]" />
                  <h3 className="text-[14px] font-semibold">
                    Offline App (PWA) & High-Capacity OPFS Disk
                  </h3>
                </div>
                {localQuota.quotaMb > 0 && (
                  <GeminiPill
                    text={`${localQuota.usageMb} MB / ${localQuota.quotaMb} MB local quota`}
                    tone="lime"
                  />
                )}
              </div>
              <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
                Install onto your phone or computer to work offline anytime, and store snapshots inside your browser's private local disk (OPFS) with zero cloud database.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <PWAInstallButton />
                <OrvionCapsuleButton
                  label="Save to OPFS Disk"
                  filledDark
                  leadingIcon={<Database className="w-3.5 h-3.5" />}
                  onClick={() => void syncSnapshotToOpfs()}
                />
                <OrvionCapsuleButton
                  label="Restore from OPFS"
                  onClick={() => void restoreSnapshotFromOpfs()}
                />
                <OrvionCapsuleButton
                  label="QR Quick-Transfer"
                  leadingIcon={<QrCode className="w-3.5 h-3.5" />}
                  onClick={() =>
                    setQrModalState({ open: true, mode: "VCARD", customText: "" })
                  }
                />
              </div>
            </GeminiCard>

            {/* 2. Direct OS Folder Live-Sync */}
            <GeminiCard subtle className="space-y-2.5 !p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FolderSync className="w-4 h-4 text-[#C6F432]" />
                  <h3 className="text-[14px] font-semibold">
                    Direct Computer / Device Folder Live-Sync
                  </h3>
                </div>
                <GeminiPill
                  text={folderSyncName ? `Folder: ${folderSyncName}` : isFileSystemAccessSupported() ? "Ready to Mount" : "Use ZIP / OPFS"}
                  tone={folderSyncName ? "lime" : "neutral"}
                />
              </div>
              <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
                Pick a real folder on your hard drive once to write <code className="font-mono">nexusdesk-snapshot-latest.json</code>, <code className="font-mono">nexusdesk-applied-jobs.json</code>, and Markdown profile automatically.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <OrvionCapsuleButton
                  label={folderSyncName ? "Switch Folder" : "Mount Local Folder"}
                  limeFill
                  leadingIcon={<FolderSync className="w-3.5 h-3.5" />}
                  onClick={() => void connectOsSyncFolder()}
                />
                {folderSyncName && (
                  <OrvionCapsuleButton
                    label="Sync Now"
                    onClick={() => void syncNowToOsFolder()}
                  />
                )}
                {isSidePanelLikeView() && (
                  <OrvionCapsuleButton
                    label="Full Tab for Folder"
                    onClick={() => openExtensionFullTab()}
                  />
                )}
                <label className="inline-flex items-center gap-2 text-[11px] font-medium cursor-pointer ml-auto">
                  <input
                    type="checkbox"
                    checked={folderAutoSyncEnabled}
                    onChange={(e) => setFolderAutoSyncEnabled(e.target.checked)}
                    className="accent-[#111315] dark:accent-[#C6F432]"
                  />
                  Auto-write on edits {lastFolderSyncAt ? `(${new Date(lastFolderSyncAt).toLocaleTimeString()})` : ""}
                </label>
              </div>
            </GeminiCard>

            {/* 3. WebCrypto AES-256-GCM Encrypted Local Backup */}
            <GeminiCard subtle className="space-y-2.5 !p-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#C6F432]" />
                <h3 className="text-[14px] font-semibold">
                  Passphrase-Encrypted Local Archive (AES-256-GCM)
                </h3>
              </div>
              <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
                Encrypt your entire workspace locally in-browser before saving to USB or cloud drive. No server ever sees your passphrase.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="password"
                    value={encPassphrase}
                    onChange={(e) => setEncPassphrase(e.target.value)}
                    placeholder="New encryption passphrase..."
                    className="flex-1 min-w-0 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                  />
                  <OrvionCapsuleButton
                    label="Encrypt Export"
                    limeFill
                    onClick={() => {
                      if (!encPassphrase.trim()) {
                        notifyStatus("Enter an encryption passphrase first");
                        return;
                      }
                      void exportEncryptedBackup(encPassphrase);
                    }}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="password"
                    value={decPassphrase}
                    onChange={(e) => setDecPassphrase(e.target.value)}
                    placeholder="Passphrase to unlock..."
                    className="flex-1 min-w-0 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                  />
                  <input
                    ref={encFileRef}
                    type="file"
                    accept=".json,.nxenc.json,application/json"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.currentTarget.value = "";
                      if (!f) return;
                      const txt = await f.text();
                      await importEncryptedBackupText(txt, decPassphrase);
                    }}
                  />
                  <OrvionCapsuleButton
                    label="Unlock File"
                    leadingIcon={<Unlock className="w-3.5 h-3.5" />}
                    onClick={() => {
                      if (!decPassphrase.trim()) {
                        notifyStatus("Enter passphrase before picking .nxenc.json file");
                        return;
                      }
                      encFileRef.current?.click();
                    }}
                  />
                </div>
              </div>
            </GeminiCard>

            {/* 4. Device-to-Device WebRTC P2P Sync (Phone <-> Laptop) */}
            <GeminiCard subtle className="space-y-2.5 !p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#C6F432]" />
                  <h3 className="text-[14px] font-semibold">
                    Phone ↔ Laptop Direct P2P Sync (WebRTC)
                  </h3>
                </div>
                <div className="flex gap-1">
                  <GeminiFilterPill
                    label="Send from This Device"
                    selected={webrtcRole === "SEND"}
                    onClick={() => setWebrtcRole("SEND")}
                  />
                  <GeminiFilterPill
                    label="Receive on This Device"
                    selected={webrtcRole === "RECEIVE"}
                    onClick={() => setWebrtcRole("RECEIVE")}
                  />
                </div>
              </div>

              {webrtcRole === "SEND" ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <OrvionCapsuleButton
                      label="1. Generate Offer Code"
                      limeFill
                      onClick={async () => {
                        senderSessionRef.current?.close();
                        setWebrtcStatus("Gathering ICE connection...");
                        const sess = await createWebRtcSyncSender(
                          getRawSnapshotJsonText(),
                          (st) => setWebrtcStatus(st)
                        );
                        senderSessionRef.current = sess;
                        setOfferCodeOut(sess.offerCode);
                        setWebrtcStatus("Copy Offer Code to Receiver device, then paste its Answer Code below.");
                      }}
                    />
                    {offerCodeOut && (
                      <>
                        <OrvionCapsuleButton
                          label="Copy Offer Code"
                          leadingIcon={<Copy className="w-3.5 h-3.5" />}
                          onClick={() => {
                            void navigator.clipboard.writeText(offerCodeOut);
                            notifyStatus("Copied WebRTC Offer Code");
                          }}
                        />
                        <OrvionCapsuleButton
                          label="Show Offer QR"
                          leadingIcon={<QrCode className="w-3.5 h-3.5" />}
                          onClick={() =>
                            setQrModalState({
                              open: true,
                              mode: "CUSTOM",
                              customText: offerCodeOut,
                            })
                          }
                        />
                      </>
                    )}
                  </div>
                  {offerCodeOut && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={answerCodeIn}
                        onChange={(e) => setAnswerCodeIn(e.target.value)}
                        placeholder="2. Paste Answer Code from other device..."
                        className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[11px] font-mono"
                      />
                      <OrvionCapsuleButton
                        label="Scan Answer QR"
                        leadingIcon={<QrCode className="w-3.5 h-3.5" />}
                        onClick={() =>
                          setQrModalState({
                            open: true,
                            mode: "CUSTOM",
                            customText: "",
                            tab: "SCAN",
                            scanTarget: "ANSWER",
                          })
                        }
                      />
                      <OrvionCapsuleButton
                        label="Connect & Send"
                        filledDark
                        onClick={async () => {
                          if (!senderSessionRef.current || !answerCodeIn.trim()) return;
                          await senderSessionRef.current.applyAnswerCode(answerCodeIn);
                        }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={offerCodeIn}
                      onChange={(e) => setOfferCodeIn(e.target.value)}
                      placeholder="1. Paste Offer Code from Sender device..."
                      className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[11px] font-mono"
                    />
                    <OrvionCapsuleButton
                      label="Scan Offer QR"
                      leadingIcon={<QrCode className="w-3.5 h-3.5" />}
                      onClick={() =>
                        setQrModalState({
                          open: true,
                          mode: "CUSTOM",
                          customText: "",
                          tab: "SCAN",
                          scanTarget: "OFFER",
                        })
                      }
                    />
                    <OrvionCapsuleButton
                      label="Accept & Create Answer"
                      limeFill
                      onClick={async () => {
                        if (!offerCodeIn.trim()) return;
                        setWebrtcStatus("Connecting...");
                        const res = await acceptWebRtcSyncOffer(
                          offerCodeIn,
                          (json) => {
                            void mergeSyncedSnapshotJson(json);
                          },
                          (st) => setWebrtcStatus(st)
                        );
                        setAnswerCodeOut(res.answerCode);
                        setWebrtcStatus("Copy Answer Code back to Sender device to start streaming.");
                      }}
                    />
                  </div>
                  {answerCodeOut && (
                    <div className="flex flex-wrap gap-2">
                      <OrvionCapsuleButton
                        label="Copy Answer Code for Sender"
                        leadingIcon={<Copy className="w-3.5 h-3.5" />}
                        onClick={() => {
                          void navigator.clipboard.writeText(answerCodeOut);
                          notifyStatus("Copied WebRTC Answer Code");
                        }}
                      />
                      <OrvionCapsuleButton
                        label="Show Answer QR"
                        leadingIcon={<QrCode className="w-3.5 h-3.5" />}
                        onClick={() =>
                          setQrModalState({
                            open: true,
                            mode: "CUSTOM",
                            customText: answerCodeOut,
                          })
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              {webrtcStatus && (
                <p className="text-[11px] font-medium text-[#10B981]">{webrtcStatus}</p>
              )}
            </GeminiCard>

            {/* 5. Local Interview Calendar (.ics) & Browser Reminders */}
            <GeminiCard subtle className="space-y-2.5 !p-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#C6F432]" />
                <h3 className="text-[14px] font-semibold">
                  Local Interview Calendar (.ics) & Notifications
                </h3>
              </div>
              <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
                Export all paired company interview rounds directly to Apple, Android, or Outlook Calendar, and trigger native desktop/phone reminders locally.
              </p>
              <div className="flex flex-wrap gap-2">
                <OrvionCapsuleButton
                  label="Export Interviews (.ics)"
                  limeFill
                  leadingIcon={<Calendar className="w-3.5 h-3.5" />}
                  onClick={() => exportInterviewsCalendarIcs()}
                />
                <OrvionCapsuleButton
                  label="Enable Local Reminders"
                  leadingIcon={<BellRing className="w-3.5 h-3.5" />}
                  onClick={() => void triggerInterviewLocalNotification()}
                />
              </div>
            </GeminiCard>
          </div>
        )}

        {/* TAB 3: BACKUP & GMAIL */}
        {activeSettingsTab === "BACKUP_GMAIL" && (
        <>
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
            Every edit autosaves automatically to both browser storage and an offline IndexedDB mirror (zero external DB). Before clearing data or switching devices, download your Snapshot (<code className="font-mono">.json</code>) or Workspace Bundle (<code className="font-mono">.zip</code>). Returning after a reset? Drop all your files—snapshots, ZIPs, PDFs, code files, or images—into this single area to restore and merge everything back to normal.
          </p>

          {/* Single Drag/Click One-Area Multi-File Restore Upload Box */}
          <div
            onClick={() => fullRestoreRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleOneAreaRestore(e.dataTransfer.files);
            }}
            className="rounded-2xl border-2 border-dashed border-[#C6F432]/70 bg-white/70 dark:bg-[#111315]/70 px-4 py-4 text-center cursor-pointer hover:border-[#C6F432] transition-colors space-y-1.5"
          >
            <input
              ref={fullRestoreRef}
              type="file"
              multiple
              accept=".json,.zip,.pdf,.txt,.md,.js,.ts,.tsx,.py,.html,.css,.cpp,.java,.kt,.sql,image/*,application/json,application/zip,application/pdf"
              className="hidden"
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                e.currentTarget.value = "";
                if (picked.length > 0) void handleOneAreaRestore(picked);
              }}
            />
            <UploadCloud className="w-5 h-5 mx-auto text-[#111315] dark:text-[#C6F432]" />
            <p className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
              {isRestoring
                ? "Restoring & merging uploaded files..."
                : "One-Area Universal Restore Upload (Select 1 or Multiple Files)"}
            </p>
            <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
              Supports Full Snapshot (.json), Workspace Bundle (.zip), Study PDFs (.pdf), Code/Notes files, and Images
            </p>
            {restoreFeedback && (
              <div className="pt-1 flex justify-center">
                <GeminiPill
                  text={restoreFeedback.summary}
                  tone={restoreFeedback.count > 0 ? "lime" : "danger"}
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <OrvionCapsuleButton
              label="Download Full Snapshot (.json)"
              limeFill
              leadingIcon={<Download className="w-3.5 h-3.5" />}
              onClick={exportCompletePlatformSnapshot}
            />
            <OrvionCapsuleButton
              label="Download Workspace Bundle (.zip)"
              filledDark
              leadingIcon={<Archive className="w-3.5 h-3.5" />}
              onClick={exportCompleteWorkspaceZip}
            />
            <OrvionCapsuleButton
              label="Recover Local Mirror"
              leadingIcon={<Database className="w-3.5 h-3.5" />}
              onClick={() => void recoverFromLocalMirror()}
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

          <div className="rounded-xl bg-white/70 dark:bg-[#111315]/70 border border-[#E0E3E6] dark:border-[#2B313A] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.backupAutoDownloadEnabled)}
                onChange={(e) => setBackupAutoDownload(e.target.checked)}
                className="accent-[#111315] dark:accent-[#C6F432]"
              />
              <span>Auto-download weekly .zip backup when &gt;7 days overdue</span>
            </label>
            <div className="flex items-center gap-2 text-[#757B82] dark:text-[#98A0AA]">
              <span>
                Last Export:{" "}
                {settings.lastBackupExportedAt
                  ? new Date(settings.lastBackupExportedAt).toLocaleDateString()
                  : "Never"}
              </span>
              <button
                type="button"
                onClick={simulateOverdueBackupPrompt}
                className="underline hover:text-[#111315] dark:hover:text-[#C6F432] cursor-pointer"
              >
                Show Header Prompt
              </button>
            </div>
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

        {/* Local Time-Machine Checkpoints (IndexedDB v2) */}
        <GeminiCard subtle className="space-y-3 !p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#C6F432]" />
              <h3 className="text-[14px] font-semibold">
                Local Time-Machine Checkpoints (Up to 12 Snapshots)
              </h3>
            </div>
            <GeminiPill
              text={`${timeMachineCheckpoints.length} / 12 stored locally`}
              tone={timeMachineCheckpoints.length > 0 ? "lime" : "neutral"}
            />
          </div>
          <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
            Save named restore points inside your browser's IndexedDB before big edits or imports. Rolling back automatically captures a safety pre-restore checkpoint first.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={checkpointLabel}
              onChange={(e) => setCheckpointLabel(e.target.value)}
              placeholder="Checkpoint label (e.g. Before Stripe Prep Edits)"
              className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
            />
            <OrvionCapsuleButton
              label={isSavingCheckpoint ? "Saving..." : "Save Checkpoint"}
              limeFill
              disabled={isSavingCheckpoint}
              leadingIcon={<History className="w-3.5 h-3.5" />}
              onClick={async () => {
                setIsSavingCheckpoint(true);
                try {
                  await createTimeMachineCheckpoint(checkpointLabel, "MANUAL");
                  setCheckpointLabel("");
                } finally {
                  setIsSavingCheckpoint(false);
                }
              }}
            />
          </div>

          {timeMachineCheckpoints.length === 0 ? (
            <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA] italic">
              No Time-Machine checkpoints saved yet. Create one above to enable instant local rollback.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {timeMachineCheckpoints.map((cp) => (
                <div
                  key={cp.id}
                  className="rounded-xl bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7] truncate">
                        {cp.label}
                      </span>
                      <GeminiPill
                        text={cp.reason}
                        tone={cp.reason === "MANUAL" ? "lime" : "neutral"}
                      />
                    </div>
                    <p className="text-[10px] text-[#757B82] dark:text-[#98A0AA]">
                      {new Date(cp.createdAt).toLocaleString()} • {cp.appliedCount} applied • {cp.flashcardsCount} cards • {cp.pdfsCount} PDFs • {Math.max(1, Math.round(cp.sizeBytes / 1024))} KB
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <OrvionCapsuleButton
                      label="Restore"
                      filledDark
                      leadingIcon={<RotateCcw className="w-3 h-3" />}
                      onClick={() => void restoreTimeMachineCheckpoint(cp.id)}
                    />
                    <button
                      type="button"
                      title="Delete checkpoint"
                      onClick={() => void deleteTimeMachineCheckpointById(cp.id)}
                      className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center text-[#757B82] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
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
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#757B82]">Redirect URI</span>
                {isChromeExtensionRuntime() && getExtensionRedirectUrl() && (
                  <button
                    type="button"
                    onClick={() => {
                      const redir = getExtensionRedirectUrl();
                      setGmailRedirectUri(redir);
                      void navigator.clipboard?.writeText(redir);
                      notifyStatus("Copied Chrome OAuth redirect URI!");
                    }}
                    className="text-[10px] font-semibold text-[#111315] dark:text-[#C6F432] underline cursor-pointer"
                  >
                    Copy Extension URI
                  </button>
                )}
              </div>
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
            {isChromeExtensionRuntime() && gmailClientId.trim() && (
              <OrvionCapsuleButton
                label="Sign In with Chrome OAuth"
                limeFill
                onClick={async () => {
                  const res = await launchExtensionGmailOAuth(gmailClientId);
                  if (res.ok && res.accessToken) {
                    setGmailAccessToken(res.accessToken);
                    saveGmailOAuth(
                      gmailClientId,
                      getExtensionRedirectUrl() || gmailRedirectUri,
                      gmailEmail,
                      res.accessToken,
                      true
                    );
                    notifyStatus("Gmail OAuth connected via chrome.identity!");
                  } else {
                    notifyStatus(res.error || "Gmail OAuth canceled.");
                  }
                }}
              />
            )}
            {gmailClientId.trim() && !isChromeExtensionRuntime() && (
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
        </>
        )}

        {/* TAB 5: KEYBOARD SHORTCUTS */}
        {activeSettingsTab === "SHORTCUTS" && <KeyboardShortcutsTab />}
        </div>
      </div>

      <QrQuickTransferModal
        open={qrModalState.open}
        onClose={() => setQrModalState((prev) => ({ ...prev, open: false, scanTarget: null }))}
        initialMode={qrModalState.mode}
        initialTab={qrModalState.tab}
        initialCustomText={qrModalState.customText}
        onScannedText={
          qrModalState.scanTarget
            ? (text) => {
                if (qrModalState.scanTarget === "OFFER") {
                  setOfferCodeIn(text);
                  notifyStatus("Offer code filled from scanned QR!");
                } else if (qrModalState.scanTarget === "ANSWER") {
                  setAnswerCodeIn(text);
                  notifyStatus("Answer code filled from scanned QR!");
                }
              }
            : undefined
        }
      />
    </div>
  );
};
