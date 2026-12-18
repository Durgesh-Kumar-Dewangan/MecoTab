import * as pdfjsLib from "pdfjs-dist";
import { jsPDF } from "jspdf";
import {
  AnswerVaultEntity,
  CandidateProfileEntity,
  CustomAutofillColumn,
  ProofSnippetEntity,
} from "../types/nexus";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export interface PortableVaultPayload {
  version: number;
  exportedAt: string;
  profile: CandidateProfileEntity;
  answerVault: AnswerVaultEntity[];
  proofSnippets: ProofSnippetEntity[];
}

const MARKER_START = "[NEXUSDESK_VAULT_V1]";
const MARKER_END = "[/NEXUSDESK_VAULT_V1]";

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function decodeUtf8Base64(b64: string): string {
  const cleaned = b64.replace(/\s+/g, "");
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function exportCandidateVaultToJson(
  profile: CandidateProfileEntity,
  answerVault: AnswerVaultEntity[],
  proofSnippets: ProofSnippetEntity[]
): string {
  const payload: PortableVaultPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    answerVault,
    proofSnippets,
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const safeName = `${(profile.fullName || "candidate").replace(/[^a-z0-9]+/gi, "_").toLowerCase()}_autofill_vault.json`;
  const a = document.createElement("a");
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return safeName;
}

import { drawStructuredPdfHeader } from "./pdfHeaderTemplate";

export function exportCandidateVaultToPdf(
  profile: CandidateProfileEntity,
  answerVault: AnswerVaultEntity[],
  proofSnippets: ProofSnippetEntity[]
): string {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  let pageNum = 1;
  let y = drawStructuredPdfHeader({
    doc,
    darkTheme: false,
    docTitle: profile.fullName || "Candidate Autofill Profile",
    docCategory: "Resume & Autofill Vault",
    subtitle: profile.headline || "Portable Candidate Dossier",
    pageNumber: pageNum,
  });

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      pageNum += 1;
      y = drawStructuredPdfHeader({
        doc,
        darkTheme: false,
        docTitle: profile.fullName || "Candidate Autofill Profile",
        docCategory: "Resume & Autofill Vault",
        subtitle: profile.headline || "Portable Candidate Dossier",
        pageNumber: pageNum,
      });
    }
  };

  // Optional embedded profile photo or primary saved vault image
  const primaryPhotoUrl = profile.profilePhotoDataUrl || profile.savedImages?.[0]?.dataUrl;
  let headerTextWidth = pageWidth - margin * 2;
  if (primaryPhotoUrl) {
    try {
      const imgType = primaryPhotoUrl.includes("image/png") ? "PNG" : "JPEG";
      doc.addImage(primaryPhotoUrl, imgType, pageWidth - margin - 64, y, 64, 64);
      headerTextWidth -= 78;
    } catch {
      // Skip unsupported image formats cleanly
    }
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(17, 19, 21);
  doc.text(profile.fullName || "Candidate Autofill Profile", margin, y + 16);
  y += 32;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(85, 92, 100);
  const headlineLines = doc.splitTextToSize(profile.headline || "", headerTextWidth);
  doc.text(headlineLines, margin, y);
  y += headlineLines.length * 14 + 4;

  const contactLine = [profile.email, profile.phone, profile.location].filter(Boolean).join("  •  ");
  const contactLines = doc.splitTextToSize(contactLine, headerTextWidth);
  doc.text(contactLines, margin, y);
  y += contactLines.length * 14 + 4;

  const linksLine = [profile.githubHandle, profile.linkedinUrl, profile.portfolioUrl]
    .filter(Boolean)
    .join("  •  ");
  if (linksLine) {
    const linkLines = doc.splitTextToSize(linksLine, pageWidth - margin * 2);
    doc.text(linkLines, margin, y);
    y += linkLines.length * 14 + 8;
  }

  const addSectionTitle = (title: string) => {
    ensureSpace(34);
    y += 8;
    doc.setDrawColor(220, 224, 228);
    doc.line(margin, y, pageWidth - margin, y);
    y += 16;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(17, 19, 21);
    doc.text(title, margin, y);
    y += 16;
  };

  // Column-Titled Autofill Entries
  const columns = profile.customColumns ?? [];
  if (columns.length > 0) {
    addSectionTitle("Saved Column-Titled Autofill Fields");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    columns.forEach((col) => {
      const line = `${col.columnTitle}: ${col.value} [${col.category}]`;
      const wrapped = doc.splitTextToSize(line, pageWidth - margin * 2);
      ensureSpace(wrapped.length * 13 + 6);
      doc.setTextColor(17, 19, 21);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 13 + 4;
    });
  }

  // Executive AI Summary + Skills & Experience
  addSectionTitle("Executive Summary, Bio & Experience");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(40, 44, 48);
  const summaryText = profile.aiGeneratedSummary || profile.summary;
  [
    summaryText
      ? `Profile Summary${profile.aiSummaryProvider ? ` (${profile.aiSummaryProvider})` : ""}: ${summaryText}`
      : "",
    profile.summary && profile.aiGeneratedSummary && profile.summary !== profile.aiGeneratedSummary
      ? `Bio: ${profile.summary}`
      : "",
    profile.skillsCsv ? `Skills: ${profile.skillsCsv}` : "",
    profile.experienceSummary ? `Experience: ${profile.experienceSummary}` : "",
    profile.educationSummary ? `Education: ${profile.educationSummary}` : "",
    profile.resumeText ? `Resume Keywords & Notes: ${profile.resumeText}` : "",
  ]
    .filter(Boolean)
    .forEach((block) => {
      const wrapped = doc.splitTextToSize(block, pageWidth - margin * 2);
      ensureSpace(wrapped.length * 13 + 6);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 13 + 5;
    });

  // Important Documents Index
  const docs = profile.importantDocs ?? [];
  if (docs.length > 0) {
    addSectionTitle("Important Documents Attached Locally");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    docs.forEach((item) => {
      const kb = Math.max(1, Math.round(item.sizeBytes / 1024));
      const text = `• [${item.docType}] ${item.title} (${item.fileName}, ${kb} KB)${item.notes ? ` — ${item.notes}` : ""}`;
      const wrapped = doc.splitTextToSize(text, pageWidth - margin * 2);
      ensureSpace(wrapped.length * 13 + 6);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 13 + 4;
    });
  }

  // Answer Vault
  if (answerVault.length > 0) {
    addSectionTitle("Answer Vault Q&A");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    answerVault.forEach((ans) => {
      const text = `Q (${ans.category}): ${ans.questionPattern}\nA: ${ans.approvedAnswer}`;
      const wrapped = doc.splitTextToSize(text, pageWidth - margin * 2);
      ensureSpace(wrapped.length * 13 + 8);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 13 + 6;
    });
  }

  // Proof Snippets
  if (proofSnippets.length > 0) {
    addSectionTitle("Verified Proof Snippets");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    proofSnippets.forEach((p) => {
      const text = `• [${p.sourcePlatform}] ${p.title} — ${p.metricHighlight}`;
      const wrapped = doc.splitTextToSize(text, pageWidth - margin * 2);
      ensureSpace(wrapped.length * 13 + 6);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 13 + 4;
    });
  }

  // Embed lossless portable payload (without huge image dataUrls to keep PDF compact)
  const compactProfile: CandidateProfileEntity = {
    ...profile,
    profilePhotoDataUrl: undefined,
    savedImages: [],
  };
  const compactPayload: PortableVaultPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: compactProfile,
    answerVault,
    proofSnippets,
  };
  const encodedBlock = `${MARKER_START}${encodeUtf8Base64(JSON.stringify(compactPayload))}${MARKER_END}`;
  doc.addPage();
  doc.setFont("courier", "normal");
  doc.setFontSize(7);
  doc.setTextColor(135, 140, 148);
  doc.text("NexusDesk Portable Autofill Payload (Auto-parsed when re-imported):", margin, 48);
  const blockLines = doc.splitTextToSize(encodedBlock, pageWidth - margin * 2);
  let by = 64;
  blockLines.forEach((line: string) => {
    if (by > pageHeight - 36) {
      doc.addPage();
      by = 40;
    }
    doc.text(line, margin, by);
    by += 9;
  });

  const safeName = `${(profile.fullName || "candidate").replace(/[^a-z0-9]+/gi, "_").toLowerCase()}_resume_vault.pdf`;
  doc.save(safeName);
  return safeName;
}

export interface ImportedVaultResult {
  profilePatch: Partial<CandidateProfileEntity>;
  customColumnsToMerge: CustomAutofillColumn[];
  answerVault?: AnswerVaultEntity[];
  proofSnippets?: ProofSnippetEntity[];
  detectedGmail?: string;
  sourceKind: "json" | "nexus-pdf" | "resume-pdf";
}

export async function importVaultFromPdfOrJson(file: File): Promise<ImportedVaultResult> {
  const isJson = file.name.toLowerCase().endsWith(".json") || file.type.includes("json");
  if (isJson) {
    const raw = await file.text();
    const parsed = JSON.parse(raw) as Partial<PortableVaultPayload>;
    if (!parsed.profile) {
      throw new Error("Invalid NexusDesk JSON backup file.");
    }
    return {
      profilePatch: parsed.profile,
      customColumnsToMerge: parsed.profile.customColumns ?? [],
      answerVault: parsed.answerVault,
      proofSnippets: parsed.proofSnippets,
      detectedGmail: parsed.profile.email,
      sourceKind: "json",
    };
  }

  // Parse PDF via pdfjs-dist
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pagesText: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .filter(Boolean);
    pagesText.push(strings.join(" "));
  }
  const fullText = pagesText.join("\n").trim();

  // Check for lossless NexusDesk embedded block
  const startIdx = fullText.indexOf(MARKER_START);
  const endIdx = fullText.indexOf(MARKER_END);
  if (startIdx !== -1 && endIdx > startIdx) {
    const rawB64 = fullText.slice(startIdx + MARKER_START.length, endIdx);
    const decodedJson = decodeUtf8Base64(rawB64);
    const parsed = JSON.parse(decodedJson) as PortableVaultPayload;
    return {
      profilePatch: parsed.profile,
      customColumnsToMerge: parsed.profile.customColumns ?? [],
      answerVault: parsed.answerVault,
      proofSnippets: parsed.proofSnippets,
      detectedGmail: parsed.profile.email,
      sourceKind: "nexus-pdf",
    };
  }

  // Generic Resume / Info PDF parsing into Candidate Profile & Column Fields
  const emails = Array.from(
    new Set(fullText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) ?? [])
  );
  const gmailId = emails.find((e) => e.toLowerCase().endsWith("@gmail.com")) || emails[0] || "";
  const phoneMatch = fullText.match(/(\+?\d[\d\s\-().]{8,}\d)/);
  const githubMatch = fullText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+/i);
  const linkedinMatch = fullText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);

  const columns: CustomAutofillColumn[] = [];
  if (gmailId) {
    columns.push({
      id: `col_imp_gmail_${Date.now().toString(36)}`,
      columnTitle: "Imported Gmail ID",
      value: gmailId,
      category: "Gmail / Contact",
      selectedForFill: true,
    });
  }
  emails.slice(1, 3).forEach((alt, idx) => {
    columns.push({
      id: `col_imp_alt_${idx}_${Date.now().toString(36)}`,
      columnTitle: `Alternate Email ${idx + 1}`,
      value: alt,
      category: "Gmail / Contact",
      selectedForFill: true,
    });
  });

  // Extract simple "Title: Value" patterns from text segments
  const kvRegex = /\b([A-Z][A-Za-z0-9 /&]{2,26}):\s+([^•\n|]{2,80})/g;
  let kvMatch: RegExpExecArray | null;
  let kvCount = 0;
  while ((kvMatch = kvRegex.exec(fullText)) !== null && kvCount < 8) {
    const title = kvMatch[1].trim();
    const val = kvMatch[2].trim();
    if (!["http", "https", "summary", "experience"].includes(title.toLowerCase())) {
      columns.push({
        id: `col_imp_kv_${kvCount}_${Date.now().toString(36)}`,
        columnTitle: title,
        value: val,
        category: "Imported PDF",
        selectedForFill: true,
      });
      kvCount++;
    }
  }

  return {
    profilePatch: {
      ...(gmailId ? { email: gmailId } : {}),
      ...(phoneMatch ? { phone: phoneMatch[1].trim() } : {}),
      ...(githubMatch ? { githubHandle: githubMatch[0] } : {}),
      ...(linkedinMatch
        ? {
            linkedinUrl: linkedinMatch[0].startsWith("http")
              ? linkedinMatch[0]
              : `https://${linkedinMatch[0]}`,
          }
        : {}),
      resumeText: fullText.slice(0, 6000),
    },
    customColumnsToMerge: columns,
    detectedGmail: gmailId,
    sourceKind: "resume-pdf",
  };
}
