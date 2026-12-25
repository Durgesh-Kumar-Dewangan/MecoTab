import { jsPDF } from "jspdf";
import {
  AiSynthesisEngine,
  CandidateProfileEntity,
  CredentialsAndSettingsState,
  ProofSnippetEntity,
} from "../types/nexus";
import {
  hasCustomBackend,
  isChromeExtensionRuntime,
  resolveApiUrl,
} from "./chromeExtSync";
import { buildByokRequestHeaders, hasByokKeyForEngine, runDirectByokCompletion } from "./aiByokStore";

export type LatexTemplateStyle = "CLASSIC_ATS" | "MODERN_TECH";

export interface LatexExperienceItem {
  id: string;
  roleTitle: string;
  organization: string;
  durationLocation: string;
  bullets: string[];
}

export interface LatexProjectItem {
  id: string;
  title: string;
  techOrMetric: string;
  url: string;
  bullets: string[];
}

export interface LatexSkillGroup {
  id: string;
  category: string;
  items: string;
}

export interface LatexResumeDraft {
  targetRole: string;
  targetCompany: string;
  templateStyle: LatexTemplateStyle;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  githubHandle: string;
  linkedinUrl: string;
  portfolioUrl: string;
  summary: string;
  educationSchool: string;
  educationDegree: string;
  educationMeta: string;
  experiences: LatexExperienceItem[];
  projects: LatexProjectItem[];
  skillsGroups: LatexSkillGroup[];
  coverNote: string;
  includeCoverNotePage: boolean;
}

function escapeTex(text: string): string {
  return (text || "")
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/&/g, "\\&")
    .replace(/%/g, "\\%")
    .replace(/\$/g, "\\$")
    .replace(/#/g, "\\#")
    .replace(/_/g, "\\_")
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}");
}

function normalizeUrlHref(raw: string): string {
  const s = (raw || "").trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export function createInitialLatexDraft(
  profile: CandidateProfileEntity,
  proofSnippets: ProofSnippetEntity[],
  targetRole = "",
  targetCompany = ""
): LatexResumeDraft {
  const roleLabel = targetRole.trim() || profile.headline || "Software Engineer";
  const companyLabel = targetCompany.trim() || "Target Engineering Team";

  // Parse experienceSummary segments cleanly
  const expSegments = (profile.experienceSummary || "")
    .split("•")
    .map((s) => s.trim())
    .filter(Boolean);

  const experiences: LatexExperienceItem[] =
    expSegments.length > 0
      ? expSegments.map((seg, idx) => {
          const parenMatch = seg.match(/\(([^)]+)\)\s*$/);
          const duration = parenMatch ? parenMatch[1] : "Recent";
          const withoutParen = parenMatch ? seg.slice(0, parenMatch.index).trim() : seg;
          const atParts = withoutParen.split("@").map((p) => p.trim());
          const roleTitle = atParts[0] || roleLabel;
          const org = atParts[1] || "Engineering Team";
          return {
            id: `exp_${idx}`,
            roleTitle,
            organization: org,
            durationLocation: `${duration} | ${profile.location || "Remote"}`,
            bullets:
              idx === 0
                ? [
                    `Architected high-reliability client and distributed pipelines aligned with ${roleLabel} performance goals.`,
                    profile.summary || "Delivered resilient production systems with strong observability and test coverage.",
                  ]
                : [
                    "Shipped core product modules and automated CI/CD checks reducing regressions and latency.",
                  ],
          };
        })
      : [
          {
            id: "exp_0",
            roleTitle: roleLabel,
            organization: "Engineering Projects",
            durationLocation: profile.location || "Remote",
            bullets: [
              profile.summary || "Designed and delivered production software applications.",
            ],
          },
        ];

  const projects: LatexProjectItem[] = proofSnippets.slice(0, 4).map((sn, idx) => ({
    id: sn.id || `proj_${idx}`,
    title: sn.title,
    techOrMetric: `${sn.sourcePlatform}${sn.metricHighlight ? ` | ${sn.metricHighlight}` : ""}`,
    url: sn.url || "",
    bullets: [
      sn.summary || `Verified ${sn.sourcePlatform} milestone: ${sn.metricHighlight}.`,
    ],
  }));

  const rawSkills = (profile.skillsCsv || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const midpoint = Math.ceil(rawSkills.length / 2);

  const eduParts = (profile.educationSummary || "B.S. Computer Science")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const topProof = proofSnippets[0];
  const defaultCover = `Dear ${companyLabel} Hiring Team,\n\nI am excited to apply for the ${roleLabel} position. ${
    profile.summary || ""
  } ${
    topProof
      ? `My verified work includes ${topProof.title} (${topProof.metricHighlight}) on ${topProof.sourcePlatform}.`
      : ""
  }\n\nThank you for your time and consideration.\n\nSincerely,\n${profile.fullName}`;

  return {
    targetRole: roleLabel,
    targetCompany: companyLabel,
    templateStyle: "CLASSIC_ATS",
    fullName: profile.fullName || "Candidate Name",
    email: profile.email || "",
    phone: profile.phone || "",
    location: profile.location || "",
    githubHandle: profile.githubHandle || "",
    linkedinUrl: profile.linkedinUrl || "",
    portfolioUrl: profile.portfolioUrl || "",
    summary: profile.aiGeneratedSummary || profile.summary || "",
    educationSchool: eduParts[1] || eduParts[0] || "University",
    educationDegree: eduParts[0] || "B.S. Computer Science",
    educationMeta: profile.location || "",
    experiences,
    projects,
    skillsGroups: [
      {
        id: "sg_core",
        category: "Languages & Core Stack",
        items: rawSkills.slice(0, midpoint).join(", ") || "TypeScript, Kotlin, Python",
      },
      {
        id: "sg_sys",
        category: "Systems, Frameworks & Tooling",
        items: rawSkills.slice(midpoint).join(", ") || "React, Distributed Systems, gRPC, Docker",
      },
    ],
    coverNote: defaultCover,
    includeCoverNotePage: false,
  };
}

export function buildLatexSource(draft: LatexResumeDraft): string {
  const isModern = draft.templateStyle === "MODERN_TECH";
  const contactLinks: string[] = [];
  if (draft.phone) contactLinks.push(escapeTex(draft.phone));
  if (draft.email) {
    contactLinks.push(
      `\\href{mailto:${draft.email}}{\\underline{${escapeTex(draft.email)}}}`
    );
  }
  if (draft.linkedinUrl) {
    contactLinks.push(
      `\\href{${normalizeUrlHref(draft.linkedinUrl)}}{\\underline{LinkedIn}}`
    );
  }
  if (draft.githubHandle) {
    contactLinks.push(
      `\\href{${normalizeUrlHref(draft.githubHandle)}}{\\underline{${escapeTex(draft.githubHandle)}}}`
    );
  }
  if (draft.portfolioUrl) {
    contactLinks.push(
      `\\href{${normalizeUrlHref(draft.portfolioUrl)}}{\\underline{Portfolio}}`
    );
  }

  const lines: string[] = [
    `% Tailored ATS Resume for ${draft.targetRole} at ${draft.targetCompany}`,
    `\\documentclass[letterpaper,11pt]{article}`,
    `\\usepackage[empty]{fullpage}`,
    `\\usepackage{titlesec}`,
    `\\usepackage{enumitem}`,
    `\\usepackage[hidelinks]{hyperref}`,
    `\\usepackage{tabularx}`,
    isModern ? `\\usepackage{xcolor}\n\\definecolor{AccentInk}{HTML}{1E3A5F}` : ``,
    `\\addtolength{\\oddsidemargin}{-0.5in}`,
    `\\addtolength{\\evensidemargin}{-0.5in}`,
    `\\addtolength{\\textwidth}{1.0in}`,
    `\\addtolength{\\topmargin}{-0.55in}`,
    `\\addtolength{\\textheight}{1.1in}`,
    `\\urlstyle{same}`,
    `\\raggedbottom`,
    `\\raggedright`,
    `\\setlength{\\tabcolsep}{0in}`,
    ``,
    `\\titleformat{\\section}{\\vspace{-4pt}\\scshape\\raggedright\\large${
      isModern ? "\\color{AccentInk}" : ""
    }}{}{0em}{}[\\color{black}\\titlerule\\vspace{-5pt}]`,
    ``,
    `\\newcommand{\\resumeItem}[1]{\\item\\small{#1 \\vspace{-2pt}}}`,
    `\\newcommand{\\resumeSubheading}[4]{\\vspace{-2pt}\\item\\begin{tabular*}{0.97\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}\\textbf{#1} & #2 \\\\ \\textit{\\small#3} & \\textit{\\small #4} \\\\ \\end{tabular*}\\vspace{-6pt}}`,
    `\\newcommand{\\resumeProjectHeading}[2]{\\item\\begin{tabular*}{0.97\\textwidth}{l@{\\extracolsep{\\fill}}r}\\small#1 & #2 \\\\ \\end{tabular*}\\vspace{-6pt}}`,
    ``,
    `\\begin{document}`,
    ``,
    `\\begin{center}`,
    `  {\\Huge \\scshape ${escapeTex(draft.fullName)}} \\\\ \\vspace{2pt}`,
    draft.targetRole
      ? `  {\\small \\textbf{${escapeTex(draft.targetRole)}}} ${
          draft.location ? `$|$ \\small ${escapeTex(draft.location)}` : ""
        } \\\\ \\vspace{2pt}`
      : ``,
    `  \\small ${contactLinks.join(" $|$ ")}`,
    `\\end{center}`,
    ``,
  ].filter(Boolean);

  if (draft.summary.trim()) {
    lines.push(
      `\\section{Summary}`,
      `\\small{${escapeTex(draft.summary.trim())}}`,
      ``
    );
  }

  lines.push(
    `\\section{Education}`,
    `\\begin{itemize}[leftmargin=0.15in, label={}]`,
    `  \\resumeSubheading{${escapeTex(draft.educationSchool)}}{${escapeTex(
      draft.educationMeta
    )}}{${escapeTex(draft.educationDegree)}}{}`,
    `\\end{itemize}`,
    ``
  );

  if (draft.experiences.length > 0) {
    lines.push(`\\section{Experience}`, `\\begin{itemize}[leftmargin=0.15in, label={}]`);
    draft.experiences.forEach((exp) => {
      lines.push(
        `  \\resumeSubheading{${escapeTex(exp.roleTitle)}}{${escapeTex(
          exp.durationLocation
        )}}{${escapeTex(exp.organization)}}{}`
      );
      if (exp.bullets.length > 0) {
        lines.push(`  \\begin{itemize}`);
        exp.bullets.forEach((b) => {
          if (b.trim()) lines.push(`    \\resumeItem{${escapeTex(b.trim())}}`);
        });
        lines.push(`  \\end{itemize}`);
      }
    });
    lines.push(`\\end{itemize}`, ``);
  }

  if (draft.projects.length > 0) {
    lines.push(
      `\\section{Projects \\& Verified Proofs}`,
      `\\begin{itemize}[leftmargin=0.15in, label={}]`
    );
    draft.projects.forEach((proj) => {
      lines.push(
        `  \\resumeProjectHeading{\\textbf{${escapeTex(proj.title)}} $|$ \\emph{${escapeTex(
          proj.techOrMetric
        )}}}{${proj.url ? `\\href{${normalizeUrlHref(proj.url)}}{\\underline{Link}}` : ""}}`
      );
      if (proj.bullets.length > 0) {
        lines.push(`  \\begin{itemize}`);
        proj.bullets.forEach((b) => {
          if (b.trim()) lines.push(`    \\resumeItem{${escapeTex(b.trim())}}`);
        });
        lines.push(`  \\end{itemize}`);
      }
    });
    lines.push(`\\end{itemize}`, ``);
  }

  if (draft.skillsGroups.length > 0) {
    lines.push(
      `\\section{Technical Skills}`,
      `\\begin{itemize}[leftmargin=0.15in, label={}]`,
      `  \\small{\\item{`
    );
    draft.skillsGroups.forEach((sg, idx) => {
      const brk = idx < draft.skillsGroups.length - 1 ? " \\\\" : "";
      lines.push(
        `    \\textbf{${escapeTex(sg.category)}}{: ${escapeTex(sg.items)}}${brk}`
      );
    });
    lines.push(`  }}`, `\\end{itemize}`, ``);
  }

  if (draft.includeCoverNotePage && draft.coverNote.trim()) {
    lines.push(
      `\\newpage`,
      `\\section*{Tailored Cover Letter — ${escapeTex(draft.targetCompany)}}`,
      `\\vspace{4pt}`,
      ...draft.coverNote
        .split("\n")
        .map((p) => (p.trim() ? `${escapeTex(p.trim())}\\\\[6pt]` : "")),
      ``
    );
  }

  lines.push(`\\end{document}`);
  return lines.join("\n");
}

export async function tailorLatexDraftWithAi(
  draft: LatexResumeDraft,
  jobDescription: string,
  profile: CandidateProfileEntity,
  proofSnippets: ProofSnippetEntity[],
  settings: CredentialsAndSettingsState
): Promise<{ draft: LatexResumeDraft; providerLabel: string }> {
  const jdWords = (jobDescription || `${draft.targetRole} ${draft.targetCompany}`)
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .filter((w) => w.length >= 3);
  const profileSkills = (profile.skillsCsv || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  // Rank skills matching the JD first for ATS keyword alignment
  const prioritizedSkills = [
    ...profileSkills.filter((sk) =>
      jdWords.some((w) => sk.toLowerCase().includes(w) || w.includes(sk.toLowerCase()))
    ),
    ...profileSkills.filter(
      (sk) =>
        !jdWords.some((w) => sk.toLowerCase().includes(w) || w.includes(sk.toLowerCase()))
    ),
  ];

  const deterministicTailor = (): LatexResumeDraft => {
    const mid = Math.ceil(prioritizedSkills.length / 2);
    const matchedLabel = prioritizedSkills.slice(0, 5).join(", ");
    const topProof = proofSnippets[0];
    return {
      ...draft,
      summary: `${draft.targetRole} with deep expertise in ${matchedLabel}. ${profile.summary}`,
      skillsGroups: [
        {
          id: "sg_core",
          category: "Role-Matched Skills",
          items: prioritizedSkills.slice(0, mid).join(", "),
        },
        {
          id: "sg_sys",
          category: "Additional Stack",
          items: prioritizedSkills.slice(mid).join(", "),
        },
      ],
      coverNote: `Dear ${draft.targetCompany} Hiring Team,\n\nI am writing to express strong interest in the ${
        draft.targetRole
      } role. My experience across ${matchedLabel} aligns directly with your engineering requirements.${
        topProof
          ? ` Notably, I shipped ${topProof.title} (${topProof.metricHighlight}) on ${topProof.sourcePlatform}.`
          : ""
      }\n\nI look forward to contributing to ${draft.targetCompany}.\n\nBest regards,\n${
        draft.fullName
      }`,
    };
  };

  const extNeedsDirectByok = isChromeExtensionRuntime() && !hasCustomBackend();
  if (
    settings.aiEngine === AiSynthesisEngine.LOCAL_DETERMINISTIC ||
    (extNeedsDirectByok && !hasByokKeyForEngine(settings.aiEngine))
  ) {
    return { draft: deterministicTailor(), providerLabel: "Local ATS Keyword Ranker" };
  }

  try {
    const prompt = [
      `Tailor a concise ATS LaTeX resume summary, 2 top experience bullet points, and a 95-word cover letter for:`,
      `Target Role: ${draft.targetRole} at ${draft.targetCompany}`,
      `JD Notes: ${jobDescription.slice(0, 600)}`,
      `Candidate Skills: ${prioritizedSkills.join(", ")}`,
      `Candidate Bio: ${profile.summary}`,
      `Proofs: ${proofSnippets.map((p) => `${p.title} (${p.metricHighlight})`).join("; ")}`,
      `Return strictly valid JSON: {"summary":"...","bullets":["...","..."],"coverNote":"..."}`,
    ].join("\n");

    let rawText = "";
    let providerLabel = "AI";
    let modelUsed = settings.aiModel;

    if (extNeedsDirectByok) {
      const direct = await runDirectByokCompletion({
        engine: settings.aiEngine,
        model: settings.aiModel,
        baseUrl: settings.aiCustomBaseUrl,
        systemInstruction: "Return strictly valid JSON matching the requested schema. No markdown commentary.",
        userPrompt: prompt,
      });
      rawText = direct.text;
      providerLabel = direct.providerLabel;
      modelUsed = direct.model;
    } else {
      const res = await fetch(resolveApiUrl("/api/ai/synthesize"), {
        method: "POST",
        headers: buildByokRequestHeaders(settings.aiEngine, settings.aiCustomBaseUrl),
        body: JSON.stringify({
          prompt,
          engine: settings.aiEngine,
          model: settings.aiModel,
          baseUrl: settings.aiCustomBaseUrl,
        }),
      });
      const data = (await res.json()) as { text?: string; providerLabel?: string; model?: string };
      if (res.ok && data.text) {
        rawText = data.text;
        providerLabel = data.providerLabel || "AI";
        modelUsed = data.model || settings.aiModel;
      }
    }

    if (rawText) {
      const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as {
          summary?: string;
          bullets?: string[];
          coverNote?: string;
        };
        const base = deterministicTailor();
        const updatedExp = base.experiences.map((exp, idx) =>
          idx === 0 && Array.isArray(parsed.bullets) && parsed.bullets.length > 0
            ? { ...exp, bullets: parsed.bullets }
            : exp
        );
        return {
          draft: {
            ...base,
            summary: parsed.summary?.trim() || base.summary,
            experiences: updatedExp,
            coverNote: parsed.coverNote?.trim() || base.coverNote,
          },
          providerLabel: `${providerLabel} (${modelUsed})`,
        };
      }
    }
  } catch {
    // Graceful deterministic fallback below
  }

  return { draft: deterministicTailor(), providerLabel: "Local ATS Fallback" };
}

export function exportLatexResumePdf(draft: LatexResumeDraft): string {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  const isModern = draft.templateStyle === "MODERN_TECH";
  const accentRgb: readonly [number, number, number] = isModern ? [30, 58, 95] : [17, 19, 21];

  let y = 44;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 40) {
      doc.addPage();
      y = 44;
    }
  };

  // Centered LaTeX Name Header
  doc.setFont("times", "bold");
  doc.setFontSize(20);
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.text(draft.fullName.toUpperCase(), pageWidth / 2, y, { align: "center" });
  y += 16;

  if (draft.targetRole.trim()) {
    doc.setFont("times", "bold");
    doc.setFontSize(10);
    doc.setTextColor(65, 72, 80);
    doc.text(
      `${draft.targetRole}${draft.location ? `  |  ${draft.location}` : ""}`,
      pageWidth / 2,
      y,
      { align: "center" }
    );
    y += 13;
  }

  const contacts = [
    draft.phone,
    draft.email,
    draft.githubHandle,
    draft.linkedinUrl ? "LinkedIn" : "",
    draft.portfolioUrl ? "Portfolio" : "",
  ]
    .filter(Boolean)
    .join("   |   ");
  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(40, 44, 52);
  const contactLines = doc.splitTextToSize(contacts, contentWidth) as string[];
  contactLines.forEach((line) => {
    doc.text(line, pageWidth / 2, y, { align: "center" });
    y += 12;
  });
  y += 4;

  const drawTexSection = (title: string) => {
    ensureSpace(28);
    doc.setFont("times", "bold");
    doc.setFontSize(11);
    doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.text(title.toUpperCase(), margin, y);
    y += 4;
    doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.setLineWidth(0.7);
    doc.line(margin, y, pageWidth - margin, y);
    y += 13;
  };

  if (draft.summary.trim()) {
    drawTexSection("Summary");
    doc.setFont("times", "normal");
    doc.setFontSize(10);
    doc.setTextColor(25, 28, 32);
    const lines = doc.splitTextToSize(draft.summary.trim(), contentWidth) as string[];
    lines.forEach((line) => {
      ensureSpace(14);
      doc.text(line, margin, y);
      y += 13;
    });
    y += 4;
  }

  drawTexSection("Education");
  doc.setFont("times", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(17, 19, 21);
  doc.text(draft.educationSchool, margin, y);
  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.text(draft.educationMeta, pageWidth - margin, y, { align: "right" });
  y += 13;
  doc.setFont("times", "italic");
  doc.text(draft.educationDegree, margin, y);
  y += 16;

  if (draft.experiences.length > 0) {
    drawTexSection("Experience");
    draft.experiences.forEach((exp) => {
      ensureSpace(34);
      doc.setFont("times", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(17, 19, 21);
      doc.text(`${exp.roleTitle}`, margin, y);
      doc.setFont("times", "normal");
      doc.setFontSize(9.5);
      doc.text(exp.durationLocation, pageWidth - margin, y, { align: "right" });
      y += 12;
      doc.setFont("times", "italic");
      doc.text(exp.organization, margin, y);
      y += 13;

      doc.setFont("times", "normal");
      doc.setFontSize(9.8);
      exp.bullets.forEach((b) => {
        if (!b.trim()) return;
        const wrapped = doc.splitTextToSize(b.trim(), contentWidth - 16) as string[];
        wrapped.forEach((wLine, idx) => {
          ensureSpace(13);
          if (idx === 0) doc.text("•", margin + 5, y);
          doc.text(wLine, margin + 15, y);
          y += 12.5;
        });
      });
      y += 4;
    });
  }

  if (draft.projects.length > 0) {
    drawTexSection("Projects & Verified Proofs");
    draft.projects.forEach((proj) => {
      ensureSpace(28);
      doc.setFont("times", "bold");
      doc.setFontSize(10);
      doc.setTextColor(17, 19, 21);
      const heading = `${proj.title}  |  ${proj.techOrMetric}`;
      doc.text(heading.slice(0, 88), margin, y);
      y += 12;
      doc.setFont("times", "normal");
      doc.setFontSize(9.8);
      proj.bullets.forEach((b) => {
        if (!b.trim()) return;
        const wrapped = doc.splitTextToSize(b.trim(), contentWidth - 16) as string[];
        wrapped.forEach((wLine, idx) => {
          ensureSpace(13);
          if (idx === 0) doc.text("•", margin + 5, y);
          doc.text(wLine, margin + 15, y);
          y += 12.5;
        });
      });
      y += 4;
    });
  }

  if (draft.skillsGroups.length > 0) {
    drawTexSection("Technical Skills");
    draft.skillsGroups.forEach((sg) => {
      ensureSpace(16);
      doc.setFont("times", "bold");
      doc.setFontSize(9.8);
      const prefix = `${sg.category}: `;
      const prefixW = doc.getTextWidth(prefix);
      doc.text(prefix, margin, y);
      doc.setFont("times", "normal");
      const wrapped = doc.splitTextToSize(sg.items, contentWidth - prefixW) as string[];
      wrapped.forEach((wLine, idx) => {
        if (idx === 0) {
          doc.text(wLine, margin + prefixW, y);
        } else {
          y += 12;
          doc.text(wLine, margin + 12, y);
        }
      });
      y += 14;
    });
  }

  if (draft.includeCoverNotePage && draft.coverNote.trim()) {
    doc.addPage();
    y = 54;
    doc.setFont("times", "bold");
    doc.setFontSize(15);
    doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.text(draft.fullName, margin, y);
    y += 14;
    doc.setFont("times", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(65, 72, 80);
    doc.text(`${draft.email}  |  ${draft.phone}  |  ${draft.location}`, margin, y);
    y += 12;
    doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.line(margin, y, pageWidth - margin, y);
    y += 28;

    doc.setFont("times", "bold");
    doc.setFontSize(11);
    doc.setTextColor(17, 19, 21);
    doc.text(`Application: ${draft.targetRole} — ${draft.targetCompany}`, margin, y);
    y += 24;

    doc.setFont("times", "normal");
    doc.setFontSize(10.5);
    const paras = draft.coverNote.split("\n");
    paras.forEach((para) => {
      if (!para.trim()) {
        y += 8;
        return;
      }
      const wrapped = doc.splitTextToSize(para.trim(), contentWidth) as string[];
      wrapped.forEach((line) => {
        ensureSpace(15);
        doc.text(line, margin, y);
        y += 14.5;
      });
    });
  }

  const slug = `${draft.fullName}_${draft.targetRole}`
    .replace(/[^a-z0-9]+/gi, "_")
    .toLowerCase()
    .slice(0, 48);
  const fileName = `${slug}_latex_resume.pdf`;
  doc.save(fileName);
  return fileName;
}
