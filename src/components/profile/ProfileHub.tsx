import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileText,
  FileUp,
  FolderOpen,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  QrCode,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { ImportantDocType, ImportantDocumentItem, PrimaryHub } from "../../types/nexus";
import { QrQuickTransferModal } from "../setup/QrQuickTransferModal";
import { exportStaticPortfolioHtml } from "../../utils/portfolioHtmlExporter";
import { formatActiveAiLabel } from "../../utils/aiAndGmail";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

const DOC_TYPES: ImportantDocType[] = [
  "Resume",
  "Certificate",
  "ID / Verification",
  "Transcript",
  "Cover Letter",
  "Portfolio",
  "Other",
];

export const ProfileHub: React.FC = () => {
  const {
    profile,
    proofSnippets,
    settings,
    saveCandidateProfile,
    generateAndSaveProfileSummary,
    updateProfilePhoto,
    addImportantDocument,
    getImportantDocumentDataUrl,
    deleteImportantDocument,
    exportVaultAsPdf,
    exportVaultAsJson,
    importVaultFile,
    setShowSetupScreen,
    setCurrentHub,
    openLatexResumeBuilder,
    notifyStatus,
  } = useNexus();

  const [isEditing, setIsEditing] = useState(false);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  // Editable Profile fields
  const [fullName, setFullName] = useState(profile.fullName);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [location, setLocation] = useState(profile.location);
  const [headline, setHeadline] = useState(profile.headline);
  const [summary, setSummary] = useState(profile.aiGeneratedSummary || profile.summary);
  const [skillsCsv, setSkillsCsv] = useState(profile.skillsCsv);
  const [experienceSummary, setExperienceSummary] = useState(profile.experienceSummary);
  const [educationSummary, setEducationSummary] = useState(profile.educationSummary);
  const [githubHandle, setGithubHandle] = useState(profile.githubHandle);
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl);
  const [portfolioUrl, setPortfolioUrl] = useState(profile.portfolioUrl);
  const [resumeText, setResumeText] = useState(profile.resumeText);

  // Important Document upload form
  const [docTitle, setDocTitle] = useState("");
  const [docType, setDocType] = useState<ImportantDocType>("Resume");
  const [docNotes, setDocNotes] = useState("");
  const [previewDoc, setPreviewDoc] = useState<{
    item: ImportantDocumentItem;
    dataUrl: string;
  } | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const importVaultInputRef = useRef<HTMLInputElement>(null);
  const docFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setFullName(profile.fullName);
    setEmail(profile.email);
    setPhone(profile.phone);
    setLocation(profile.location);
    setHeadline(profile.headline);
    setSummary(profile.aiGeneratedSummary || profile.summary);
    setSkillsCsv(profile.skillsCsv);
    setExperienceSummary(profile.experienceSummary);
    setEducationSummary(profile.educationSummary);
    setGithubHandle(profile.githubHandle);
    setLinkedinUrl(profile.linkedinUrl);
    setPortfolioUrl(profile.portfolioUrl);
    setResumeText(profile.resumeText);
  }, [profile]);

  const handleSaveManualProfile = () => {
    saveCandidateProfile({
      ...profile,
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      location: location.trim(),
      headline: headline.trim(),
      summary: summary.trim(),
      aiGeneratedSummary: summary.trim(),
      skillsCsv: skillsCsv.trim(),
      experienceSummary: experienceSummary.trim(),
      educationSummary: educationSummary.trim(),
      githubHandle: githubHandle.trim(),
      linkedinUrl: linkedinUrl.trim(),
      portfolioUrl: portfolioUrl.trim(),
      resumeText,
    });
    setIsEditing(false);
  };

  const handleGenerateAiSummary = async () => {
    setIsGeneratingSummary(true);
    try {
      const res = await generateAndSaveProfileSummary();
      setSummary(res.summary);
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  const copyField = async (val: string, label: string) => {
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      notifyStatus(`Copied ${label}`);
    } catch {
      notifyStatus("Clipboard access unavailable");
    }
  };

  const initials = (profile.fullName || "ND")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || "")
    .join("");

  const skillsList = (profile.skillsCsv || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const importantDocs = profile.importantDocs ?? [];
  const customColumns = profile.customColumns ?? [];
  const activeSummaryText = profile.aiGeneratedSummary || profile.summary;

  return (
    <div className="space-y-4">
      {/* Top Breadcrumb + Heading + PDF Portability */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-[12px] text-[#757B82] dark:text-[#98A0AA]">
          <User className="w-3.5 h-3.5" />
          <span>Profile</span>
          <span>/</span>
          <span className="text-[#111315] dark:text-[#F3F5F7] font-medium">
            Bio, Resume & Important Docs
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight leading-tight">
            Candidate Profile
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importVaultInputRef}
              type="file"
              accept=".pdf,.json,application/pdf,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importVaultFile(f);
                e.currentTarget.value = "";
              }}
            />
            <OrvionCapsuleButton
              label={isEditing ? "Cancel Edit" : "Edit Profile"}
              filledDark={isEditing}
              leadingIcon={<Edit3 className="w-3.5 h-3.5" />}
              onClick={() => setIsEditing((v) => !v)}
            />
            <OrvionCapsuleButton
              label="Import Resume PDF"
              leadingIcon={<FileUp className="w-3.5 h-3.5" />}
              onClick={() => importVaultInputRef.current?.click()}
            />
            <OrvionCapsuleButton
              label="Export JSON"
              leadingIcon={<Download className="w-3.5 h-3.5" />}
              onClick={exportVaultAsJson}
            />
            <OrvionCapsuleButton
              label="Export Profile PDF"
              leadingIcon={<FileDown className="w-3.5 h-3.5" />}
              onClick={exportVaultAsPdf}
            />
            <OrvionCapsuleButton
              label="LaTeX Resume PDF"
              limeFill
              leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={() => openLatexResumeBuilder()}
            />
            <OrvionCapsuleButton
              label="QR vCard"
              leadingIcon={<QrCode className="w-3.5 h-3.5" />}
              onClick={() => setShowQrModal(true)}
            />
            <OrvionCapsuleButton
              label="Export Portfolio HTML"
              filledDark
              leadingIcon={<Globe className="w-3.5 h-3.5" />}
              onClick={() => {
                const fileName = exportStaticPortfolioHtml(profile, proofSnippets);
                notifyStatus(`Downloaded standalone portfolio (${fileName})`);
              }}
            />
          </div>
        </div>
      </div>

      <QrQuickTransferModal
        open={showQrModal}
        onClose={() => setShowQrModal(false)}
        initialMode="VCARD"
      />

      {/* FIRST SECTION: AI-Generated Profile Summary + Photo + Identity */}
      <GeminiCard className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-4 items-start">
          {/* Profile Photo */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <div className="relative w-24 h-24 rounded-[22px] overflow-hidden bg-[#111315] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center">
              {profile.profilePhotoDataUrl ? (
                <img
                  src={profile.profilePhotoDataUrl}
                  alt={profile.fullName || "Profile photo"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[24px] font-bold text-[#C6F432] tracking-wide">
                  {initials || "ND"}
                </span>
              )}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === "string") {
                      updateProfilePhoto(reader.result);
                    }
                  };
                  reader.readAsDataURL(file);
                  e.currentTarget.value = "";
                }}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] text-[11px] font-medium cursor-pointer hover:border-[#C6F432]"
              >
                <Camera className="w-3 h-3" />
                {profile.profilePhotoDataUrl ? "Change" : "Add Photo"}
              </button>
              {profile.profilePhotoDataUrl && (
                <button
                  type="button"
                  onClick={() => updateProfilePhoto("")}
                  title="Remove photo"
                  className="p-1 rounded-full text-[#757B82] hover:text-[#DC2626] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Name, Headline, Contact + AI Short Summary */}
          <div className="flex-1 min-w-0 space-y-3 w-full">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[20px] font-semibold text-[#111315] dark:text-[#F3F5F7] truncate">
                  {profile.fullName || "Your Name"}
                </h2>
                <p className="text-[13px] text-[#757B82] dark:text-[#98A0AA]">
                  {profile.headline || "Add your professional headline"}
                </p>
              </div>
              <GeminiPill text="Saved Locally • No DB" tone="lime" />
            </div>

            <div className="flex flex-wrap gap-2 text-[12px] text-[#757B82] dark:text-[#98A0AA]">
              {profile.email && (
                <button
                  type="button"
                  onClick={() => void copyField(profile.email, "Gmail / Email")}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 text-[#C6F432]" />
                  <span>{profile.email}</span>
                </button>
              )}
              {profile.phone && (
                <button
                  type="button"
                  onClick={() => void copyField(profile.phone, "Phone")}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{profile.phone}</span>
                </button>
              )}
              {profile.location && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{profile.location}</span>
                </span>
              )}
              {profile.portfolioUrl && (
                <a
                  href={profile.portfolioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] hover:text-[#C6F432]"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Portfolio</span>
                </a>
              )}
            </div>

            {/* AI-Generated Short Profile Summary */}
            <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C6F432]" />
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-[#111315] dark:text-[#F3F5F7]">
                    AI Profile Summary (Saved & Exportable)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <GeminiPill
                    text={profile.aiSummaryProvider || formatActiveAiLabel(settings)}
                    tone="dark"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupScreen(true)}
                    className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA] hover:text-[#C6F432] underline cursor-pointer"
                  >
                    Switch AI
                  </button>
                </div>
              </div>

              <p className="text-[13px] leading-relaxed text-[#111315] dark:text-[#F3F5F7]">
                {activeSummaryText ||
                  "Click 'Generate AI Summary' to create a crisp executive bio from your resume, skills, and saved proofs."}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <OrvionCapsuleButton
                  label={
                    isGeneratingSummary
                      ? "Generating Summary..."
                      : profile.aiGeneratedSummary
                        ? "Regenerate via AI API"
                        : "Generate AI Summary"
                  }
                  limeFill
                  disabled={isGeneratingSummary}
                  leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
                  onClick={() => void handleGenerateAiSummary()}
                />
                <OrvionCapsuleButton
                  label="Copy Summary"
                  leadingIcon={<Copy className="w-3.5 h-3.5" />}
                  onClick={() => void copyField(activeSummaryText, "Profile Summary")}
                />
                <OrvionCapsuleButton
                  label="Edit Bio Manually"
                  leadingIcon={<Edit3 className="w-3.5 h-3.5" />}
                  onClick={() => setIsEditing(true)}
                />
                {profile.aiSummaryUpdatedAt && (
                  <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA] ml-auto">
                    Saved {new Date(profile.aiSummaryUpdatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </GeminiCard>

      {/* SECOND SECTION: Manual Bio, Resume & Skills (Read or Edit Mode) */}
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="Resume, Bio & Career Details"
          subtitle={
            isEditing
              ? "Edit any detail manually and click Save Profile Updates"
              : "All saved career details ready for autofill and PDF export"
          }
          trailing={
            isEditing ? (
              <div className="flex gap-2">
                <OrvionCapsuleButton label="Cancel" onClick={() => setIsEditing(false)} />
                <OrvionCapsuleButton
                  label="Save Profile Updates"
                  limeFill
                  leadingIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  onClick={handleSaveManualProfile}
                />
              </div>
            ) : (
              <OrvionCapsuleButton
                label="Edit Details"
                filledDark
                leadingIcon={<Edit3 className="w-3.5 h-3.5" />}
                onClick={() => setIsEditing(true)}
              />
            )
          }
        />

        {isEditing ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] text-[#757B82]">Full Name</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#757B82]">Primary Gmail / Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#757B82]">Phone</span>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#757B82]">Location</span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-[11px] text-[#757B82]">Headline</span>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#757B82]">GitHub Handle</span>
                <input
                  type="text"
                  value={githubHandle}
                  onChange={(e) => setGithubHandle(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#757B82]">LinkedIn URL</span>
                <input
                  type="text"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#757B82]">Portfolio URL</span>
                <input
                  type="text"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#757B82]">Short Bio / Executive Summary</span>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3.5 py-2 text-[13px]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] text-[#757B82]">Experience Summary</span>
                <input
                  type="text"
                  value={experienceSummary}
                  onChange={(e) => setExperienceSummary(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[#757B82]">Education Summary</span>
                <input
                  type="text"
                  value={educationSummary}
                  onChange={(e) => setEducationSummary(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#757B82]">Skills (Comma-separated)</span>
              <input
                type="text"
                value={skillsCsv}
                onChange={(e) => setSkillsCsv(e.target.value)}
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-[#757B82]">Full Resume Text / Notes</span>
              <textarea
                rows={5}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3.5 py-2.5 text-[12px]"
              />
            </label>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3.5 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82]">
                  Experience
                </p>
                <p className="text-[13px]">{profile.experienceSummary || "Not added yet"}</p>
              </div>
              <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3.5 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82]">
                  Education
                </p>
                <p className="text-[13px]">{profile.educationSummary || "Not added yet"}</p>
              </div>
            </div>

            {skillsList.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82]">
                  Core Skills
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {skillsList.map((skill) => (
                    <GeminiPill key={skill} text={skill} tone="neutral" />
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82]">
                  Master Resume Knowledge Base
                </p>
                <button
                  type="button"
                  onClick={() => void copyField(profile.resumeText, "Resume text")}
                  className="text-[11px] text-[#C6F432] hover:underline cursor-pointer"
                >
                  Copy Resume Text
                </button>
              </div>
              <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA] whitespace-pre-wrap leading-relaxed">
                {profile.resumeText || "Import a PDF resume or click Edit Details to paste your resume."}
              </p>
            </div>
          </div>
        )}
      </GeminiCard>

      {/* THIRD SECTION: Important Documents Vault */}
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title={`Important Documents (${importantDocs.length})`}
          subtitle="Save resumes, IDs, transcripts, certificates & cover letters locally on your system"
        />

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            placeholder="Document title (e.g. 2026 Resume PDF)"
            className="sm:col-span-2 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
          />
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value as ImportantDocType)}
            className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
          >
            {DOC_TYPES.map((dt) => (
              <option key={dt} value={dt}>
                {dt}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={docNotes}
            onChange={(e) => setDocNotes(e.target.value)}
            placeholder="Optional note..."
            className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={docFileInputRef}
            type="file"
            accept=".pdf,image/*,.txt,.md,.doc,.docx"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void addImportantDocument({
                  title: docTitle || file.name.replace(/\.[^.]+$/, ""),
                  docType,
                  file,
                  notes: docNotes,
                }).then(() => {
                  setDocTitle("");
                  setDocNotes("");
                });
              }
              e.currentTarget.value = "";
            }}
          />
          <OrvionCapsuleButton
            label="Upload Important Document"
            limeFill
            leadingIcon={<Upload className="w-3.5 h-3.5" />}
            onClick={() => docFileInputRef.current?.click()}
          />
        </div>

        {importantDocs.length === 0 ? (
          <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-4 text-[12px] text-[#757B82] dark:text-[#98A0AA]">
            No important documents uploaded yet. Upload your Resume PDF, degree certificate, transcript, or ID scan to keep everything organized locally alongside your profile.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {importantDocs.map((doc) => {
              const dataUrl = getImportantDocumentDataUrl(doc.blobStorageKey);
              const sizeKb = Math.max(1, Math.round(doc.sizeBytes / 1024));
              return (
                <div
                  key={doc.id}
                  className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 flex items-start justify-between gap-2.5"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-[#C6F432]" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-semibold truncate">{doc.title}</span>
                        <GeminiPill text={doc.docType} tone="neutral" />
                      </div>
                      <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA] truncate">
                        {doc.fileName} • {sizeKb} KB
                      </p>
                      {doc.notes && (
                        <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">{doc.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {dataUrl && (
                      <button
                        type="button"
                        title="Preview Document"
                        onClick={() => setPreviewDoc({ item: doc, dataUrl })}
                        className="p-1.5 rounded-full hover:bg-white dark:hover:bg-[#16191D] text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {dataUrl && (
                      <a
                        href={dataUrl}
                        download={doc.fileName}
                        title="Download Document"
                        className="p-1.5 rounded-full hover:bg-white dark:hover:bg-[#16191D] text-[#757B82] hover:text-[#C6F432]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      title="Delete Document"
                      onClick={() => deleteImportantDocument(doc.id)}
                      className="p-1.5 rounded-full hover:bg-[#FEECEC] text-[#757B82] hover:text-[#DC2626] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GeminiCard>

      {/* FOURTH SECTION: Saved Autofill Columns Snapshot */}
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title={`Saved Autofill Columns (${customColumns.length})`}
          subtitle="Column-titled identity fields linked to your Profile & 1-Click Website Autofill"
          trailing={
            <OrvionCapsuleButton
              label="Manage in Workspace Autofill"
              leadingIcon={<FolderOpen className="w-3.5 h-3.5" />}
              onClick={() => setCurrentHub(PrimaryHub.WORKSPACE)}
            />
          }
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {customColumns.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => void copyField(col.value, col.columnTitle)}
              className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 text-left hover:border-[#C6F432] border border-transparent transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#757B82] dark:text-[#98A0AA]">
                  {col.columnTitle}
                </span>
                <Copy className="w-3 h-3 text-[#757B82]" />
              </div>
              <p className="text-[12px] font-medium mt-0.5 truncate">{col.value}</p>
            </button>
          ))}
        </div>
      </GeminiCard>

      {/* Document Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-3xl h-[85vh] rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-4 flex flex-col gap-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-[16px] font-semibold truncate">{previewDoc.item.title}</h3>
                <p className="text-[11px] text-[#757B82] truncate">
                  {previewDoc.item.docType} • {previewDoc.item.fileName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.dataUrl}
                  download={previewDoc.item.fileName}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#C6F432] text-[#111315] text-[12px] font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 rounded-2xl overflow-hidden bg-[#0E1012] border border-[#2B313A] flex items-center justify-center">
              {previewDoc.item.mimeType.startsWith("image/") ? (
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.item.title}
                  className="max-w-full max-h-full object-contain"
                />
              ) : previewDoc.item.mimeType.includes("pdf") ||
                previewDoc.item.fileName.toLowerCase().endsWith(".pdf") ? (
                <iframe
                  title={previewDoc.item.title}
                  src={previewDoc.dataUrl}
                  className="w-full h-full border-0 bg-white"
                />
              ) : (
                <div className="p-6 text-center space-y-2 text-[#98A0AA]">
                  <FileText className="w-10 h-10 mx-auto text-[#C6F432]" />
                  <p className="text-[13px]">
                    Direct preview is optimized for PDF and image files. Click Download above to open {previewDoc.item.fileName}.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
