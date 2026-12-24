import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Folder,
  Globe,
  History,
  ListFilter,
  Lock,
  Monitor,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import { isChromeExtensionRuntime } from "../../utils/chromeExtSync";
import {
  GeminiEmptyState,
  GeminiFilterPill,
  GeminiSearchBar,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";
import { BrowserLibraryModal, RecentlyClosedTabsModal } from "./BrowserLibraryModals";

function extractHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return rawUrl;
  }
}

export const RecentTabsSwitcher: React.FC = () => {
  const {
    browserTabs,
    activeTabId,
    recentlyClosedTabs,
    platforms,
    switchToRecentTab,
    closeInAppTab,
    reopenClosedTab,
    clearAllRecentTabs,
    toggleTabPinned,
    toggleTabDesktopMode,
    tabHistoryStep,
    openInAppTab,
    minimizeInAppBrowser,
  } = useNexus();

  const [tabSearch, setTabSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"ALL" | "PINNED" | "INCOGNITO">("ALL");
  const [showFilterBar, setShowFilterBar] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [showNewTabComposer, setShowNewTabComposer] = useState(false);
  const [quickUrl, setQuickUrl] = useState("");
  const [showClosedModal, setShowClosedModal] = useState(false);
  const [libraryTab, setLibraryTab] = useState<"bookmarks" | "cookies" | null>(null);

  const activeTab = browserTabs.find((t) => t.id === activeTabId) ?? null;

  const orderedTabs = useMemo(() => {
    const q = tabSearch.trim().toLowerCase();
    return [...browserTabs]
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return b.lastVisitedAt - a.lastVisitedAt;
      })
      .filter((t) => {
        if (filterMode === "PINNED" && !t.isPinned) return false;
        if (filterMode === "INCOGNITO" && !t.isIncognito) return false;
        if (
          q &&
          !t.title.toLowerCase().includes(q) &&
          !t.url.toLowerCase().includes(q) &&
          !t.sourcePlatform.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [browserTabs, filterMode, tabSearch]);

  return (
    <div className="min-h-full bg-[#ECEEEF] dark:bg-[#0E1012] text-[#111315] dark:text-[#F3F5F7] px-3 sm:px-6 py-4 max-w-6xl mx-auto space-y-3.5">
      {/* Top Breadcrumb matching screenshot */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[12px] text-[#757B82] dark:text-[#98A0AA]">
          <Folder className="w-3.5 h-3.5" />
          <span>In-App Browser</span>
          <span>/</span>
          <span className="text-[#111315] dark:text-[#F3F5F7] font-medium">Recent Tabs</span>
        </div>
        {recentlyClosedTabs.length > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => reopenClosedTab()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C6F432] text-[#111315] text-[11px] font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Undo Close
            </button>
            <button
              type="button"
              onClick={() => setShowClosedModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[11px] font-medium cursor-pointer"
            >
              <History className="w-3 h-3" />
              {recentlyClosedTabs.length}
            </button>
          </div>
        )}
      </div>

      {/* Header Action Toolbar matching screenshot */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={minimizeInAppBrowser}
            title="Return to Workspace"
            className="w-10 h-10 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center shrink-0 cursor-pointer hover:border-[#C6F432]"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="text-[20px] sm:text-[24px] font-semibold tracking-tight truncate">
            Recent Tabs
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            title="Bookmarks & History"
            onClick={() => setLibraryTab("bookmarks")}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer hover:border-[#C6F432]"
          >
            <BookMarked className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Isolated Cookie Contexts & Privacy"
            onClick={() => setLibraryTab("cookies")}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer hover:border-[#C6F432]"
          >
            <Shield className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Filter Tabs"
            onClick={() => setShowFilterBar((v) => !v)}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center cursor-pointer ${
              showFilterBar || filterMode !== "ALL"
                ? "bg-[#111315] text-white dark:bg-white dark:text-[#111315] border-transparent"
                : "bg-white dark:bg-[#16191D] border-[#E0E3E6] dark:border-[#2B313A]"
            }`}
          >
            <ListFilter className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Search Tabs"
            onClick={() => setShowSearchBar((v) => !v)}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border flex items-center justify-center cursor-pointer ${
              showSearchBar || tabSearch
                ? "bg-[#111315] text-white dark:bg-white dark:text-[#111315] border-transparent"
                : "bg-white dark:bg-[#16191D] border-[#E0E3E6] dark:border-[#2B313A]"
            }`}
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            title="Clear Unpinned Tabs"
            onClick={() => clearAllRecentTabs(true)}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer hover:text-[#DC2626]"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowNewTabComposer((v) => !v)}
            className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-[#111315] text-white dark:bg-white dark:text-[#111315] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>Tab</span>
          </button>
        </div>
      </div>

      {/* Expandable New Tab URL Bar */}
      {showNewTabComposer && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            openInAppTab(quickUrl.trim() || "https://www.google.com", "", "Web");
            setQuickUrl("");
            setShowNewTabComposer(false);
          }}
          className="flex flex-wrap gap-2 rounded-2xl bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-2.5"
        >
          <input
            type="text"
            autoFocus
            value={quickUrl}
            onChange={(e) => setQuickUrl(e.target.value)}
            placeholder="Enter website URL or search query (e.g. https://leetcode.com)..."
            className="flex-1 min-w-[200px] rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-4 py-1.5 text-[13px]"
          />
          <OrvionCapsuleButton
            label="Open Tab"
            limeFill
            leadingIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => {
              openInAppTab(quickUrl.trim() || "https://www.google.com", "", "Web");
              setQuickUrl("");
              setShowNewTabComposer(false);
            }}
          />
          <OrvionCapsuleButton
            label="Private"
            leadingIcon={<Lock className="w-3.5 h-3.5" />}
            onClick={() => {
              openInAppTab(
                quickUrl.trim() || "https://www.google.com",
                "Private Tab",
                "Incognito",
                "incognito",
                true
              );
              setQuickUrl("");
              setShowNewTabComposer(false);
            }}
          />
        </form>
      )}

      {/* Optional Search & Filter Drawer */}
      {(showSearchBar || showFilterBar) && (
        <div className="flex flex-wrap items-center gap-2">
          {showSearchBar && (
            <GeminiSearchBar
              query={tabSearch}
              onQueryChange={setTabSearch}
              placeholder="Filter open tabs by title, platform, or URL..."
              className="flex-1 min-w-[200px]"
            />
          )}
          {showFilterBar && (
            <div className="flex items-center gap-1.5">
              <GeminiFilterPill
                label={`All (${browserTabs.length})`}
                selected={filterMode === "ALL"}
                onClick={() => setFilterMode("ALL")}
              />
              <GeminiFilterPill
                label="Pinned"
                selected={filterMode === "PINNED"}
                onClick={() => setFilterMode("PINNED")}
              />
              <GeminiFilterPill
                label="Incognito"
                selected={filterMode === "INCOGNITO"}
                onClick={() => setFilterMode("INCOGNITO")}
              />
            </div>
          )}
        </div>
      )}

      {/* Quick Launch Platform Chips Strip matching screenshot */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {platforms
          .filter((p) => p.isEnabled)
          .map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => openInAppTab(p.url, p.name, p.name, p.cookieContextId)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[12px] font-medium hover:border-[#C6F432] cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#757B82] dark:text-[#98A0AA]" />
              <span>{p.name}</span>
            </button>
          ))}
      </div>

      {/* 2-Column Live Tab Card Grid matching screenshot */}
      {orderedTabs.length === 0 ? (
        <GeminiEmptyState
          icon={<Globe className="w-5 h-5" />}
          title="No active browser tabs"
          message="Tap any platform chip above or + Tab to open an isolated browser session."
        />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {orderedTabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const host = extractHost(tab.url);
            const monogram = (tab.sourcePlatform || tab.title || "TB")
              .replace(/[^a-zA-Z0-9]/g, "")
              .slice(0, 2)
              .toUpperCase();
            const proxyPreviewUrl = isChromeExtensionRuntime()
              ? tab.url
              : `/api/proxy?ctx=${encodeURIComponent(tab.cookieContextId)}&url=${encodeURIComponent(tab.url)}`;
            const canGoBack = tab.historyIndex > 0;

            return (
              <div
                key={tab.id}
                onClick={() => switchToRecentTab(tab.id)}
                className={`group rounded-[22px] overflow-hidden border transition-all cursor-pointer flex flex-col bg-white dark:bg-[#16191D] ${
                  isActive
                    ? "border-[#C6F432] ring-1 ring-[#C6F432]"
                    : "border-[#E0E3E6] dark:border-[#2B313A] hover:border-[#C6F432]/60"
                }`}
              >
                {/* Card Top Header */}
                <div
                  className={`px-2.5 py-2 flex items-center justify-between gap-1.5 ${
                    isActive
                      ? "bg-[#C6F432]/20 dark:bg-[#C6F432]/15"
                      : "bg-[#F6F7F7] dark:bg-[#1D2126]"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                        isActive
                          ? "bg-[#C6F432] text-[#111315]"
                          : "bg-[#ECEEEF] dark:bg-[#252A32] text-[#111315] dark:text-[#98A0AA]"
                      }`}
                    >
                      {tab.isIncognito ? <Lock className="w-3.5 h-3.5" /> : monogram || "WB"}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold leading-tight truncate">
                        {tab.title}
                      </p>
                      <p className="text-[10px] text-[#757B82] dark:text-[#98A0AA] truncate">
                        {host}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title={tab.isPinned ? "Unpin tab" : "Pin tab"}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleTabPinned(tab.id);
                      }}
                      className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer ${
                        tab.isPinned
                          ? "bg-[#C6F432] text-[#111315]"
                          : "bg-white/80 dark:bg-[#111315]/70 text-[#757B82] dark:text-[#98A0AA] hover:text-white"
                      }`}
                    >
                      <Pin className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Close tab"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeInAppTab(tab.id);
                      }}
                      className="w-6 h-6 rounded-full bg-white/80 dark:bg-[#111315]/70 text-[#757B82] dark:text-[#98A0AA] hover:text-[#DC2626] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Live Embedded Website Preview Frame */}
                <div className="relative h-56 sm:h-64 bg-[#F6F7F7] dark:bg-[#0E1012] m-1.5 mt-0 rounded-[16px] overflow-hidden border border-[#E0E3E6] dark:border-[#2B313A]">
                  <iframe
                    title={`Tab Preview - ${tab.title}`}
                    src={proxyPreviewUrl}
                    loading="lazy"
                    sandbox="allow-scripts allow-same-origin"
                    className="w-[200%] h-[200%] origin-top-left scale-50 border-0 bg-white pointer-events-none"
                  />

                  {/* Bottom Floating Footer Pill Controls inside card preview */}
                  <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1.5">
                    {isActive ? (
                      <span className="px-3 py-1 rounded-full bg-[#C6F432] text-[#111315] text-[11px] font-bold shadow-md">
                        Active
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTabDesktopMode(tab.id);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 shadow-md cursor-pointer ${
                          tab.isDesktopMode
                            ? "bg-white text-[#111315]"
                            : "bg-[#111315]/85 text-white border border-white/15"
                        }`}
                      >
                        <Monitor className="w-3 h-3" />
                        <span>Desktop</span>
                      </button>
                    )}

                    <div className="flex items-center gap-1">
                      {canGoBack && (
                        <button
                          type="button"
                          title="Tab Back"
                          onClick={(e) => {
                            e.stopPropagation();
                            tabHistoryStep(tab.id, -1);
                          }}
                          className="w-7 h-7 rounded-full bg-[#111315]/85 text-white border border-white/15 flex items-center justify-center shadow-md cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Open Full Browser Tab"
                        onClick={(e) => {
                          e.stopPropagation();
                          switchToRecentTab(tab.id);
                        }}
                        className="w-7 h-7 rounded-full bg-[#111315]/90 text-white border border-white/15 flex items-center justify-center shadow-md cursor-pointer hover:bg-[#C6F432] hover:text-[#111315]"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showClosedModal && <RecentlyClosedTabsModal onClose={() => setShowClosedModal(false)} />}
      {libraryTab && (
        <BrowserLibraryModal
          initialTab={libraryTab}
          activeTab={activeTab}
          onClose={() => setLibraryTab(null)}
        />
      )}
    </div>
  );
};
