import React, { useState } from "react";
import { Trash2, X } from "lucide-react";
import {
  AdapterMode,
  CodingSubcategory,
  PlatformCategory,
  PlatformEntity,
  VisibilityStatus,
} from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import { GeminiCard, GeminiFilterPill, OrvionCapsuleButton } from "../BrandAndPrimitives";

const BUILTIN_PRESETS: Array<{
  name: string;
  url: string;
  cat: PlatformCategory;
  sub: CodingSubcategory | "";
}> = [
  {
    name: "Hacker News Jobs",
    url: "https://news.ycombinator.com/jobs",
    cat: PlatformCategory.JOB,
    sub: "",
  },
  {
    name: "Glassdoor",
    url: "https://www.glassdoor.com/Job/index.htm",
    cat: PlatformCategory.JOB,
    sub: "",
  },
  {
    name: "Substack Notes",
    url: "https://substack.com/notes",
    cat: PlatformCategory.SOCIAL,
    sub: "",
  },
  {
    name: "HackerRank",
    url: "https://www.hackerrank.com/",
    cat: PlatformCategory.CODING,
    sub: CodingSubcategory.DSA_PROBLEM_SOLVING,
  },
  {
    name: "AtCoder",
    url: "https://atcoder.jp/",
    cat: PlatformCategory.CODING,
    sub: CodingSubcategory.COMPETITIVE_PROGRAMMING,
  },
];

export const PlatformManagerModal: React.FC<{
  existing?: PlatformEntity | null;
  defaultCategory?: PlatformCategory;
  onClose: () => void;
}> = ({ existing = null, defaultCategory = PlatformCategory.JOB, onClose }) => {
  const { upsertPlatform, deletePlatform } = useNexus();

  const [name, setName] = useState(existing?.name ?? "");
  const [url, setUrl] = useState(existing?.url ?? "https://");
  const [category, setCategory] = useState<PlatformCategory>(existing?.category ?? defaultCategory);
  const [codingSubcategory, setCodingSubcategory] = useState<CodingSubcategory | "">(
    existing?.codingSubcategory ??
      (defaultCategory === PlatformCategory.CODING ? CodingSubcategory.DSA_PROBLEM_SOLVING : "")
  );
  const [adapterMode, setAdapterMode] = useState<AdapterMode>(
    existing?.adapterMode ?? AdapterMode.GENERIC_CAPTURE
  );
  const [broadcastSearch, setBroadcastSearch] = useState(existing?.broadcastSearchEnabled ?? true);
  const [isEnabled, setIsEnabled] = useState(existing?.isEnabled ?? true);
  const [handle, setHandle] = useState(existing?.handle ?? "");
  const [profileUrl, setProfileUrl] = useState(existing?.profileUrl ?? "");
  const [emailTraceRule, setEmailTraceRule] = useState(existing?.emailTraceRule ?? "");
  const [cooldownText, setCooldownText] = useState(String(existing?.syncCooldownMinutes ?? 15));
  const [paneMode, setPaneMode] = useState(existing?.paneMode ?? "Split");
  const [visibilityStatus, setVisibilityStatus] = useState<VisibilityStatus>(
    existing?.visibilityStatus ?? VisibilityStatus.PUBLIC
  );

  const handleSave = () => {
    if (!name.trim()) return;
    upsertPlatform({
      existingId: existing?.id,
      name,
      url,
      category,
      codingSubcategory: category === PlatformCategory.CODING ? codingSubcategory || CodingSubcategory.DSA_PROBLEM_SOLVING : "",
      adapterMode,
      broadcastSearch,
      isEnabled,
      handle,
      profileUrl,
      paneMode,
      syncCooldownMinutes: Number.parseInt(cooldownText, 10) || 15,
      visibilityStatus,
      emailTraceRule,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[19px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
              {existing ? `Edit ${existing.name}` : "Add Platform Pane / Tracker"}
            </h2>
            <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
              Configure isolated session context, broadcast search & sync rules
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!existing && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82] dark:text-[#98A0AA]">
              Quick Built-in Presets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {BUILTIN_PRESETS.map((preset) => (
                <GeminiFilterPill
                  key={preset.name}
                  label={preset.name}
                  selected={name === preset.name}
                  onClick={() => {
                    setName(preset.name);
                    setUrl(preset.url);
                    setCategory(preset.cat);
                    setCodingSubcategory(preset.sub);
                    setEmailTraceRule(preset.name.toLowerCase());
                  }}
                />
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Platform Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Wellfound, Glassdoor"
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px] text-[#111315] dark:text-[#F3F5F7] focus:outline-none focus:border-[#111315] dark:focus:border-[#C6F432]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Base URL</span>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px] text-[#111315] dark:text-[#F3F5F7] focus:outline-none focus:border-[#111315] dark:focus:border-[#C6F432]"
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Category</span>
          <div className="flex flex-wrap gap-1.5">
            {Object.values(PlatformCategory).map((cat) => (
              <GeminiFilterPill
                key={cat}
                label={cat}
                selected={category === cat}
                onClick={() => setCategory(cat)}
              />
            ))}
          </div>
        </div>

        {category === PlatformCategory.CODING && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Coding Track</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: CodingSubcategory.AGGREGATED_PORTFOLIO, label: "Codolio" },
                { key: CodingSubcategory.DSA_PROBLEM_SOLVING, label: "DSA" },
                { key: CodingSubcategory.COMPETITIVE_PROGRAMMING, label: "Competitive" },
                { key: CodingSubcategory.DEVELOPMENT_PROJECTS, label: "Projects" },
              ].map((t) => (
                <GeminiFilterPill
                  key={t.key}
                  label={t.label}
                  selected={codingSubcategory === t.key}
                  onClick={() => setCodingSubcategory(t.key)}
                />
              ))}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Adapter Mode</span>
          <div className="flex flex-wrap gap-1.5">
            <GeminiFilterPill
              label="Dedicated"
              selected={adapterMode === AdapterMode.DEDICATED}
              onClick={() => setAdapterMode(AdapterMode.DEDICATED)}
            />
            <GeminiFilterPill
              label="Generic Capture"
              selected={adapterMode === AdapterMode.GENERIC_CAPTURE}
              onClick={() => setAdapterMode(AdapterMode.GENERIC_CAPTURE)}
            />
          </div>
        </div>

        <GeminiCard subtle className="space-y-2.5 !p-3.5">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-[13px] font-medium text-[#111315] dark:text-[#F3F5F7]">
                Include in Broadcast Search
              </p>
              <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                Query applies across all enabled panes simultaneously
              </p>
            </div>
            <input
              type="checkbox"
              checked={broadcastSearch}
              onChange={(e) => setBroadcastSearch(e.target.checked)}
              className="w-4 h-4 accent-[#111315] dark:accent-[#C6F432]"
            />
          </label>
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-[13px] font-medium text-[#111315] dark:text-[#F3F5F7]">Pane Enabled</p>
              <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                Show pane in active workspace or hub
              </p>
            </div>
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#111315] dark:accent-[#C6F432]"
            />
          </label>
        </GeminiCard>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Handle / Username</span>
            <input
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="@handle"
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px] text-[#111315] dark:text-[#F3F5F7]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Profile URL</span>
            <input
              type="text"
              value={profileUrl}
              onChange={(e) => setProfileUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px] text-[#111315] dark:text-[#F3F5F7]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Email Trace Rule</span>
            <input
              type="text"
              value={emailTraceRule}
              onChange={(e) => setEmailTraceRule(e.target.value)}
              placeholder="keyword or sender domain"
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px] text-[#111315] dark:text-[#F3F5F7]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Sync Cooldown (min)</span>
            <input
              type="number"
              min={1}
              value={cooldownText}
              onChange={(e) => setCooldownText(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px] text-[#111315] dark:text-[#F3F5F7]"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Pane Mode</span>
            <div className="flex gap-1.5">
              {["Split", "Tabbed", "Focused"].map((mode) => (
                <GeminiFilterPill
                  key={mode}
                  label={mode}
                  selected={paneMode === mode}
                  onClick={() => setPaneMode(mode)}
                />
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Visibility</span>
            <div className="flex gap-1.5">
              {Object.values(VisibilityStatus).map((vis) => (
                <GeminiFilterPill
                  key={vis}
                  label={vis}
                  selected={visibilityStatus === vis}
                  onClick={() => setVisibilityStatus(vis)}
                />
              ))}
            </div>
          </div>
        </div>

        {existing && (
          <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA] font-mono">
            Isolated Session Context ID: {existing.cookieContextId}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
          {existing ? (
            <button
              type="button"
              onClick={() => {
                deletePlatform(existing.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-[12px] font-medium text-[#DC2626] hover:bg-[#FEECEC] dark:hover:bg-[#38191B] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Platform
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <OrvionCapsuleButton label="Cancel" onClick={onClose} />
            <OrvionCapsuleButton label="Save Platform" filledDark onClick={handleSave} disabled={!name.trim()} />
          </div>
        </div>
      </div>
    </div>
  );
};
