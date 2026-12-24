import React, { useState } from "react";
import {
  Briefcase,
  CalendarCheck,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  FileCode2,
  History,
  Plus,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import {
  loadSmartPasteHistory,
  ParsedJobPaste,
  parseJobPasteText,
  SAMPLE_JOB_PASTES,
  saveSmartPasteHistory,
} from "../../utils/smartPasteParser";
import {
  GeminiCard,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

export const SmartPasteParserPanel: React.FC<{
  compact?: boolean;
}> = ({ compact = false }) => {
  const {
    markDiscoveredJobApplied,
    updateAppliedRecruiterContact,
    addDailyTask,
    addDeadlineItem,
    openLatexResumeBuilder,
    notifyStatus,
  } = useNexus();

  const [rawText, setRawText] = useState("");
  const [parsed, setParsed] = useState<ParsedJobPaste | null>(null);
  const [history, setHistory] = useState<ParsedJobPaste[]>(() => loadSmartPasteHistory());
  const [showHistory, setShowHistory] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [skillInput, setSkillInput] = useState("");

  const runParse = (input: string) => {
    const trimmed = input.trim();
    if (!trimmed) return;
    const result = parseJobPasteText(trimmed);
    setParsed(result);
    const nextHistory = [
      result,
      ...history.filter(
        (h) => !(h.company === result.company && h.role === result.role && h.rawText === result.rawText)
      ),
    ].slice(0, 15);
    setHistory(nextHistory);
    saveSmartPasteHistory(nextHistory);
    notifyStatus(`Extracted ${result.detectedCount} field(s) (${result.confidence} confidence).`);
  };

  const pasteFromClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        notifyStatus("Clipboard is empty.");
        return;
      }
      setRawText(clip);
      runParse(clip);
    } catch {
      notifyStatus("Clipboard access blocked — paste directly into the box with Ctrl/Cmd+V.");
    }
  };

  const copyValue = (key: string, value: string, label: string) => {
    if (!value) return;
    void navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1200);
    notifyStatus(`Copied ${label}`);
  };

  const saveToAppliedJobs = () => {
    if (!parsed) return;
    const company = parsed.company || "Company";
    const role = parsed.role || "Role";
    const safeDomain = (() => {
      try {
        return parsed.applyUrl
          ? new URL(parsed.applyUrl).hostname.replace(/^www\./, "")
          : `${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`;
      } catch {
        return `${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`;
      }
    })();

    const notes = [
      parsed.salary ? `Comp: ${parsed.salary}` : "",
      parsed.deadline ? `Deadline: ${parsed.deadline}` : "",
      parsed.skills.length ? `Skills: ${parsed.skills.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    const record = markDiscoveredJobApplied(
      {
        id: `paste_${Date.now().toString(36)}`,
        title: role,
        company,
        companyDomain: safeDomain,
        location: parsed.location || (parsed.workMode !== "UNKNOWN" ? parsed.workMode : "Remote"),
        sourceSite: "Smart Paste-Parser",
        applyUrl: parsed.applyUrl,
        compensationType: parsed.roleType === "Internship" ? "STIPEND" : "PAID",
        stipendOrSalary: parsed.salary || "Not specified",
        roleType: parsed.roleType,
        genuinenessScore: parsed.applyUrl ? 90 : 80,
        genuinenessVerdict: parsed.applyUrl ? "LIKELY_GENUINE" : "CAUTION",
        genuinenessReason: "Extracted locally via Smart Form Paste-Parser.",
        resumeMatchScore: 84,
        summary: parsed.cleanedSummary,
        citations: parsed.applyUrl ? [{ title: "Apply Link", url: parsed.applyUrl }] : [],
        discoveredAt: Date.now(),
      },
      notes
    );

    if (parsed.email || parsed.recruiterName) {
      updateAppliedRecruiterContact(record.id, {
        name: parsed.recruiterName || "",
        email: parsed.email || "",
        linkedinUrl: "",
        lastContactedAt: Date.now(),
        followUpNotes: "Captured via Smart Form Paste-Parser",
      });
    }

    notifyStatus(`Saved "${company} — ${role}" to Applied Jobs & Recruiter CRM!`);
  };

  const buildSummaryCard = (p: ParsedJobPaste) =>
    [
      p.company && p.role ? `${p.role} @ ${p.company}` : p.role || p.company || "Job Role",
      p.location ? `Location: ${p.location}` : "",
      `Type: ${p.roleType}`,
      p.salary ? `Comp: ${p.salary}` : "",
      p.deadline ? `Deadline: ${p.deadline}` : "",
      p.recruiterName || p.email
        ? `Contact: ${[p.recruiterName, p.email].filter(Boolean).join(" • ")}`
        : "",
      p.applyUrl ? `Apply: ${p.applyUrl}` : "",
      p.skills.length ? `Skills: ${p.skills.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("\n");

  const updateField = <K extends keyof ParsedJobPaste>(key: K, val: ParsedJobPaste[K]) => {
    setParsed((prev) => (prev ? { ...prev, [key]: val } : prev));
  };

  const editableFields: Array<{
    key: "company" | "role" | "location" | "salary" | "recruiterName" | "email" | "deadline" | "applyUrl";
    label: string;
    placeholder: string;
  }> = [
    { key: "company", label: "Company", placeholder: "e.g. Stripe" },
    { key: "role", label: "Role / Title", placeholder: "e.g. Senior Frontend Engineer" },
    { key: "location", label: "Location", placeholder: "e.g. Remote / Bengaluru" },
    { key: "salary", label: "Salary / Stipend", placeholder: "e.g. $175k - $210k/yr" },
    { key: "recruiterName", label: "Recruiter Name", placeholder: "e.g. Sarah Chen" },
    { key: "email", label: "Recruiter Email", placeholder: "e.g. talent@stripe.com" },
    { key: "deadline", label: "Deadline (YYYY-MM-DD)", placeholder: "2027-01-20" },
    { key: "applyUrl", label: "Apply Link", placeholder: "https://..." },
  ];

  return (
    <GeminiCard className="space-y-3.5">
      <GeminiSectionHeader
        title='Smart Form Paste-Parser ("Clean & Fill")'
        subtitle="Paste any messy JD, LinkedIn post, or recruiter email — extracts 11 fields offline with 1-click filing"
        trailing={
          history.length > 0 ? (
            <OrvionCapsuleButton
              label={`History (${history.length})`}
              leadingIcon={<History className="w-3.5 h-3.5" />}
              onClick={() => setShowHistory((v) => !v)}
            />
          ) : undefined
        }
      />

      {/* Quick sample loaders */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#757B82] mr-1">
          Try Sample:
        </span>
        {SAMPLE_JOB_PASTES.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => {
              setRawText(s.text);
              runParse(s.text);
            }}
            className="h-7 px-2.5 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] text-[10px] font-semibold hover:border-[#C6F432] cursor-pointer"
          >
            {s.label}
          </button>
        ))}
      </div>

      <textarea
        rows={compact ? 4 : 5}
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
        placeholder="Paste a messy LinkedIn post, recruiter email, WhatsApp forward, or JD here..."
        className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-3 text-[12px] leading-relaxed text-[#111315] dark:text-[#F3F5F7] placeholder:text-[#757B82] focus:outline-none focus:border-[#C6F432]"
      />

      <div className="flex flex-wrap gap-2">
        <OrvionCapsuleButton
          label="Clean & Extract"
          limeFill
          leadingIcon={<Wand2 className="w-3.5 h-3.5" />}
          onClick={() => runParse(rawText)}
        />
        <OrvionCapsuleButton
          label="Paste Clipboard"
          filledDark
          leadingIcon={<ClipboardPaste className="w-3.5 h-3.5" />}
          onClick={() => void pasteFromClipboard()}
        />
        {(rawText || parsed) && (
          <OrvionCapsuleButton
            label="Clear"
            onClick={() => {
              setRawText("");
              setParsed(null);
            }}
          />
        )}
      </div>

      {/* Extracted structured form */}
      {parsed && (
        <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <GeminiPill
                text={`${parsed.detectedCount} / 9 fields`}
                tone={parsed.confidence === "HIGH" ? "lime" : parsed.confidence === "MEDIUM" ? "amber" : "neutral"}
              />
              <GeminiPill text={`${parsed.confidence} confidence`} tone="neutral" />
              <select
                aria-label="Role Type"
                value={parsed.roleType}
                onChange={(e) => updateField("roleType", e.target.value as ParsedJobPaste["roleType"])}
                className="h-6 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 text-[10px] font-semibold"
              >
                <option value="Full-Time">Full-Time</option>
                <option value="Internship">Internship</option>
                <option value="Contract">Contract</option>
                <option value="Part-Time">Part-Time</option>
              </select>
              <select
                aria-label="Work Mode"
                value={parsed.workMode}
                onChange={(e) => updateField("workMode", e.target.value as ParsedJobPaste["workMode"])}
                className="h-6 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 text-[10px] font-semibold"
              >
                <option value="REMOTE">Remote</option>
                <option value="HYBRID">Hybrid</option>
                <option value="ONSITE">On-site</option>
                <option value="UNKNOWN">Work Mode?</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => copyValue("all", buildSummaryCard(parsed), "clean job summary")}
              className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[10px] font-bold cursor-pointer hover:border-[#C6F432]"
            >
              {copiedField === "all" ? <Check className="w-3 h-3 text-[#10B981]" /> : <Copy className="w-3 h-3" />}
              Copy Clean Card
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {editableFields.map(({ key, label, placeholder }) => (
              <label key={key} className="block space-y-1 text-[10px] text-[#757B82]">
                <span className="font-semibold uppercase tracking-wide flex items-center justify-between">
                  <span>{label}</span>
                  {parsed[key] && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        copyValue(key, parsed[key], label);
                      }}
                      className="text-[#111315] dark:text-[#C6F432] cursor-pointer"
                      title={`Copy ${label}`}
                    >
                      {copiedField === key ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    </button>
                  )}
                </span>
                <input
                  type="text"
                  value={parsed[key]}
                  placeholder={placeholder}
                  onChange={(e) => updateField(key, e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7] focus:outline-none focus:border-[#C6F432]"
                />
              </label>
            ))}
          </div>

          {/* Extracted skills chips */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[#757B82]">
              Detected Skills ({parsed.skills.length})
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {parsed.skills.map((sk) => (
                <span
                  key={sk}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C6F432]/25 border border-[#C6F432]/60 text-[10px] font-semibold text-[#111315] dark:text-[#F3F5F7]"
                >
                  {sk}
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        "skills",
                        parsed.skills.filter((x) => x !== sk)
                      )
                    }
                    className="cursor-pointer opacity-70 hover:opacity-100"
                    aria-label={`Remove ${sk}`}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
              <div className="inline-flex items-center gap-1">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && skillInput.trim()) {
                      const next = Array.from(new Set([...parsed.skills, skillInput.trim()]));
                      updateField("skills", next);
                      setSkillInput("");
                    }
                  }}
                  placeholder="+ Skill"
                  className="w-20 h-6 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 text-[10px]"
                />
                {skillInput.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = Array.from(new Set([...parsed.skills, skillInput.trim()]));
                      updateField("skills", next);
                      setSkillInput("");
                    }}
                    className="w-5 h-5 rounded-full bg-[#C6F432] text-[#111315] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 1-click destination actions */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
            <OrvionCapsuleButton
              label="Save to Applied Jobs"
              limeFill
              leadingIcon={<Briefcase className="w-3.5 h-3.5" />}
              onClick={saveToAppliedJobs}
            />
            <OrvionCapsuleButton
              label="Save Top 3 Follow-Up"
              filledDark
              leadingIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
              onClick={() => {
                const label = [
                  "Apply / Follow up:",
                  parsed.role || "Role",
                  parsed.company ? `@ ${parsed.company}` : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                addDailyTask(label, "TOP3", "APPLY");
                notifyStatus("Saved as Top 3 Apply task.");
              }}
            />
            <OrvionCapsuleButton
              label="Save Deadline"
              leadingIcon={<CalendarCheck className="w-3.5 h-3.5" />}
              onClick={() => {
                const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.deadline)
                  ? parsed.deadline
                  : new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
                addDeadlineItem({
                  title: `${parsed.company || "Company"} — ${parsed.role || "Application"}`,
                  category: "APPLICATION",
                  dueDate,
                  notes: [parsed.salary, parsed.email, parsed.applyUrl].filter(Boolean).join(" | "),
                });
                notifyStatus("Added to Deadline Countdown Tracker.");
              }}
            />
            <OrvionCapsuleButton
              label="Tailor LaTeX Resume"
              leadingIcon={<FileCode2 className="w-3.5 h-3.5" />}
              onClick={() =>
                openLatexResumeBuilder({
                  targetCompany: parsed.company,
                  targetRole: parsed.role,
                  jobDescription: parsed.rawText || rawText,
                })
              }
            />
            <OrvionCapsuleButton
              label="Copy JSON"
              leadingIcon={<Copy className="w-3.5 h-3.5" />}
              onClick={() =>
                copyValue(
                  "json",
                  JSON.stringify(
                    {
                      company: parsed.company,
                      role: parsed.role,
                      location: parsed.location,
                      workMode: parsed.workMode,
                      roleType: parsed.roleType,
                      salary: parsed.salary,
                      recruiterName: parsed.recruiterName,
                      email: parsed.email,
                      deadline: parsed.deadline,
                      applyUrl: parsed.applyUrl,
                      skills: parsed.skills,
                    },
                    null,
                    2
                  ),
                  "JSON payload"
                )
              }
            />
          </div>
        </div>
      )}

      {/* Local parse history */}
      {showHistory && history.length > 0 && (
        <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#757B82]">
              Recent Local Parses
            </p>
            <button
              type="button"
              onClick={() => {
                setHistory([]);
                saveSmartPasteHistory([]);
              }}
              className="text-[10px] text-red-500 hover:underline cursor-pointer"
            >
              Clear History
            </button>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {history.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  setRawText(item.rawText);
                  setParsed(item);
                  setShowHistory(false);
                }}
                className="rounded-xl bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] px-3 py-2 flex items-center justify-between gap-2 cursor-pointer hover:border-[#C6F432]"
              >
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold truncate">
                    {item.company || "Company"} — {item.role || "Role"}
                  </p>
                  <p className="text-[10px] text-[#757B82] truncate">
                    {item.detectedCount} fields • {item.salary || item.location || item.email || "Tap to load"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const next = history.filter((h) => h.id !== item.id);
                    setHistory(next);
                    saveSmartPasteHistory(next);
                  }}
                  className="text-[#757B82] hover:text-red-500 p-1 cursor-pointer shrink-0"
                  aria-label="Delete history entry"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </GeminiCard>
  );
};
