import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Cookie,
  FileDown,
  KeyRound,
  Plus,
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
} from "../../utils/chromeExtSync";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

export const FullAutofillModal: React.FC<{
  platform?: PlatformEntity | null;
  detectedSignup?: { email?: string; handle?: string; url?: string } | null;
  onFillWebsite?: (customEmail?: string, customHandle?: string) => void;
  onClose: () => void;
}> = ({ platform = null, detectedSignup = null, onFillWebsite, onClose }) => {
  const {
    profile,
    addPlatformSignup,
    deletePlatformSignup,
    toggleCustomColumnSelected,
    addCustomColumn,
    generateAnswerForPrompt,
    exportVaultAsPdf,
    notifyStatus,
  } = useNexus();

  const [activeSection, setActiveSection] = useState<"ALL" | "SIGNUPS">("ALL");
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

  const customColumns = profile.customColumns ?? [];
  const savedImages = profile.savedImages ?? [];
  const platformSignups = platform?.savedSignups ?? [];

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
      {
        method: "DELETE",
      }
    );
    setSessionCookies({ count: 0, domains: [] });
    notifyStatus(`Cleared isolated cookies for ${platform.name}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-4 sm:p-6 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[20px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                {platform
                  ? `${platform.name} — Full Autofill & Signups`
                  : "Full View — All Autofill Columns & Signups"}
              </h2>
              {platform && <GeminiPill text={platform.cookieContextId} tone="lime" />}
            </div>
            <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA] mt-0.5">
              Zero-database local vault • Select column titles to fill, save platform signups & generate AI answers
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onFillWebsite && (
              <OrvionCapsuleButton
                label="Autofill Website Form"
                limeFill
                leadingIcon={<Wand2 className="w-3.5 h-3.5" />}
                onClick={() => {
                  onFillWebsite(emailOrGmail, usernameOrHandle);
                  onClose();
                }}
              />
            )}
            <OrvionCapsuleButton
              label="Export PDF"
              leadingIcon={<FileDown className="w-3.5 h-3.5" />}
              onClick={exportVaultAsPdf}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close full autofill view"
              className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Section switcher for mobile/desktop */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <GeminiFilterPill
              label={`All Autofill Fields (${customColumns.length + 7})`}
              selected={activeSection === "ALL"}
              onClick={() => setActiveSection("ALL")}
            />
            {platform && (
              <GeminiFilterPill
                label={`Saved Signups (${platformSignups.length})`}
                selected={activeSection === "SIGNUPS"}
                leadingIcon={<UserCheck className="w-3 h-3" />}
                onClick={() => setActiveSection("SIGNUPS")}
              />
            )}
          </div>
          {platform && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#757B82]">
              <span className="inline-flex items-center gap-1">
                <Cookie className="w-3.5 h-3.5 text-[#C6F432]" />
                {sessionCookies.count}{" "}
                {isChromeExtensionRuntime() && !hasCustomBackend()
                  ? "Chrome domain cookies"
                  : "isolated session cookies"}
              </span>
              {isChromeExtensionRuntime() && platform.url && (
                <button
                  type="button"
                  onClick={() => void openInIncognitoWindow(platform.url)}
                  className="text-[#111315] dark:text-[#C6F432] underline cursor-pointer"
                >
                  Open Incognito Login
                </button>
              )}
              {sessionCookies.count > 0 && (
                <button
                  type="button"
                  onClick={() => void clearIsolatedCookies()}
                  className="text-[#DC2626] underline cursor-pointer"
                >
                  Reset Cookies
                </button>
              )}
            </div>
          )}
        </div>

        {/* ALL AUTOFILL COLUMNS & PROFILE */}
        {activeSection === "ALL" && (
          <div className="space-y-4">
            {/* Core Identity Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[
                { title: "Full Name", val: profile.fullName },
                { title: "Primary Gmail / Email", val: profile.email },
                { title: "Phone", val: profile.phone },
                { title: "Location", val: profile.location },
                { title: "GitHub", val: profile.githubHandle },
                { title: "LinkedIn", val: profile.linkedinUrl },
                { title: "Portfolio", val: profile.portfolioUrl },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#757B82]">
                      {item.title}
                    </p>
                    <p className="text-[12px] font-medium truncate">
                      {item.val || "—"}
                    </p>
                  </div>
                  {item.val && (
                    <button
                      type="button"
                      onClick={() => void copyVal(item.val, item.title)}
                      className="p-1.5 rounded-full hover:bg-white dark:hover:bg-[#16191D] text-[#757B82] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Selectable Column-Titled Store */}
            <GeminiCard subtle className="!p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-semibold">
                    Custom Column-Titled Autofill Fields
                  </h3>
                  <p className="text-[11px] text-[#757B82]">
                    Checked columns are automatically injected when clicking Autofill on any platform pane
                  </p>
                </div>
                <OrvionCapsuleButton
                  label="Copy All Selected"
                  filledDark
                  leadingIcon={<Copy className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const text = customColumns
                      .filter((c) => c.selectedForFill)
                      .map((c) => `${c.columnTitle}: ${c.value}`)
                      .join("\n");
                    void copyVal(text, "all selected columns");
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {customColumns.map((col) => (
                  <div
                    key={col.id}
                    className="rounded-xl bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-2.5 flex items-center justify-between gap-2"
                  >
                    <label className="flex items-start gap-2 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={col.selectedForFill}
                        onChange={() => toggleCustomColumnSelected(col.id)}
                        className="mt-1 w-4 h-4 accent-[#111315] dark:accent-[#C6F432]"
                      />
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold truncate">{col.columnTitle}</p>
                        <p className="text-[11px] text-[#757B82] truncate">{col.value}</p>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => void copyVal(col.value, col.columnTitle)}
                      className="p-1 text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  type="text"
                  value={newColTitle}
                  onChange={(e) => setNewColTitle(e.target.value)}
                  placeholder="Column title (e.g. Codeforces Gmail)"
                  className="flex-1 min-w-[160px] rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                />
                <input
                  type="text"
                  value={newColVal}
                  onChange={(e) => setNewColVal(e.target.value)}
                  placeholder="Value..."
                  className="flex-1 min-w-[160px] rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                />
                <OrvionCapsuleButton
                  label="Add Column"
                  limeFill
                  leadingIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    addCustomColumn(newColTitle, newColVal, platform?.name || "Custom");
                    setNewColTitle("");
                    setNewColVal("");
                  }}
                />
              </div>
            </GeminiCard>

            {/* Saved Images Preview */}
            {savedImages.length > 0 && (
              <GeminiCard subtle className="!p-4 space-y-2">
                <h3 className="text-[13px] font-semibold">Saved Vault Images</h3>
                <div className="flex flex-wrap gap-3">
                  {savedImages.map((img) => (
                    <div
                      key={img.id}
                      className="flex items-center gap-2 rounded-xl bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-2"
                    >
                      <img
                        src={img.dataUrl}
                        alt={img.title}
                        className="w-10 h-10 rounded-lg object-cover"
                      />
                      <div className="text-[11px]">
                        <p className="font-semibold">{img.title}</p>
                        <a
                          href={img.dataUrl}
                          download={`${img.title.replace(/[^a-z0-9]+/gi, "_")}.png`}
                          className="text-[#C6F432] underline"
                        >
                          Download
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </GeminiCard>
            )}

            {/* Quick AI Answer Box */}
            <GeminiCard subtle className="!p-4 space-y-2.5">
              <h3 className="text-[13px] font-semibold">
                AI Answer Helper (Resume + Selected Columns)
              </h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ask any form question to generate an answer from your resume..."
                  className="flex-1 min-w-[200px] rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                />
                <OrvionCapsuleButton
                  label={aiLoading ? "Generating..." : "Generate Answer"}
                  limeFill
                  disabled={aiLoading}
                  leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
                  onClick={async () => {
                    if (!aiPrompt.trim()) return;
                    setAiLoading(true);
                    try {
                      const res = await generateAnswerForPrompt(aiPrompt, platform?.name || "");
                      setAiAnswer(res.answer);
                    } finally {
                      setAiLoading(false);
                    }
                  }}
                />
              </div>
              {aiAnswer && (
                <div className="space-y-1.5">
                  <textarea
                    rows={3}
                    value={aiAnswer}
                    onChange={(e) => setAiAnswer(e.target.value)}
                    className="w-full rounded-xl border border-[#C6F432] bg-white dark:bg-[#16191D] px-3 py-2 text-[12px]"
                  />
                  <OrvionCapsuleButton
                    label="Copy Answer"
                    filledDark
                    leadingIcon={<Copy className="w-3 h-3" />}
                    onClick={() => void copyVal(aiAnswer, "AI answer")}
                  />
                </div>
              )}
            </GeminiCard>
          </div>
        )}

        {/* SAVED SIGNUPS FOR PLATFORM */}
        {activeSection === "SIGNUPS" && platform && (
          <div className="space-y-4">
            <GeminiCard subtle className="!p-4 space-y-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#C6F432]" />
                <h3 className="text-[14px] font-semibold">
                  Save Signup / Login Identity in {platform.name}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-[#757B82]">Account Label</span>
                  <input
                    type="text"
                    value={accountLabel}
                    onChange={(e) => setAccountLabel(e.target.value)}
                    className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[#757B82]">Gmail ID / Email</span>
                  <input
                    type="email"
                    value={emailOrGmail}
                    onChange={(e) => setEmailOrGmail(e.target.value)}
                    className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[#757B82]">Username / Handle</span>
                  <input
                    type="text"
                    value={usernameOrHandle}
                    onChange={(e) => setUsernameOrHandle(e.target.value)}
                    className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-[#757B82]">Status</span>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as PlatformSignupRecord["status"])
                    }
                    className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                  >
                    <option value="SIGNED_UP">SIGNED_UP</option>
                    <option value="LOGGED_IN">LOGGED_IN</option>
                    <option value="VERIFIED">VERIFIED</option>
                  </select>
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[11px] text-[#757B82]">Signup / Profile Page URL</span>
                  <input
                    type="text"
                    value={signupUrl}
                    onChange={(e) => setSignupUrl(e.target.value)}
                    className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[11px] text-[#757B82]">Notes (e.g. OAuth method, 2FA note)</span>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Signed up with Google OAuth / Gmail..."
                    className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <OrvionCapsuleButton
                  label="Save Signup in Platform"
                  limeFill
                  leadingIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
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
                />
              </div>
            </GeminiCard>

            <div className="space-y-2">
              {platformSignups.length === 0 ? (
                <p className="text-[13px] text-[#757B82]">
                  No signups saved specifically for {platform.name} yet. Save one above or submit any signup form inside the live pane.
                </p>
              ) : (
                platformSignups.map((sig) => (
                  <GeminiCard
                    key={sig.id}
                    subtle
                    className="!p-3.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-semibold">{sig.accountLabel}</span>
                        <GeminiPill text={sig.status} tone="lime" />
                      </div>
                      <p className="text-[12px] font-mono text-[#757B82]">
                        {sig.emailOrGmail} {sig.usernameOrHandle ? `• @${sig.usernameOrHandle}` : ""}
                      </p>
                      {sig.notes && <p className="text-[11px] text-[#757B82]">{sig.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {onFillWebsite && (
                        <OrvionCapsuleButton
                          label="Fill"
                          limeFill
                          leadingIcon={<Wand2 className="w-3 h-3" />}
                          onClick={() => {
                            onFillWebsite(sig.emailOrGmail, sig.usernameOrHandle);
                            onClose();
                          }}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => void copyVal(sig.emailOrGmail, "signup email")}
                        className="p-1.5 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePlatformSignup(platform.id, sig.id)}
                        className="p-1.5 rounded-full text-[#DC2626] hover:bg-[#FEECEC] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </GeminiCard>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
