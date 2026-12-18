import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ExternalLink,
  FileText,
  Layers,
  Lock,
  Minimize2,
  Monitor,
  MoreVertical,
  RefreshCw,
  Shield,
  Smartphone,
  Star,
  UserCheck,
  Wand2,
  X,
} from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiFilterPill,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";
import { BrowserActionsModal, BrowserLibraryModal } from "./BrowserLibraryModals";
import { RecentTabsSwitcher } from "./RecentTabsSwitcher";
import { FullAutofillModal } from "../workspace/FullAutofillModal";

export const InAppBrowserOverlay: React.FC = () => {
  const {
    browserTabs,
    activeTabId,
    isBrowserVisible,
    showRecentTabsSwitcher,
    browserBookmarks,
    platforms,
    minimizeInAppBrowser,
    openRecentTabsSwitcher,
    navigateTabUrl,
    tabHistoryStep,
    toggleTabDesktopMode,
    cycleTabZoom,
    toggleBookmarkForTab,
    exportReaderMarkdownDownload,
    captureTabAsJob,
    buildAutofillMessagePayload,
    notifyStatus,
  } = useNexus();

  const activeTab = browserTabs.find((t) => t.id === activeTabId) ?? null;
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [urlInput, setUrlInput] = useState(activeTab?.url ?? "");
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [readerOpen, setReaderOpen] = useState(false);
  const [readerTheme, setReaderTheme] = useState<"Paper" | "Sepia" | "Night">("Night");
  const [readerFontPx, setReaderFontPx] = useState(16);
  const [showActionsModal, setShowActionsModal] = useState(false);
  const [showFullAutofill, setShowFullAutofill] = useState(false);
  const [detectedSignup, setDetectedSignup] = useState<{
    email?: string;
    handle?: string;
    url?: string;
  } | null>(null);
  const [libraryTab, setLibraryTab] = useState<
    "bookmarks" | "history" | "downloads" | "cookies" | null
  >(null);

  useEffect(() => {
    if (activeTab) {
      setUrlInput(activeTab.url);
      setDetectedSignup(null);
    }
  }, [activeTab]);

  const matchedPlatform =
    platforms.find(
      (p) =>
        p.cookieContextId === activeTab?.cookieContextId ||
        p.name.toLowerCase() === activeTab?.sourcePlatform.toLowerCase()
    ) ?? null;

  // Listen for iframe navigation / autofill / signup detection events
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const data = event.data as {
        type?: string;
        url?: string;
        filledCount?: number;
        email?: string;
        handle?: string;
      };
      if (data?.type === "NEXUS_NAVIGATED" && data.url) {
        setUrlInput(data.url);
      } else if (data?.type === "NEXUS_AUTOFILL_RESULT") {
        notifyStatus(
          data.filledCount
            ? `Autofilled ${data.filledCount} fields on this page`
            : "No matching form inputs detected — open Full Autofill to copy columns"
        );
      } else if (data?.type === "NEXUS_DETECTED_SIGNUP" && (data.email || data.handle)) {
        setDetectedSignup({ email: data.email, handle: data.handle, url: data.url });
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [notifyStatus]);

  if (!isBrowserVisible) return null;

  if (showRecentTabsSwitcher || !activeTab) {
    return (
      <div className="fixed inset-0 z-40 bg-[#ECEEEF] dark:bg-[#0E1012] overflow-y-auto">
        <RecentTabsSwitcher />
      </div>
    );
  }

  const isBookmarked = browserBookmarks.some((b) => b.url === activeTab.url);
  const canBack = activeTab.historyIndex > 0;
  const canForward = activeTab.historyIndex < activeTab.historyStack.length - 1;
  const proxyUrl = `/api/proxy?ctx=${encodeURIComponent(activeTab.cookieContextId)}&url=${encodeURIComponent(activeTab.url)}`;

  const triggerFill = (customEmail?: string, customHandle?: string) => {
    if (!iframeRef.current?.contentWindow) return;
    const payload = buildAutofillMessagePayload(matchedPlatform);
    if (customEmail) payload.fields.email = customEmail;
    if (customHandle) payload.fields.handle = customHandle;
    iframeRef.current.contentWindow.postMessage(payload, "*");
  };

  const readerArticleText = `Role & Signal Brief: ${activeTab.title}
Platform: ${activeTab.sourcePlatform}
Cookie Context: ${activeTab.cookieContextId}
URL: ${activeTab.url}

Highlights captured for NexusDesk Reader Mode:
• Isolated session identity protects multiple job/social accounts without cookie collisions.
• Use "Autofill Form" to inject your selected column titles & Gmail ID directly into the form.
• Use "Capture JD" to snapshot this listing into your offline Markdown + JSON archive.`;

  const matchCount =
    findQuery.trim().length > 0
      ? readerArticleText.toLowerCase().split(findQuery.toLowerCase()).length - 1
      : 0;

  return (
    <div className="fixed inset-0 z-40 bg-[#ECEEEF] dark:bg-[#0E1012] flex flex-col">
      {/* Top Browser Chrome */}
      <div className="bg-white dark:bg-[#16191D] border-b border-[#E0E3E6] dark:border-[#2B313A] px-3 py-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={minimizeInAppBrowser}
          title="Minimize browser to workspace"
          className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
        >
          <Minimize2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          disabled={!canBack}
          onClick={() => tabHistoryStep(activeTab.id, -1)}
          title="Back"
          className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={!canForward}
          onClick={() => tabHistoryStep(activeTab.id, 1)}
          title="Forward"
          className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center disabled:opacity-40 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigateTabUrl(activeTab.id, urlInput);
          }}
          className="flex-1 min-w-[180px] flex items-center gap-2 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] px-3 py-1.5"
        >
          {activeTab.isIncognito ? (
            <Lock className="w-3.5 h-3.5 text-[#111315] dark:text-[#C6F432] shrink-0" />
          ) : (
            <Shield className="w-3.5 h-3.5 text-[#C6F432] shrink-0" />
          )}
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            className="flex-1 bg-transparent text-[12px] font-mono focus:outline-none"
          />
          <button
            type="button"
            onClick={() => navigateTabUrl(activeTab.id, urlInput)}
            title="Reload / Navigate"
            className="text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </form>

        <OrvionCapsuleButton
          label="Autofill"
          limeFill
          leadingIcon={<Wand2 className="w-3.5 h-3.5" />}
          onClick={() => triggerFill()}
        />

        <OrvionCapsuleButton
          label="Signups & Full View"
          leadingIcon={<UserCheck className="w-3.5 h-3.5" />}
          onClick={() => setShowFullAutofill(true)}
        />

        <OrvionCapsuleButton
          label="Capture JD"
          filledDark
          leadingIcon={<FileText className="w-3.5 h-3.5" />}
          onClick={() => captureTabAsJob(activeTab)}
        />

        <button
          type="button"
          onClick={() => toggleTabDesktopMode(activeTab.id)}
          title="Toggle Desktop / Mobile viewport"
          className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
        >
          {activeTab.isDesktopMode ? (
            <Monitor className="w-4 h-4" />
          ) : (
            <Smartphone className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => cycleTabZoom(activeTab.id)}
          className="px-2.5 py-1 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] text-[11px] font-semibold tabular-nums cursor-pointer"
        >
          {activeTab.textZoom}%
        </button>

        <button
          type="button"
          onClick={() => toggleBookmarkForTab(activeTab)}
          title="Toggle bookmark"
          className={`w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer ${
            isBookmarked
              ? "bg-[#C6F432] text-[#111315] border-transparent"
              : "border-[#E0E3E6] dark:border-[#2B313A]"
          }`}
        >
          <Star className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={openRecentTabsSwitcher}
          title="Switch tabs"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C6F432] text-[#111315] text-[11px] font-bold cursor-pointer tabular-nums"
        >
          <Layers className="w-3.5 h-3.5" />
          {browserTabs.length}
        </button>

        <a
          href={activeTab.url}
          target="_blank"
          rel="noopener noreferrer"
          title="Open externally"
          className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center"
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>

        <button
          type="button"
          onClick={() => setShowActionsModal(true)}
          title="More browser controls"
          className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      {/* Detected Signup Banner */}
      {detectedSignup && (
        <div className="bg-[#EFFCC2] dark:bg-[#2B3510] border-b border-[#C6F432]/40 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="font-medium text-[#111315] dark:text-[#C6F432]">
            Captured form credentials: {detectedSignup.email || detectedSignup.handle}
          </span>
          <OrvionCapsuleButton
            label="Save Signup to Platform"
            limeFill
            onClick={() => setShowFullAutofill(true)}
          />
        </div>
      )}

      {/* Find-in-Page Bar */}
      {findOpen && (
        <div className="bg-white dark:bg-[#16191D] border-b border-[#E0E3E6] dark:border-[#2B313A] px-4 py-2 flex items-center gap-2">
          <input
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder="Find in reader brief..."
            className="flex-1 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1 text-[12px]"
          />
          <span className="text-[11px] text-[#757B82] tabular-nums">{matchCount} matches</span>
          <button type="button" onClick={() => setFindOpen(false)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Full Live Proxied Website or Reader Viewport */}
      <div className="flex-1 overflow-hidden p-2 sm:p-3 flex justify-center">
        <div
          className={`w-full h-full flex flex-col transition-all ${
            activeTab.isDesktopMode ? "max-w-full" : "max-w-md"
          } ${activeTab.forceDark ? "invert hue-rotate-180" : ""}`}
        >
          {readerOpen ? (
            <div
              className={`rounded-[24px] p-6 border space-y-4 overflow-y-auto h-full ${
                readerTheme === "Paper"
                  ? "bg-white text-[#111315] border-[#E0E3E6]"
                  : readerTheme === "Sepia"
                    ? "bg-[#FBF3E4] text-[#3B2F1E] border-[#E5D5BA]"
                    : "bg-[#121417] text-[#E6E9EC] border-[#2B313A]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {(["Paper", "Sepia", "Night"] as const).map((t) => (
                    <GeminiFilterPill
                      key={t}
                      label={t}
                      selected={readerTheme === t}
                      onClick={() => setReaderTheme(t)}
                    />
                  ))}
                  <GeminiFilterPill
                    label="A-"
                    selected={false}
                    onClick={() => setReaderFontPx((p) => Math.max(12, p - 2))}
                  />
                  <GeminiFilterPill
                    label="A+"
                    selected={false}
                    onClick={() => setReaderFontPx((p) => Math.min(24, p + 2))}
                  />
                </div>
                <div className="flex gap-2">
                  <OrvionCapsuleButton
                    label="Export .MD"
                    limeFill
                    onClick={() =>
                      exportReaderMarkdownDownload(
                        activeTab.title,
                        activeTab.url,
                        readerArticleText
                      )
                    }
                  />
                  <OrvionCapsuleButton
                    label="Exit Reader"
                    leadingIcon={<BookOpen className="w-3.5 h-3.5" />}
                    onClick={() => setReaderOpen(false)}
                  />
                </div>
              </div>
              <pre
                style={{ fontSize: `${readerFontPx}px` }}
                className="font-sans whitespace-pre-wrap leading-relaxed"
              >
                {readerArticleText}
              </pre>
            </div>
          ) : (
            <div className="w-full h-full rounded-[20px] overflow-hidden border border-[#E0E3E6] dark:border-[#2B313A] bg-white shadow-lg">
              <iframe
                ref={iframeRef}
                src={proxyUrl}
                title={activeTab.title}
                className="w-full h-full border-0 bg-white"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              />
            </div>
          )}
        </div>
      </div>

      {showActionsModal && (
        <BrowserActionsModal
          tab={activeTab}
          onOpenFind={() => setFindOpen(true)}
          onToggleReader={() => setReaderOpen((v) => !v)}
          onOpenLibrary={(sub) => setLibraryTab(sub)}
          onClose={() => setShowActionsModal(false)}
        />
      )}

      {libraryTab && (
        <BrowserLibraryModal
          initialTab={libraryTab}
          activeTab={activeTab}
          onClose={() => setLibraryTab(null)}
        />
      )}

      {showFullAutofill && (
        <FullAutofillModal
          platform={matchedPlatform}
          detectedSignup={detectedSignup}
          onFillWebsite={triggerFill}
          onClose={() => setShowFullAutofill(false)}
        />
      )}
    </div>
  );
};
