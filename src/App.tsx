import React from "react";
import {
  Activity,
  Archive,
  Bell,
  BookOpen,
  Briefcase,
  Code2,
  Compass,
  Download,
  Folder,
  KeyRound,
  Layers,
  Mail,
  Moon,
  Search,
  Share2,
  SlidersHorizontal,
  StickyNote,
  Sun,
  User,
  Wind,
  X,
} from "lucide-react";
import { AppThemeMode, PrimaryHub } from "./types/nexus";
import { NexusProvider, useNexus } from "./context/NexusContext";
import {
  formatShortcutDisplay,
  getEffectiveShortcuts,
  matchesShortcut,
  ShortcutActionId,
} from "./utils/keyboardShortcuts";
import {
  MiniIconButton,
  OrvionBrandMark,
} from "./components/BrandAndPrimitives";
import { MultiPaneHub } from "./components/workspace/MultiPaneHub";
import { JobScoutHub } from "./components/jobs/JobScoutHub";
import { CodolioHub } from "./components/codolio/CodolioHub";
import { SocialHub } from "./components/social/SocialHub";
import { GmailAlertsHub } from "./components/gmail/GmailAlertsHub";
import { PdfLibraryView } from "./components/pdf/PdfLibraryView";
import { PdfReaderScreen } from "./components/pdf/PdfReaderScreen";
import { ProfileHub } from "./components/profile/ProfileHub";
import { InAppBrowserOverlay } from "./components/browser/InAppBrowserOverlay";
import { SetupVaultModal } from "./components/setup/SetupVaultModal";
import { OfflineStatusBanner } from "./components/setup/PWAStatusWidgets";
import { AnalysisModal } from "./components/analysis/AnalysisModal";
import { LatexResumeBuilderModal } from "./components/profile/LatexResumeBuilderModal";
import { CommandPaletteModal } from "./components/workspace/CommandPaletteModal";
import { QuickCaptureDrawer } from "./components/workspace/QuickCaptureDrawer";
import { ZenFocusOverlay } from "./components/workspace/ZenFocusOverlay";
import { ArizVedAgentWidget } from "./components/agent/ArizVedAgentWidget";
import { ArizVedFooter } from "./components/layout/ArizVedFooter";
import { LiveBackgroundCanvas } from "./components/layout/LiveBackgroundCanvas";
import { syncProfileToChromeExtension } from "./utils/chromeExtSync";
import { applyDynamicCanonicalUrl } from "./utils/seo";
import {
  getWallpaperPrefs,
  subscribeWallpaper,
  WALLPAPER_PRESETS,
  WallpaperPrefs,
} from "./utils/wallpaperTheme";
import {
  AutofillPersona,
  getAutofillPersona,
  subscribeAutofillPersona,
} from "./utils/autofillPersona";

const HUB_ITEMS: Array<{
  hub: PrimaryHub;
  label: string;
  icon: React.ReactNode;
}> = [
  { hub: PrimaryHub.WORKSPACE, label: "Workspace", icon: <Briefcase className="w-4 h-4" /> },
  { hub: PrimaryHub.JOB_SCOUT, label: "Jobs", icon: <Compass className="w-4 h-4" /> },
  { hub: PrimaryHub.CODOLIO, label: "Developer", icon: <Code2 className="w-4 h-4" /> },
  { hub: PrimaryHub.SOCIAL, label: "Social", icon: <Share2 className="w-4 h-4" /> },
  { hub: PrimaryHub.GMAIL, label: "Gmail", icon: <Mail className="w-4 h-4" /> },
  { hub: PrimaryHub.STUDY_PDF, label: "Study PDF", icon: <BookOpen className="w-4 h-4" /> },
  { hub: PrimaryHub.PROFILE, label: "Profile", icon: <User className="w-4 h-4" /> },
];

const NexusShellContent: React.FC = () => {
  const {
    currentHub,
    setCurrentHub,
    showSetupScreen,
    setShowSetupScreen,
    showAnalysisModal,
    setShowAnalysisModal,
    gmailThreads,
    browserTabs,
    pdfDocuments,
    pdfReader,
    settings,
    exportCompleteWorkspaceZip,
    exportCompletePlatformSnapshot,
    dismissBackupPrompt,
    openRecentTabsSwitcher,
    overdueFollowUpCount,
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    isQuickCaptureOpen,
    setIsQuickCaptureOpen,
    isZenMode,
    setIsZenMode,
    setThemeMode,
    openLatexResumeBuilder,
    createTimeMachineCheckpoint,
    toasts,
    dismissToast,
    profile,
    answerVault,
    platforms,
  } = useNexus();

  const [agentOpen, setAgentOpen] = React.useState(false);
  const [wallpaper, setWallpaper] = React.useState<WallpaperPrefs>(() => getWallpaperPrefs());
  const [autofillPersona, setPersonaState] = React.useState<AutofillPersona>(() =>
    getAutofillPersona()
  );

  React.useEffect(() => {
    applyDynamicCanonicalUrl();
    const unsubWall = subscribeWallpaper(() => setWallpaper(getWallpaperPrefs()));
    const unsubPersona = subscribeAutofillPersona((next) => setPersonaState(next));
    return () => {
      unsubWall();
      unsubPersona();
    };
  }, []);

  React.useEffect(() => {
    syncProfileToChromeExtension(profile, answerVault, platforms, autofillPersona);
  }, [profile, answerVault, platforms, autofillPersona]);

  const unreadAlerts = gmailThreads.filter((t) => t.isUnread).length;
  const activePdfDoc =
    pdfDocuments.find((d) => d.id === pdfReader.activeDocumentId) ?? null;

  const effectiveShortcuts = getEffectiveShortcuts(settings.keyboardShortcuts);

  // Global customizable keyboard shortcut dispatcher
  React.useEffect(() => {
    if (settings.keyboardShortcutsEnabled === false) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      const actionEntries: Array<[ShortcutActionId, () => void]> = [
        ["commandPalette", () => setIsCommandPaletteOpen(!isCommandPaletteOpen)],
        ["quickCapture", () => setIsQuickCaptureOpen(!isQuickCaptureOpen)],
        ["openSettings", () => setShowSetupScreen(!showSetupScreen)],
        [
          "toggleTheme",
          () => {
            const next =
              settings.themeMode === AppThemeMode.DARK
                ? AppThemeMode.LIGHT
                : settings.themeMode === AppThemeMode.LIGHT
                ? AppThemeMode.SYSTEM
                : AppThemeMode.DARK;
            setThemeMode(next);
          },
        ],
        [
          "toggleExtensionDock",
          () => setAgentOpen((prev) => !prev),
        ],
        ["openLatexBuilder", () => openLatexResumeBuilder()],
        ["saveCheckpoint", () => void createTimeMachineCheckpoint("Shortcut Checkpoint", "MANUAL")],
        ["exportSnapshot", () => exportCompletePlatformSnapshot()],
        ["hubWorkspace", () => setCurrentHub(PrimaryHub.WORKSPACE)],
        ["hubJobs", () => setCurrentHub(PrimaryHub.JOB_SCOUT)],
        ["hubDeveloper", () => setCurrentHub(PrimaryHub.CODOLIO)],
        ["hubSocial", () => setCurrentHub(PrimaryHub.SOCIAL)],
        ["hubGmail", () => setCurrentHub(PrimaryHub.GMAIL)],
        ["hubStudyPdf", () => setCurrentHub(PrimaryHub.STUDY_PDF)],
        ["hubProfile", () => setCurrentHub(PrimaryHub.PROFILE)],
      ];

      for (const [id, run] of actionEntries) {
        const combo = effectiveShortcuts[id];
        if (!combo) continue;
        // Always allow Command Palette shortcut even when focused inside an input
        if (isEditable && id !== "commandPalette") continue;
        if (matchesShortcut(e, combo)) {
          e.preventDefault();
          run();
          return;
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    createTimeMachineCheckpoint,
    effectiveShortcuts,
    exportCompletePlatformSnapshot,
    isCommandPaletteOpen,
    isQuickCaptureOpen,
    openLatexResumeBuilder,
    setCurrentHub,
    setShowSetupScreen,
    setThemeMode,
    settings.keyboardShortcutsEnabled,
    settings.themeMode,
    showSetupScreen,
  ]);

  const nowTs = Date.now();
  const msSinceExport = nowTs - (settings.lastBackupExportedAt ?? 0);
  const daysSinceExport = Math.floor(msSinceExport / 86_400_000);
  const snoozedRecently =
    (settings.backupPromptDismissedAt ?? 0) > 0 &&
    nowTs - (settings.backupPromptDismissedAt ?? 0) < 86_400_000;
  const showWeeklyBackupPrompt = msSinceExport > 7 * 86_400_000 && !snoozedRecently;

  const activePreset =
    wallpaper.mode === "preset"
      ? WALLPAPER_PRESETS.find((p) => p.id === wallpaper.presetId) || WALLPAPER_PRESETS[0]
      : null;
  const hasWallpaper =
    wallpaper.mode === "live" ||
    (wallpaper.mode === "preset" && Boolean(activePreset)) ||
    (wallpaper.mode === "image" && Boolean(wallpaper.imageUrl));

  return (
    <div
      className={`relative min-h-screen text-[#111315] dark:text-[#F3F5F7] flex ${
        hasWallpaper ? "bg-[#0B0D0F]" : "bg-[#ECEEEF] dark:bg-[#0E1012]"
      }`}
    >
      {/* Fixed Workspace Background Wallpaper & Live Motion Layer */}
      {hasWallpaper && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden no-print"
        >
          {wallpaper.mode === "live" ? (
            <div
              style={{
                filter: wallpaper.blurPx > 0 ? `blur(${wallpaper.blurPx}px)` : undefined,
              }}
              className="absolute inset-0"
            >
              <LiveBackgroundCanvas effectId={wallpaper.liveBgId} />
            </div>
          ) : (
            <div
              style={{
                backgroundColor:
                  wallpaper.mode === "preset" ? activePreset?.bgColor || "#090C10" : "#090C10",
                backgroundImage:
                  wallpaper.mode === "image"
                    ? `url("${wallpaper.imageUrl}")`
                    : activePreset?.cssBackground,
                backgroundSize:
                  wallpaper.mode === "preset" && wallpaper.presetId === "cyber-grid"
                    ? "36px 36px, 36px 36px, 100% 100%"
                    : wallpaper.fit === "repeat"
                    ? "auto"
                    : wallpaper.fit,
                backgroundPosition: "center",
                backgroundRepeat:
                  wallpaper.mode === "preset" && wallpaper.presetId === "cyber-grid"
                    ? "repeat, repeat, no-repeat"
                    : wallpaper.fit === "repeat"
                    ? "repeat"
                    : "no-repeat",
                filter: wallpaper.blurPx > 0 ? `blur(${wallpaper.blurPx}px)` : undefined,
                transform: wallpaper.blurPx > 0 ? "scale(1.06)" : undefined,
              }}
              className="absolute inset-0"
            />
          )}
          <div
            style={{ backgroundColor: `rgba(8, 10, 12, ${wallpaper.dimOpacity})` }}
            className="absolute inset-0"
          />
        </div>
      )}

      {/* Desktop Left Circular Mini-Rail */}
      <aside
        className={`relative z-10 hidden md:flex flex-col items-center justify-between w-[72px] shrink-0 py-4 border-r border-[#E0E3E6] dark:border-[#2B313A] no-print ${
          hasWallpaper
            ? "bg-[#F6F7F7]/78 dark:bg-[#16191D]/72 backdrop-blur-xl"
            : "bg-[#F6F7F7] dark:bg-[#16191D]"
        }`}
      >
        <div className="flex flex-col items-center gap-3">
          <OrvionBrandMark onClick={() => setCurrentHub(PrimaryHub.WORKSPACE)} />
          <div className="h-px w-8 bg-[#E0E3E6] dark:bg-[#2B313A] my-1" />
          {HUB_ITEMS.map((item) => (
            <MiniIconButton
              key={item.hub}
              icon={item.icon}
              title={item.label}
              selected={currentHub === item.hub}
              onClick={() => setCurrentHub(item.hub)}
              sizeClass="w-10 h-10"
            />
          ))}
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <MiniIconButton
            icon={<Layers className="w-4 h-4" />}
            title={`Recent Browser Tabs (${browserTabs.length})`}
            limeAccent={browserTabs.length > 0}
            onClick={openRecentTabsSwitcher}
            sizeClass="w-10 h-10"
          />
          <MiniIconButton
            icon={<KeyRound className="w-4 h-4" />}
            title="Setup & Security"
            selected={showSetupScreen}
            onClick={() => setShowSetupScreen(true)}
            sizeClass="w-10 h-10"
          />
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Top App Bar matching attached screenshots */}
        <header
          className={`sticky top-0 z-30 backdrop-blur-md px-2.5 sm:px-6 py-2 sm:py-2.5 space-y-2 no-print ${
            hasWallpaper
              ? "bg-[#ECEEEF]/65 dark:bg-[#0E1012]/55"
              : "bg-[#ECEEEF]/95 dark:bg-[#0E1012]/95"
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
              <div className="md:hidden shrink-0">
                <OrvionBrandMark onClick={() => setCurrentHub(PrimaryHub.WORKSPACE)} />
              </div>

              {/* Compact Hub Switcher Pills: active pill shows icon + label, others compact */}
              <nav className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar min-w-0">
                {HUB_ITEMS.map((item) => {
                  const selected = currentHub === item.hub;
                  const showCrmBadge =
                    item.hub === PrimaryHub.JOB_SCOUT && overdueFollowUpCount > 0;
                  return (
                    <button
                      key={item.hub}
                      type="button"
                      onClick={() => setCurrentHub(item.hub)}
                      className={`relative shrink-0 inline-flex items-center gap-1.5 h-9 sm:h-10 rounded-full text-[12px] sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
                        selected
                          ? "px-3 sm:px-4 bg-[#111315] text-white dark:bg-white dark:text-[#111315] font-semibold"
                          : "px-2.5 sm:px-3 bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[#757B82] dark:text-[#98A0AA] hover:text-[#111315] dark:hover:text-[#F3F5F7] font-medium"
                      }`}
                    >
                      {item.icon}
                      <span className={selected ? "inline" : "hidden lg:inline"}>
                        {item.label}
                      </span>
                      {showCrmBadge && (
                        <span
                          title={`${overdueFollowUpCount} recruiter follow-up(s) due`}
                          className="min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-[#111315] text-[9px] font-bold flex items-center justify-center leading-none"
                        >
                          {overdueFollowUpCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Right Utility Action Cluster matching screenshots */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              {/* Command Palette Trigger */}
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                title={`Command Palette (${formatShortcutDisplay(effectiveShortcuts.commandPalette)})`}
                className="hidden sm:inline-flex items-center gap-1.5 h-10 px-3 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[11px] font-medium text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <kbd className="font-mono text-[10px]">
                  {formatShortcutDisplay(effectiveShortcuts.commandPalette)}
                </kbd>
              </button>

              {/* Zen Focus Mode */}
              <button
                type="button"
                onClick={() => setIsZenMode(!isZenMode)}
                title="Zen Focus Mode (Esc to exit)"
                className={`hidden sm:flex w-9 h-9 sm:w-10 sm:h-10 rounded-full border items-center justify-center cursor-pointer ${
                  isZenMode
                    ? "bg-[#C6F432] text-[#111315] border-transparent"
                    : "bg-white dark:bg-[#16191D] border-[#E0E3E6] dark:border-[#2B313A]"
                }`}
              >
                <Wind className="w-4 h-4" />
              </button>

              {/* Quick-Capture Scratchpad Pinboard */}
              <button
                type="button"
                onClick={() => setIsQuickCaptureOpen(!isQuickCaptureOpen)}
                title={`Quick-Capture Scratchpad (${formatShortcutDisplay(effectiveShortcuts.quickCapture)})`}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center cursor-pointer ${
                  isQuickCaptureOpen
                    ? "bg-[#C6F432] text-[#111315] border-transparent"
                    : "bg-white dark:bg-[#16191D] border-[#E0E3E6] dark:border-[#2B313A]"
                }`}
              >
                <StickyNote className="w-4 h-4" />
              </button>

              {/* Lime square-tab counter badge */}
              <button
                type="button"
                onClick={openRecentTabsSwitcher}
                title="Open Recent Browser Tabs"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#C6F432] text-[#111315] flex items-center justify-center cursor-pointer hover:bg-[#D7FA66]"
              >
                <span className="w-5 h-5 rounded-[5px] border-[1.8px] border-[#111315] flex items-center justify-center text-[11px] font-bold tabular-nums leading-none">
                  {browserTabs.length}
                </span>
              </button>

              {/* Bell icon with unread lime dot */}
              <button
                type="button"
                onClick={() => setCurrentHub(PrimaryHub.GMAIL)}
                title="Inbox Signals"
                className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadAlerts > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-[#C6F432] border border-[#0E1012]" />
                )}
              </button>

              {/* Subtle Hidden Analytics Tab Trigger */}
              <button
                type="button"
                onClick={() => setShowAnalysisModal(true)}
                title="Activity History & Visual Work Analytics"
                className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer transition-opacity opacity-75 hover:opacity-100 ${
                  showAnalysisModal
                    ? "bg-[#C6F432] text-[#111315] border-transparent opacity-100"
                    : "bg-white dark:bg-[#16191D] border-[#E0E3E6] dark:border-[#2B313A]"
                }`}
              >
                <Activity className="w-4 h-4" />
              </button>

              {/* Quick Light / Dark Mode Toggle Icon */}
              <button
                type="button"
                onClick={() => {
                  const isCurrentlyDark =
                    settings.themeMode === AppThemeMode.DARK ||
                    (settings.themeMode === AppThemeMode.SYSTEM &&
                      typeof window !== "undefined" &&
                      window.matchMedia?.("(prefers-color-scheme: dark)").matches);
                  setThemeMode(isCurrentlyDark ? AppThemeMode.LIGHT : AppThemeMode.DARK);
                }}
                title={
                  settings.themeMode === AppThemeMode.LIGHT
                    ? "Switch to Dark Mode"
                    : "Switch to Light Mode"
                }
                aria-label="Toggle light and dark theme"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] hover:border-[#C6F432]/70 flex items-center justify-center cursor-pointer transition-colors"
              >
                {settings.themeMode === AppThemeMode.LIGHT ? (
                  <Moon className="w-4 h-4 text-[#111315]" />
                ) : (
                  <Sun className="w-4 h-4 text-[#C6F432]" />
                )}
              </button>

              {/* Setup & Settings */}
              <button
                type="button"
                onClick={() => setShowSetupScreen(true)}
                title="Settings, Theme, Local Sync & Backup"
                aria-label="Open Settings"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] hover:border-[#C6F432]/70 flex items-center justify-center cursor-pointer transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          <OfflineStatusBanner />

          {/* Subtle Non-Blocking Weekly Backup Reminder & Auto-Download Prompt */}
          {showWeeklyBackupPrompt && (
            <div className="rounded-2xl sm:rounded-full bg-white/95 dark:bg-[#16191D]/95 border border-[#E0E3E6] dark:border-[#2B313A] px-3 sm:px-3.5 py-2 sm:py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] shadow-xs">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="w-2 h-2 rounded-full bg-[#C6F432] shrink-0" />
                <span className="text-[#111315] dark:text-[#F3F5F7] font-medium truncate">
                  Weekly backup: {daysSinceExport >= 365 ? "No backup exported yet" : `${daysSinceExport}d since last local export`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={exportCompleteWorkspaceZip}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C6F432] text-[#111315] font-semibold cursor-pointer hover:bg-[#D7FA66]"
                >
                  <Archive className="w-3 h-3" />
                  Download .zip
                </button>
                <button
                  type="button"
                  onClick={exportCompletePlatformSnapshot}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] text-[#111315] dark:text-[#F3F5F7] font-medium cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  .json
                </button>
                <button
                  type="button"
                  onClick={() => setShowSetupScreen(true)}
                  className="px-1.5 py-1 text-[#757B82] dark:text-[#98A0AA] hover:text-[#111315] dark:hover:text-[#F3F5F7] underline cursor-pointer"
                >
                  <span className="sm:hidden">Settings</span>
                  <span className="hidden sm:inline">Auto-Download Settings</span>
                </button>
                <button
                  type="button"
                  aria-label="Snooze weekly backup reminder"
                  onClick={dismissBackupPrompt}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </header>

        {/* Active Screen */}
        <main
          className={`flex-1 w-full mx-auto px-3 sm:px-6 pb-24 md:pb-8 ${
            currentHub === PrimaryHub.WORKSPACE ? "max-w-[1680px]" : "max-w-6xl"
          }`}
        >
          {currentHub === PrimaryHub.WORKSPACE && <MultiPaneHub />}
          {currentHub === PrimaryHub.JOB_SCOUT && <JobScoutHub />}
          {currentHub === PrimaryHub.CODOLIO && <CodolioHub />}
          {currentHub === PrimaryHub.SOCIAL && <SocialHub />}
          {currentHub === PrimaryHub.GMAIL && <GmailAlertsHub />}
          {currentHub === PrimaryHub.STUDY_PDF &&
            (activePdfDoc ? <PdfReaderScreen doc={activePdfDoc} /> : <PdfLibraryView />)}
          {currentHub === PrimaryHub.PROFILE && <ProfileHub />}
        </main>

        <ArizVedFooter
          onNavigateHub={setCurrentHub}
          onOpenSettings={() => setShowSetupScreen(true)}
          onExportBackup={exportCompleteWorkspaceZip}
          onOpenAgent={() => setAgentOpen(true)}
        />
      </div>

      {/* Floating Bottom Pill Dock matching attached screenshots */}
      <nav className="md:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-30 max-w-[95vw] overflow-x-auto no-scrollbar rounded-full bg-white/95 dark:bg-[#16191D]/95 backdrop-blur-md border border-[#E0E3E6] dark:border-[#2B313A] px-2 py-1.5 flex items-center gap-1.5 shadow-2xl no-print">
        {HUB_ITEMS.map((item) => {
          const selected = currentHub === item.hub;
          const isGmail = item.hub === PrimaryHub.GMAIL && unreadAlerts > 0;
          return (
            <button
              key={item.hub}
              type="button"
              title={item.label}
              onClick={() => setCurrentHub(item.hub)}
              className={`relative shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                selected
                  ? "bg-[#111315] text-white dark:bg-white dark:text-[#111315]"
                  : "bg-[#F6F7F7] dark:bg-[#1D2126] text-[#757B82] dark:text-[#98A0AA]"
              }`}
            >
              {item.icon}
              {isGmail && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#C6F432] border border-[#16191D]" />
              )}
            </button>
          );
        })}

        <div className="h-5 w-px bg-[#E0E3E6] dark:bg-[#2B313A] mx-0.5 shrink-0" />

        <button
          type="button"
          title={`In-App Browser / Recent Tabs (${browserTabs.length})`}
          aria-label="Open Recent Browser Tabs"
          onClick={openRecentTabsSwitcher}
          className="relative shrink-0 w-9 h-9 rounded-full bg-[#C6F432] text-[#111315] flex items-center justify-center cursor-pointer hover:bg-[#D7FA66]"
        >
          <Folder className="w-4 h-4" />
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#111315] text-[#C6F432] text-[9px] font-bold flex items-center justify-center">
            {browserTabs.length}
          </span>
        </button>
      </nav>

      {/* Overlays & Modals */}
      <InAppBrowserOverlay />
      {showSetupScreen && <SetupVaultModal onClose={() => setShowSetupScreen(false)} />}
      <LatexResumeBuilderModal />
      <CommandPaletteModal />
      <QuickCaptureDrawer />
      <ZenFocusOverlay />
      <AnalysisModal />
      <ArizVedAgentWidget open={agentOpen} onOpenChange={setAgentOpen} />

      {/* Floating Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-36 md:bottom-5 left-3 right-3 sm:left-auto sm:right-20 z-50 flex flex-col gap-2 sm:max-w-sm no-print">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl bg-[#111315] text-white dark:bg-white dark:text-[#111315] px-4 py-2.5 shadow-xl flex items-center justify-between gap-3 text-[12px] font-medium"
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export function App() {
  return (
    <NexusProvider>
      <NexusShellContent />
    </NexusProvider>
  );
}

export default App;
