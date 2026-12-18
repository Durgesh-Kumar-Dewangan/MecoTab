import React, { useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  Briefcase,
  Clock,
  FileArchive,
  FileDown,
  Layers,
  X,
} from "lucide-react";
import { AppThemeMode, ApplicationStage } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  AnalysisReportKind,
  computeWorkspaceAnalytics,
  exportAnalyticsReportPdf,
} from "../../utils/analysisExport";
import { buildZipBlob, triggerBlobDownload } from "../../utils/zipExporter";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

export const AnalysisModal: React.FC = () => {
  const {
    showAnalysisModal,
    setShowAnalysisModal,
    platforms,
    jobs,
    pdfDocuments,
    devFolders,
    languageBooks,
    socialDrafts,
    browserTabs,
    gmailThreads,
    profile,
    settings,
    notifyStatus,
  } = useNexus();

  const [focusTab, setFocusTab] = useState<AnalysisReportKind>("activity");

  const isDarkTheme = settings.themeMode === AppThemeMode.DARK;

  const snapshot = useMemo(
    () =>
      computeWorkspaceAnalytics({
        platforms,
        jobs,
        pdfDocuments,
        devFolders,
        languageBooks,
        socialDrafts,
        browserTabs,
        gmailThreads,
      }),
    [
      browserTabs,
      devFolders,
      gmailThreads,
      jobs,
      languageBooks,
      pdfDocuments,
      platforms,
      socialDrafts,
    ]
  );

  if (!showAnalysisModal) return null;

  const handleExportPdf = (kind: AnalysisReportKind) => {
    const fileName = exportAnalyticsReportPdf({
      kind,
      snapshot,
      darkTheme: isDarkTheme,
      candidateName: profile.fullName || "User",
    });
    notifyStatus(`Exported ${fileName}`);
  };

  const handleExportSummaryBundleZip = () => {
    const summaryText = (kind: AnalysisReportKind) =>
      JSON.stringify(
        {
          reportType: kind,
          generatedAt: new Date().toISOString(),
          theme: isDarkTheme ? "Dark Obsidian" : "Light Graphite",
          candidate: profile.fullName,
          metrics: snapshot,
        },
        null,
        2
      );
    const blob = buildZipBlob([
      { name: "activity_report.json", data: summaryText("activity") },
      { name: "applications_report.json", data: summaryText("applications") },
      { name: "usage_report.json", data: summaryText("usage") },
      { name: "productivity_report.json", data: summaryText("productivity") },
    ]);
    triggerBlobDownload(blob, "orvion_analytics_bundle.zip");
    notifyStatus("Exported orvion_analytics_bundle.zip");
  };

  const maxWeeklyAct = Math.max(...snapshot.weeklyPulse.map((d) => d.actions), 1);
  const maxStageVal = Math.max(...Object.values(snapshot.stageCounts), 1);
  const maxAssetVal = Math.max(
    snapshot.totalPlatforms,
    snapshot.totalDevFiles,
    snapshot.totalPdfs,
    snapshot.totalBooks,
    snapshot.totalSocialDrafts,
    1
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-[28px] bg-[#ECEEEF] dark:bg-[#0E1012] border border-[#E0E3E6] dark:border-[#2B313A] p-4 sm:p-6 space-y-5 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-[#C6F432] text-[#111315] flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#757B82]">
                  Hidden Intelligence Drawer / Theme-Synced PDF Reports
                </p>
                <h2 className="text-[22px] font-bold text-[#111315] dark:text-[#F3F5F7]">
                  Workspace Activity & Productivity Analysis
                </h2>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <GeminiPill text={isDarkTheme ? "Dark Theme PDFs" : "Light Theme PDFs"} tone="lime" />
            <button
              type="button"
              onClick={() => setShowAnalysisModal(false)}
              className="w-9 h-9 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 Category Switcher Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <GeminiFilterPill
            label="1. Activity"
            selected={focusTab === "activity"}
            onClick={() => setFocusTab("activity")}
          />
          <GeminiFilterPill
            label="2. Applications"
            selected={focusTab === "applications"}
            onClick={() => setFocusTab("applications")}
          />
          <GeminiFilterPill
            label="3. Usage"
            selected={focusTab === "usage"}
            onClick={() => setFocusTab("usage")}
          />
          <GeminiFilterPill
            label="4. Productivity"
            selected={focusTab === "productivity"}
            onClick={() => setFocusTab("productivity")}
          />
        </div>

        {/* Separate Export Bar (One PDF per report kind + ZIP) */}
        <GeminiCard className="p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#757B82]">
              Export Separate Structured PDF Reports (Top-Left Brand Template + Active Theme):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <OrvionCapsuleButton
                label="Activity PDF"
                limeFill={focusTab === "activity"}
                leadingIcon={<FileDown className="w-3.5 h-3.5" />}
                onClick={() => handleExportPdf("activity")}
              />
              <OrvionCapsuleButton
                label="Applications PDF"
                limeFill={focusTab === "applications"}
                leadingIcon={<FileDown className="w-3.5 h-3.5" />}
                onClick={() => handleExportPdf("applications")}
              />
              <OrvionCapsuleButton
                label="Usage PDF"
                limeFill={focusTab === "usage"}
                leadingIcon={<FileDown className="w-3.5 h-3.5" />}
                onClick={() => handleExportPdf("usage")}
              />
              <OrvionCapsuleButton
                label="Productivity PDF"
                limeFill={focusTab === "productivity"}
                leadingIcon={<FileDown className="w-3.5 h-3.5" />}
                onClick={() => handleExportPdf("productivity")}
              />
              <OrvionCapsuleButton
                label="All (.zip)"
                leadingIcon={<FileArchive className="w-3.5 h-3.5" />}
                onClick={handleExportSummaryBundleZip}
              />
            </div>
          </div>
        </GeminiCard>

        {/* Visualized Active Analytics View */}
        {focusTab === "activity" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Active Platforms</p>
                <p className="text-[24px] font-bold mt-1">{snapshot.totalPlatforms}</p>
              </GeminiCard>
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Browser Tabs</p>
                <p className="text-[24px] font-bold mt-1">{snapshot.openBrowserTabs}</p>
              </GeminiCard>
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Folder Auto-Runs</p>
                <p className="text-[24px] font-bold mt-1">{snapshot.totalFolderRuns}</p>
              </GeminiCard>
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Unread Signals</p>
                <p className="text-[24px] font-bold mt-1 text-[#C6F432]">
                  {snapshot.unreadSignals}
                </p>
              </GeminiCard>
            </div>

            <GeminiCard className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#C6F432]" />
                  <h3 className="text-[15px] font-bold">7-Day Activity Pulse</h3>
                </div>
                <span className="text-[12px] text-[#757B82]">Actions & Focus Minutes</span>
              </div>
              <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
                {snapshot.weeklyPulse.map((d) => (
                  <div key={d.day} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[11px] font-semibold">{d.actions}</span>
                    <div
                      className="w-full max-w-[42px] rounded-t-xl bg-[#C6F432] transition-all"
                      style={{
                        height: `${Math.max(18, Math.round((d.actions / maxWeeklyAct) * 105))}px`,
                      }}
                    />
                    <span className="text-[11px] text-[#757B82]">{d.day}</span>
                  </div>
                ))}
              </div>
            </GeminiCard>
          </div>
        )}

        {focusTab === "applications" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Tracked Roles</p>
                <p className="text-[24px] font-bold mt-1">{snapshot.totalJobs}</p>
              </GeminiCard>
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Avg Match Score</p>
                <p className="text-[24px] font-bold mt-1 text-[#C6F432]">
                  {snapshot.avgMatchScore}%
                </p>
              </GeminiCard>
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Saved JDs</p>
                <p className="text-[24px] font-bold mt-1">{snapshot.savedJdsCount}</p>
              </GeminiCard>
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Ghost Flagged</p>
                <p className="text-[24px] font-bold mt-1">{snapshot.ghostJobsAvoided}</p>
              </GeminiCard>
            </div>

            <GeminiCard className="space-y-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#C6F432]" />
                <h3 className="text-[15px] font-bold">Application Pipeline Funnel</h3>
              </div>
              <div className="space-y-2.5">
                {(
                  [
                    ApplicationStage.DISCOVERED,
                    ApplicationStage.DRAFTING,
                    ApplicationStage.APPLIED,
                    ApplicationStage.INTERVIEW,
                    ApplicationStage.OFFER,
                  ] as ApplicationStage[]
                ).map((stage) => {
                  const val = snapshot.stageCounts[stage] || 0;
                  return (
                    <div key={stage} className="space-y-1">
                      <div className="flex justify-between text-[12px]">
                        <span className="font-medium">{stage}</span>
                        <span className="font-bold">{val}</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#ECEEEF] dark:bg-[#1D2126] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#C6F432]"
                          style={{ width: `${Math.max(6, Math.round((val / maxStageVal) * 100))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </GeminiCard>
          </div>
        )}

        {focusTab === "usage" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Coding Sites</p>
                <p className="text-[24px] font-bold mt-1">{snapshot.codingPlatforms}</p>
              </GeminiCard>
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Social & Media</p>
                <p className="text-[24px] font-bold mt-1">{snapshot.socialPlatforms}</p>
              </GeminiCard>
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Study PDFs</p>
                <p className="text-[24px] font-bold mt-1">{snapshot.totalPdfs}</p>
              </GeminiCard>
              <GeminiCard className="p-3.5">
                <p className="text-[11px] text-[#757B82] uppercase">Saved Dev Files</p>
                <p className="text-[24px] font-bold mt-1 text-[#C6F432]">
                  {snapshot.totalDevFiles}
                </p>
              </GeminiCard>
            </div>

            <GeminiCard className="space-y-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#C6F432]" />
                <h3 className="text-[15px] font-bold">Saved Workspace Assets Breakdown</h3>
              </div>
              <div className="space-y-2.5">
                {[
                  { label: "Configured Platforms", count: snapshot.totalPlatforms },
                  { label: "Uploaded Code & Folder Files", count: snapshot.totalDevFiles },
                  { label: "Study PDF Library", count: snapshot.totalPdfs },
                  { label: "Language Books & Docs", count: snapshot.totalBooks },
                  { label: "Social Broadcast Drafts", count: snapshot.totalSocialDrafts },
                ].map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-[12px]">
                      <span>{row.label}</span>
                      <span className="font-bold">{row.count}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#ECEEEF] dark:bg-[#1D2126] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C6F432]"
                        style={{
                          width: `${Math.max(8, Math.round((row.count / maxAssetVal) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </GeminiCard>
          </div>
        )}

        {focusTab === "productivity" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <GeminiCard className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] text-[#757B82] uppercase">Productivity Score</p>
                  <p className="text-[32px] font-bold text-[#C6F432]">
                    {snapshot.productivityScore}
                    <span className="text-[14px] text-[#757B82]">/100</span>
                  </p>
                </div>
                <Clock className="w-8 h-8 text-[#C6F432] opacity-80" />
              </GeminiCard>
              <GeminiCard className="p-4">
                <p className="text-[11px] text-[#757B82] uppercase">Project Folder Tabs</p>
                <p className="text-[28px] font-bold">{snapshot.totalDevFolders}</p>
              </GeminiCard>
              <GeminiCard className="p-4">
                <p className="text-[11px] text-[#757B82] uppercase">PDF Pages Studied</p>
                <p className="text-[28px] font-bold">{snapshot.totalPdfPagesReadEstimate}</p>
              </GeminiCard>
            </div>

            <GeminiCard className="space-y-3">
              <h3 className="text-[15px] font-bold">Time & Effort Spend Allocation</h3>
              <div className="space-y-3">
                {snapshot.focusHoursBreakdown.map((item) => (
                  <div key={item.label} className="space-y-1">
                    <div className="flex justify-between text-[12px]">
                      <span className="font-medium">{item.label}</span>
                      <span className="font-bold">
                        {item.percent}% ({item.hours}u)
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-[#ECEEEF] dark:bg-[#1D2126] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C6F432]"
                        style={{ width: `${Math.max(6, item.percent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </GeminiCard>
          </div>
        )}
      </div>
    </div>
  );
};
