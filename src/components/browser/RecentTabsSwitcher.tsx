import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Globe,
  History,
  Lock,
  Pin,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiEmptyState,
  GeminiFilterPill,
  GeminiPill,
  GeminiSearchBar,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";
import { RecentlyClosedTabsModal } from "./BrowserLibraryModals";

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
    moveTabOrder,
    openInAppTab,
    minimizeInAppBrowser,
  } = useNexus();

  const [tabSearch, setTabSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"ALL" | "PINNED" | "INCOGNITO">("ALL");
  const [quickUrl, setQuickUrl] = useState("");
  const [showClosedModal, setShowClosedModal] = useState(false);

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
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[20px] font-semibold">Recent Browser Tabs</h2>
          <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
            {browserTabs.length} active sessions • Isolated cookie contexts preserved
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {recentlyClosedTabs.length > 0 && (
            <>
              <OrvionCapsuleButton
                label="Undo Close"
                limeFill
                leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => reopenClosedTab()}
              />
              <OrvionCapsuleButton
                label={`Closed (${recentlyClosedTabs.length})`}
                leadingIcon={<History className="w-3.5 h-3.5" />}
                onClick={() => setShowClosedModal(true)}
              />
            </>
          )}
          <OrvionCapsuleButton
            label="Clear Unpinned"
            onClick={() => clearAllRecentTabs(true)}
          />
          <OrvionCapsuleButton label="Back to Hub" filledDark onClick={minimizeInAppBrowser} />
        </div>
      </div>

      {/* Quick Open URL bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!quickUrl.trim()) return;
          openInAppTab(quickUrl, "", "Web");
          setQuickUrl("");
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={quickUrl}
          onChange={(e) => setQuickUrl(e.target.value)}
          placeholder="Open URL or search query in a new in-app tab..."
          className="flex-1 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-4 py-2 text-[13px]"
        />
        <OrvionCapsuleButton
          label="New Tab"
          limeFill
          leadingIcon={<Plus className="w-3.5 h-3.5" />}
          onClick={() => {
            openInAppTab(quickUrl || "https://www.linkedin.com/jobs/", "", "Web");
            setQuickUrl("");
          }}
        />
        <OrvionCapsuleButton
          label="Private"
          leadingIcon={<Lock className="w-3.5 h-3.5" />}
          onClick={() => {
            openInAppTab(
              quickUrl || "https://www.google.com",
              "Private Tab",
              "Incognito",
              "incognito",
              true
            );
            setQuickUrl("");
          }}
        />
      </form>

      {/* Quick Launch Platform Chips */}
      <div className="flex flex-wrap gap-1.5">
        {platforms.slice(0, 8).map((p) => (
          <GeminiFilterPill
            key={p.id}
            label={`+ ${p.name}`}
            selected={false}
            onClick={() => openInAppTab(p.url, p.name, p.name, p.cookieContextId)}
          />
        ))}
      </div>

      {/* Search + Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <GeminiSearchBar
          query={tabSearch}
          onQueryChange={setTabSearch}
          placeholder="Filter open tabs..."
          className="flex-1 min-w-[200px]"
        />
        <GeminiFilterPill
          label="All"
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

      {orderedTabs.length === 0 ? (
        <GeminiEmptyState
          icon={<Globe className="w-5 h-5" />}
          title="No active browser tabs"
          message="Launch any platform pane or enter a URL above to open an isolated session tab."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {orderedTabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <GeminiCard
                key={tab.id}
                onClick={() => switchToRecentTab(tab.id)}
                className={`space-y-2.5 ${
                  isActive ? "ring-2 ring-[#C6F432]" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {tab.isPinned && <Pin className="w-3.5 h-3.5 text-[#111315] dark:text-[#C6F432] shrink-0" />}
                      {tab.isIncognito && <Lock className="w-3.5 h-3.5 text-[#757B82] shrink-0" />}
                      <h3 className="text-[14px] font-semibold truncate">{tab.title}</h3>
                    </div>
                    <p className="text-[11px] text-[#757B82] truncate font-mono">{tab.url}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close tab"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeInAppTab(tab.id);
                    }}
                    className="w-7 h-7 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center text-[#757B82] hover:text-[#DC2626] shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1">
                  <GeminiPill text={tab.sourcePlatform} tone="neutral" />
                  <GeminiPill text={tab.cookieContextId} tone={tab.isIncognito ? "dark" : "lime"} />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Move left"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveTabOrder(tab.id, -1);
                      }}
                      className="p-1 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] cursor-pointer"
                    >
                      <ArrowLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Move right"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveTabOrder(tab.id, 1);
                      }}
                      className="p-1 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] cursor-pointer"
                    >
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTabPinned(tab.id);
                    }}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] cursor-pointer"
                  >
                    {tab.isPinned ? "Unpin" : "Pin"}
                  </button>
                </div>
              </GeminiCard>
            );
          })}
        </div>
      )}

      {showClosedModal && <RecentlyClosedTabsModal onClose={() => setShowClosedModal(false)} />}
    </div>
  );
};
