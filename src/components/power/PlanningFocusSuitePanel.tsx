import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarCheck,
  Clock,
  Download,
  FileBarChart,
  Mic,
  PenTool,
  Plus,
  Snowflake,
  Square,
  Target,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  OkrAutoLinkMetric,
  VoiceMemoMeta,
  WhiteboardShape,
  WhiteboardTool,
} from "../../types/powerSuite";
import { PowerSuiteState } from "../../utils/usePowerSuiteStore";
import { isSidePanelLikeView, openExtensionFullTab } from "../../utils/chromeExtSync";
import {
  deleteVoiceMemo,
  listVoiceMemos,
  loadVoiceMemoBlob,
  saveVoiceMemo,
  updateVoiceMemoMeta,
} from "../../utils/voiceMemoDb";
import { triggerBlobDownload } from "../../utils/zipExporter";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

interface Props {
  state: PowerSuiteState;
  setState: React.Dispatch<React.SetStateAction<PowerSuiteState>>;
}

const FX_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  INR: 84.5,
  CAD: 1.39,
  AUD: 1.53,
  SGD: 1.34,
};

const TZ_LIST = [
  { label: "PST (SF)", offset: -8 },
  { label: "EST (NYC)", offset: -5 },
  { label: "GMT (London)", offset: 0 },
  { label: "CET (Berlin)", offset: 1 },
  { label: "IST (India)", offset: 5.5 },
  { label: "SGT (Singapore)", offset: 8 },
  { label: "JST (Tokyo)", offset: 9 },
];

export const PlanningFocusSuitePanel: React.FC<Props> = ({ state, setState }) => {
  const {
    dailyTasks,
    dailyHabits,
    appliedRecords,
    dsaProblems,
    studyFocusSessions,
    notifyStatus,
  } = useNexus();

  const todayKey = new Date().toISOString().slice(0, 10);
  const [tab, setTab] = useState<"REVIEW" | "OKR" | "FREEZE" | "BOARD" | "VOICE" | "FXTZ">("REVIEW");

  // #13 Weekly Review notes
  const [reviewReflect, setReviewReflect] = useState("");

  // #14 OKR state
  const [okrTitle, setOkrTitle] = useState("");
  const [okrTarget, setOkrTarget] = useState(20);
  const [okrUnit, setOkrUnit] = useState("items");
  const [okrAuto, setOkrAuto] = useState<OkrAutoLinkMetric>("NONE");

  // #15 Habit Freeze date input
  const [freezeDateInput, setFreezeDateInput] = useState(todayKey);

  // #16 Whiteboard Sketchpad state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [wbTool, setWbTool] = useState<WhiteboardTool>("PEN");
  const [wbColor, setWbColor] = useState("#C6F432");
  const [wbShapes, setWbShapes] = useState<WhiteboardShape[]>([]);
  const [draftShape, setDraftShape] = useState<WhiteboardShape | null>(null);
  const [wbTextPrompt, setWbTextPrompt] = useState("API Gateway");

  // #17 Voice Memo Recorder state
  const [memos, setMemos] = useState<VoiceMemoMeta[]>([]);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [memoTitle, setMemoTitle] = useState("");
  const [activeMemoUrl, setActiveMemoUrl] = useState<string>("");
  const [activeMemoId, setActiveMemoId] = useState<string>("");
  const [markerText, setMarkerText] = useState("");
  const audioRef = useRef<HTMLAudioElement>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recTimerRef = useRef<number | null>(null);

  // #18 Currency & Timezone converter state
  const [fxAmount, setFxAmount] = useState(120000);
  const [fxFrom, setFxFrom] = useState("USD");
  const [fxTo, setFxTo] = useState("INR");
  const [utcBaseHour, setUtcBaseHour] = useState(14); // 14:00 UTC reference

  useEffect(() => {
    void listVoiceMemos().then(setMemos);
    return () => {
      if (activeMemoUrl) URL.revokeObjectURL(activeMemoUrl);
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
    };
  }, []);

  // Redraw whiteboard canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || tab !== "BOARD") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#111315";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle grid
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    const drawShape = (s: WhiteboardShape) => {
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      if (s.tool === "PEN" && s.points && s.points.length > 1) {
        ctx.beginPath();
        ctx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i].x, s.points[i].y);
        ctx.stroke();
      } else if (s.tool === "RECT") {
        ctx.strokeRect(s.x1, s.y1, s.x2 - s.x1, s.y2 - s.y1);
      } else if (s.tool === "CIRCLE") {
        const r = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
        ctx.beginPath();
        ctx.arc(s.x1, s.y1, Math.max(4, r), 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.tool === "ARROW") {
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
        const angle = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
        ctx.beginPath();
        ctx.moveTo(s.x2, s.y2);
        ctx.lineTo(s.x2 - 12 * Math.cos(angle - 0.45), s.y2 - 12 * Math.sin(angle - 0.45));
        ctx.lineTo(s.x2 - 12 * Math.cos(angle + 0.45), s.y2 - 12 * Math.sin(angle + 0.45));
        ctx.closePath();
        ctx.fill();
      } else if (s.tool === "TEXT" && s.text) {
        ctx.font = "bold 15px sans-serif";
        ctx.fillText(s.text, s.x1, s.y1);
      }
    };

    wbShapes.forEach(drawShape);
    if (draftShape) drawShape(draftShape);
  }, [draftShape, tab, wbShapes]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const exportWhiteboardSvg = () => {
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const els = wbShapes.map((s) => {
      if (s.tool === "PEN" && s.points?.length) {
        return `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" points="${s.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}" />`;
      }
      if (s.tool === "RECT") {
        const x = Math.min(s.x1, s.x2);
        const y = Math.min(s.y1, s.y2);
        return `<rect x="${x}" y="${y}" width="${Math.abs(s.x2 - s.x1)}" height="${Math.abs(s.y2 - s.y1)}" fill="none" stroke="${s.color}" stroke-width="2.5" />`;
      }
      if (s.tool === "CIRCLE") {
        const r = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
        return `<circle cx="${s.x1}" cy="${s.y1}" r="${r}" fill="none" stroke="${s.color}" stroke-width="2.5" />`;
      }
      if (s.tool === "ARROW") {
        return `<line x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" stroke="${s.color}" stroke-width="2.5" />`;
      }
      if (s.tool === "TEXT" && s.text) {
        return `<text x="${s.x1}" y="${s.y1}" fill="${s.color}" font-size="15" font-weight="bold">${esc(s.text)}</text>`;
      }
      return "";
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="420" viewBox="0 0 840 420"><rect width="840" height="420" fill="#111315"/>${els.join("")}</svg>`;
    triggerBlobDownload(new Blob([svg], { type: "image/svg+xml" }), `whiteboard_${todayKey}.svg`);
    notifyStatus("Exported whiteboard diagram as SVG!");
  };

  // #13 Weekly stats
  const weeklyStats = useMemo(() => {
    const cutoff = Date.now() - 7 * 86_400_000;
    const tasksDone = dailyTasks.filter((t) => t.done).length;
    const appsSent = appliedRecords.filter((r) => r.appliedAt >= cutoff).length;
    const dsaCount = dsaProblems.filter((p) => p.lastReviewedAt >= cutoff).length;
    const focusMins = studyFocusSessions
      .filter((s) => s.completedAt >= cutoff)
      .reduce((acc, s) => acc + s.minutes, 0);
    const todayFocusHours =
      studyFocusSessions
        .filter((s) => s.dateKey === todayKey)
        .reduce((acc, s) => acc + s.minutes, 0) / 60;
    return {
      tasksDone,
      appsSent,
      dsaCount,
      focusHours: Math.round((focusMins / 60) * 10) / 10,
      todayFocusHours: Math.round(todayFocusHours * 10) / 10,
    };
  }, [appliedRecords, dailyTasks, dsaProblems, studyFocusSessions, todayKey]);

  const computeOkrCurrent = (metric: OkrAutoLinkMetric, fallback: number) => {
    if (metric === "APPLIED_COUNT") return appliedRecords.length;
    if (metric === "DSA_SOLVED") return dsaProblems.length;
    if (metric === "FOCUS_HOURS")
      return Math.round((studyFocusSessions.reduce((a, s) => a + s.minutes, 0) / 60) * 10) / 10;
    if (metric === "TASKS_DONE") return dailyTasks.filter((t) => t.done).length;
    return fallback;
  };

  const convertedFx = useMemo(() => {
    const inUsd = fxAmount / (FX_RATES[fxFrom] || 1);
    return inUsd * (FX_RATES[fxTo] || 1);
  }, [fxAmount, fxFrom, fxTo]);

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      notifyStatus("Microphone recording is unavailable in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      mediaRecRef.current = rec;
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        const meta: VoiceMemoMeta = {
          id: `vm_${Date.now().toString(36)}`,
          title: memoTitle.trim() || `Memo (${new Date().toLocaleTimeString()})`,
          durationSec: Math.max(1, recSeconds),
          mimeType: blob.type,
          sizeBytes: blob.size,
          createdAt: Date.now(),
          markers: [],
        };
        await saveVoiceMemo(meta, blob);
        setMemos(await listVoiceMemos());
        setMemoTitle("");
        setRecSeconds(0);
        notifyStatus("Saved local voice memo to IndexedDB!");
      };
      rec.start();
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      notifyStatus("Microphone permission denied.");
    }
  };

  const stopRecording = () => {
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    mediaRecRef.current?.stop();
    setRecording(false);
  };

  const burnoutRatio = Math.min(
    100,
    Math.round((weeklyStats.todayFocusHours / Math.max(1, state.dailyBurnoutCapHours)) * 100)
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <GeminiFilterPill label="Weekly Review" leadingIcon={<FileBarChart className="w-3 h-3" />} selected={tab === "REVIEW"} onClick={() => setTab("REVIEW")} />
        <GeminiFilterPill label={`OKRs (${state.okrGoals.length})`} leadingIcon={<Target className="w-3 h-3" />} selected={tab === "OKR"} onClick={() => setTab("OKR")} />
        <GeminiFilterPill label="Habit Freeze & Burnout" leadingIcon={<Snowflake className="w-3 h-3" />} selected={tab === "FREEZE"} onClick={() => setTab("FREEZE")} />
        <GeminiFilterPill label="Whiteboard" leadingIcon={<PenTool className="w-3 h-3" />} selected={tab === "BOARD"} onClick={() => setTab("BOARD")} />
        <GeminiFilterPill label={`Voice Memos (${memos.length})`} leadingIcon={<Mic className="w-3 h-3" />} selected={tab === "VOICE"} onClick={() => setTab("VOICE")} />
        <GeminiFilterPill label="Currency & TZ" leadingIcon={<Clock className="w-3 h-3" />} selected={tab === "FXTZ"} onClick={() => setTab("FXTZ")} />
      </div>

      {/* #13 WEEKLY REVIEW WIZARD */}
      {tab === "REVIEW" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Weekly Review Wizard & Progress Report"
            subtitle="Auto-compiled from the last 7 days of real workspace activity"
            trailing={
              <OrvionCapsuleButton
                label="Export Report (.md)"
                limeFill
                leadingIcon={<Download className="w-3.5 h-3.5" />}
                onClick={() => {
                  const md = [
                    `# ZaQDesk Weekly Review (${todayKey})`,
                    "",
                    `- **Tasks Completed (total):** ${weeklyStats.tasksDone}`,
                    `- **Applications Sent (7d):** ${weeklyStats.appsSent}`,
                    `- **DSA Problems Reviewed (7d):** ${weeklyStats.dsaCount}`,
                    `- **Deep-Work Focus Hours (7d):** ${weeklyStats.focusHours}h`,
                    `- **Active Habits Tracked:** ${dailyHabits.length}`,
                    "",
                    "## Reflection & Next Week Plan",
                    reviewReflect || "Keep shipping consistently!",
                  ].join("\n");
                  triggerBlobDownload(
                    new Blob([md], { type: "text/markdown;charset=utf-8" }),
                    `weekly_review_${todayKey}.md`
                  );
                  notifyStatus("Exported Weekly Review Markdown report!");
                }}
              />
            }
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
            <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3">
              <span className="text-[#757B82]">Apps (7d)</span>
              <p className="text-[22px] font-bold tabular-nums">{weeklyStats.appsSent}</p>
            </div>
            <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3">
              <span className="text-[#757B82]">DSA Reviewed (7d)</span>
              <p className="text-[22px] font-bold tabular-nums">{weeklyStats.dsaCount}</p>
            </div>
            <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3">
              <span className="text-[#757B82]">Focus Hours (7d)</span>
              <p className="text-[22px] font-bold tabular-nums">{weeklyStats.focusHours}h</p>
            </div>
            <div className="rounded-xl bg-[#C6F432]/20 p-3">
              <span className="font-semibold">Tasks Done</span>
              <p className="text-[22px] font-bold tabular-nums">{weeklyStats.tasksDone}</p>
            </div>
          </div>
          <textarea
            rows={4}
            value={reviewReflect}
            onChange={(e) => setReviewReflect(e.target.value)}
            placeholder="What worked best this week? What will you drop or double down on next week?"
            className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-3 text-[12px]"
          />
        </GeminiCard>
      )}

      {/* #14 GOAL / OKR QUARTERLY ROADMAP */}
      {tab === "OKR" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Goal / OKR Quarterly Roadmap"
            subtitle="Track big milestones with progress rings linked directly to live app activity"
          />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {state.okrGoals.map((goal) => {
              const val = computeOkrCurrent(goal.autoLink, goal.current);
              const pct = Math.min(100, Math.round((val / Math.max(1, goal.target)) * 100));
              const r = 24;
              const c = 2 * Math.PI * r;
              const offset = c * (1 - pct / 100);
              return (
                <div
                  key={goal.id}
                  className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3.5 space-y-2"
                >
                  <div className="flex items-center gap-3">
                    <svg width="60" height="60" viewBox="0 0 60 60" className="shrink-0">
                      <circle cx="30" cy="30" r={r} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="6" />
                      <circle
                        cx="30"
                        cy="30"
                        r={r}
                        fill="none"
                        stroke="#C6F432"
                        strokeWidth="6"
                        strokeDasharray={c}
                        strokeDashoffset={offset}
                        strokeLinecap="round"
                        transform="rotate(-90 30 30)"
                      />
                      <text x="30" y="34" textAnchor="middle" fontSize="11" fontWeight="bold" fill="currentColor">
                        {pct}%
                      </text>
                    </svg>
                    <div className="min-w-0 flex-1">
                      <GeminiPill text={goal.quarter} tone="neutral" />
                      <h4 className="text-[12px] font-bold mt-1 leading-snug">{goal.title}</h4>
                      <p className="text-[10px] text-[#757B82] tabular-nums">
                        {val} / {goal.target} {goal.unit}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    {goal.autoLink === "NONE" ? (
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            okrGoals: prev.okrGoals.map((g) =>
                              g.id === goal.id ? { ...g, current: g.current + 1 } : g
                            ),
                          }))
                        }
                        className="h-6 px-2.5 rounded-full bg-[#C6F432] text-[#111315] text-[10px] font-bold cursor-pointer"
                      >
                        +1 Progress
                      </button>
                    ) : (
                      <GeminiPill text={`Auto: ${goal.autoLink.replace("_", " ")}`} tone="lime" />
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          okrGoals: prev.okrGoals.filter((g) => g.id !== goal.id),
                        }))
                      }
                      className="text-[#757B82] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
            <input type="text" value={okrTitle} onChange={(e) => setOkrTitle(e.target.value)} placeholder="New quarterly goal..." className="lg:col-span-2 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]" />
            <input type="number" value={okrTarget} onChange={(e) => setOkrTarget(Number(e.target.value) || 10)} className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px]" />
            <select value={okrAuto} onChange={(e) => setOkrAuto(e.target.value as OkrAutoLinkMetric)} className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[11px]">
              <option value="NONE">Manual (+1)</option>
              <option value="APPLIED_COUNT">Auto: Applied Jobs</option>
              <option value="DSA_SOLVED">Auto: DSA Problems</option>
              <option value="FOCUS_HOURS">Auto: Focus Hours</option>
              <option value="TASKS_DONE">Auto: Tasks Done</option>
            </select>
            <OrvionCapsuleButton
              label="Add OKR"
              limeFill
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!okrTitle.trim()) return;
                setState((prev) => ({
                  ...prev,
                  okrGoals: [
                    ...prev.okrGoals,
                    {
                      id: `okr_${Date.now().toString(36)}`,
                      title: okrTitle.trim(),
                      quarter: "Q1 2027",
                      target: Math.max(1, okrTarget),
                      current: 0,
                      unit: okrUnit || "items",
                      autoLink: okrAuto,
                    },
                  ],
                }));
                setOkrTitle("");
                setOkrUnit("items");
              }}
            />
          </div>
        </GeminiCard>
      )}

      {/* #15 HABIT FREEZE / REST-DAY MODE & BURNOUT CHECK */}
      {tab === "FREEZE" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <GeminiCard className="space-y-3">
            <GeminiSectionHeader
              title="Habit Freeze / Rest-Day Mode"
              subtitle="Log sick, travel, or recovery days so taking a break protects your streaks"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={freezeDateInput}
                onChange={(e) => setFreezeDateInput(e.target.value)}
                className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
              <OrvionCapsuleButton
                label="Freeze Day"
                limeFill
                leadingIcon={<Snowflake className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (!freezeDateInput) return;
                  setState((prev) => ({
                    ...prev,
                    habitFreezeDates: Array.from(
                      new Set([freezeDateInput, ...prev.habitFreezeDates])
                    ).sort().reverse(),
                  }));
                  notifyStatus(`Streak freeze enabled for ${freezeDateInput}.`);
                }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {state.habitFreezeDates.length === 0 ? (
                <p className="text-[11px] text-[#757B82]">No rest days frozen yet.</p>
              ) : (
                state.habitFreezeDates.map((d) => (
                  <span key={d} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-400 text-[11px] font-semibold">
                    <CalendarCheck className="w-3 h-3" /> {d}
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          habitFreezeDates: prev.habitFreezeDates.filter((x) => x !== d),
                        }))
                      }
                      className="cursor-pointer hover:text-red-400"
                    >
                      ×
                    </button>
                  </span>
                ))
              )}
            </div>
          </GeminiCard>

          <GeminiCard className="space-y-3">
            <GeminiSectionHeader
              title="Daily Burnout Check"
              subtitle={`Today: ${weeklyStats.todayFocusHours}h / ${state.dailyBurnoutCapHours}h healthy cap`}
            />
            <div className="h-4 rounded-full bg-[#E0E3E6] dark:bg-[#2B313A] overflow-hidden">
              <div
                className={`h-full transition-all ${
                  burnoutRatio >= 100
                    ? "bg-red-500"
                    : burnoutRatio >= 75
                    ? "bg-amber-500"
                    : "bg-[#C6F432]"
                }`}
                style={{ width: `${Math.max(4, burnoutRatio)}%` }}
              />
            </div>
            <p className="text-[12px] font-medium">
              {burnoutRatio >= 100
                ? "You've hit your daily focus cap — wrap up and rest!"
                : burnoutRatio >= 75
                ? "Approaching daily limit. Schedule a long break soon."
                : "Healthy pace! Plenty of sustainable energy left today."}
            </p>
            <label className="flex items-center justify-between text-[11px] text-[#757B82]">
              <span>Healthy Daily Cap (hours)</span>
              <input
                type="number"
                min={2}
                max={14}
                value={state.dailyBurnoutCapHours}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    dailyBurnoutCapHours: Math.max(2, Number(e.target.value) || 8),
                  }))
                }
                className="w-20 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
              />
            </label>
          </GeminiCard>
        </div>
      )}

      {/* #16 WHITEBOARD / ARCHITECTURE SKETCHPAD */}
      {tab === "BOARD" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Architecture Whiteboard Sketchpad"
            subtitle="Draw system design boxes, databases, arrows & freehand notes — export PNG or SVG"
            trailing={
              <div className="flex flex-wrap gap-1.5">
                <OrvionCapsuleButton
                  label="PNG"
                  filledDark
                  onClick={() => {
                    const url = canvasRef.current?.toDataURL("image/png");
                    if (!url) return;
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `whiteboard_${todayKey}.png`;
                    a.click();
                  }}
                />
                <OrvionCapsuleButton label="SVG" limeFill onClick={exportWhiteboardSvg} />
              </div>
            }
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {(["PEN", "RECT", "CIRCLE", "ARROW", "TEXT"] as WhiteboardTool[]).map((t) => (
              <GeminiFilterPill key={t} label={t} selected={wbTool === t} onClick={() => setWbTool(t)} />
            ))}
            {wbTool === "TEXT" && (
              <input
                type="text"
                value={wbTextPrompt}
                onChange={(e) => setWbTextPrompt(e.target.value)}
                placeholder="Label text..."
                className="w-32 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1 text-[11px]"
              />
            )}
            <div className="flex items-center gap-1 px-1">
              {["#C6F432", "#FFFFFF", "#38BDF8", "#F59E0B", "#F43F5E"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setWbColor(c)}
                  className={`w-6 h-6 rounded-full cursor-pointer border-2 ${wbColor === c ? "border-[#111315] dark:border-white scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setWbShapes((prev) => prev.slice(0, -1))}
              className="h-8 px-2.5 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3 h-3" /> Undo
            </button>
            <button
              type="button"
              onClick={() => setWbShapes([])}
              className="h-8 px-2.5 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] text-[11px] cursor-pointer"
            >
              Clear
            </button>
          </div>
          <canvas
            ref={canvasRef}
            width={840}
            height={420}
            className="w-full rounded-2xl border border-[#2B313A] touch-none cursor-crosshair"
            onPointerDown={(e) => {
              const pt = getCanvasPoint(e);
              if (wbTool === "TEXT") {
                setWbShapes((prev) => [
                  ...prev,
                  { id: `wb_${Date.now()}`, tool: "TEXT", color: wbColor, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, text: wbTextPrompt || "Node" },
                ]);
                return;
              }
              setDraftShape({
                id: `wb_${Date.now()}`,
                tool: wbTool,
                color: wbColor,
                x1: pt.x,
                y1: pt.y,
                x2: pt.x,
                y2: pt.y,
                points: wbTool === "PEN" ? [pt] : undefined,
              });
            }}
            onPointerMove={(e) => {
              if (!draftShape) return;
              const pt = getCanvasPoint(e);
              setDraftShape((prev) =>
                prev
                  ? {
                      ...prev,
                      x2: pt.x,
                      y2: pt.y,
                      points: prev.tool === "PEN" ? [...(prev.points || []), pt] : prev.points,
                    }
                  : null
              );
            }}
            onPointerUp={() => {
              if (draftShape) {
                setWbShapes((prev) => [...prev, draftShape]);
                setDraftShape(null);
              }
            }}
          />
        </GeminiCard>
      )}

      {/* #17 LOCAL VOICE MEMO RECORDER & TIMESTAMPED NOTES */}
      {tab === "VOICE" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Local Voice Memo Recorder (IndexedDB)"
            subtitle="Record interview reflections offline and attach clickable timestamp markers"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={memoTitle}
              onChange={(e) => setMemoTitle(e.target.value)}
              placeholder="Memo title (e.g. Meta Round 2 debrief)"
              className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            {!recording ? (
              <OrvionCapsuleButton
                label="Record Memo"
                limeFill
                leadingIcon={<Mic className="w-3.5 h-3.5" />}
                onClick={() => void startRecording()}
              />
            ) : (
              <OrvionCapsuleButton
                label={`Stop (${recSeconds}s)`}
                filledDark
                leadingIcon={<Square className="w-3.5 h-3.5" />}
                onClick={stopRecording}
              />
            )}
            {isSidePanelLikeView() && (
              <OrvionCapsuleButton
                label="Full Tab for Mic"
                onClick={() => openExtensionFullTab()}
              />
            )}
          </div>

          {activeMemoUrl && (
            <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 space-y-2">
              <audio ref={audioRef} controls src={activeMemoUrl} className="w-full" />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={markerText}
                  onChange={(e) => setMarkerText(e.target.value)}
                  placeholder="Marker note at current playback second..."
                  className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1 text-[11px]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const target = memos.find((m) => m.id === activeMemoId);
                    if (!target || !markerText.trim()) return;
                    const sec = Math.floor(audioRef.current?.currentTime || 0);
                    const updated: VoiceMemoMeta = {
                      ...target,
                      markers: [...target.markers, { id: `mk_${Date.now()}`, timeSec: sec, note: markerText.trim() }],
                    };
                    await updateVoiceMemoMeta(updated);
                    setMemos(await listVoiceMemos());
                    setMarkerText("");
                  }}
                  className="px-3 rounded-xl bg-[#C6F432] text-[#111315] text-[11px] font-bold cursor-pointer"
                >
                  + Marker
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {memos.map((m) => (
              <div key={m.id} className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[12px] font-bold">{m.title}</p>
                    <p className="text-[10px] text-[#757B82]">{m.durationSec}s • {Math.max(1, Math.round(m.sizeBytes / 1024))} KB</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <OrvionCapsuleButton
                      label="Play"
                      limeFill
                      onClick={async () => {
                        const blob = await loadVoiceMemoBlob(m.id);
                        if (!blob) return;
                        if (activeMemoUrl) URL.revokeObjectURL(activeMemoUrl);
                        setActiveMemoUrl(URL.createObjectURL(blob));
                        setActiveMemoId(m.id);
                      }}
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteVoiceMemo(m.id);
                        setMemos(await listVoiceMemos());
                        if (activeMemoId === m.id) {
                          setActiveMemoId("");
                          setActiveMemoUrl("");
                        }
                      }}
                      className="p-1 text-[#757B82] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {m.markers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {m.markers.map((mk) => (
                      <button
                        key={mk.id}
                        type="button"
                        onClick={() => {
                          if (activeMemoId === m.id && audioRef.current) {
                            audioRef.current.currentTime = mk.timeSec;
                            void audioRef.current.play();
                          }
                        }}
                        className="px-2 py-0.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[10px] font-mono cursor-pointer"
                      >
                        [{mk.timeSec}s] {mk.note}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </GeminiCard>
      )}

      {/* #18 CURRENCY, TIMEZONE & MEETING-OVERLAP CONVERTER */}
      {tab === "FXTZ" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <GeminiCard className="space-y-3">
            <GeminiSectionHeader
              title="Salary & Currency Converter"
              subtitle="Offline reference rates (USD/EUR/GBP/INR/CAD/AUD/SGD)"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={fxAmount}
                onChange={(e) => setFxAmount(Number(e.target.value) || 0)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px] font-bold tabular-nums"
              />
              <select value={fxFrom} onChange={(e) => setFxFrom(e.target.value)} className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-2 text-[12px]">
                {Object.keys(FX_RATES).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={fxTo} onChange={(e) => setFxTo(e.target.value)} className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-2 text-[12px]">
                {Object.keys(FX_RATES).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="rounded-2xl bg-[#C6F432]/20 border border-[#C6F432]/60 p-4 text-center">
              <p className="text-[11px] font-semibold text-[#757B82]">Converted Estimate</p>
              <p className="text-[28px] font-bold tabular-nums">
                {fxTo} {Math.round(convertedFx).toLocaleString()}
              </p>
            </div>
          </GeminiCard>

          <GeminiCard className="space-y-3">
            <GeminiSectionHeader
              title="Global Meeting-Overlap Grid"
              subtitle={`Slide UTC reference hour: ${String(utcBaseHour).padStart(2, "0")}:00 UTC`}
            />
            <input
              type="range"
              min={0}
              max={23}
              value={utcBaseHour}
              onChange={(e) => setUtcBaseHour(Number(e.target.value))}
              className="w-full accent-[#C6F432]"
            />
            <div className="space-y-1.5">
              {TZ_LIST.map((tz) => {
                const raw = (utcBaseHour + tz.offset + 24) % 24;
                const hr = Math.floor(raw);
                const min = (raw % 1) * 60;
                const isWork = hr >= 9 && hr < 18;
                return (
                  <div
                    key={tz.label}
                    className={`rounded-xl px-3 py-2 flex items-center justify-between text-[12px] border ${
                      isWork
                        ? "bg-[#C6F432]/15 border-[#C6F432]/60"
                        : "bg-[#F6F7F7] dark:bg-[#1D2126] border-[#E0E3E6] dark:border-[#2B313A]"
                    }`}
                  >
                    <span className="font-semibold">{tz.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold tabular-nums">
                        {String(hr).padStart(2, "0")}:{String(min).padStart(2, "0")}
                      </span>
                      <GeminiPill text={isWork ? "Work Hours" : "Off"} tone={isWork ? "lime" : "neutral"} />
                    </div>
                  </div>
                );
              })}
            </div>
          </GeminiCard>
        </div>
      )}
    </div>
  );
};
