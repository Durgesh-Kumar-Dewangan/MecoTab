import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  Briefcase,
  ChevronDown,
  Clock,
  Download,
  FileArchive,
  FileDown,
  FileSpreadsheet,
  Flame,
  History,
  Layers,
  LineChart,
  Search,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { AppThemeMode, ApplicationStage } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  AnalysisReportKind,
  computeWorkspaceAnalytics,
  exportAnalyticsReportPdf,
} from "../../utils/analysisExport";
import {
  ACTIVITY_CATEGORY_META,
  ActivityCategory,
  activityHistoryToCsv,
  clearActivityHistory,
  computeActivityStats,
  getActivityHistory,
  subscribeActivityHistory,
} from "../../utils/activityHistory";
import { buildZipBlob, triggerBlobDownload } from "../../utils/zipExporter";

type AnalysisViewTab = AnalysisReportKind | "history";
type ChartMode = "line" | "bar";
type TimeRange = "24h" | "7d" | "14d" | "30d";

interface SeriesPoint {
  key: string;
  label: string;
  shortLabel: string;
  value: number;
  secondary?: string;
}

const CHART_ACCENT = "#C6F432";
const CHART_ACCENT_LIGHT_MODE = "#6B9200";

function formatDayGroup(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - dayStart) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Generates a smooth monotone-safe SVG cubic-bezier path that never overshoots below zero.
 */
function buildSmoothLinePath(points: Array<{ x: number; y: number }>, baselineY: number): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.min(baselineY, p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(baselineY, p2.y - (p3.y - p1.y) / 6);
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

function SvgAnalyticalChart({
  data,
  mode,
  isDark,
  unit = "events",
  height = 228,
}: {
  data: SeriesPoint[];
  mode: ChartMode;
  isDark: boolean;
  unit?: string;
  height?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const gradientId = useMemo(
    () => `mecotab-area-${Math.random().toString(36).slice(2, 8)}`,
    []
  );

  const viewW = 720;
  const viewH = height;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotW = viewW - padLeft - padRight;
  const plotH = viewH - padTop - padBottom;
  const baselineY = padTop + plotH;

  const rawMax = Math.max(...data.map((d) => d.value), 1);
  // Pick a clean ceiling tick value
  const niceMax = useMemo(() => {
    if (rawMax <= 4) return 4;
    if (rawMax <= 10) return Math.ceil(rawMax / 2) * 2;
    const step = rawMax <= 50 ? 5 : rawMax <= 120 ? 10 : 25;
    return Math.ceil(rawMax / step) * step;
  }, [rawMax]);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    ratio: t,
    value: Math.round(niceMax * t),
    y: baselineY - t * plotH,
  }));

  const stepX =
    mode === "bar"
      ? plotW / Math.max(1, data.length)
      : data.length > 1
        ? plotW / (data.length - 1)
        : 0;

  const coords = data.map((d, i) => {
    const x =
      mode === "bar"
        ? padLeft + i * stepX + stepX / 2
        : data.length === 1
          ? padLeft + plotW / 2
          : padLeft + i * stepX;
    const y = baselineY - (Math.max(0, d.value) / niceMax) * plotH;
    return { x, y, item: d };
  });

  const linePath = buildSmoothLinePath(coords, baselineY);
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${coords[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`
      : "";

  const labelStride =
    data.length <= 8 ? 1 : data.length <= 15 ? 2 : data.length <= 24 ? 3 : 5;

  const accent = isDark ? CHART_ACCENT : CHART_ACCENT_LIGHT_MODE;
  const gridStroke = isDark ? "rgba(255,255,255,0.07)" : "rgba(17,19,21,0.08)";
  const tickColor = isDark ? "#7F8792" : "#6E757E";
  const barMuted = isDark ? "rgba(255,255,255,0.07)" : "rgba(17,19,21,0.08)";

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || coords.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * viewW;
    let nearest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < coords.length; i += 1) {
      const dist = Math.abs(coords[i].x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = i;
      }
    }
    setHoverIdx(nearest);
  };

  const active = hoverIdx !== null ? coords[hoverIdx] : null;
  const barWidth = Math.max(4, Math.min(34, stepX * 0.56));
  const totalSum = data.reduce((sum, d) => sum + d.value, 0);

  return (
    <div className="relative w-full select-none">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="w-full h-auto block overflow-visible"
        onMouseMove={handlePointerMove}
        onMouseLeave={() => setHoverIdx(null)}
        role="img"
        aria-label="Analytical activity trend chart"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity={isDark ? 0.34 : 0.28} />
            <stop offset="100%" stopColor={accent} stopOpacity={0.01} />
          </linearGradient>
        </defs>

        {/* Horizontal dashed gridlines & Y-axis labels */}
        {yTicks.map((t) => (
          <g key={t.ratio}>
            <line
              x1={padLeft}
              y1={t.y}
              x2={viewW - padRight}
              y2={t.y}
              stroke={gridStroke}
              strokeWidth="1"
              strokeDasharray={t.ratio === 0 ? undefined : "3 4"}
            />
            <text
              x={padLeft - 8}
              y={t.y + 3.5}
              textAnchor="end"
              fontSize="10"
              fill={tickColor}
              className="tabular-nums"
            >
              {t.value}
            </text>
          </g>
        ))}

        {/* LINE / AREA MODE */}
        {mode === "line" && (
          <>
            <path d={areaPath} fill={`url(#${gradientId})`} />
            <path
              d={linePath}
              fill="none"
              stroke={accent}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Hover hairline */}
            {active && (
              <line
                x1={active.x}
                y1={padTop}
                x2={active.x}
                y2={baselineY}
                stroke={isDark ? "rgba(198,244,50,0.45)" : "rgba(107,146,0,0.45)"}
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            )}
            {/* Data point markers */}
            {coords.map((pt, i) => {
              const isHovered = hoverIdx === i;
              const showDot = isHovered || data.length <= 14 || pt.item.value === rawMax;
              if (!showDot) return null;
              return (
                <g key={pt.item.key}>
                  {isHovered && (
                    <circle cx={pt.x} cy={pt.y} r="8" fill={accent} opacity="0.22" />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 4.5 : pt.item.value > 0 ? 3 : 2}
                    fill={isDark ? "#111418" : "#FFFFFF"}
                    stroke={accent}
                    strokeWidth={isHovered ? 2.5 : 1.8}
                  />
                </g>
              );
            })}
          </>
        )}

        {/* BAR MODE */}
        {mode === "bar" &&
          coords.map((pt, i) => {
            const isHovered = hoverIdx === i;
            const barH = Math.max(pt.item.value > 0 ? 5 : 2, baselineY - pt.y);
            return (
              <rect
                key={pt.item.key}
                x={pt.x - barWidth / 2}
                y={baselineY - barH}
                width={barWidth}
                height={barH}
                rx={Math.min(5, barWidth / 2)}
                fill={pt.item.value > 0 ? accent : barMuted}
                opacity={hoverIdx === null || isHovered ? (pt.item.value > 0 ? 0.92 : 1) : 0.45}
              />
            );
          })}

        {/* X-axis tick labels */}
        {coords.map((pt, i) => {
          const isLast = i === coords.length - 1;
          const showLabel = i % labelStride === 0 || isLast;
          if (!showLabel) return null;
          // Avoid overlapping last label with preceding stride label
          if (!isLast && i + labelStride > coords.length - 1 && coords.length - 1 - i < Math.max(1, labelStride - 1)) {
            return null;
          }
          return (
            <text
              key={`lbl-${pt.item.key}`}
              x={pt.x}
              y={viewH - 8}
              textAnchor="middle"
              fontSize="10"
              fill={hoverIdx === i ? (isDark ? "#F3F5F7" : "#111315") : tickColor}
              fontWeight={hoverIdx === i ? 600 : 400}
            >
              {pt.item.shortLabel}
            </text>
          );
        })}
      </svg>

      {/* Interactive Floating Tooltip */}
      {active && (
        <div
          className="pointer-events-none absolute top-1 z-10 rounded-xl border border-[#E0E3E6] dark:border-[#2C333D] bg-white/95 dark:bg-[#14171C]/95 backdrop-blur-md px-3 py-2 shadow-lg text-[11px] min-w-[128px] transition-[left] duration-75"
          style={{
            left: `${Math.min(82, Math.max(18, (active.x / viewW) * 100))}%`,
            transform: "translateX(-50%)",
          }}
        >
          <p className="font-semibold text-[#111315] dark:text-[#F3F5F7]">
            {active.item.label}
          </p>
          <div className="flex items-baseline justify-between gap-3 mt-0.5">
            <span className="font-bold text-[13px] tabular-nums text-[#4D6B00] dark:text-[#C6F432]">
              {active.item.value}{" "}
              <span className="text-[10px] font-medium text-[#757B82]">{unit}</span>
            </span>
            {totalSum > 0 && (
              <span className="text-[10px] text-[#757B82] tabular-nums">
                {Math.round((active.item.value / totalSum) * 100)}%
              </span>
            )}
          </div>
          {active.item.secondary && (
            <p className="text-[10px] text-[#757B82] mt-0.5">{active.item.secondary}</p>
          )}
        </div>
      )}
    </div>
  );
}

function SvgDonutChart({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: Array<{ label: string; count: number; color: string; percent: number }>;
  centerValue: string | number;
  centerLabel: string;
}) {
  const radius = 56;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  const total = Math.max(1, segments.reduce((sum, s) => sum + s.count, 0));

  let offset = 0;
  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-36 h-36 shrink-0">
        <svg viewBox="0 0 148 148" className="w-full h-full -rotate-90">
          <circle
            cx="74"
            cy="74"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            className="text-[#E6E9ED] dark:text-[#1E232A]"
          />
          {segments.map((seg) => {
            const len = (seg.count / total) * circumference;
            const el = (
              <circle
                key={seg.label}
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${Math.max(0, len - 1.5)} ${circumference}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[22px] font-bold leading-none tabular-nums text-[#111315] dark:text-white">
            {centerValue}
          </span>
          <span className="text-[10px] font-medium text-[#757B82] mt-1">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {segments.length === 0 ? (
          <p className="text-[12px] text-[#757B82]">
            Use autofill, open hubs, capture jobs, or run tools to populate category distribution.
          </p>
        ) : (
          segments.slice(0, 6).map((seg) => (
            <div key={seg.label} className="space-y-1">
              <div className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2 font-medium text-[#1A1D21] dark:text-[#E6E9ED]">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  {seg.label}
                </span>
                <span className="font-semibold tabular-nums text-[#111315] dark:text-[#F3F5F7]">
                  {seg.count}{" "}
                  <span className="text-[#757B82] font-normal text-[11px]">
                    {seg.percent}%
                  </span>
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#EAECEF] dark:bg-[#1D2126] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(4, seg.percent)}%`, backgroundColor: seg.color }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function SvgRadialGauge({ value, label }: { value: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = 44;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;
  return (
    <div className="relative w-24 h-24 shrink-0">
      <svg viewBox="0 0 108 108" className="w-full h-full -rotate-90">
        <circle
          cx="54"
          cy="54"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          className="text-[#E6E9ED] dark:text-[#1E232A]"
        />
        <circle
          cx="54"
          cy="54"
          r={r}
          fill="none"
          stroke="#C6F432"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[20px] font-bold leading-none tabular-nums text-[#111315] dark:text-white">
          {clamped}
        </span>
        <span className="text-[9.5px] text-[#757B82] mt-0.5">{label}</span>
      </div>
    </div>
  );
}

function KpiTile({
  label,
  value,
  sub,
  accent,
  icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] px-4 py-3.5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-[#6C737C] dark:text-[#8A929D]">{label}</p>
        {icon}
      </div>
      <div className="flex items-baseline gap-2 mt-1.5">
        <p
          className={`text-[24px] font-bold leading-none tabular-nums ${
            accent
              ? "text-[#4D6B00] dark:text-[#C6F432]"
              : "text-[#111315] dark:text-[#F3F5F7]"
          }`}
        >
          {value}
        </p>
        {sub && <span className="text-[11px] text-[#757B82] truncate">{sub}</span>}
      </div>
    </div>
  );
}

function SurfaceCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-4 sm:p-5 ${className}`}
    >
      {children}
    </div>
  );
}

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

  const [focusTab, setFocusTab] = useState<AnalysisViewTab>("activity");
  const [chartMode, setChartMode] = useState<ChartMode>("line");
  const [matchChartMode, setMatchChartMode] = useState<ChartMode>("line");
  const [timeRange, setTimeRange] = useState<TimeRange>("14d");
  const [exportOpen, setExportOpen] = useState(false);
  const [historyEntries, setHistoryEntries] = useState(() => getActivityHistory());
  const [historyFilter, setHistoryFilter] = useState<ActivityCategory | "ALL">("ALL");
  const [historySearch, setHistorySearch] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showAnalysisModal) return;
    setHistoryEntries(getActivityHistory());
    return subscribeActivityHistory(() => {
      setHistoryEntries(getActivityHistory());
    });
  }, [showAnalysisModal]);

  useEffect(() => {
    if (!showAnalysisModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (exportOpen) setExportOpen(false);
        else setShowAnalysisModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exportOpen, setShowAnalysisModal, showAnalysisModal]);

  useEffect(() => {
    if (!exportOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [exportOpen]);

  const isDarkTheme = settings.themeMode === AppThemeMode.DARK;
  const daysWindow = timeRange === "7d" ? 7 : timeRange === "30d" ? 30 : 14;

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

  const actStats = useMemo(
    () => computeActivityStats(historyEntries, daysWindow),
    [daysWindow, historyEntries]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return historyEntries.filter((e) => {
      if (historyFilter !== "ALL" && e.category !== historyFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        (e.target || "").toLowerCase().includes(q) ||
        (e.detail || "").toLowerCase().includes(q) ||
        ACTIVITY_CATEGORY_META[e.category].label.toLowerCase().includes(q)
      );
    });
  }, [historyEntries, historyFilter, historySearch]);

  const groupedHistory = useMemo(() => {
    const groups: Array<{ label: string; items: typeof filteredHistory }> = [];
    for (const item of filteredHistory) {
      const label = formatDayGroup(item.timestamp);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(item);
      else groups.push({ label, items: [item] });
    }
    return groups;
  }, [filteredHistory]);

  const matchHistogram = useMemo(() => {
    const bins = [
      { label: "0–49%", count: 0 },
      { label: "50–69%", count: 0 },
      { label: "70–84%", count: 0 },
      { label: "85–100%", count: 0 },
    ];
    for (const j of jobs) {
      const s = j.matchScore || 0;
      if (s < 50) bins[0].count += 1;
      else if (s < 70) bins[1].count += 1;
      else if (s < 85) bins[2].count += 1;
      else bins[3].count += 1;
    }
    return bins;
  }, [jobs]);

  const { chartSeries, usingBaseline, seriesTotal, seriesAvg, seriesPeak, trendDeltaPct } =
    useMemo(() => {
      const hasLiveInRange =
        timeRange === "24h"
          ? actStats.hourlyBuckets.some((b) => b.count > 0)
          : actStats.buckets.some((b) => b.count > 0);

      let series: SeriesPoint[];
      let baseline = false;

      if (hasLiveInRange) {
        if (timeRange === "24h") {
          series = actStats.hourlyBuckets.map((b) => ({
            key: b.dateKey,
            label: `${b.label} window`,
            shortLabel: b.label.slice(0, 2) + "h",
            value: b.count,
          }));
        } else {
          series = actStats.buckets.map((b) => ({
            key: b.dateKey,
            label: b.label,
            shortLabel: b.label.split(" ")[1] || b.label,
            value: b.count,
          }));
        }
      } else {
        baseline = true;
        series = snapshot.weeklyPulse.map((d) => ({
          key: d.day,
          label: `${d.day} (baseline)`,
          shortLabel: d.day,
          value: d.actions,
          secondary: `${d.focusMins}m est. focus`,
        }));
      }

      const total = series.reduce((sum, s) => sum + s.value, 0);
      const avg = series.length > 0 ? total / series.length : 0;
      const peak = series.reduce((best, s) => (s.value > best.value ? s : best), series[0] ?? {
        key: "",
        label: "—",
        shortLabel: "—",
        value: 0,
      });
      const delta =
        !baseline && timeRange !== "24h" && actStats.previousWindowTotal > 0
          ? Math.round(
              ((actStats.windowTotal - actStats.previousWindowTotal) /
                actStats.previousWindowTotal) *
                100
            )
          : null;

      return {
        chartSeries: series,
        usingBaseline: baseline,
        seriesTotal: total,
        seriesAvg: avg,
        seriesPeak: peak,
        trendDeltaPct: delta,
      };
    }, [actStats, snapshot.weeklyPulse, timeRange]);

  if (!showAnalysisModal) return null;

  const handleExportPdf = (kind: AnalysisReportKind) => {
    const fileName = exportAnalyticsReportPdf({
      kind,
      snapshot,
      darkTheme: isDarkTheme,
      candidateName: profile.fullName || "User",
    });
    setExportOpen(false);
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
      { name: "activity_history.json", data: JSON.stringify(historyEntries, null, 2) },
      { name: "activity_history.csv", data: activityHistoryToCsv(historyEntries) },
    ]);
    triggerBlobDownload(blob, "mecotab_analytics_bundle.zip");
    setExportOpen(false);
    notifyStatus("Exported mecotab_analytics_bundle.zip");
  };

  const handleExportHistoryCsv = () => {
    const blob = new Blob([activityHistoryToCsv(filteredHistory)], {
      type: "text/csv;charset=utf-8",
    });
    triggerBlobDownload(blob, "mecotab_activity_history.csv");
    setExportOpen(false);
  };

  const handleExportHistoryJson = () => {
    const blob = new Blob([JSON.stringify(filteredHistory, null, 2)], {
      type: "application/json",
    });
    triggerBlobDownload(blob, "mecotab_activity_history.json");
    setExportOpen(false);
  };

  const maxStageVal = Math.max(...Object.values(snapshot.stageCounts), 1);
  const maxAssetVal = Math.max(
    snapshot.totalPlatforms,
    snapshot.totalDevFiles,
    snapshot.totalPdfs,
    snapshot.totalBooks,
    snapshot.totalSocialDrafts,
    1
  );

  const evaluationInsights = [
    actStats.categoryBreakdown[0]
      ? `Primary focus is ${actStats.categoryBreakdown[0].label} (${actStats.categoryBreakdown[0].percent}% of logged activity).`
      : "Use Hubs, Autofill, or the AI Agent to start building real focus distribution insights.",
    snapshot.avgMatchScore >= 75
      ? `Strong job targeting: average match score across ${snapshot.totalJobs} roles is ${snapshot.avgMatchScore}%.`
      : `Targeting opportunity: average match score is ${snapshot.avgMatchScore}% — prioritize roles matching your core skills.`,
    actStats.streakDays >= 2
      ? `Consistent ${actStats.streakDays}-day activity streak, peaking around ${actStats.peakHourLabel}.`
      : `Today's logged actions: ${actStats.todayCount}. Peak window across history: ${actStats.peakHourLabel}.`,
  ];

  const categoryDonutSegments =
    actStats.categoryBreakdown.length > 0
      ? actStats.categoryBreakdown
      : snapshot.focusHoursBreakdown.map((item, i) => ({
          label: item.label,
          count: Math.round(item.hours * 10),
          percent: item.percent,
          color: ["#C6F432", "#38BDF8", "#F472B6", "#FB923C"][i % 4],
        }));

  const tabs: Array<{ id: AnalysisViewTab; label: string; count?: number }> = [
    { id: "activity", label: "Activity" },
    { id: "applications", label: "Applications" },
    { id: "usage", label: "Usage" },
    { id: "productivity", label: "Productivity" },
    { id: "history", label: "History", count: historyEntries.length },
  ];

  const matchChartSeries: SeriesPoint[] = matchHistogram.map((bin) => ({
    key: bin.label,
    label: `Match ${bin.label}`,
    shortLabel: bin.label,
    value: bin.count,
  }));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setShowAnalysisModal(false);
      }}
    >
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-[24px] bg-[#F4F5F7] dark:bg-[#0D1014] border border-[#DFE2E7] dark:border-[#232830] shadow-2xl overflow-hidden">
        {/* Clean Minimal Header */}
        <div className="shrink-0 px-5 sm:px-6 pt-5 pb-3.5 border-b border-[#E3E6EA] dark:border-[#1E232B] bg-white/70 dark:bg-[#0D1014]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#C6F432] text-[#111315] flex items-center justify-center shrink-0">
                <Activity className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[18px] sm:text-[20px] font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7] truncate">
                  Analytics &amp; Activity
                </h2>
                <p className="text-[12px] text-[#6C737C] dark:text-[#8A929D] truncate">
                  Clean trends, work evaluation, and searchable activity logs
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Compact Export Dropdown */}
              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => setExportOpen((v) => !v)}
                  className="h-9 px-3.5 rounded-xl bg-[#111315] text-white dark:bg-[#1B2028] dark:text-[#F3F5F7] dark:border dark:border-[#2C333D] hover:opacity-90 transition flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${exportOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {exportOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#161A20] border border-[#E0E3E6] dark:border-[#2A303A] shadow-xl p-1.5 z-30 text-[12px]">
                    <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#757B82]">
                      PDF Reports
                    </p>
                    {(
                      [
                        { id: "activity", label: "Activity Report" },
                        { id: "applications", label: "Applications Report" },
                        { id: "usage", label: "Usage Report" },
                        { id: "productivity", label: "Productivity Report" },
                      ] as Array<{ id: AnalysisReportKind; label: string }>
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleExportPdf(item.id)}
                        className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between text-left hover:bg-[#F1F3F5] dark:hover:bg-[#20262F] text-[#111315] dark:text-[#E6E9ED] cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <FileDown className="w-3.5 h-3.5 text-[#5D7E00] dark:text-[#C6F432]" />
                          {item.label}
                        </span>
                        <span className="text-[10px] text-[#757B82]">PDF</span>
                      </button>
                    ))}

                    <div className="my-1.5 border-t border-[#E6E9ED] dark:border-[#262C36]" />
                    <p className="px-2.5 pt-0.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#757B82]">
                      Raw Data &amp; Archive
                    </p>
                    <button
                      type="button"
                      onClick={handleExportHistoryCsv}
                      className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between text-left hover:bg-[#F1F3F5] dark:hover:bg-[#20262F] text-[#111315] dark:text-[#E6E9ED] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-sky-500" />
                        Activity History
                      </span>
                      <span className="text-[10px] text-[#757B82]">CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportHistoryJson}
                      className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between text-left hover:bg-[#F1F3F5] dark:hover:bg-[#20262F] text-[#111315] dark:text-[#E6E9ED] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Download className="w-3.5 h-3.5 text-violet-400" />
                        Activity History
                      </span>
                      <span className="text-[10px] text-[#757B82]">JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportSummaryBundleZip}
                      className="w-full px-2.5 py-2 rounded-xl flex items-center justify-between text-left hover:bg-[#F1F3F5] dark:hover:bg-[#20262F] text-[#111315] dark:text-[#E6E9ED] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <FileArchive className="w-3.5 h-3.5 text-amber-400" />
                        Complete Bundle
                      </span>
                      <span className="text-[10px] text-[#757B82]">ZIP</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowAnalysisModal(false)}
                aria-label="Close analytics modal"
                className="w-9 h-9 rounded-xl bg-[#ECEEF1] dark:bg-[#191D24] border border-[#E0E3E6] dark:border-[#2A303A] hover:bg-[#E2E5E9] dark:hover:bg-[#222832] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Segmented Clean Tab Bar */}
          <div className="mt-4 flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-transparent">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EAECEF] dark:bg-[#15191F] border border-[#E0E3E6] dark:border-[#232933]">
              {tabs.map((tab) => {
                const active = focusTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFocusTab(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      active
                        ? "bg-white dark:bg-[#232933] text-[#111315] dark:text-white shadow-sm"
                        : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-[#E6E9ED]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {typeof tab.count === "number" && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-md tabular-nums ${
                          active
                            ? "bg-[#C6F432]/30 text-[#455F00] dark:bg-[#C6F432]/20 dark:text-[#C6F432]"
                            : "bg-black/5 dark:bg-white/5 text-[#757B82]"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
          {/* TAB 1: ACTIVITY */}
          {focusTab === "activity" && (
            <div className="space-y-4">
              {/* Compact KPI Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <KpiTile
                  label="Logged Today"
                  value={actStats.todayCount}
                  sub={actStats.totalLogged > 0 ? `${actStats.totalLogged} total` : "ready"}
                  accent
                />
                <KpiTile
                  label="Active Streak"
                  value={`${actStats.streakDays}d`}
                  icon={<Flame className="w-3.5 h-3.5 text-amber-400" />}
                />
                <KpiTile
                  label="Peak Hour"
                  value={actStats.peakHourLabel === "—" ? "—" : actStats.peakHourLabel.split("–")[0]}
                  sub={actStats.peakHourLabel === "—" ? "no data yet" : `to ${actStats.peakHourLabel.split("–")[1]}`}
                />
                <KpiTile
                  label="Unread Signals"
                  value={snapshot.unreadSignals}
                  sub={`${snapshot.openBrowserTabs} tabs`}
                />
              </div>

              {/* Primary Analytical Line / Bar Chart Card */}
              <SurfaceCard className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[15px] font-bold text-[#111315] dark:text-[#F3F5F7]">
                        Activity Trend
                      </h3>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          usingBaseline
                            ? "bg-[#ECEEF1] dark:bg-[#20262F] text-[#6C737C] dark:text-[#98A1AE]"
                            : "bg-[#C6F432]/25 text-[#455F00] dark:bg-[#C6F432]/15 dark:text-[#C6F432]"
                        }`}
                      >
                        {usingBaseline ? "Baseline" : "Live"}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#757B82] mt-0.5">
                      {usingBaseline
                        ? "Showing workspace baseline cadence — real actions automatically plot here."
                        : timeRange === "24h"
                          ? "Hourly activity distribution across your workspace"
                          : `Daily workspace events over the last ${daysWindow} days`}
                    </p>
                  </div>

                  {/* Clean Controls: Range + Chart Mode */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center p-0.5 rounded-xl bg-[#F0F2F5] dark:bg-[#1B2028] border border-[#E3E6EA] dark:border-[#262C36]">
                      {(["24h", "7d", "14d", "30d"] as TimeRange[]).map((rng) => (
                        <button
                          key={rng}
                          type="button"
                          onClick={() => setTimeRange(rng)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold uppercase transition cursor-pointer ${
                            timeRange === rng
                              ? "bg-white dark:bg-[#2A313C] text-[#111315] dark:text-white shadow-sm"
                              : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-white"
                          }`}
                        >
                          {rng}
                        </button>
                      ))}
                    </div>

                    <div className="inline-flex items-center p-0.5 rounded-xl bg-[#F0F2F5] dark:bg-[#1B2028] border border-[#E3E6EA] dark:border-[#262C36]">
                      <button
                        type="button"
                        onClick={() => setChartMode("line")}
                        aria-label="Line graph view"
                        title="Line Graph"
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer ${
                          chartMode === "line"
                            ? "bg-[#C6F432] text-[#111315]"
                            : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-white"
                        }`}
                      >
                        <LineChart className="w-3.5 h-3.5" />
                        <span>Line</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartMode("bar")}
                        aria-label="Bar chart view"
                        title="Bar Chart"
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer ${
                          chartMode === "bar"
                            ? "bg-[#C6F432] text-[#111315]"
                            : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-white"
                        }`}
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Bar</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Lightweight Inline Summary Strip */}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pb-1 border-b border-[#EEF0F3] dark:border-[#1E232B] text-[12px]">
                  <div>
                    <span className="text-[#757B82] mr-1.5">Total</span>
                    <span className="font-bold tabular-nums text-[#111315] dark:text-white">
                      {seriesTotal}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#757B82] mr-1.5">
                      {timeRange === "24h" && !usingBaseline ? "Avg/hr" : "Avg/day"}
                    </span>
                    <span className="font-bold tabular-nums text-[#111315] dark:text-white">
                      {seriesAvg.toFixed(1)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#757B82] mr-1.5">Peak</span>
                    <span className="font-bold tabular-nums text-[#111315] dark:text-white">
                      {seriesPeak.value}
                    </span>
                    <span className="text-[11px] text-[#757B82] ml-1">
                      ({seriesPeak.label.replace(" (baseline)", "")})
                    </span>
                  </div>
                  {trendDeltaPct !== null && (
                    <div
                      className={`flex items-center gap-1 font-semibold tabular-nums ${
                        trendDeltaPct >= 0
                          ? "text-[#4D6B00] dark:text-[#C6F432]"
                          : "text-rose-500"
                      }`}
                    >
                      {trendDeltaPct >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <TrendingDown className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {trendDeltaPct >= 0 ? "+" : ""}
                        {trendDeltaPct}% vs prior
                      </span>
                    </div>
                  )}
                </div>

                {/* SVG Analytical Line / Bar Graph */}
                <SvgAnalyticalChart
                  data={chartSeries}
                  mode={chartMode}
                  isDark={isDarkTheme}
                  unit={usingBaseline ? "ops" : "events"}
                  height={232}
                />
              </SurfaceCard>

              {/* Secondary Analytical Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <SurfaceCard className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[14px] font-bold text-[#111315] dark:text-[#F3F5F7]">
                      Activity by Category
                    </h3>
                    <span className="text-[11px] text-[#757B82]">
                      {actStats.totalLogged > 0 ? "Live distribution" : "Baseline mix"}
                    </span>
                  </div>
                  <SvgDonutChart
                    segments={categoryDonutSegments}
                    centerValue={
                      actStats.totalLogged > 0 ? actStats.totalLogged : snapshot.totalPlatforms
                    }
                    centerLabel={actStats.totalLogged > 0 ? "Events" : "Platforms"}
                  />
                </SurfaceCard>

                <SurfaceCard className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[14px] font-bold text-[#111315] dark:text-[#F3F5F7]">
                      Top Targets &amp; Sites
                    </h3>
                    <span className="text-[11px] text-[#757B82]">Most active</span>
                  </div>
                  {actStats.topTargets.length > 0 ? (
                    <div className="space-y-2.5">
                      {actStats.topTargets.map((t) => {
                        const pct = Math.round(
                          (t.count / Math.max(1, actStats.topTargets[0].count)) * 100
                        );
                        return (
                          <div key={t.name} className="space-y-1">
                            <div className="flex justify-between text-[12px]">
                              <span className="font-medium text-[#1A1D21] dark:text-[#E6E9ED] truncate">
                                {t.name}
                              </span>
                              <span className="font-semibold tabular-nums text-[#111315] dark:text-white">
                                {t.count}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#EAECEF] dark:bg-[#1D2126] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#C6F432]"
                                style={{ width: `${Math.max(5, pct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {platforms.slice(0, 5).map((p, idx) => (
                        <div key={p.id} className="flex items-center justify-between text-[12px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[10px] font-mono text-[#757B82] w-4">
                              {idx + 1}.
                            </span>
                            <span className="font-medium truncate text-[#1A1D21] dark:text-[#E6E9ED]">
                              {p.name}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#757B82] capitalize">
                            {p.category.toLowerCase()}
                          </span>
                        </div>
                      ))}
                      <p className="text-[11px] text-[#757B82] pt-1">
                        Platform target counts update automatically as you use autofill and panes.
                      </p>
                    </div>
                  )}
                </SurfaceCard>
              </div>
            </div>
          )}

          {/* TAB 2: APPLICATIONS */}
          {focusTab === "applications" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <KpiTile label="Tracked Roles" value={snapshot.totalJobs} />
                <KpiTile label="Avg Match Score" value={`${snapshot.avgMatchScore}%`} accent />
                <KpiTile label="Saved JDs" value={snapshot.savedJdsCount} />
                <KpiTile label="Ghost Flagged" value={snapshot.ghostJobsAvoided} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <SurfaceCard className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />
                      <h3 className="text-[14px] font-bold">Pipeline Funnel</h3>
                    </div>
                    <span className="text-[11px] text-[#757B82]">{snapshot.totalJobs} roles</span>
                  </div>
                  <div className="space-y-3">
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
                      const share =
                        snapshot.totalJobs > 0
                          ? Math.round((val / snapshot.totalJobs) * 100)
                          : 0;
                      return (
                        <div key={stage} className="space-y-1">
                          <div className="flex justify-between text-[12px]">
                            <span className="font-medium capitalize">
                              {stage.toLowerCase()}
                            </span>
                            <span className="font-semibold tabular-nums">
                              {val}{" "}
                              <span className="text-[#757B82] font-normal text-[11px]">
                                {share}%
                              </span>
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[#EAECEF] dark:bg-[#1D2126] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#C6F432] transition-all duration-300"
                              style={{
                                width: `${Math.max(
                                  val > 0 ? 6 : 0,
                                  Math.round((val / maxStageVal) * 100)
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </SurfaceCard>

                <SurfaceCard className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-sky-400" />
                      <h3 className="text-[14px] font-bold">Match Score Curve</h3>
                    </div>
                    <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F0F2F5] dark:bg-[#1B2028] border border-[#E3E6EA] dark:border-[#262C36]">
                      <button
                        type="button"
                        onClick={() => setMatchChartMode("line")}
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold cursor-pointer ${
                          matchChartMode === "line"
                            ? "bg-[#C6F432] text-[#111315]"
                            : "text-[#757B82]"
                        }`}
                      >
                        Line
                      </button>
                      <button
                        type="button"
                        onClick={() => setMatchChartMode("bar")}
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold cursor-pointer ${
                          matchChartMode === "bar"
                            ? "bg-[#C6F432] text-[#111315]"
                            : "text-[#757B82]"
                        }`}
                      >
                        Bar
                      </button>
                    </div>
                  </div>
                  <SvgAnalyticalChart
                    data={matchChartSeries}
                    mode={matchChartMode}
                    isDark={isDarkTheme}
                    unit="roles"
                    height={196}
                  />
                </SurfaceCard>
              </div>
            </div>
          )}

          {/* TAB 3: USAGE */}
          {focusTab === "usage" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <KpiTile label="Coding Sites" value={snapshot.codingPlatforms} />
                <KpiTile label="Social & Media" value={snapshot.socialPlatforms} />
                <KpiTile label="Study PDFs" value={snapshot.totalPdfs} />
                <KpiTile label="Saved Dev Files" value={snapshot.totalDevFiles} accent />
              </div>

              <SurfaceCard className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />
                    <h3 className="text-[14px] font-bold">Saved Workspace Assets</h3>
                  </div>
                  <span className="text-[11px] text-[#757B82]">Local IndexedDB &amp; Vault</span>
                </div>
                <div className="space-y-3">
                  {[
                    {
                      label: "Configured Platforms",
                      count: snapshot.totalPlatforms,
                      color: "#C6F432",
                    },
                    {
                      label: "Uploaded Code & Folder Files",
                      count: snapshot.totalDevFiles,
                      color: "#60A5FA",
                    },
                    {
                      label: "Study PDF Library",
                      count: snapshot.totalPdfs,
                      color: "#F472B6",
                    },
                    {
                      label: "Language Books & Docs",
                      count: snapshot.totalBooks,
                      color: "#A78BFA",
                    },
                    {
                      label: "Social Broadcast Drafts",
                      count: snapshot.totalSocialDrafts,
                      color: "#FB923C",
                    },
                  ].map((row) => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-[12px]">
                        <span className="text-[#1A1D21] dark:text-[#E6E9ED]">{row.label}</span>
                        <span className="font-semibold tabular-nums">{row.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EAECEF] dark:bg-[#1D2126] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(
                              row.count > 0 ? 6 : 0,
                              Math.round((row.count / maxAssetVal) * 100)
                            )}%`,
                            backgroundColor: row.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </SurfaceCard>
            </div>
          )}

          {/* TAB 4: PRODUCTIVITY */}
          {focusTab === "productivity" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <SurfaceCard className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-[#6C737C] dark:text-[#8A929D]">
                      Productivity Score
                    </p>
                    <p className="text-[12px] text-[#757B82] mt-1 leading-snug">
                      Weighted by active hubs, jobs, coding &amp; study output
                    </p>
                  </div>
                  <SvgRadialGauge value={snapshot.productivityScore} label="/ 100" />
                </SurfaceCard>
                <KpiTile
                  label="Project Folder Tabs"
                  value={snapshot.totalDevFolders}
                  sub={`${snapshot.totalFolderRuns} executed`}
                />
                <KpiTile
                  label="PDF Pages Studied"
                  value={snapshot.totalPdfPagesReadEstimate}
                  sub={`${snapshot.totalPdfs} documents`}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <SurfaceCard className="space-y-3.5">
                  <h3 className="text-[14px] font-bold">Time &amp; Effort Allocation</h3>
                  <div className="space-y-3">
                    {snapshot.focusHoursBreakdown.map((item, idx) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex justify-between text-[12px]">
                          <span className="font-medium">{item.label}</span>
                          <span className="font-semibold tabular-nums">
                            {item.percent}%{" "}
                            <span className="text-[#757B82] font-normal text-[11px]">
                              ({item.hours}u)
                            </span>
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#EAECEF] dark:bg-[#1D2126] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(4, item.percent)}%`,
                              backgroundColor: ["#C6F432", "#38BDF8", "#F472B6", "#FB923C"][
                                idx % 4
                              ],
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </SurfaceCard>

                <SurfaceCard className="space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />
                    <h3 className="text-[14px] font-bold">Evaluation Insights</h3>
                  </div>
                  <ul className="space-y-2.5 text-[12.5px] leading-relaxed text-[#454C55] dark:text-[#CBD2DC]">
                    {evaluationInsights.map((line, i) => (
                      <li
                        key={i}
                        className="rounded-xl bg-[#F6F7F9] dark:bg-[#1A1F26] border border-[#E6E9ED] dark:border-[#262C36] px-3 py-2.5 flex items-start gap-2.5"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#5D7E00] dark:text-[#C6F432] shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </SurfaceCard>
              </div>
            </div>
          )}

          {/* TAB 5: HISTORY */}
          {focusTab === "history" && (
            <div className="space-y-4">
              <SurfaceCard className="space-y-3 !p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />
                    <h3 className="text-[14px] font-bold">Activity Log</h3>
                    <span className="text-[11px] text-[#757B82] tabular-nums">
                      {filteredHistory.length} showing
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {confirmClear ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            clearActivityHistory();
                            setConfirmClear(false);
                          }}
                          className="h-7 px-3 rounded-lg bg-[#C6F432] text-[#111315] text-[11px] font-bold cursor-pointer"
                        >
                          Confirm Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClear(false)}
                          className="h-7 px-2.5 rounded-lg bg-[#ECEEF1] dark:bg-[#222832] text-[11px] font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClear(true)}
                        disabled={historyEntries.length === 0}
                        className="h-7 px-2.5 rounded-lg bg-[#ECEEF1] dark:bg-[#1E232B] hover:bg-[#E0E4E9] dark:hover:bg-[#272E38] disabled:opacity-40 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Clear</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#757B82] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Search actions, domains, autofill logs, or categories..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#F4F6F8] dark:bg-[#1A1F26] border border-[#E0E3E6] dark:border-[#2A303A] text-[12px] focus:outline-none focus:border-[#C6F432]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHistoryFilter("ALL")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                      historyFilter === "ALL"
                        ? "bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315]"
                        : "bg-[#F0F2F5] dark:bg-[#1B2028] text-[#6C737C] dark:text-[#8A929D]"
                    }`}
                  >
                    All ({historyEntries.length})
                  </button>
                  {(Object.keys(ACTIVITY_CATEGORY_META) as ActivityCategory[])
                    .filter((cat) => historyEntries.some((e) => e.category === cat))
                    .map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setHistoryFilter(cat)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                          historyFilter === cat
                            ? "bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315]"
                            : "bg-[#F0F2F5] dark:bg-[#1B2028] text-[#6C737C] dark:text-[#8A929D]"
                        }`}
                      >
                        {ACTIVITY_CATEGORY_META[cat].label} (
                        {historyEntries.filter((e) => e.category === cat).length})
                      </button>
                    ))}
                </div>
              </SurfaceCard>

              {groupedHistory.length === 0 ? (
                <SurfaceCard className="py-10 text-center text-[12.5px] text-[#757B82]">
                  No matching activity logs yet. Every autofill, AI command, tab navigation, job capture, and backup automatically appears here.
                </SurfaceCard>
              ) : (
                <div className="space-y-4">
                  {groupedHistory.map((group) => (
                    <div key={group.label} className="space-y-1.5">
                      <p className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#757B82] px-1">
                        {group.label}
                      </p>
                      <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] divide-y divide-[#EEF0F3] dark:divide-[#1E232B] overflow-hidden">
                        {group.items.map((item) => {
                          const meta = ACTIVITY_CATEGORY_META[item.category];
                          return (
                            <div
                              key={item.id}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12px]"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <span
                                  className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold ${meta.bgClass}`}
                                >
                                  {meta.label}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="font-medium text-[#111315] dark:text-[#F3F5F7] truncate">
                                    {item.title}
                                  </p>
                                  {(item.target || item.detail) && (
                                    <p className="text-[11px] text-[#757B82] truncate">
                                      {[item.target, item.detail].filter(Boolean).join(" • ")}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <span className="text-[10.5px] font-mono text-[#757B82] shrink-0 tabular-nums">
                                {new Date(item.timestamp).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
