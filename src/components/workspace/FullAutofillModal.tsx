import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Cookie,
  FileDown,
  KeyRound,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
  X,
} from "lucide-react";
import { PlatformEntity, PlatformSignupRecord } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  clearChromeCookiesForUrl,
  getChromeCookiesForUrl,
  hasCustomBackend,
  isChromeExtensionRuntime,
  openInIncognitoWindow,
  resolveApiUrl,
  smartAutofillActiveWebsite,
} from "../../utils/chromeExtSync";
import {
  AutofillPersona,
  buildPersonaOverrides,
  getAutofillPersona,
  getPersonaMeta,
  setAutofillPersona,
  subscribeAutofillPersona,
} from "../../utils/autofillPersona";
import { AutofillPersonaToggle } from "./AutofillPersonaToggle";

export const FullAutofillModal: React.FC<{
  platform?: PlatformEntity | null;
  detectedSignup?: { email?: string; handle?: string; url?: string } | null;
  onFillWebsite?: (customEmail?: string, customHandle?: string) => void;
  onClose: () => void;
}> = ({ platform = null, detectedSignup = null, onFillWebsite, onClose }) => {
  const {
    profile,
    platforms,
    answerVault,
    settings,
    addPlatformSignup,
    deletePlatformSignup,
    toggleCustomColumnSelected,
    addCustomColumn,
    generateAnswerForPrompt,
    exportVaultAsPdf,
    notifyStatus,
  } = useNexus();
  const [fillingActiveTab, setFillingActiveTab] = useState(false);

  const [activeSection, setActiveSection] = useState<"ALL" | "SIGNUPS">("ALL");
  const [persona, setPersona] = useState<AutofillPersona>(() => getAutofillPersona());
  const [colSearch, setColSearch] = useState("");
  const [sessionCookies, setSessionCookies] = useState<{ count: number; domains: string[] }>({
    count: 0,
    domains: [],
  });

  // Add signup form
  const [accountLabel, setAccountLabel] = useState("Primary Account");
  const [emailOrGmail, setEmailOrGmail] = useState(
    detectedSignup?.email || profile.email || ""
  );
  const [usernameOrHandle, setUsernameOrHandle] = useState(
    detectedSignup?.handle || platform?.handle || ""
  );
  const [signupUrl, setSignupUrl] = useState(detectedSignup?.url || platform?.url || "");
  const [status, setStatus] = useState<PlatformSignupRecord["status"]>("SIGNED_UP");
  const [notes, setNotes] = useState("");

  // Quick add column
  const [newColTitle, setNewColTitle] = useState("");
  const [newColVal, setNewColVal] = useState("");

  // Quick AI form question
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    return subscribeAutofillPersona((next) => setPersona(next));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!platform?.cookieContextId) return;
    if (isChromeExtensionRuntime() && !hasCustomBackend()) {
      if (!platform.url) return;
      void getChromeCookiesForUrl(platform.url).then((info) => {
        setSessionCookies(info);
      });
      return;
    }
    fetch(resolveApiUrl(`/api/proxy/session?ctx=${encodeURIComponent(platform.cookieContextId)}`))
      .then((r) => r.json())
      .then((data: { cookieCount?: number; domains?: string[] }) => {
        setSessionCookies({
          count: data.cookieCount ?? 0,
          domains: data.domains ?? [],
        });
      })
      .catch(() => {
        // Ignore session fetch error
      });
  }, [platform?.cookieContextId, platform?.url]);

  const personaMeta = getPersonaMeta(persona);
  const customColumns = profile.customColumns ?? [];
  const savedImages = profile.savedImages ?? [];
  const platformSignups = platform?.savedSignups ?? [];

  const coreIdentityCards = useMemo(() => {
    const githubUrl = profile.githubHandle
      ? profile.githubHandle.startsWith("http")
        ? profile.githubHandle
        : `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
      : "";
    const all = [
      { title: "Full Name", val: profile.fullName, tag: "ALL" },
      { title: "Primary Email", val: profile.email, tag: "ALL" },
      { title: "Phone", val: profile.phone, tag: "ALL" },
      { title: "Location", val: profile.location, tag: "ALL" },
      { title: "GitHub", val: githubUrl, tag: "DEVELOPER" },
      { title: "Portfolio", val: profile.portfolioUrl, tag: "DEVELOPER" },
      { title: "Skills / Stack", val: profile.skillsCsv, tag: "DEVELOPER" },
      { title: "Education", val: profile.educationSummary, tag: "STUDENT" },
      { title: "LinkedIn", val: profile.linkedinUrl, tag: "PROFESSIONAL" },
      { title: "Headline / Role", val: profile.headline, tag: "PROFESSIONAL" },
    ];
    return all
      .filter((i) => i.val)
      .sort((a, b) => {
        const aScore = a.tag === persona ? 2 : a.tag === "ALL" ? 1 : 0;
        const bScore = b.tag === persona ? 2 : b.tag === "ALL" ? 1 : 0;
        return bScore - aScore;
      });
  }, [persona, profile]);

  const orderedColumns = useMemo(() => {
    const q = colSearch.trim().toLowerCase();
    const list = customColumns.filter((c) => {
      if (!q) return true;
      return (
        c.columnTitle.toLowerCase().includes(q) ||
        c.value.toLowerCase().includes(q)
      );
    });
    if (persona === "ALL") return list;
    return [...list].sort((a, b) => {
      const aMatch = personaMeta.priorityRx.test(a.columnTitle) ? 1 : 0;
      const bMatch = personaMeta.priorityRx.test(b.columnTitle) ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [colSearch, customColumns, persona, personaMeta.priorityRx]);

  const copyVal = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      notifyStatus(`Copied ${label}`);
    } catch {
      notifyStatus("Clipboard unavailable");
    }
  };

  const clearIsolatedCookies = async () => {
    if (!platform?.cookieContextId) return;
    if (isChromeExtensionRuntime() && !hasCustomBackend()) {
      const removed = await clearChromeCookiesForUrl(platform.url);
      setSessionCookies({ count: 0, domains: [] });
      notifyStatus(`Cleared ${removed} Chrome cookie(s) for ${platform.name}`);
      return;
    }
    await fetch(
      resolveApiUrl(`/api/proxy/session?ctx=${encodeURIComponent(platform.cookieContextId)}`),
      { method: "DELETE" }
    );
    setSessionCookies({ count: 0, domains: [] });
    notifyStatus(`Cleared isolated cookies for ${platform.name}`);
  };

  const handlePersonaChange = (next: AutofillPersona) => {
    setPersona(next);
    setAutofillPersona(next);
    notifyStatus(`Autofill mode set to ${getPersonaMeta(next).label}`);
  };

  const handleTriggerFill = async (customEmail?: string, customHandle?: string) => {
    const overrides = buildPersonaOverrides(persona, profile);
    if (customEmail) overrides.email = customEmail;
    if (customHandle) overrides.username = customHandle;

    if (onFillWebsite) {
      // Also broadcast persona overrides directly to embedded iframes immediately
      const frames = document.querySelectorAll("iframe");
      frames.forEach((frame) => {
        try {
          frame.contentWindow?.postMessage(
            {
              type: "MECOTAB_EXTENSION_AUTOFILL",
              autofillPersona: persona,
              overrideFields: overrides,
            },
            "*"
          );
        } catch {
          // Ignore cross-origin restrictions
        }
      });
      onFillWebsite(customEmail, customHandle);
      onClose();
      return;
    }

    if (isChromeExtensionRuntime()) {
      setFillingActiveTab(true);
      try {
        const res = await smartAutofillActiveWebsite({
          profile,
          answerVault,
          platforms,
          persona,
          overrideFields: overrides,
          aiSettings: {
            engine: settings.aiEngine,
            model: settings.aiModel,
            baseUrl: settings.aiCustomBaseUrl,
          },
          allowAiFallback: true,
        });
        if (res.ok && res.filledCount > 0) {
          const aiNote =
            res.aiFilledCount && res.aiFilledCount > 0
              ? ` (+${res.aiFilledCount} AI-mapped)`
              : "";
          notifyStatus(`Filled ${res.filledCount} field${res.filledCount === 1 ? "" : "s"}${aiNote}`);
          onClose();
        } else {
          notifyStatus(res.error || "No matching form fields found on active website.");
        }
      } finally {
        setFillingActiveTab(false);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-[24px] bg-[#F4F5F7] dark:bg-[#0D1014] border border-[#DFE2E7] dark:border-[#232830] shadow-2xl overflow-hidden">
        {/* Clean Fixed Header */}
        <div className="shrink-0 px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 border-b border-[#E3E6EA] dark:border-[#1E232B] bg-white/80 dark:bg-[#0D1014] space-y-3.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#C6F432] text-[#111315] flex items-center justify-center shrink-0">
                <Wand2 className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[18px] sm:text-[19px] font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7] truncate">
                    {platform ? `${platform.name} Autofill` : "Smart Autofill & Vault"}
                  </h2>
                  {platform && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#C6F432]/25 text-[#455F00] dark:bg-[#C6F432]/15 dark:text-[#C6F432]">
                      {platform.cookieContextId}
                    </span>
                  )}
                </div>
                <p className="text-[12px] text-[#6C737C] dark:text-[#8A929D] truncate">
                  Choose a form mode to prioritize the right fields, links, and bio automatically
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {(onFillWebsite || isChromeExtensionRuntime()) && (
                <button
                  type="button"
                  disabled={fillingActiveTab}
                  onClick={() => void handleTriggerFill(emailOrGmail, usernameOrHandle)}
                  className="h-9 px-3.5 rounded-xl bg-[#C6F432] hover:bg-[#D5FA62] disabled:opacity-60 text-[#111315] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  {fillingActiveTab ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" />
                  )}
                  <span>Fill as {personaMeta.shortLabel}</span>
                </button>
              )}
              <button
                type="button"
                onClick={exportVaultAsPdf}
                title="Export Vault PDF"
                className="h-9 px-3 rounded-xl bg-[#ECEEF1] dark:bg-[#1A1F26] border border-[#E0E3E6] dark:border-[#2A303A] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#E2E5E9] dark:hover:bg-[#222832]"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">PDF</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close autofill view"
                className="w-9 h-9 rounded-xl bg-[#ECEEF1] dark:bg-[#191D24] border border-[#E0E3E6] dark:border-[#2A303A] hover:bg-[#E2E5E9] dark:hover:bg-[#222832] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Persona Mode Toggle Row */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <AutofillPersonaToggle value={persona} onChange={handlePersonaChange} />
            <span className="text-[11px] font-medium text-[#6C737C] dark:text-[#8A929D]">
              Prioritizing: <strong className="text-[#111315] dark:text-[#E6E9ED]">{personaMeta.fieldHint}</strong>
            </span>
          </div>

          {/* Sub-section Tabs + Cookie Status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[#EAECEF] dark:bg-[#15191F] border border-[#E0E3E6] dark:border-[#232933]">
              <button
                type="button"
                onClick={() => setActiveSection("ALL")}
                className={`px-3 py-1 rounded-lg text-[11.5px] font-semibold transition cursor-pointer ${
                  activeSection === "ALL"
                    ? "bg-white dark:bg-[#232933] text-[#111315] dark:text-white shadow-xs"
                    : "text-[#6C737C] dark:text-[#8A929D]"
                }`}
              >
                Fields ({customColumns.length + coreIdentityCards.length})
              </button>
              {platform && (
                <button
                  type="button"
                  onClick={() => setActiveSection("SIGNUPS")}
                  className={`px-3 py-1 rounded-lg text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    activeSection === "SIGNUPS"
                      ? "bg-white dark:bg-[#232933] text-[#111315] dark:text-white shadow-xs"
                      : "text-[#6C737C] dark:text-[#8A929D]"
                  }`}
                >
                  <UserCheck className="w-3 h-3" />
                  Saved Logins ({platformSignups.length})
                </button>
              )}
            </div>

            {platform && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#757B82]">
                <span className="inline-flex items-center gap-1">
                  <Cookie className="w-3.5 h-3.5 text-[#5D7E00] dark:text-[#C6F432]" />
                  {sessionCookies.count} cookies
                </span>
                {isChromeExtensionRuntime() && platform.url && (
                  <button
                    type="button"
                    onClick={() => void openInIncognitoWindow(platform.url)}
                    className="text-[#111315] dark:text-[#C6F432] underline cursor-pointer"
                  >
                    Incognito Login
                  </button>
                )}
                {sessionCookies.count > 0 && (
                  <button
                    type="button"
                    onClick={() => void clearIsolatedCookies()}
                    className="text-rose-500 underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Inner Scroll Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
          {activeSection === "ALL" && (
            <div className="space-y-4">
              {/* Prioritized Core Identity Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {coreIdentityCards.map((item) => {
                  const isPriority = persona !== "ALL" && item.tag === persona;
                  return (
                    <div
                      key={item.title}
                      className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 bg-white dark:bg-[#14171C] ${
                        isPriority
                          ? "border-[#C6F432]/80 ring-1 ring-[#C6F432]/25"
                          : "border-[#E3E6EA] dark:border-[#242A32]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#757B82]">
                            {item.title}
                          </p>
                          {isPriority && (
                            <span className="w-1.5 h-1.5 rounded-full bg-[#C6F432]" />
                          )}
                        </div>
                        <p className="text-[12px] font-medium text-[#111315] dark:text-[#F3F5F7] truncate mt-0.5">
                          {item.val}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyVal(item.val, item.title)}
                        title={`Copy ${item.title}`}
                        className="p-1.5 rounded-lg hover:bg-[#F0F2F5] dark:hover:bg-[#1F252E] text-[#757B82] hover:text-[#111315] dark:hover:text-white cursor-pointer shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Selectable Custom Fields */}
              <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[14px] font-bold text-[#111315] dark:text-[#F3F5F7]">
                      Custom Autofill Fields
                    </h3>
                    <p className="text-[11px] text-[#757B82]">
                      Checked fields fill automatically; matching {personaMeta.label} fields appear first.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#757B82] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={colSearch}
                        onChange={(e) => setColSearch(e.target.value)}
                        placeholder="Filter fields..."
                        className="h-8 pl-8 pr-2.5 w-36 sm:w-44 rounded-lg bg-[#F4F6F8] dark:bg-[#1A1F26] border border-[#E0E3E6] dark:border-[#2A303A] text-[11.5px] focus:outline-none focus:border-[#C6F432]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const text = customColumns
                          .filter((c) => c.selectedForFill)
                          .map((c) => `${c.columnTitle}: ${c.value}`)
                          .join("\n");
                        void copyVal(text, "all selected columns");
                      }}
                      className="h-8 px-3 rounded-lg bg-[#111315] text-white dark:bg-[#222832] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy Checked</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {orderedColumns.map((col) => {
                    const isBoosted =
                      persona !== "ALL" && personaMeta.priorityRx.test(col.columnTitle);
                    return (
                      <div
                        key={col.id}
                        className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                          isBoosted
                            ? "bg-[#C6F432]/10 dark:bg-[#C6F432]/5 border-[#C6F432]/60"
                            : "bg-[#F8F9FB] dark:bg-[#181C22] border-[#E3E6EA] dark:border-[#262C36]"
                        }`}
                      >
                        <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={col.selectedForFill}
                            onChange={() => toggleCustomColumnSelected(col.id)}
                            className="mt-0.5 w-4 h-4 accent-[#111315] dark:accent-[#C6F432]"
                          />
                          <div className="min-w-0">
                            <p className="text-[12px] font-semibold truncate text-[#111315] dark:text-[#F3F5F7]">
                              {col.columnTitle}
                            </p>
                            <p className="text-[11px] text-[#757B82] truncate">{col.value}</p>
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={() => void copyVal(col.value, col.columnTitle)}
                          className="p-1.5 rounded-lg text-[#757B82] hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#111315] dark:hover:text-white cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Add Column Row */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EEF0F3] dark:border-[#1E232B]">
                  <input
                    type="text"
                    value={newColTitle}
                    onChange={(e) => setNewColTitle(e.target.value)}
                    placeholder="Field name (e.g. CGPA, Notice Period, LeetCode)"
                    className="flex-1 min-w-[160px] h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2A303A] bg-[#F7F8FA] dark:bg-[#1A1F26] px-3 text-[12px]"
                  />
                  <input
                    type="text"
                    value={newColVal}
                    onChange={(e) => setNewColVal(e.target.value)}
                    placeholder="Value..."
                    className="flex-1 min-w-[160px] h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2A303A] bg-[#F7F8FA] dark:bg-[#1A1F26] px-3 text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newColTitle.trim() || !newColVal.trim()) return;
                      addCustomColumn(newColTitle, newColVal, platform?.name || personaMeta.label);
                      setNewColTitle("");
                      setNewColVal("");
                    }}
                    className="h-9 px-3.5 rounded-xl bg-[#C6F432] text-[#111315] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Field</span>
                  </button>
                </div>
              </div>

              {/* Saved Images Preview */}
              {savedImages.length > 0 && (
                <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-4 space-y-2">
                  <h3 className="text-[13px] font-bold">Saved Vault Images</h3>
                  <div className="flex flex-wrap gap-2.5">
                    {savedImages.map((img) => (
                      <div
                        key={img.id}
                        className="flex items-center gap-2 rounded-xl bg-[#F6F7F9] dark:bg-[#1A1F26] border border-[#E3E6EA] dark:border-[#262C36] p-2"
                      >
                        <img
                          src={img.dataUrl}
                          alt={img.title}
                          className="w-9 h-9 rounded-lg object-cover"
                        />
                        <div className="text-[11px]">
                          <p className="font-semibold">{img.title}</p>
                          <a
                            href={img.dataUrl}
                            download={`${img.title.replace(/[^a-z0-9]+/gi, "_")}.png`}
                            className="text-[#5D7E00] dark:text-[#C6F432] underline"
                          >
                            Download
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick AI Answer Helper */}
              <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />
                  <h3 className="text-[13.5px] font-bold">Quick Form Answer Helper</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder={`Draft a ${personaMeta.label.toLowerCase()}-style answer for any form question...`}
                    className="flex-1 min-w-[200px] h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2A303A] bg-[#F7F8FA] dark:bg-[#1A1F26] px-3 text-[12px]"
                  />
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={async () => {
                      if (!aiPrompt.trim()) return;
                      setAiLoading(true);
                      try {
                        const res = await generateAnswerForPrompt(
                          `[Mode: ${personaMeta.label}] ${aiPrompt}`,
                          platform?.name || ""
                        );
                        setAiAnswer(res.answer);
                      } finally {
                        setAiLoading(false);
                      }
                    }}
                    className="h-9 px-3.5 rounded-xl bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{aiLoading ? "Drafting..." : "Generate"}</span>
                  </button>
                </div>
                {aiAnswer && (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      value={aiAnswer}
                      onChange={(e) => setAiAnswer(e.target.value)}
                      className="w-full rounded-xl border border-[#C6F432] bg-[#F7F8FA] dark:bg-[#1A1F26] px-3 py-2 text-[12px]"
                    />
                    <button
                      type="button"
                      onClick={() => void copyVal(aiAnswer, "answer")}
                      className="h-8 px-3 rounded-lg bg-[#C6F432] text-[#111315] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      Copy Answer
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SAVED SIGNUPS FOR PLATFORM */}
          {activeSection === "SIGNUPS" && platform && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />
                  <h3 className="text-[14px] font-bold">
                    Save Login Identity for {platform.name}
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#757B82]">Account Label</span>
                    <input
                      type="text"
                      value={accountLabel}
                      onChange={(e) => setAccountLabel(e.target.value)}
                      className="w-full h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2A303A] bg-[#F7F8FA] dark:bg-[#1A1F26] px-3 text-[12px]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#757B82]">Email / Gmail</span>
                    <input
                      type="email"
                      value={emailOrGmail}
                      onChange={(e) => setEmailOrGmail(e.target.value)}
                      className="w-full h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2A303A] bg-[#F7F8FA] dark:bg-[#1A1F26] px-3 text-[12px]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#757B82]">Username / Handle</span>
                    <input
                      type="text"
                      value={usernameOrHandle}
                      onChange={(e) => setUsernameOrHandle(e.target.value)}
                      className="w-full h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2A303A] bg-[#F7F8FA] dark:bg-[#1A1F26] px-3 text-[12px]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#757B82]">Status</span>
                    <select
                      value={status}
                      onChange={(e) =>
                        setStatus(e.target.value as PlatformSignupRecord["status"])
                      }
                      className="w-full h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2A303A] bg-[#F7F8FA] dark:bg-[#1A1F26] px-3 text-[12px]"
                    >
                      <option value="SIGNED_UP">SIGNED_UP</option>
                      <option value="LOGGED_IN">LOGGED_IN</option>
                      <option value="VERIFIED">VERIFIED</option>
                    </select>
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[11px] text-[#757B82]">Profile / Signup URL</span>
                    <input
                      type="text"
                      value={signupUrl}
                      onChange={(e) => setSignupUrl(e.target.value)}
                      className="w-full h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2A303A] bg-[#F7F8FA] dark:bg-[#1A1F26] px-3 text-[12px]"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[11px] text-[#757B82]">Notes (OAuth method, 2FA, etc.)</span>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Signed up with Google OAuth / Gmail..."
                      className="w-full h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2A303A] bg-[#F7F8FA] dark:bg-[#1A1F26] px-3 text-[12px]"
                    />
                  </label>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      addPlatformSignup(platform.id, {
                        accountLabel,
                        emailOrGmail,
                        usernameOrHandle,
                        signupUrl,
                        status,
                        notes,
                      });
                      setNotes("");
                    }}
                    className="h-9 px-4 rounded-xl bg-[#C6F432] text-[#111315] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Save Login
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {platformSignups.length === 0 ? (
                  <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-6 text-center text-[12.5px] text-[#757B82]">
                    No saved logins for {platform.name} yet. Add one above to enable fast autofill.
                  </div>
                ) : (
                  platformSignups.map((sig) => (
                    <div
                      key={sig.id}
                      className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-bold">{sig.accountLabel}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#C6F432]/25 text-[#455F00] dark:bg-[#C6F432]/15 dark:text-[#C6F432]">
                            {sig.status}
                          </span>
                        </div>
                        <p className="text-[12px] font-mono text-[#757B82]">
                          {sig.emailOrGmail} {sig.usernameOrHandle ? `• @${sig.usernameOrHandle}` : ""}
                        </p>
                        {sig.notes && <p className="text-[11px] text-[#757B82]">{sig.notes}</p>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {onFillWebsite && (
                          <button
                            type="button"
                            onClick={() => handleTriggerFill(sig.emailOrGmail, sig.usernameOrHandle)}
                            className="h-8 px-3 rounded-lg bg-[#C6F432] text-[#111315] text-[11.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Wand2 className="w-3 h-3" />
                            Fill
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void copyVal(sig.emailOrGmail, "signup email")}
                          className="p-2 rounded-lg border border-[#E0E3E6] dark:border-[#2A303A] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePlatformSignup(platform.id, sig.id)}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
