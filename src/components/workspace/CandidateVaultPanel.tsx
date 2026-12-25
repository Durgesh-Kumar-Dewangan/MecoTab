import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileDown,
  FileUp,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import {
  AutofillPersona,
  buildPersonaOverrides,
  getAutofillPersona,
  getPersonaMeta,
  setAutofillPersona,
  subscribeAutofillPersona,
} from "../../utils/autofillPersona";
import {
  isChromeExtensionRuntime,
  smartAutofillActiveWebsite,
} from "../../utils/chromeExtSync";
import { AutofillPersonaToggle } from "./AutofillPersonaToggle";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

export const CandidateVaultPanel: React.FC = () => {
  const {
    profile,
    platforms,
    settings,
    answerVault,
    proofSnippets,
    saveCandidateProfile,
    addCustomColumn,
    toggleCustomColumnSelected,
    deleteCustomColumn,
    addSavedVaultImage,
    deleteSavedVaultImage,
    exportVaultAsPdf,
    exportVaultAsJson,
    importVaultFile,
    generateAnswerForPrompt,
    addAnswerVaultItem,
    deleteAnswerVaultItem,
    addProofSnippet,
    deleteProofSnippet,
    openLatexResumeBuilder,
    notifyStatus,
  } = useNexus();

  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [location, setLocation] = useState(profile.location);
  const [headline, setHeadline] = useState(profile.headline);
  const [skills, setSkills] = useState(profile.skillsCsv);
  const [experienceSummary, setExperienceSummary] = useState(profile.experienceSummary);
  const [educationSummary, setEducationSummary] = useState(profile.educationSummary);
  const [portfolioUrl, setPortfolioUrl] = useState(profile.portfolioUrl);
  const [githubHandle, setGithubHandle] = useState(profile.githubHandle);
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl);
  const [resumeText, setResumeText] = useState(profile.resumeText);
  const [persona, setPersona] = useState<AutofillPersona>(() => getAutofillPersona());
  const [fillingTab, setFillingTab] = useState(false);
  const [fillReceipt, setFillReceipt] = useState("");
  const isExt = isChromeExtensionRuntime();

  useEffect(() => {
    return subscribeAutofillPersona((next) => setPersona(next));
  }, []);

  const handleFillActiveWebsite = async () => {
    setFillingTab(true);
    setFillReceipt("");
    try {
      const overrides = buildPersonaOverrides(persona, profile);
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
            ? ` (+${res.aiFilledCount} AI-mapped${res.aiProvider ? ` via ${res.aiProvider}` : ""})`
            : "";
        const msg = `Filled ${res.filledCount} field${res.filledCount === 1 ? "" : "s"}${aiNote}.`;
        setFillReceipt(msg);
        notifyStatus(msg);
      } else {
        const msg =
          res.error ||
          "No matching form fields found on the active website tab.";
        setFillReceipt(msg);
        notifyStatus(msg);
      }
    } finally {
      setFillingTab(false);
    }
  };

  // Sync form inputs whenever an import updates profile in context
  useEffect(() => {
    setFullName(profile.fullName);
    setEmail(profile.email);
    setPhone(profile.phone);
    setLocation(profile.location);
    setHeadline(profile.headline);
    setSkills(profile.skillsCsv);
    setExperienceSummary(profile.experienceSummary);
    setEducationSummary(profile.educationSummary);
    setPortfolioUrl(profile.portfolioUrl);
    setGithubHandle(profile.githubHandle);
    setLinkedinUrl(profile.linkedinUrl);
    setResumeText(profile.resumeText);
  }, [profile]);

  // Custom column-titled autofill form
  const [colTitle, setColTitle] = useState("");
  const [colValue, setColValue] = useState("");
  const [colCategory, setColCategory] = useState("Gmail / Contact");

  // Image vault form
  const [imgTitle, setImgTitle] = useState("Profile Photo / Gmail ID Card");
  const [imgCategory, setImgCategory] = useState("Profile Photo");
  const imageInputRef = useRef<HTMLInputElement>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

  // AI Answer Generator state
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiTargetRole, setAiTargetRole] = useState("");
  const [aiGeneratedAnswer, setAiGeneratedAnswer] = useState("");
  const [aiProviderUsed, setAiProviderUsed] = useState("");
  const [isGeneratingAnswer, setIsGeneratingAnswer] = useState(false);

  // Answer vault & proof inputs
  const [newQuestion, setNewQuestion] = useState("");
  const [newCategory, setNewCategory] = useState("Logistics");
  const [newAnswer, setNewAnswer] = useState("");

  const [proofTitle, setProofTitle] = useState("");
  const [proofSource, setProofSource] = useState("GitHub");
  const [proofMetric, setProofMetric] = useState("");
  const [proofSummary, setProofSummary] = useState("");

  const customColumns = profile.customColumns ?? [];
  const savedImages = profile.savedImages ?? [];
  const selectedColumns = customColumns.filter((c) => c.selectedForFill);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notifyStatus(`Copied ${label} to clipboard`);
    } catch {
      notifyStatus("Clipboard access unavailable");
    }
  };

  const handleCopySelectedColumnsBundle = () => {
    const lines = [
      `Name: ${fullName}`,
      `Email / Gmail: ${email}`,
      phone ? `Phone: ${phone}` : "",
      ...selectedColumns.map((c) => `${c.columnTitle}: ${c.value}`),
    ]
      .filter(Boolean)
      .join("\n");
    void copyText(lines, `${selectedColumns.length + 2} selected autofill fields`);
  };

  const handleGenerateAiAnswer = async () => {
    if (!aiQuestion.trim()) {
      notifyStatus("Enter a form question or select a prompt first");
      return;
    }
    setIsGeneratingAnswer(true);
    try {
      const res = await generateAnswerForPrompt(aiQuestion, aiTargetRole);
      setAiGeneratedAnswer(res.answer);
      setAiProviderUsed(res.providerLabel);
    } finally {
      setIsGeneratingAnswer(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Autofill Preference Mode Selector + 1-Click Side Panel Fill */}
      <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-bold text-[#111315] dark:text-[#F3F5F7]">
              Autofill Form Preference
            </h3>
            <p className="text-[11.5px] text-[#6C737C] dark:text-[#8A929D] mt-0.5">
              {getPersonaMeta(persona).description}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <AutofillPersonaToggle
              value={persona}
              onChange={(next) => {
                setPersona(next);
                setAutofillPersona(next);
                notifyStatus(`Autofill mode set to ${getPersonaMeta(next).label}`);
              }}
            />
            {isExt && (
              <button
                type="button"
                disabled={fillingTab}
                onClick={() => void handleFillActiveWebsite()}
                className="h-9 px-3.5 rounded-xl bg-[#C6F432] hover:bg-[#D5FA62] disabled:opacity-60 text-[#111315] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                {fillingTab ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5" />
                )}
                <span>Fill Active Website</span>
              </button>
            )}
          </div>
        </div>
        {fillReceipt && (
          <p className="text-[11.5px] font-medium text-[#4A6800] dark:text-[#C6F432]">
            {fillReceipt}
          </p>
        )}
      </div>

      {/* Local-Only Portability & Import/Export Banner */}
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="Local Autofill Vault (No Database Required)"
          subtitle="All resume info, column fields, and images stay strictly on your own device. Export or import anytime via PDF or JSON."
          trailing={
            <div className="flex flex-wrap gap-2">
              <input
                ref={importFileRef}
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
                label="Import PDF / JSON"
                leadingIcon={<FileUp className="w-3.5 h-3.5" />}
                onClick={() => importFileRef.current?.click()}
              />
              <OrvionCapsuleButton
                label="Export JSON"
                leadingIcon={<Download className="w-3.5 h-3.5" />}
                onClick={exportVaultAsJson}
              />
              <OrvionCapsuleButton
                label="Export Resume PDF"
                leadingIcon={<FileDown className="w-3.5 h-3.5" />}
                onClick={exportVaultAsPdf}
              />
              <OrvionCapsuleButton
                label="LaTeX Resume PDF"
                limeFill
                leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
                onClick={() => openLatexResumeBuilder()}
              />
            </div>
          }
        />
      </GeminiCard>

      {/* Column-Titled Info Selector + Saved Images Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Column-Titled Autofill Store"
            subtitle="Save fields by column title (Gmail ID, Notice, GPA, etc.) & select which ones to fill"
            trailing={
              <OrvionCapsuleButton
                label={`Copy Selected (${selectedColumns.length})`}
                limeFill
                leadingIcon={<Copy className="w-3.5 h-3.5" />}
                onClick={handleCopySelectedColumnsBundle}
              />
            }
          />

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {customColumns.map((col) => (
              <div
                key={col.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 flex items-center justify-between gap-2"
              >
                <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={col.selectedForFill}
                    onChange={() => toggleCustomColumnSelected(col.id)}
                    className="mt-1 w-4 h-4 accent-[#111315] dark:accent-[#C6F432] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                        {col.columnTitle}
                      </span>
                      <GeminiPill text={col.category} tone="neutral" />
                    </div>
                    <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA] break-all">
                      {col.value}
                    </p>
                  </div>
                </label>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title="Copy value"
                    onClick={() => void copyText(col.value, col.columnTitle)}
                    className="p-1.5 rounded-full hover:bg-white dark:hover:bg-[#16191D] text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete column"
                    onClick={() => deleteCustomColumn(col.id)}
                    className="p-1.5 rounded-full hover:bg-[#FEECEC] text-[#757B82] hover:text-[#DC2626] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={colTitle}
                onChange={(e) => setColTitle(e.target.value)}
                placeholder="Column title (e.g. Primary Gmail ID)"
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
              <select
                value={colCategory}
                onChange={(e) => setColCategory(e.target.value)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              >
                <option value="Gmail / Contact">Gmail / Contact</option>
                <option value="Identity">Identity</option>
                <option value="Education">Education</option>
                <option value="Compensation">Compensation</option>
                <option value="Logistics">Logistics</option>
                <option value="Links">Links</option>
                <option value="Custom">Custom</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={colValue}
                onChange={(e) => setColValue(e.target.value)}
                placeholder="Value to fill for this column..."
                className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
              <OrvionCapsuleButton
                label="Add Column"
                filledDark
                leadingIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  addCustomColumn(colTitle, colValue, colCategory);
                  setColTitle("");
                  setColValue("");
                }}
              />
            </div>
          </div>
        </GeminiCard>

        {/* Saved Images Vault */}
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Saved Images & Signatures Vault"
            subtitle="Store profile photo, Gmail signature, or ID card locally for form uploads & PDF exports"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={imgTitle}
              onChange={(e) => setImgTitle(e.target.value)}
              placeholder="Image title..."
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <select
              value={imgCategory}
              onChange={(e) => setImgCategory(e.target.value)}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            >
              <option value="Profile Photo">Profile Photo</option>
              <option value="Signature">Signature</option>
              <option value="Gmail / ID Card">Gmail / ID Card</option>
              <option value="Resume Scan">Resume Scan</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") {
                    addSavedVaultImage(imgTitle || file.name, imgCategory, reader.result);
                  }
                };
                reader.readAsDataURL(file);
                e.currentTarget.value = "";
              }}
            />
            <OrvionCapsuleButton
              label="Save Image Locally"
              filledDark
              leadingIcon={<ImagePlus className="w-3.5 h-3.5" />}
              onClick={() => imageInputRef.current?.click()}
            />
          </div>

          {savedImages.length === 0 ? (
            <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-4 text-[12px] text-[#757B82] dark:text-[#98A0AA]">
              No local images saved yet. Upload a headshot, signature, or ID card to embed in exported Resume PDFs or copy for forms.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {savedImages.map((img) => (
                <div
                  key={img.id}
                  className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5 flex items-center gap-2.5"
                >
                  <img
                    src={img.dataUrl}
                    alt={img.title}
                    className="w-14 h-14 rounded-xl object-cover border border-[#E0E3E6] dark:border-[#2B313A] shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[12px] font-semibold truncate">{img.title}</p>
                    <GeminiPill text={img.category} tone="neutral" />
                    <div className="flex items-center gap-2 pt-0.5">
                      <a
                        href={img.dataUrl}
                        download={`${img.title.replace(/[^a-z0-9]+/gi, "_").toLowerCase()}.png`}
                        className="text-[11px] font-medium text-[#111315] dark:text-[#C6F432] underline"
                      >
                        Download
                      </a>
                      <button
                        type="button"
                        onClick={() => deleteSavedVaultImage(img.id)}
                        className="text-[11px] text-[#DC2626] cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GeminiCard>
      </div>

      {/* AI Form Answer Generator Grounded in Resume & Selected Columns */}
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="AI Form Answer Generator (Resume + Selected Columns)"
          subtitle="Generate tailored answers for any application question using your saved resume and checked column fields"
        />

        <div className="flex flex-wrap gap-1.5">
          {[
            "Why are you a strong fit for this role?",
            "Provide my Gmail ID, links, and notice period",
            "Summarize my systems architecture & mobile experience",
          ].map((prompt) => (
            <GeminiFilterPill
              key={prompt}
              label={prompt}
              selected={aiQuestion === prompt}
              onClick={() => setAiQuestion(prompt)}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={aiQuestion}
            onChange={(e) => setAiQuestion(e.target.value)}
            placeholder="Paste form question or column prompt..."
            className="sm:col-span-2 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
          />
          <input
            type="text"
            value={aiTargetRole}
            onChange={(e) => setAiTargetRole(e.target.value)}
            placeholder="Optional target role / company..."
            className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <OrvionCapsuleButton
            label={isGeneratingAnswer ? "Generating..." : "Generate AI Answer"}
            limeFill
            disabled={isGeneratingAnswer}
            leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
            onClick={() => void handleGenerateAiAnswer()}
          />
          {aiProviderUsed && <GeminiPill text={aiProviderUsed} tone="dark" />}
        </div>

        {aiGeneratedAnswer && (
          <div className="space-y-2 pt-1">
            <textarea
              rows={3}
              value={aiGeneratedAnswer}
              onChange={(e) => setAiGeneratedAnswer(e.target.value)}
              className="w-full rounded-2xl border border-[#C6F432] bg-[#F6F7F7] dark:bg-[#1D2126] px-3.5 py-2.5 text-[13px]"
            />
            <div className="flex flex-wrap gap-2">
              <OrvionCapsuleButton
                label="Copy Answer"
                filledDark
                leadingIcon={<Copy className="w-3.5 h-3.5" />}
                onClick={() => void copyText(aiGeneratedAnswer, "generated answer")}
              />
              <OrvionCapsuleButton
                label="Save to Answer Vault"
                leadingIcon={<Check className="w-3.5 h-3.5" />}
                onClick={() => {
                  addAnswerVaultItem(aiQuestion, "AI Generated", aiGeneratedAnswer);
                  notifyStatus("Saved answer into local Answer Vault");
                }}
              />
            </div>
          </div>
        )}
      </GeminiCard>

      {/* Master Candidate Profile */}
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="Master Candidate Profile & Resume Settings"
          subtitle="Structured identity mapped into Autofill Dry-Run previews & exported PDFs"
          trailing={
            <OrvionCapsuleButton
              label="Save Profile"
              limeFill
              leadingIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
              onClick={() =>
                saveCandidateProfile({
                  ...profile,
                  fullName,
                  email,
                  phone,
                  location,
                  headline,
                  skillsCsv: skills,
                  experienceSummary,
                  educationSummary,
                  portfolioUrl,
                  githubHandle,
                  linkedinUrl,
                  resumeText,
                })
              }
            />
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Full Name</span>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Primary Gmail / Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Phone</span>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Location</span>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Headline</span>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">GitHub Handle</span>
            <input
              type="text"
              value={githubHandle}
              onChange={(e) => setGithubHandle(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">LinkedIn URL</span>
            <input
              type="text"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Portfolio URL</span>
            <input
              type="text"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1 sm:col-span-2 lg:col-span-3">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Skills CSV</span>
            <input
              type="text"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Experience Summary</span>
            <input
              type="text"
              value={experienceSummary}
              onChange={(e) => setExperienceSummary(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Education</span>
            <input
              type="text"
              value={educationSummary}
              onChange={(e) => setEducationSummary(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Master Resume Knowledge Base</span>
          <textarea
            rows={4}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3.5 py-2.5 text-[12px]"
          />
        </label>
      </GeminiCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Answer Vault */}
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Answer Vault"
            subtitle="Deterministic rules mapped before LLM calls"
          />
          <div className="space-y-2">
            {answerVault.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 flex items-start justify-between gap-2"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GeminiPill text={item.category} tone="neutral" />
                    <span className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                      {item.questionPattern}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
                    {item.approvedAnswer}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Delete answer"
                  onClick={() => deleteAnswerVaultItem(item.id)}
                  className="text-[#757B82] hover:text-[#DC2626] p-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="space-y-2 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="Question pattern..."
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Category"
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newAnswer}
                onChange={(e) => setNewAnswer(e.target.value)}
                placeholder="Approved canonical answer..."
                className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
              <OrvionCapsuleButton
                label="Add"
                filledDark
                leadingIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  addAnswerVaultItem(newQuestion, newCategory, newAnswer);
                  setNewQuestion("");
                  setNewAnswer("");
                }}
              />
            </div>
          </div>
        </GeminiCard>

        {/* Proof Snippets */}
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Proof Snippets"
            subtitle="Verified achievements shared across AI Autofill & Social"
          />
          <div className="space-y-2">
            {proofSnippets.map((snippet) => (
              <div
                key={snippet.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 flex items-start justify-between gap-2"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GeminiPill text={snippet.sourcePlatform} tone="lime" />
                    <span className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                      {snippet.title}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-[#111315] dark:text-[#F3F5F7]">
                    {snippet.metricHighlight}
                  </p>
                  {snippet.summary && (
                    <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                      {snippet.summary}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Delete proof"
                  onClick={() => deleteProofSnippet(snippet.id)}
                  className="text-[#757B82] hover:text-[#DC2626] p-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="space-y-2 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={proofTitle}
                onChange={(e) => setProofTitle(e.target.value)}
                placeholder="Achievement title..."
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                value={proofSource}
                onChange={(e) => setProofSource(e.target.value)}
                placeholder="Source (GitHub, LeetCode)"
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={proofMetric}
                onChange={(e) => setProofMetric(e.target.value)}
                placeholder="Metric highlight..."
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                value={proofSummary}
                onChange={(e) => setProofSummary(e.target.value)}
                placeholder="Short summary..."
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
            </div>
            <div className="flex justify-end">
              <OrvionCapsuleButton
                label="Add Proof Snippet"
                filledDark
                leadingIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  addProofSnippet(proofTitle, proofSource, proofMetric, proofSummary);
                  setProofTitle("");
                  setProofMetric("");
                  setProofSummary("");
                }}
              />
            </div>
          </div>
        </GeminiCard>
      </div>
    </div>
  );
};
