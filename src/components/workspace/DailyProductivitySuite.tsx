import React, { useMemo, useState } from "react";
import {
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  Flame,
  Inbox,
  Kanban,
  Plus,
  Receipt,
  Rocket,
  RotateCcw,
  Sparkles,
  Trash2,
  Wind,
  Wrench,
  Zap,
} from "lucide-react";
import { DailyJournalEntry, DailyTaskItem, TextMacroItem, TimeBlockItem } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import { triggerBlobDownload } from "../../utils/zipExporter";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";
import { ProductivitySpeedPanel } from "./ProductivitySpeedPanel";
import { CommsAndQueuePanel } from "./CommsAndQueuePanel";
import { DevMicroToolsPanel } from "./DevMicroToolsPanel";
import { PersonalOpsPanel } from "./PersonalOpsPanel";

type ProdTab =
  | "TASKS_HABITS"
  | "SPEED_KANBAN"
  | "QUEUE_COMMS"
  | "DEV_TOOLS"
  | "OPS_FINANCE"
  | "TIME_BLOCKS"
  | "MACROS"
  | "JOURNAL"
  | "ROUTINE";

const BLOCK_COLORS: Record<TimeBlockItem["category"], string> = {
  DEEP_WORK: "bg-[#C6F432]/20 border-[#C6F432] text-[#111315] dark:text-[#F3F5F7]",
  APPLY: "bg-blue-500/15 border-blue-500/60 text-[#111315] dark:text-[#F3F5F7]",
  STUDY: "bg-purple-500/15 border-purple-500/60 text-[#111315] dark:text-[#F3F5F7]",
  INTERVIEW: "bg-amber-500/15 border-amber-500/60 text-[#111315] dark:text-[#F3F5F7]",
  BREAK: "bg-emerald-500/15 border-emerald-500/60 text-[#111315] dark:text-[#F3F5F7]",
  ADMIN: "bg-slate-500/15 border-slate-500/60 text-[#111315] dark:text-[#F3F5F7]",
};

export const DailyProductivitySuite: React.FC = () => {
  const {
    dailyTasks,
    addDailyTask,
    toggleDailyTask,
    deleteDailyTask,
    rolloverPendingTasksToToday,
    dailyHabits,
    addDailyHabit,
    toggleHabitForDate,
    deleteDailyHabit,
    timeBlocks,
    addTimeBlock,
    deleteTimeBlock,
    textMacros,
    addTextMacro,
    incrementMacroUse,
    deleteTextMacro,
    dailyJournal,
    saveDailyJournalEntry,
    morningRoutineLinks,
    addMorningRoutineLink,
    deleteMorningRoutineLink,
    launchMorningRoutine,
    appliedRecords,
    studyFocusSessions,
    setIsZenMode,
    notifyStatus,
  } = useNexus();

  const todayKey = new Date().toISOString().slice(0, 10);
  const [tab, setTab] = useState<ProdTab>("TASKS_HABITS");

  // Tasks state
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<DailyTaskItem["priority"]>("TOP3");
  const [newTaskCategory, setNewTaskCategory] = useState<DailyTaskItem["category"]>("APPLY");

  // Habit state
  const [newHabitName, setNewHabitName] = useState("");
  const [newHabitTarget, setNewHabitTarget] = useState("Daily");

  // Time block state
  const [tbStart, setTbStart] = useState("10");
  const [tbDuration, setTbDuration] = useState("1");
  const [tbTitle, setTbTitle] = useState("");
  const [tbCategory, setTbCategory] = useState<TimeBlockItem["category"]>("DEEP_WORK");

  // Macro state
  const [macroQuery, setMacroQuery] = useState("");
  const [macroTrigger, setMacroTrigger] = useState("");
  const [macroTitle, setMacroTitle] = useState("");
  const [macroBody, setMacroBody] = useState("");
  const [macroCategory, setMacroCategory] = useState<TextMacroItem["category"]>("EMAIL");
  const [copiedMacroId, setCopiedMacroId] = useState<string | null>(null);

  // Journal state
  const existingTodayJournal = dailyJournal.find((j) => j.dateKey === todayKey);
  const [wins, setWins] = useState(existingTodayJournal?.wins ?? "");
  const [blockers, setBlockers] = useState(existingTodayJournal?.blockers ?? "");
  const [tomorrowFocus, setTomorrowFocus] = useState(existingTodayJournal?.tomorrowFocus ?? "");
  const [mood, setMood] = useState<DailyJournalEntry["mood"]>(existingTodayJournal?.mood ?? "GOOD");

  // Morning Routine state
  const [routineLabel, setRoutineLabel] = useState("");
  const [routineUrl, setRoutineUrl] = useState("");

  const last7Keys = useMemo(() => {
    const keys: Array<{ key: string; label: string }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000);
      keys.push({
        key: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString(undefined, { weekday: "narrow" }),
      });
    }
    return keys;
  }, []);

  const todayTasks = useMemo(
    () => dailyTasks.filter((t) => t.dateKey === todayKey),
    [dailyTasks, todayKey]
  );
  const pastUnfinishedCount = useMemo(
    () => dailyTasks.filter((t) => !t.done && t.dateKey < todayKey).length,
    [dailyTasks, todayKey]
  );
  const top3Done = todayTasks.filter((t) => t.priority === "TOP3" && t.done).length;
  const top3Total = todayTasks.filter((t) => t.priority === "TOP3").length;

  const todayBlocks = useMemo(
    () =>
      timeBlocks
        .filter((b) => b.dateKey === todayKey)
        .sort((a, b) => a.startHour - b.startHour),
    [timeBlocks, todayKey]
  );

  const todayAppliedCount = useMemo(
    () => appliedRecords.filter((r) => r.dateLabel === todayKey).length,
    [appliedRecords, todayKey]
  );
  const todayFocusMins = useMemo(
    () =>
      studyFocusSessions
        .filter((s) => s.dateKey === todayKey)
        .reduce((acc, s) => acc + s.minutes, 0),
    [studyFocusSessions, todayKey]
  );

  const filteredMacros = useMemo(() => {
    const q = macroQuery.trim().toLowerCase();
    if (!q) return textMacros;
    return textMacros.filter(
      (m) =>
        m.trigger.toLowerCase().includes(q) ||
        m.title.toLowerCase().includes(q) ||
        m.body.toLowerCase().includes(q)
    );
  }, [macroQuery, textMacros]);

  const currentHour = new Date().getHours();

  const exportJournalMarkdown = () => {
    const md = [
      `# NexusDesk Weekly Standup Journal`,
      `Exported: ${new Date().toLocaleDateString()}`,
      "",
      ...dailyJournal
        .slice(0, 14)
        .map((j) =>
          [
            `## ${j.dateKey} — Mood: ${j.mood}`,
            `- **Wins:** ${j.wins || "—"}`,
            `- **Blockers:** ${j.blockers || "—"}`,
            `- **Tomorrow's Focus:** ${j.tomorrowFocus || "—"}`,
            "",
          ].join("\n")
        ),
    ].join("\n");
    triggerBlobDownload(new Blob([md], { type: "text/markdown;charset=utf-8" }), `standup_journal_${todayKey}.md`);
    notifyStatus("Exported standup journal as Markdown!");
  };

  return (
    <div className="space-y-4">
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="Daily Productivity Suite"
          subtitle="Cut daily friction: Top 3 tasks, habit streaks, time-blocking, text macros, standup journal & 1-click routine launch"
          trailing={
            <div className="flex flex-wrap items-center gap-1.5">
              <OrvionCapsuleButton
                label="Zen Mode"
                filledDark
                leadingIcon={<Wind className="w-3.5 h-3.5" />}
                onClick={() => setIsZenMode(true)}
              />
              <OrvionCapsuleButton
                label={`Launch Routine (${morningRoutineLinks.length})`}
                limeFill
                leadingIcon={<Rocket className="w-3.5 h-3.5" />}
                onClick={launchMorningRoutine}
              />
            </div>
          }
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2">
            <span className="text-[#757B82]">Top 3 Done</span>
            <p className="text-[16px] font-bold tabular-nums">
              {top3Done}/{top3Total || 3}
            </p>
          </div>
          <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2">
            <span className="text-[#757B82]">Applied Today</span>
            <p className="text-[16px] font-bold tabular-nums">{todayAppliedCount}</p>
          </div>
          <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2">
            <span className="text-[#757B82]">Focus Today</span>
            <p className="text-[16px] font-bold tabular-nums">{todayFocusMins}m</p>
          </div>
          <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2">
            <span className="text-[#757B82]">Saved Macros</span>
            <p className="text-[16px] font-bold tabular-nums">{textMacros.length}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          <GeminiFilterPill
            label="Top 3 & Habits"
            leadingIcon={<CheckCircle2 className="w-3 h-3" />}
            selected={tab === "TASKS_HABITS"}
            onClick={() => setTab("TASKS_HABITS")}
          />
          <GeminiFilterPill
            label="Time-Blocking"
            leadingIcon={<CalendarClock className="w-3 h-3" />}
            selected={tab === "TIME_BLOCKS"}
            onClick={() => setTab("TIME_BLOCKS")}
          />
          <GeminiFilterPill
            label={`Text Macros (${textMacros.length})`}
            leadingIcon={<Zap className="w-3 h-3" />}
            selected={tab === "MACROS"}
            onClick={() => setTab("MACROS")}
          />
          <GeminiFilterPill
            label="Standup Journal"
            leadingIcon={<BookOpen className="w-3 h-3" />}
            selected={tab === "JOURNAL"}
            onClick={() => setTab("JOURNAL")}
          />
          <GeminiFilterPill
            label="Kanban & Speed"
            leadingIcon={<Kanban className="w-3 h-3" />}
            selected={tab === "SPEED_KANBAN"}
            onClick={() => setTab("SPEED_KANBAN")}
          />
          <GeminiFilterPill
            label="Queue & Comms"
            leadingIcon={<Inbox className="w-3 h-3" />}
            selected={tab === "QUEUE_COMMS"}
            onClick={() => setTab("QUEUE_COMMS")}
          />
          <GeminiFilterPill
            label="Dev Tools"
            leadingIcon={<Wrench className="w-3 h-3" />}
            selected={tab === "DEV_TOOLS"}
            onClick={() => setTab("DEV_TOOLS")}
          />
          <GeminiFilterPill
            label="Ops & Finance"
            leadingIcon={<Receipt className="w-3 h-3" />}
            selected={tab === "OPS_FINANCE"}
            onClick={() => setTab("OPS_FINANCE")}
          />
          <GeminiFilterPill
            label="Morning Routine"
            leadingIcon={<Rocket className="w-3 h-3" />}
            selected={tab === "ROUTINE"}
            onClick={() => setTab("ROUTINE")}
          />
        </div>
      </GeminiCard>

      {/* EXTENDED LOCAL-FIRST PRODUCTIVITY MODULES */}
      {tab === "SPEED_KANBAN" && <ProductivitySpeedPanel />}
      {tab === "QUEUE_COMMS" && <CommsAndQueuePanel />}
      {tab === "DEV_TOOLS" && <DevMicroToolsPanel />}
      {tab === "OPS_FINANCE" && <PersonalOpsPanel />}

      {/* TAB 1: TOP 3 TASKS & HABIT STREAKS */}
      {tab === "TASKS_HABITS" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <GeminiCard className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold">Today's Priorities ({todayKey})</h3>
              {pastUnfinishedCount > 0 && (
                <button
                  type="button"
                  onClick={rolloverPendingTasksToToday}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-500 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Roll over {pastUnfinishedCount} past
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newTaskTitle.trim()) {
                    addDailyTask(newTaskTitle, newTaskPriority, newTaskCategory);
                    setNewTaskTitle("");
                  }
                }}
                placeholder="Add must-win task..."
                className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as DailyTaskItem["priority"])}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
              >
                <option value="TOP3">Top 3</option>
                <option value="NORMAL">Normal</option>
              </select>
              <select
                value={newTaskCategory}
                onChange={(e) => setNewTaskCategory(e.target.value as DailyTaskItem["category"])}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
              >
                <option value="APPLY">Apply</option>
                <option value="CODE">Code</option>
                <option value="STUDY">Study</option>
                <option value="ADMIN">Admin</option>
                <option value="PERSONAL">Personal</option>
              </select>
              <OrvionCapsuleButton
                label="Add"
                limeFill
                leadingIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (!newTaskTitle.trim()) return;
                  addDailyTask(newTaskTitle, newTaskPriority, newTaskCategory);
                  setNewTaskTitle("");
                }}
              />
            </div>

            <div className="space-y-1.5">
              {todayTasks.length === 0 ? (
                <p className="text-[12px] text-[#757B82] py-4 text-center">
                  No tasks for today yet. Add your Top 3 wins above!
                </p>
              ) : (
                [...todayTasks]
                  .sort((a, b) => {
                    if (a.done !== b.done) return a.done ? 1 : -1;
                    if (a.priority !== b.priority) return a.priority === "TOP3" ? -1 : 1;
                    return b.createdAt - a.createdAt;
                  })
                  .map((task) => (
                    <div
                      key={task.id}
                      className={`rounded-xl border px-3 py-2 flex items-center gap-2.5 ${
                        task.done
                          ? "bg-[#F6F7F7]/60 dark:bg-[#1D2126]/50 border-[#E0E3E6] dark:border-[#2B313A] opacity-70"
                          : task.priority === "TOP3"
                          ? "bg-[#C6F432]/10 border-[#C6F432]/60"
                          : "bg-[#F6F7F7] dark:bg-[#1D2126] border-[#E0E3E6] dark:border-[#2B313A]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleDailyTask(task.id)}
                        className="shrink-0 text-[#111315] dark:text-[#C6F432] cursor-pointer"
                      >
                        {task.done ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <Circle className="w-4 h-4" />
                        )}
                      </button>
                      <span
                        className={`flex-1 text-[12px] font-medium ${
                          task.done ? "line-through text-[#757B82]" : ""
                        }`}
                      >
                        {task.title}
                      </span>
                      <GeminiPill
                        text={task.priority === "TOP3" ? "TOP 3" : task.category}
                        tone={task.priority === "TOP3" && !task.done ? "lime" : "neutral"}
                      />
                      <button
                        type="button"
                        onClick={() => deleteDailyTask(task.id)}
                        className="text-[#757B82] hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
              )}
            </div>
          </GeminiCard>

          <GeminiCard className="space-y-3">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#C6F432]" />
              <h3 className="text-[14px] font-semibold">Daily Habits (7-Day Streak Grid)</h3>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newHabitName}
                onChange={(e) => setNewHabitName(e.target.value)}
                placeholder="New habit (e.g. Zero inbox, Read 20m)"
                className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                value={newHabitTarget}
                onChange={(e) => setNewHabitTarget(e.target.value)}
                placeholder="Target"
                className="w-20 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
              />
              <OrvionCapsuleButton
                label="Add"
                filledDark
                onClick={() => {
                  if (!newHabitName.trim()) return;
                  addDailyHabit(newHabitName, newHabitTarget);
                  setNewHabitName("");
                }}
              />
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-[1fr_repeat(7,26px)_22px] gap-1 items-center text-[10px] text-[#757B82] font-semibold px-1">
                <span>Habit</span>
                {last7Keys.map((d) => (
                  <span key={d.key} className="text-center">
                    {d.label}
                  </span>
                ))}
                <span />
              </div>
              {dailyHabits.map((hab) => (
                <div
                  key={hab.id}
                  className="grid grid-cols-[1fr_repeat(7,26px)_22px] gap-1 items-center rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] px-2 py-1.5"
                >
                  <div className="min-w-0 pr-1">
                    <p className="text-[12px] font-medium truncate">{hab.name}</p>
                    <p className="text-[9px] text-[#757B82]">
                      {hab.targetLabel} • {hab.completedDates.length} total
                    </p>
                  </div>
                  {last7Keys.map((d) => {
                    const checked = hab.completedDates.includes(d.key);
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => toggleHabitForDate(hab.id, d.key)}
                        className={`w-6 h-6 rounded-lg border text-[10px] flex items-center justify-center cursor-pointer transition-colors ${
                          checked
                            ? "bg-[#C6F432] border-transparent text-[#111315] font-bold"
                            : "bg-white dark:bg-[#16191D] border-[#E0E3E6] dark:border-[#2B313A]"
                        }`}
                      >
                        {checked ? <Check className="w-3 h-3" /> : ""}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => deleteDailyHabit(hab.id)}
                    className="text-[#757B82] hover:text-red-500 cursor-pointer flex justify-center"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </GeminiCard>
        </div>
      )}

      {/* TAB 2: TIME-BLOCKING DAY PLANNER */}
      {tab === "TIME_BLOCKS" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Time-Blocking Day Planner"
            subtitle={`Visual schedule for ${todayKey} • Now: ${String(currentHour).padStart(2, "0")}:00`}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input
              type="text"
              value={tbTitle}
              onChange={(e) => setTbTitle(e.target.value)}
              placeholder="Block label (e.g. Mock Interview)"
              className="lg:col-span-2 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <select
              value={tbStart}
              onChange={(e) => setTbStart(e.target.value)}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
            >
              {Array.from({ length: 16 }, (_, i) => i + 7).map((hr) => (
                <option key={hr} value={hr}>
                  Start {String(hr).padStart(2, "0")}:00
                </option>
              ))}
            </select>
            <select
              value={tbDuration}
              onChange={(e) => setTbDuration(e.target.value)}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
            >
              <option value="0.5">30 min</option>
              <option value="1">1 hour</option>
              <option value="1.5">1.5 hours</option>
              <option value="2">2 hours</option>
              <option value="3">3 hours</option>
            </select>
            <div className="flex gap-1.5">
              <select
                value={tbCategory}
                onChange={(e) => setTbCategory(e.target.value as TimeBlockItem["category"])}
                className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2 py-1.5 text-[11px]"
              >
                <option value="DEEP_WORK">Deep Work</option>
                <option value="APPLY">Apply</option>
                <option value="STUDY">Study</option>
                <option value="INTERVIEW">Interview</option>
                <option value="BREAK">Break</option>
                <option value="ADMIN">Admin</option>
              </select>
              <OrvionCapsuleButton
                label="Add"
                limeFill
                onClick={() => {
                  if (!tbTitle.trim()) return;
                  addTimeBlock({
                    dateKey: todayKey,
                    startHour: Number(tbStart),
                    durationHours: Number(tbDuration),
                    title: tbTitle.trim(),
                    category: tbCategory,
                  });
                  setTbTitle("");
                }}
              />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            {todayBlocks.length === 0 ? (
              <p className="text-[12px] text-[#757B82] text-center py-6">
                No time blocks scheduled yet for today.
              </p>
            ) : (
              todayBlocks.map((b) => {
                const isNow = currentHour >= b.startHour && currentHour < b.startHour + b.durationHours;
                const endHr = b.startHour + b.durationHours;
                return (
                  <div
                    key={b.id}
                    className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${BLOCK_COLORS[b.category]} ${
                      isNow ? "ring-2 ring-[#C6F432]" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-[11px] font-bold shrink-0">
                        {String(Math.floor(b.startHour)).padStart(2, "0")}:00 –{" "}
                        {String(Math.floor(endHr)).padStart(2, "0")}:
                        {endHr % 1 ? "30" : "00"}
                      </span>
                      <span className="text-[13px] font-semibold truncate">{b.title}</span>
                      {isNow && <GeminiPill text="NOW" tone="lime" />}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-bold uppercase opacity-75">
                        {b.category.replace("_", " ")}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteTimeBlock(b.id)}
                        className="opacity-70 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </GeminiCard>
      )}

      {/* TAB 3: REUSABLE TEXT MACROS / SNIPPET EXPANDER */}
      {tab === "MACROS" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Reusable Text Macros & Instant Reply Expander"
            subtitle="Eliminate repetitive typing — click any macro like /intro or /avail to copy its full expanded reply"
          />

          <input
            type="text"
            value={macroQuery}
            onChange={(e) => setMacroQuery(e.target.value)}
            placeholder="Search macros by /trigger or text..."
            className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px]"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filteredMacros.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <code className="px-2 py-0.5 rounded-full bg-[#C6F432] text-[#111315] text-[11px] font-bold font-mono">
                      {m.trigger}
                    </code>
                    <span className="text-[12px] font-semibold truncate">{m.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] text-[#757B82]">{m.useCount}×</span>
                    <button
                      type="button"
                      onClick={() => deleteTextMacro(m.id)}
                      className="text-[#757B82] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA] line-clamp-3">
                  {m.body}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(m.body);
                    incrementMacroUse(m.id);
                    setCopiedMacroId(m.id);
                    setTimeout(() => setCopiedMacroId(null), 1500);
                    notifyStatus(`Copied macro ${m.trigger}`);
                  }}
                  className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[11px] font-semibold cursor-pointer hover:border-[#C6F432]"
                >
                  {copiedMacroId === m.id ? (
                    <Check className="w-3 h-3 text-[#10B981]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedMacroId === m.id ? "Copied!" : "1-Click Copy"}
                </button>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E0E3E6] dark:border-[#2B313A] space-y-2">
            <p className="text-[12px] font-semibold">Create New Macro</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={macroTrigger}
                onChange={(e) => setMacroTrigger(e.target.value)}
                placeholder="/trigger (e.g. /salary)"
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px] font-mono"
              />
              <input
                type="text"
                value={macroTitle}
                onChange={(e) => setMacroTitle(e.target.value)}
                placeholder="Macro Title"
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <select
                value={macroCategory}
                onChange={(e) => setMacroCategory(e.target.value as TextMacroItem["category"])}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px]"
              >
                <option value="EMAIL">Email</option>
                <option value="LINKEDIN">LinkedIn</option>
                <option value="APPLY">Apply Form</option>
                <option value="CODE">Code</option>
                <option value="GENERAL">General</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={macroBody}
              onChange={(e) => setMacroBody(e.target.value)}
              placeholder="Full expanded snippet text..."
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
            />
            <OrvionCapsuleButton
              label="Save Macro"
              limeFill
              onClick={() => {
                if (!macroTrigger.trim() || !macroBody.trim()) return;
                addTextMacro({
                  trigger: macroTrigger,
                  title: macroTitle.trim() || macroTrigger,
                  body: macroBody.trim(),
                  category: macroCategory,
                });
                setMacroTrigger("");
                setMacroTitle("");
                setMacroBody("");
              }}
            />
          </div>
        </GeminiCard>
      )}

      {/* TAB 4: DAILY STANDUP JOURNAL */}
      {tab === "JOURNAL" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title={`Daily Standup & Reflection (${todayKey})`}
            subtitle={`Auto-synced today: ${todayAppliedCount} applied • ${todayFocusMins}m focused • ${top3Done} Top-3 task(s) done`}
            trailing={
              <OrvionCapsuleButton
                label="Export .md"
                leadingIcon={<Download className="w-3.5 h-3.5" />}
                onClick={exportJournalMarkdown}
              />
            }
          />
          <div className="flex flex-wrap gap-1.5">
            {(["GREAT", "GOOD", "OKAY", "TIRED"] as DailyJournalEntry["mood"][]).map((m) => (
              <GeminiFilterPill
                key={m}
                label={m}
                selected={mood === m}
                onClick={() => setMood(m)}
              />
            ))}
          </div>
          <label className="block space-y-1 text-[11px] text-[#757B82]">
            <span>What went well / Wins today</span>
            <textarea
              rows={2}
              value={wins}
              onChange={(e) => setWins(e.target.value)}
              placeholder="Shipped feature, finished Stripe prep round, solved 3 graph problems..."
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
            />
          </label>
          <label className="block space-y-1 text-[11px] text-[#757B82]">
            <span>Blockers or Distractions</span>
            <textarea
              rows={2}
              value={blockers}
              onChange={(e) => setBlockers(e.target.value)}
              placeholder="Context switching, stuck on DP transitions..."
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
            />
          </label>
          <label className="block space-y-1 text-[11px] text-[#757B82]">
            <span>#1 Focus for Tomorrow</span>
            <input
              type="text"
              value={tomorrowFocus}
              onChange={(e) => setTomorrowFocus(e.target.value)}
              placeholder="Finish system design notes & follow up with 2 recruiters"
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
            />
          </label>
          <div className="flex justify-end">
            <OrvionCapsuleButton
              label="Save Standup Entry"
              limeFill
              leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={() =>
                saveDailyJournalEntry({
                  dateKey: todayKey,
                  wins,
                  blockers,
                  tomorrowFocus,
                  mood,
                })
              }
            />
          </div>
        </GeminiCard>
      )}

      {/* TAB 5: MORNING ROUTINE SMART LAUNCHER */}
      {tab === "ROUTINE" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Morning Routine 1-Click Stack Launcher"
            subtitle="Open your entire daily set of work tabs inside the workspace browser with one click"
            trailing={
              <OrvionCapsuleButton
                label="Launch All Tabs"
                limeFill
                leadingIcon={<Rocket className="w-3.5 h-3.5" />}
                onClick={launchMorningRoutine}
              />
            }
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={routineLabel}
              onChange={(e) => setRoutineLabel(e.target.value)}
              placeholder="Tab Label (e.g. Gmail, Linear, LeetCode)"
              className="sm:w-52 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <input
              type="text"
              value={routineUrl}
              onChange={(e) => setRoutineUrl(e.target.value)}
              placeholder="URL (e.g. wellfound.com/jobs)"
              className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <OrvionCapsuleButton
              label="Add Link"
              filledDark
              onClick={() => {
                if (!routineLabel.trim() || !routineUrl.trim()) return;
                addMorningRoutineLink(routineLabel, routineUrl);
                setRoutineLabel("");
                setRoutineUrl("");
              }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {morningRoutineLinks.map((l) => (
              <div
                key={l.id}
                className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold truncate">{l.label}</p>
                  <p className="text-[10px] text-[#757B82] truncate">{l.url}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMorningRoutineLink(l.id)}
                  className="text-[#757B82] hover:text-red-500 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </GeminiCard>
      )}
    </div>
  );
};
