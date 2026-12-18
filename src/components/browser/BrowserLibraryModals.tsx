import React, { useState } from "react";
import {
  BookOpen,
  Bookmark,
  Check,
  Copy,
  Cookie,
  Download,
  ExternalLink,
  FileText,
  History,
  Lock,
  Moon,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Wand2,
  X,
} from "lucide-react";
import { BrowserTab } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

export const BrowserLibraryModal: React.FC<{
  initialTab?: "bookmarks" | "history" | "downloads" | "cookies";
  activeTab: BrowserTab | null;
  onClose: () => void;
}> = ({ initialTab = "bookmarks", activeTab, onClose }) => {
  const {
    browserBookmarks,
    browserHistory,
    browserDownloads,
    platforms,
    openInAppTab,
    deleteBookmark,
    clearBrowsingHistory,
    deleteDownload,
    setTabCookieProfile,
  } = useNexus();

  const [tab, setTab] = useState(initialTab);
  const [customCookieProfile, setCustomCookieProfile] = useState("");

  const cookieProfiles = Array.from(
    new Set([
      "default",
      "work_main",
      "freelance_alt",
      ...platforms.map((p) => p.cookieContextId).filter(Boolean),
    ])
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[18px] font-semibold">Browser Library & Cookie Vault</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <GeminiFilterPill
            label={`Bookmarks (${browserBookmarks.length})`}
            selected={tab === "bookmarks"}
            leadingIcon={<Bookmark className="w-3 h-3" />}
            onClick={() => setTab("bookmarks")}
          />
          <GeminiFilterPill
            label={`History (${browserHistory.length})`}
            selected={tab === "history"}
            leadingIcon={<History className="w-3 h-3" />}
            onClick={() => setTab("history")}
          />
          <GeminiFilterPill
            label={`Downloads (${browserDownloads.length})`}
            selected={tab === "downloads"}
            leadingIcon={<Download className="w-3 h-3" />}
            onClick={() => setTab("downloads")}
          />
          <GeminiFilterPill
            label="Cookie Profiles"
            selected={tab === "cookies"}
            leadingIcon={<Cookie className="w-3 h-3" />}
            onClick={() => setTab("cookies")}
          />
        </div>

        {tab === "bookmarks" && (
          <div className="space-y-2">
            {browserBookmarks.length === 0 ? (
              <p className="text-[13px] text-[#757B82]">No bookmarks saved yet.</p>
            ) : (
              browserBookmarks.map((bm) => (
                <GeminiCard key={bm.id} subtle className="!p-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      openInAppTab(bm.url, bm.title, bm.sourcePlatform);
                      onClose();
                    }}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <p className="text-[13px] font-semibold truncate">{bm.title}</p>
                    <p className="text-[11px] text-[#757B82] truncate font-mono">{bm.url}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBookmark(bm.id)}
                    className="text-[#757B82] hover:text-[#DC2626] p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </GeminiCard>
              ))
            )}
          </div>
        )}

        {tab === "history" && (
          <div className="space-y-2">
            <div className="flex justify-end">
              <OrvionCapsuleButton
                label="Clear History"
                onClick={clearBrowsingHistory}
                disabled={browserHistory.length === 0}
              />
            </div>
            {browserHistory.length === 0 ? (
              <p className="text-[13px] text-[#757B82]">Browsing history is empty.</p>
            ) : (
              browserHistory.map((h) => (
                <GeminiCard key={h.id} subtle className="!p-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      openInAppTab(h.url, h.title, h.sourcePlatform);
                      onClose();
                    }}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <p className="text-[13px] font-semibold truncate">{h.title}</p>
                    <p className="text-[11px] text-[#757B82] truncate font-mono">{h.url}</p>
                  </button>
                  <GeminiPill text={h.sourcePlatform} tone="neutral" />
                </GeminiCard>
              ))
            )}
          </div>
        )}

        {tab === "downloads" && (
          <div className="space-y-2">
            {browserDownloads.length === 0 ? (
              <p className="text-[13px] text-[#757B82]">No archived downloads yet.</p>
            ) : (
              browserDownloads.map((dl) => (
                <GeminiCard key={dl.id} subtle className="!p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold truncate">{dl.fileName}</p>
                    <p className="text-[11px] text-[#757B82]">
                      {dl.mimeType} • {dl.bytesDownloaded} bytes
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {dl.dataUrl && (
                      <a
                        href={dl.dataUrl}
                        download={dl.fileName}
                        className="px-2.5 py-1 rounded-full bg-[#C6F432] text-[#111315] text-[11px] font-semibold"
                      >
                        Download
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteDownload(dl.id)}
                      className="text-[#757B82] hover:text-[#DC2626] p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </GeminiCard>
              ))
            )}
          </div>
        )}

        {tab === "cookies" && (
          <div className="space-y-3">
            <p className="text-[12px] text-[#757B82]">
              Active tab profile:{" "}
              <span className="font-mono font-semibold text-[#111315] dark:text-[#F3F5F7]">
                {activeTab?.cookieContextId || "None"}
              </span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {cookieProfiles.map((prof) => (
                <GeminiFilterPill
                  key={prof}
                  label={prof}
                  selected={activeTab?.cookieContextId === prof}
                  onClick={() => activeTab && setTabCookieProfile(activeTab.id, prof)}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customCookieProfile}
                onChange={(e) => setCustomCookieProfile(e.target.value)}
                placeholder="Custom profile context id..."
                className="flex-1 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
              <OrvionCapsuleButton
                label="Apply"
                filledDark
                onClick={() => {
                  if (activeTab && customCookieProfile.trim()) {
                    setTabCookieProfile(activeTab.id, customCookieProfile.trim());
                    setCustomCookieProfile("");
                  }
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const BrowserActionsModal: React.FC<{
  tab: BrowserTab;
  onOpenFind: () => void;
  onToggleReader: () => void;
  onOpenLibrary: (sub: "bookmarks" | "history" | "downloads" | "cookies") => void;
  onAutofill?: () => void;
  onOpenSignups?: () => void;
  onClose: () => void;
}> = ({
  tab,
  onOpenFind,
  onToggleReader,
  onOpenLibrary,
  onAutofill,
  onOpenSignups,
  onClose,
}) => {
  const {
    settings,
    toggleAdBlock,
    cycleWarmWebViewLimit,
    toggleTabForceDark,
    toggleTabPinned,
    duplicateInAppTab,
    openInAppTab,
    captureTabAsJob,
    notifyStatus,
  } = useNexus();

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(tab.url);
      notifyStatus("Copied tab URL to clipboard");
    } catch {
      notifyStatus("Clipboard unavailable");
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-5 shadow-2xl space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-semibold">Tab Tools & Controls</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {onAutofill && (
            <OrvionCapsuleButton
              label="Autofill Form"
              limeFill
              leadingIcon={<Wand2 className="w-3.5 h-3.5" />}
              onClick={() => {
                onAutofill();
                onClose();
              }}
            />
          )}
          {onOpenSignups && (
            <OrvionCapsuleButton
              label="Signups & Full View"
              filledDark
              leadingIcon={<UserCheck className="w-3.5 h-3.5" />}
              onClick={() => {
                onOpenSignups();
                onClose();
              }}
            />
          )}
          <OrvionCapsuleButton
            label="Find in Page"
            leadingIcon={<Search className="w-3.5 h-3.5" />}
            onClick={() => {
              onOpenFind();
              onClose();
            }}
          />
          <OrvionCapsuleButton
            label="Reader Mode"
            leadingIcon={<BookOpen className="w-3.5 h-3.5" />}
            onClick={() => {
              onToggleReader();
              onClose();
            }}
          />
          <OrvionCapsuleButton
            label={tab.isPinned ? "Unpin Tab" : "Pin Tab"}
            filledDark={tab.isPinned}
            leadingIcon={<Pin className="w-3.5 h-3.5" />}
            onClick={() => {
              toggleTabPinned(tab.id);
              onClose();
            }}
          />
          <OrvionCapsuleButton
            label="Duplicate"
            leadingIcon={<Copy className="w-3.5 h-3.5" />}
            onClick={() => {
              duplicateInAppTab(tab.id);
              onClose();
            }}
          />
          <OrvionCapsuleButton
            label="New Private"
            leadingIcon={<Lock className="w-3.5 h-3.5" />}
            onClick={() => {
              openInAppTab(tab.url, `Private • ${tab.title}`, tab.sourcePlatform, "incognito", true);
              onClose();
            }}
          />
          <OrvionCapsuleButton
            label={tab.forceDark ? "Light Web" : "Dark Web"}
            filledDark={tab.forceDark}
            leadingIcon={<Moon className="w-3.5 h-3.5" />}
            onClick={() => {
              toggleTabForceDark(tab.id);
              onClose();
            }}
          />
          <OrvionCapsuleButton
            label={`AdBlock ${settings.browserAdBlockEnabled ? "ON" : "OFF"}`}
            limeFill={settings.browserAdBlockEnabled}
            leadingIcon={<Shield className="w-3.5 h-3.5" />}
            onClick={toggleAdBlock}
          />
          <OrvionCapsuleButton
            label={`RAM Pool: ${settings.warmWebViewLimit}`}
            leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={cycleWarmWebViewLimit}
          />
          <OrvionCapsuleButton
            label="Capture JD"
            limeFill
            leadingIcon={<FileText className="w-3.5 h-3.5" />}
            onClick={() => {
              captureTabAsJob(tab);
              onClose();
            }}
          />
          <OrvionCapsuleButton
            label="Copy URL"
            leadingIcon={<Check className="w-3.5 h-3.5" />}
            onClick={() => void copyUrl()}
          />
          <a
            href={tab.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] px-3 py-2 text-[12px] font-medium hover:border-[#C6F432]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open External</span>
          </a>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
          <GeminiFilterPill
            label="Bookmarks"
            selected={false}
            onClick={() => {
              onClose();
              onOpenLibrary("bookmarks");
            }}
          />
          <GeminiFilterPill
            label="History"
            selected={false}
            onClick={() => {
              onClose();
              onOpenLibrary("history");
            }}
          />
          <GeminiFilterPill
            label="Downloads"
            selected={false}
            onClick={() => {
              onClose();
              onOpenLibrary("downloads");
            }}
          />
          <GeminiFilterPill
            label="Cookie Profiles"
            selected={false}
            onClick={() => {
              onClose();
              onOpenLibrary("cookies");
            }}
          />
        </div>
      </div>
    </div>
  );
};

export const RecentlyClosedTabsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { recentlyClosedTabs, reopenClosedTab } = useNexus();
  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-5 shadow-2xl space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-semibold">Recently Closed Tabs</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {recentlyClosedTabs.length === 0 ? (
          <p className="text-[13px] text-[#757B82]">No recently closed tabs to restore.</p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {recentlyClosedTabs.map((t) => (
              <GeminiCard key={t.id} subtle className="!p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate">{t.title}</p>
                  <p className="text-[11px] text-[#757B82] truncate font-mono">{t.url}</p>
                </div>
                <OrvionCapsuleButton
                  label="Restore"
                  limeFill
                  leadingIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    reopenClosedTab(t.id);
                    onClose();
                  }}
                />
              </GeminiCard>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
