import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileDown,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import {
  buildLatexSource,
  createInitialLatexDraft,
  exportLatexResumePdf,
  LatexResumeDraft,
  LatexTemplateStyle,
  tailorLatexDraftWithAi,
} from "../../utils/latexResumeBuilder";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

export const LatexResumeBuilderModal: React.FC = () => {
  const {
    profile,
    proofSnippets,
    settings,
    latexBuilderTarget,
    closeLatexResumeBuilder,
    notifyStatus,
  } = useNexus();

  const [draft, setDraft] = useState<LatexResumeDraft>(() =>
    createInitialLatexDraft(
      profile,
      proofSnippets,
      latexBuilderTarget.targetRole,
      latexBuilderTarget.targetCompany
    )
  );
  const [jdInput, setJdInput] = useState(latexBuilderTarget.jobDescription || "");
  const [previewMode, setPreviewMode] = useState<"RENDERED" | "LATEX_CODE">("RENDERED");
  const [mobilePane, setMobilePane] = useState<"EDIT" | "PREVIEW">("EDIT");
  const [isTailoring, setIsTailoring] = useState(false);
  const [tailorProviderLabel, setTailorProviderLabel] = useState<string>("");
  const [copiedTex, setCopiedTex] = useState(false);

  useEffect(() => {
    if (!latexBuilderTarget.open) return;
    setDraft(
      createInitialLatexDraft(
        profile,
        proofSnippets,
        latexBuilderTarget.targetRole,
        latexBuilderTarget.targetCompany
      )
    );
    setJdInput(latexBuilderTarget.jobDescription || "");
    setTailorProviderLabel("");
  }, [
    latexBuilderTarget.jobDescription,
    latexBuilderTarget.open,
    latexBuilderTarget.targetCompany,
    latexBuilderTarget.targetRole,
    profile,
    proofSnippets,
  ]);

  const latexSource = useMemo(() => buildLatexSource(draft), [draft]);

  if (!latexBuilderTarget.open) return null;

  const handleAiTailor = async () => {
    setIsTailoring(true);
    try {
      const res = await tailorLatexDraftWithAi(
        draft,
        jdInput,
        profile,
        proofSnippets,
        settings
      );
      setDraft(res.draft);
      setTailorProviderLabel(res.providerLabel);
      notifyStatus(`Tailored LaTeX resume for ${draft.targetRole} (${res.providerLabel})`);
    } finally {
      setIsTailoring(false);
    }
  };

  const handleCopyTex = async () => {
    try {
      await navigator.clipboard.writeText(latexSource);
      setCopiedTex(true);
      setTimeout(() => setCopiedTex(false), 1800);
      notifyStatus("Copied full LaTeX (.tex) source to clipboard");
    } catch {
      notifyStatus("Clipboard access unavailable");
    }
  };

  const handleDownloadTex = () => {
    const blob = new Blob([latexSource], { type: "application/x-tex;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = `${draft.fullName}_${draft.targetRole}`
      .replace(/[^a-z0-9]+/gi, "_")
      .toLowerCase()
      .slice(0, 44);
    a.href = url;
    a.download = `${slug}_resume.tex`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notifyStatus(`Downloaded ${slug}_resume.tex`);
  };

  const handleExportPdf = () => {
    const fileName = exportLatexResumePdf(draft);
    notifyStatus(`Exported ATS LaTeX Resume PDF (${fileName})`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-1.5 sm:p-4">
      <div className="w-full max-w-6xl h-[95dvh] sm:h-[92vh] rounded-[18px] sm:rounded-[24px] bg-[#F6F7F7] dark:bg-[#111315] border border-[#E0E3E6] dark:border-[#2B313A] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 bg-white dark:bg-[#16191D] border-b border-[#E0E3E6] dark:border-[#2B313A] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h2 className="text-[15px] sm:text-[17px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                Tailored LaTeX Resume & Cover PDF Builder
              </h2>
              <GeminiPill text="ATS-Clean Typeset" tone="lime" />
              {tailorProviderLabel && <GeminiPill text={tailorProviderLabel} tone="dark" />}
            </div>
            <p className="hidden sm:block text-[11px] text-[#757B82] dark:text-[#98A0AA]">
              Built from your Candidate Profile & Proof Snippets • Real-time LaTeX Sheet Preview + `.tex` & Selectable PDF Export
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <OrvionCapsuleButton
              label={copiedTex ? "Copied" : "Copy .tex"}
              leadingIcon={copiedTex ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              onClick={() => void handleCopyTex()}
            />
            <OrvionCapsuleButton
              label=".tex"
              leadingIcon={<Download className="w-3.5 h-3.5" />}
              onClick={handleDownloadTex}
            />
            <OrvionCapsuleButton
              label="Export PDF"
              limeFill
              leadingIcon={<FileDown className="w-3.5 h-3.5" />}
              onClick={handleExportPdf}
            />
            <button
              type="button"
              onClick={closeLatexResumeBuilder}
              aria-label="Close LaTeX builder"
              className="w-9 h-9 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile View Switcher (Phone only) */}
        <div className="lg:hidden px-3 py-2 bg-[#ECEEEF] dark:bg-[#16191D] border-b border-[#E0E3E6] dark:border-[#2B313A] flex items-center gap-2">
          <GeminiFilterPill
            label="1. Edit Fields & AI Tailor"
            selected={mobilePane === "EDIT"}
            onClick={() => setMobilePane("EDIT")}
          />
          <GeminiFilterPill
            label="2. Live LaTeX Preview"
            selected={mobilePane === "PREVIEW"}
            onClick={() => setMobilePane("PREVIEW")}
          />
        </div>

        {/* Split Body: Left Controls / Right Live LaTeX Preview */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Left Form Column */}
          <div className={`${mobilePane === "EDIT" ? "block" : "hidden lg:block"} lg:col-span-5 overflow-y-auto p-3 sm:p-4 space-y-3 border-b lg:border-b-0 lg:border-r border-[#E0E3E6] dark:border-[#2B313A]`}>
            <GeminiCard className="space-y-2.5 !p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-[#757B82]">
                  1. Role Targeting & Template
                </span>
                <div className="flex gap-1">
                  {(
                    [
                      { id: "CLASSIC_ATS", label: "Classic LaTeX" },
                      { id: "MODERN_TECH", label: "Modern Navy" },
                    ] as Array<{ id: LatexTemplateStyle; label: string }>
                  ).map((tpl) => (
                    <GeminiFilterPill
                      key={tpl.id}
                      label={tpl.label}
                      selected={draft.templateStyle === tpl.id}
                      onClick={() => setDraft((d) => ({ ...d, templateStyle: tpl.id }))}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={draft.targetRole}
                  onChange={(e) => setDraft((d) => ({ ...d, targetRole: e.target.value }))}
                  placeholder="Target Role (e.g. Senior Android Engineer)"
                  className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
                />
                <input
                  type="text"
                  value={draft.targetCompany}
                  onChange={(e) => setDraft((d) => ({ ...d, targetCompany: e.target.value }))}
                  placeholder="Target Company (e.g. Stripe)"
                  className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
                />
              </div>

              <textarea
                rows={2}
                value={jdInput}
                onChange={(e) => setJdInput(e.target.value)}
                placeholder="Optional: Paste target Job Description keywords to prioritize matching skills & summary..."
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />

              <OrvionCapsuleButton
                label={isTailoring ? "Tailoring Resume..." : "AI Tailor Summary, Skills & Cover Note"}
                limeFill
                disabled={isTailoring}
                leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
                className="w-full justify-center"
                onClick={() => void handleAiTailor()}
              />
            </GeminiCard>

            <GeminiCard className="space-y-2.5 !p-3.5">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[#757B82]">
                2. Header & Executive Summary
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => setDraft((d) => ({ ...d, fullName: e.target.value }))}
                  placeholder="Full Name"
                  className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
                />
                <input
                  type="text"
                  value={draft.location}
                  onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value }))}
                  placeholder="Location"
                  className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
                />
              </div>
              <textarea
                rows={3}
                value={draft.summary}
                onChange={(e) => setDraft((d) => ({ ...d, summary: e.target.value }))}
                placeholder="Tailored LaTeX summary..."
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
              />
            </GeminiCard>

            <GeminiCard className="space-y-2.5 !p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-[#757B82]">
                  3. Experience & Verified Proofs
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      experiences: [
                        ...d.experiences,
                        {
                          id: `exp_${Date.now()}`,
                          roleTitle: "Software Engineer",
                          organization: "Company",
                          durationLocation: "2024 – Present",
                          bullets: ["Built scalable services and reliable client features."],
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#111315] dark:text-[#C6F432] cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Role
                </button>
              </div>

              {draft.experiences.map((exp, idx) => (
                <div
                  key={exp.id}
                  className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5 space-y-1.5"
                >
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                    <input
                      type="text"
                      value={exp.roleTitle}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          experiences: d.experiences.map((x, i) =>
                            i === idx ? { ...x, roleTitle: e.target.value } : x
                          ),
                        }))
                      }
                      className="flex-1 min-w-[140px] rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 py-1 text-[11px] font-semibold"
                    />
                    <input
                      type="text"
                      value={exp.organization}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          experiences: d.experiences.map((x, i) =>
                            i === idx ? { ...x, organization: e.target.value } : x
                          ),
                        }))
                      }
                      className="w-full sm:w-32 rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 py-1 text-[11px]"
                    />
                    {draft.experiences.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            experiences: d.experiences.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-[#757B82] hover:text-red-500 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={exp.bullets.join("\n")}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        experiences: d.experiences.map((x, i) =>
                          i === idx ? { ...x, bullets: e.target.value.split("\n") } : x
                        ),
                      }))
                    }
                    placeholder="One bullet per line..."
                    className="w-full rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 py-1 text-[11px]"
                  />
                </div>
              ))}

              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-[#757B82]">
                  Included Proof Snippets ({draft.projects.length})
                </p>
                {draft.projects.map((proj, pIdx) => (
                  <div
                    key={proj.id}
                    className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-2 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{proj.title}</p>
                      <p className="text-[#757B82] truncate">{proj.techOrMetric}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          projects: d.projects.filter((_, i) => i !== pIdx),
                        }))
                      }
                      className="text-[#757B82] hover:text-red-500 p-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </GeminiCard>

            <GeminiCard className="space-y-2 !p-3.5">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[#757B82]">
                4. Skills & Tailored Cover Note
              </span>
              {draft.skillsGroups.map((sg, idx) => (
                <div key={sg.id} className="space-y-1">
                  <span className="text-[10px] font-semibold text-[#757B82]">{sg.category}</span>
                  <input
                    type="text"
                    value={sg.items}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        skillsGroups: d.skillsGroups.map((x, i) =>
                          i === idx ? { ...x, items: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
                  />
                </div>
              ))}

              <label className="flex items-center gap-2 pt-1 text-[12px] font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.includeCoverNotePage}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, includeCoverNotePage: e.target.checked }))
                  }
                  className="accent-[#111315] dark:accent-[#C6F432]"
                />
                Include Tailored Cover Note as Page 2 in PDF & LaTeX
              </label>

              <textarea
                rows={4}
                value={draft.coverNote}
                onChange={(e) => setDraft((d) => ({ ...d, coverNote: e.target.value }))}
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
              />
            </GeminiCard>
          </div>

          {/* Right Live LaTeX Preview Column */}
          <div className={`${mobilePane === "PREVIEW" ? "flex" : "hidden lg:flex"} lg:col-span-7 flex-col min-h-0 bg-[#E4E7EA] dark:bg-[#0B0D0F]`}>
            <div className="px-3 sm:px-4 py-2 bg-[#ECEEEF] dark:bg-[#16191D] border-b border-[#E0E3E6] dark:border-[#2B313A] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <GeminiFilterPill
                  label="LaTeX Sheet Preview"
                  leadingIcon={<Eye className="w-3 h-3" />}
                  selected={previewMode === "RENDERED"}
                  onClick={() => setPreviewMode("RENDERED")}
                />
                <GeminiFilterPill
                  label=".tex Source"
                  leadingIcon={<Code2 className="w-3 h-3" />}
                  selected={previewMode === "LATEX_CODE"}
                  onClick={() => setPreviewMode("LATEX_CODE")}
                />
              </div>
              <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                US Letter (8.5 × 11 in) • {draft.includeCoverNotePage ? "2 Pages" : "1 Page"}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 sm:p-6 flex flex-col items-center gap-4 sm:gap-5">
              {previewMode === "LATEX_CODE" ? (
                <pre className="w-full max-w-[780px] rounded-2xl bg-[#111315] text-[#E6EDF3] border border-[#2B313A] p-3 sm:p-4 text-[11px] font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap">
                  {latexSource}
                </pre>
              ) : (
                <>
                  {/* Page 1: Authentic Serif LaTeX Sheet */}
                  <div
                    className="w-full max-w-[740px] bg-white text-[#111315] shadow-xl border border-[#D4D8DD] px-4 py-5 sm:px-11 sm:py-9 space-y-3.5"
                    style={{ fontFamily: 'Georgia, "Times New Roman", Times, serif' }}
                  >
                    {/* Header */}
                    <div className="text-center space-y-1">
                      <h1
                        className="text-[24px] font-bold tracking-wider uppercase"
                        style={{
                          color:
                            draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                        }}
                      >
                        {draft.fullName}
                      </h1>
                      {draft.targetRole && (
                        <p className="text-[12px] font-semibold text-[#3B424C]">
                          {draft.targetRole}
                          {draft.location ? `  |  ${draft.location}` : ""}
                        </p>
                      )}
                      <p className="text-[11px] text-[#2F353D]">
                        {[
                          draft.phone,
                          draft.email,
                          draft.githubHandle,
                          draft.linkedinUrl ? "LinkedIn" : "",
                          draft.portfolioUrl ? "Portfolio" : "",
                        ]
                          .filter(Boolean)
                          .join("   |   ")}
                      </p>
                    </div>

                    {/* Summary */}
                    {draft.summary.trim() && (
                      <section className="space-y-1">
                        <h2
                          className="text-[12px] font-bold uppercase tracking-widest border-b pb-0.5"
                          style={{
                            borderColor:
                              draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                            color:
                              draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                          }}
                        >
                          Summary
                        </h2>
                        <p className="text-[11.5px] leading-snug text-[#1F2328]">
                          {draft.summary}
                        </p>
                      </section>
                    )}

                    {/* Education */}
                    <section className="space-y-1">
                      <h2
                        className="text-[12px] font-bold uppercase tracking-widest border-b pb-0.5"
                        style={{
                          borderColor:
                            draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                          color:
                            draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                        }}
                      >
                        Education
                      </h2>
                      <div className="flex justify-between items-baseline text-[12px]">
                        <span className="font-bold">{draft.educationSchool}</span>
                        <span className="text-[11px] text-[#3B424C]">{draft.educationMeta}</span>
                      </div>
                      <p className="text-[11px] italic text-[#2F353D]">{draft.educationDegree}</p>
                    </section>

                    {/* Experience */}
                    {draft.experiences.length > 0 && (
                      <section className="space-y-2">
                        <h2
                          className="text-[12px] font-bold uppercase tracking-widest border-b pb-0.5"
                          style={{
                            borderColor:
                              draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                            color:
                              draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                          }}
                        >
                          Experience
                        </h2>
                        {draft.experiences.map((exp) => (
                          <div key={exp.id} className="space-y-0.5">
                            <div className="flex justify-between items-baseline text-[12px]">
                              <span className="font-bold">{exp.roleTitle}</span>
                              <span className="text-[11px] text-[#3B424C]">
                                {exp.durationLocation}
                              </span>
                            </div>
                            <p className="text-[11px] italic text-[#2F353D]">{exp.organization}</p>
                            <ul className="list-disc pl-5 text-[11.5px] leading-snug space-y-0.5">
                              {exp.bullets.filter(Boolean).map((b, bIdx) => (
                                <li key={bIdx}>{b}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </section>
                    )}

                    {/* Projects & Verified Proofs */}
                    {draft.projects.length > 0 && (
                      <section className="space-y-2">
                        <h2
                          className="text-[12px] font-bold uppercase tracking-widest border-b pb-0.5"
                          style={{
                            borderColor:
                              draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                            color:
                              draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                          }}
                        >
                          Projects & Verified Proofs
                        </h2>
                        {draft.projects.map((proj) => (
                          <div key={proj.id} className="space-y-0.5">
                            <div className="flex justify-between items-baseline text-[11.5px]">
                              <span>
                                <strong className="font-bold">{proj.title}</strong> |{" "}
                                <em className="italic">{proj.techOrMetric}</em>
                              </span>
                              {proj.url && (
                                <span className="text-[10.5px] underline text-[#1E3A5F]">Link</span>
                              )}
                            </div>
                            <ul className="list-disc pl-5 text-[11.2px] leading-snug space-y-0.5">
                              {proj.bullets.filter(Boolean).map((b, bIdx) => (
                                <li key={bIdx}>{b}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </section>
                    )}

                    {/* Technical Skills */}
                    <section className="space-y-1">
                      <h2
                        className="text-[12px] font-bold uppercase tracking-widest border-b pb-0.5"
                        style={{
                          borderColor:
                            draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                          color:
                            draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                        }}
                      >
                        Technical Skills
                      </h2>
                      <div className="space-y-0.5 text-[11.5px]">
                        {draft.skillsGroups.map((sg) => (
                          <p key={sg.id}>
                            <strong>{sg.category}:</strong> {sg.items}
                          </p>
                        ))}
                      </div>
                    </section>
                  </div>

                  {/* Page 2: Tailored Cover Letter Preview */}
                  {draft.includeCoverNotePage && draft.coverNote.trim() && (
                    <div
                      className="w-full max-w-[740px] bg-white text-[#111315] shadow-xl border border-[#D4D8DD] px-4 py-5 sm:px-11 sm:py-10 space-y-5"
                      style={{ fontFamily: 'Georgia, "Times New Roman", Times, serif' }}
                    >
                      <div
                        className="border-b pb-3 space-y-1"
                        style={{
                          borderColor:
                            draft.templateStyle === "MODERN_TECH" ? "#1E3A5F" : "#111315",
                        }}
                      >
                        <h3 className="text-[18px] font-bold">{draft.fullName}</h3>
                        <p className="text-[11px] text-[#3B424C]">
                          {[draft.email, draft.phone, draft.location].filter(Boolean).join("  |  ")}
                        </p>
                      </div>
                      <p className="text-[12px] font-bold">
                        Application: {draft.targetRole} — {draft.targetCompany}
                      </p>
                      <div className="text-[12px] leading-relaxed whitespace-pre-wrap text-[#1F2328]">
                        {draft.coverNote}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
