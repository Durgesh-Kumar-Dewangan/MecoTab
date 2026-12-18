import { jsPDF } from "jspdf";
import {
  ApplicationStage,
  DevFolderTab,
  GmailThreadEntity,
  JobListingEntity,
  LanguageBookEntry,
  PdfDocumentEntity,
  PlatformCategory,
  PlatformEntity,
  SocialDraftEntity,
  BrowserTab,
} from "../types/nexus";

export type AnalysisReportKind = "activity" | "applications" | "usage" | "productivity";

export interface WorkspaceAnalyticsSnapshot {
  totalPlatforms: number;
  codingPlatforms: number;
  socialPlatforms: number;
  jobPlatforms: number;
  totalJobs: number;
  stageCounts: Record<ApplicationStage, number>;
  avgMatchScore: number;
  ghostJobsAvoided: number;
  savedJdsCount: number;
  totalPdfs: number;
  totalPdfPagesReadEstimate: number;
  totalDevFolders: number;
  totalDevFiles: number;
  totalFolderRuns: number;
  totalBooks: number;
  totalSocialDrafts: number;
  publishedSocialCount: number;
  openBrowserTabs: number;
  unreadSignals: number;
  productivityScore: number;
  focusHoursBreakdown: Array<{ label: string; hours: number; percent: number }>;
  weeklyPulse: Array<{ day: string; actions: number; focusMins: number }>;
}

export function computeWorkspaceAnalytics(params: {
  platforms: PlatformEntity[];
  jobs: JobListingEntity[];
  pdfDocuments: PdfDocumentEntity[];
  devFolders: DevFolderTab[];
  languageBooks: LanguageBookEntry[];
  socialDrafts: SocialDraftEntity[];
  browserTabs: BrowserTab[];
  gmailThreads: GmailThreadEntity[];
}): WorkspaceAnalyticsSnapshot {
  const {
    platforms,
    jobs,
    pdfDocuments,
    devFolders,
    languageBooks,
    socialDrafts,
    browserTabs,
    gmailThreads,
  } = params;

  const stageCounts: Record<ApplicationStage, number> = {
    [ApplicationStage.DISCOVERED]: 0,
    [ApplicationStage.SAVED]: 0,
    [ApplicationStage.DRAFTING]: 0,
    [ApplicationStage.APPLIED]: 0,
    [ApplicationStage.INTERVIEW]: 0,
    [ApplicationStage.OFFER]: 0,
    [ApplicationStage.REJECTED]: 0,
  };

  for (const job of jobs) {
    stageCounts[job.stage] = (stageCounts[job.stage] || 0) + 1;
  }

  const avgMatchScore =
    jobs.length > 0
      ? Math.round(jobs.reduce((acc, j) => acc + (j.matchScore || 0), 0) / jobs.length)
      : 0;
  const ghostJobsAvoided = jobs.filter((j) => j.isGhostFlagged).length;
  const savedJdsCount = jobs.filter((j) => j.isSaved).length;

  const totalDevFiles = devFolders.reduce((acc, f) => acc + f.files.length, 0);
  const totalFolderRuns = devFolders.filter((f) => Boolean(f.lastRunAt)).length;
  const totalPdfPagesReadEstimate = pdfDocuments.reduce(
    (acc, d) => acc + Math.max(1, d.currentPage + 1),
    0
  );

  const codingWeight = devFolders.length * 2.5 + totalDevFiles * 0.6 + platforms.filter((p) => p.category === PlatformCategory.CODING).length * 1.4;
  const applyWeight = (stageCounts.APPLIED + stageCounts.INTERVIEW + stageCounts.DRAFTING) * 2.2 + savedJdsCount * 1.2;
  const studyWeight = pdfDocuments.length * 1.8 + totalPdfPagesReadEstimate * 0.4 + languageBooks.length * 0.9;
  const socialWeight = socialDrafts.length * 1.5 + platforms.filter((p) => p.category === PlatformCategory.SOCIAL).length * 0.9;
  const rawTotal = Math.max(1, codingWeight + applyWeight + studyWeight + socialWeight);

  const focusHoursBreakdown = [
    {
      label: "Coding & Dev Folders",
      hours: Number(codingWeight.toFixed(1)),
      percent: Math.round((codingWeight / rawTotal) * 100),
    },
    {
      label: "Job Applications & Autofill",
      hours: Number(applyWeight.toFixed(1)),
      percent: Math.round((applyWeight / rawTotal) * 100),
    },
    {
      label: "Study PDF & Docs",
      hours: Number(studyWeight.toFixed(1)),
      percent: Math.round((studyWeight / rawTotal) * 100),
    },
    {
      label: "Social & Broadcasts",
      hours: Number(socialWeight.toFixed(1)),
      percent: Math.round((socialWeight / rawTotal) * 100),
    },
  ];

  const activityBase =
    platforms.length + jobs.length + totalDevFiles + pdfDocuments.length + languageBooks.length;

  const weeklyPulse = [
    { day: "Mon", actions: Math.max(6, Math.round(activityBase * 0.32)), focusMins: 145 },
    { day: "Tue", actions: Math.max(8, Math.round(activityBase * 0.42)), focusMins: 190 },
    { day: "Wed", actions: Math.max(5, Math.round(activityBase * 0.28)), focusMins: 120 },
    { day: "Thu", actions: Math.max(11, Math.round(activityBase * 0.55)), focusMins: 230 },
    { day: "Fri", actions: Math.max(9, Math.round(activityBase * 0.48)), focusMins: 205 },
    { day: "Sat", actions: Math.max(7, Math.round(activityBase * 0.38)), focusMins: 165 },
    { day: "Sun", actions: Math.max(10, Math.round(activityBase * 0.52)), focusMins: 215 },
  ];

  const productivityScore = Math.min(
    99,
    Math.max(
      54,
      Math.round(
        50 +
          avgMatchScore * 0.25 +
          Math.min(18, totalDevFiles * 2) +
          Math.min(15, pdfDocuments.length * 3) +
          Math.min(10, stageCounts.INTERVIEW * 4)
      )
    )
  );

  return {
    totalPlatforms: platforms.length,
    codingPlatforms: platforms.filter((p) => p.category === PlatformCategory.CODING).length,
    socialPlatforms: platforms.filter((p) => p.category === PlatformCategory.SOCIAL).length,
    jobPlatforms: platforms.filter((p) => p.category === PlatformCategory.JOB).length,
    totalJobs: jobs.length,
    stageCounts,
    avgMatchScore,
    ghostJobsAvoided,
    savedJdsCount,
    totalPdfs: pdfDocuments.length,
    totalPdfPagesReadEstimate,
    totalDevFolders: devFolders.length,
    totalDevFiles,
    totalFolderRuns,
    totalBooks: languageBooks.length,
    totalSocialDrafts: socialDrafts.length,
    publishedSocialCount: socialDrafts.filter((d) => d.status === "PUBLISHED").length,
    openBrowserTabs: browserTabs.length,
    unreadSignals: gmailThreads.filter((t) => t.isUnread).length,
    productivityScore,
    focusHoursBreakdown,
    weeklyPulse,
  };
}

import { drawStructuredPdfHeader } from "./pdfHeaderTemplate";

export function exportAnalyticsReportPdf(options: {
  kind: AnalysisReportKind;
  snapshot: WorkspaceAnalyticsSnapshot;
  darkTheme: boolean;
  candidateName: string;
}): string {
  const { kind, snapshot, darkTheme, candidateName } = options;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const margin = 40;

  const textPrimary: [number, number, number] = darkTheme ? [243, 245, 247] : [17, 19, 21];
  const textMuted: [number, number, number] = darkTheme ? [152, 160, 170] : [117, 123, 130];
  const cardBg: [number, number, number] = darkTheme ? [22, 25, 29] : [255, 255, 255];
  const cardBorder: [number, number, number] = darkTheme ? [43, 49, 58] : [224, 227, 230];
  const trackBg: [number, number, number] = darkTheme ? [30, 35, 42] : [230, 234, 238];

  const titles: Record<AnalysisReportKind, { title: string; subtitle: string }> = {
    activity: {
      title: "Platform Activity Overview",
      subtitle: `Cross-workspace actions, syncs & signal cadence • ${candidateName}`,
    },
    applications: {
      title: "Applications & Pipeline Funnel",
      subtitle: `Job match distribution, saved JDs & ghost-job filtering • ${candidateName}`,
    },
    usage: {
      title: "Platform & Asset Usage Audit",
      subtitle: `Coding sites, Study PDFs, Developer folders & Social • ${candidateName}`,
    },
    productivity: {
      title: "Productivity & Focus Spend",
      subtitle: `Effort allocation across Coding, Applying, Study & Social • ${candidateName}`,
    },
  };

  let y = drawStructuredPdfHeader({
    doc,
    darkTheme,
    docTitle: titles[kind].title,
    docCategory: `${kind} analysis`,
    subtitle: titles[kind].subtitle,
    pageNumber: 1,
  });

  const drawKpiRow = (items: Array<{ label: string; value: string }>) => {
    const gap = 10;
    const cardW = (w - margin * 2 - gap * (items.length - 1)) / items.length;
    items.forEach((item, idx) => {
      const x = margin + idx * (cardW + gap);
      doc.setFillColor(...cardBg);
      doc.setDrawColor(...cardBorder);
      doc.roundedRect(x, y, cardW, 64, 12, 12, "FD");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...textMuted);
      doc.text(item.label.toUpperCase(), x + 12, y + 20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(...textPrimary);
      doc.text(item.value, x + 12, y + 46);
    });
    y += 82;
  };

  const drawBarChart = (sectionTitle: string, bars: Array<{ label: string; value: number; max: number; suffix?: string }>) => {
    doc.setFillColor(...cardBg);
    doc.setDrawColor(...cardBorder);
    const boxHeight = 46 + bars.length * 32;
    doc.roundedRect(margin, y, w - margin * 2, boxHeight, 14, 14, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...textPrimary);
    doc.text(sectionTitle, margin + 16, y + 24);

    let barY = y + 46;
    const barMaxW = w - margin * 2 - 210;
    bars.forEach((b) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...textPrimary);
      doc.text(b.label, margin + 16, barY + 10);

      const trackX = margin + 165;
      doc.setFillColor(...trackBg);
      doc.roundedRect(trackX, barY, barMaxW, 12, 6, 6, "F");

      const ratio = Math.max(0.05, Math.min(1, b.max > 0 ? b.value / b.max : 0));
      doc.setFillColor(198, 244, 50);
      doc.roundedRect(trackX, barY, Math.max(10, barMaxW * ratio), 12, 6, 6, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...textMuted);
      doc.text(`${b.value}${b.suffix || ""}`, trackX + barMaxW + 10, barY + 10);
      barY += 30;
    });
    y += boxHeight + 18;
  };

  if (kind === "activity") {
    drawKpiRow([
      { label: "Active Platforms", value: String(snapshot.totalPlatforms) },
      { label: "Open Browser Tabs", value: String(snapshot.openBrowserTabs) },
      { label: "Folder Runs", value: String(snapshot.totalFolderRuns) },
      { label: "Unread Signals", value: String(snapshot.unreadSignals) },
    ]);
    const maxAct = Math.max(...snapshot.weeklyPulse.map((d) => d.actions), 1);
    drawBarChart(
      "7-Day Workspace Activity Cadence",
      snapshot.weeklyPulse.map((d) => ({ label: d.day, value: d.actions, max: maxAct, suffix: " ops" }))
    );
  } else if (kind === "applications") {
    drawKpiRow([
      { label: "Tracked Jobs", value: String(snapshot.totalJobs) },
      { label: "Avg Match Score", value: `${snapshot.avgMatchScore}%` },
      { label: "Saved JDs", value: String(snapshot.savedJdsCount) },
      { label: "Ghost Avoided", value: String(snapshot.ghostJobsAvoided) },
    ]);
    const maxStage = Math.max(...Object.values(snapshot.stageCounts), 1);
    drawBarChart("Application Pipeline Funnel", [
      { label: "Discovered", value: snapshot.stageCounts.DISCOVERED, max: maxStage },
      { label: "Drafting", value: snapshot.stageCounts.DRAFTING, max: maxStage },
      { label: "Applied", value: snapshot.stageCounts.APPLIED, max: maxStage },
      { label: "Interview", value: snapshot.stageCounts.INTERVIEW, max: maxStage },
      { label: "Offer", value: snapshot.stageCounts.OFFER, max: maxStage },
    ]);
  } else if (kind === "usage") {
    drawKpiRow([
      { label: "Coding Sites", value: String(snapshot.codingPlatforms) },
      { label: "Social & Media", value: String(snapshot.socialPlatforms) },
      { label: "Study PDFs", value: String(snapshot.totalPdfs) },
      { label: "Saved Code Files", value: String(snapshot.totalDevFiles) },
    ]);
    const maxAsset = Math.max(
      snapshot.totalPlatforms,
      snapshot.totalDevFiles,
      snapshot.totalPdfs,
      snapshot.totalBooks,
      snapshot.totalSocialDrafts,
      1
    );
    drawBarChart("Saved Resources & Platform Distribution", [
      { label: "Saved Platforms", value: snapshot.totalPlatforms, max: maxAsset },
      { label: "Developer Files", value: snapshot.totalDevFiles, max: maxAsset },
      { label: "Study PDF Docs", value: snapshot.totalPdfs, max: maxAsset },
      { label: "Books & Docs", value: snapshot.totalBooks, max: maxAsset },
      { label: "Social Broadcasts", value: snapshot.totalSocialDrafts, max: maxAsset },
    ]);
  } else {
    drawKpiRow([
      { label: "Productivity Index", value: `${snapshot.productivityScore}/100` },
      { label: "Dev Folders", value: String(snapshot.totalDevFolders) },
      { label: "PDF Pages Viewed", value: String(snapshot.totalPdfPagesReadEstimate) },
      { label: "Published Posts", value: String(snapshot.publishedSocialCount) },
    ]);
    drawBarChart(
      "Productivity & Effort Spend Distribution (%)",
      snapshot.focusHoursBreakdown.map((item) => ({
        label: item.label,
        value: item.percent,
        max: 100,
        suffix: "%",
      }))
    );
  }

  // Footer note
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...textMuted);
  doc.text(
    `Generated locally in ${darkTheme ? "Dark Obsidian" : "Light Graphite"} Platform Theme • Stored offline on user system.`,
    margin,
    h - 32
  );

  const fileName = `orvion_${kind}_analysis_${darkTheme ? "dark" : "light"}.pdf`;
  doc.save(fileName);
  return fileName;
}
