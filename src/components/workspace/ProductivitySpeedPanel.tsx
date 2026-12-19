import React, { useMemo, useState } from "react";
import {
  CalendarCheck,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  Copy,
  FileCode2,
  Kanban,
  Moon,
  Plus,
  Repeat,
  RotateCcw,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { DailyTaskItem, RecurringTaskTemplate } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

type KanbanStatus = NonNullable<DailyTaskItem["kanbanStatus"]>;

const KANBAN_COLS: Array<{ id: KanbanStatus; label: string; hint: string }> = [
  { id: "BACKLOG", label: "Backlog", hint: "Later" },
  { id: "THIS_WEEK", label: "This Week", hint: "Planned" },
  { id: "TODAY", label: "Today", hint: "Active" },
  { id: "WAITING", label: "Waiting", hint: "Blocked / Reply" },
  { id: "DONE", label: "Done", hint: "Shipped" },
];

const SHELF_STORAGE_KEY = "nexusdesk_clipboard_shelf_v1";

interface ShelfSlot {
  label: string;
  value: string;
}

interface ParsedPasteResult {
  company: string;
  role: string;
  salary: string;
  email: string;
  deadline: string;
  applyUrl: string;
}

function parseMessyJobText(raw: string): ParsedPasteResult {
  const text = raw.trim();
  const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const urlMatch = text.match(/https?:\/\/[^\s)>,]+/i);
  const salaryMatch =
    text.match(
      /(?:\$|€|£|₹|USD|INR|EUR|GBP)\s?\d[\d,]*(?:\.\d+)?\s?(?:k|K|L|LPA|m|M)?(?:\s?(?:-|–|to)\s?(?:\$|€|£|₹)?\s?\d[\d,]*(?:\.\d+)?\s?(?:k|K|L|LPA|m|M)?)?(?:\s*(?:\/yr|\/year|per year|\/mo|\/month|annually|TC|base))?/i
    ) || null;
  const deadlineMatch = text.match(
    /(?:deadline|apply by|due|closes?|before)\s*[:\-]?\s*([A-Za-z]{3,9}\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i
  );

  // Extract company / role heuristics
  let company = "";
  let role = "";
  const atPattern = text.match(/(?:at|@|join)\s+([A-Z][A-Za-z0-9&.\- ]{1,36}?)(?:\s+(?:as|for|is|in|remote|hybrid|\||-|—|\.|,|\n)|$)/);
  const roleHeaderMatch = text.match(
    /(?:role|position|title|hiring(?:\s+for)?)\s*[:\-]\s*([^\n|•]{2,60})/i
  );
  const companyHeaderMatch = text.match(/(?:company|org(?:anization)?)\s*[:\-]\s*([^\n|•]{2,50})/i);

  if (companyHeaderMatch) company = companyHeaderMatch[1].trim();
  else if (atPattern) company = atPattern[1].trim();

  if (roleHeaderMatch) role = roleHeaderMatch[1].trim();
  else {
    const firstLine = text.split(/\n/)[0]?.trim() || "";
    if (firstLine.length > 3 && firstLine.length <= 72) {
      role = firstLine;
    }
  }

  let deadline = "";
  if (deadlineMatch) {
    const candidate = deadlineMatch[1].trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(candidate)) {
      deadline = candidate;
    } else {
      const parsedDate = Date.parse(candidate);
      if (!Number.isNaN(parsedDate)) {
        deadline = new Date(parsedDate).toISOString().slice(0, 10);
      } else {
        deadline = candidate;
      }
    }
  }

  return {
    company,
    role,
    salary: salaryMatch ? salaryMatch[0].trim() : "",
    email: emailMatch ? emailMatch[0].trim() : "",
    deadline,
    applyUrl: urlMatch ? urlMatch[0].replace(/[.,;]+$/, "") : "",
  };
}

function getTaskKanbanColumn(task: DailyTaskItem, todayKey: string): KanbanStatus {
  if (task.kanbanStatus) return task.kanbanStatus;
  if (task.done) return "DONE";
  return task.dateKey === todayKey ? "TODAY" : "THIS_WEEK";
}

function loadInitialShelf(profile: {
  fullName: string;
  email: string;
  phone: string;
  linkedinUrl: string;
  githubHandle: string;
  portfolioUrl: string;
  headline: string;
  location: string;
  skillsCsv: string;
}): ShelfSlot[] {
  try {
    const raw = localStorage.getItem(SHELF_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ShelfSlot[];
      if (Array.isArray(parsed) && parsed.length === 10) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const gh = profile.githubHandle
    ? `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
    : "";
  return [
    { label: "Full Name", value: profile.fullName || "" },
    { label: "Email", value: profile.email || "" },
    { label: "Phone", value: profile.phone || "" },
    { label: "LinkedIn", value: profile.linkedinUrl || "" },
    { label: "GitHub", value: gh },
    { label: "Portfolio", value: profile.portfolioUrl || "" },
    { label: "Headline", value: profile.headline || "" },
    { label: "Location", value: profile.location || "" },
    { label: "Skills", value: profile.skillsCsv || "" },
    { label: "Cover Note", value: "" },
  ];
}

export const ProductivitySpeedPanel: React.FC = () => {
  const {
    profile,
    dailyTasks,
    addDailyTask,
    toggleDailyTask,
    deleteDailyTask,
    moveTaskKanban,
    rolloverPendingTasksToToday,
    recurringTemplates,
    addRecurringTemplate,
    deleteRecurringTemplate,
    runRecurringTemplatesNow,
    saveDailyJournalEntry,
    createTimeMachineCheckpoint,
    timeBlocks,
    addDeadlineItem,
    openLatexResumeBuilder,
    notifyStatus,
  } = useNexus();

  const todayKey = new Date().toISOString().slice(0, 10);
  const tomorrowKey = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  // Sub-section quick focus
  const [section, setSection] = useState<"KANBAN" | "PARSER" | "RECURRING" | "SHUTDOWN" | "SHELF">(
    "KANBAN"
  );

  // #1 Kanban state
  const [kanbanInput, setKanbanInput] = useState("");
  const [kanbanCategory, setKanbanCategory] = useState<DailyTaskItem["category"]>("CODE");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<KanbanStatus | null>(null);

  // #2 Smart Paste-Parser state
  const [rawPaste, setRawPaste] = useState("");
  const [parsed, setParsed] = useState<ParsedPasteResult | null>(null);

  // #3 Recurring Templates state
  const [recTitle, setRecTitle] = useState("");
  const [recCadence, setRecCadence] = useState<RecurringTaskTemplate["cadence"]>("WEEKLY_MON");
  const [recCategory, setRecCategory] = useState<DailyTaskItem["category"]>("APPLY");
  const [recPriority, setRecPriority] = useState<DailyTaskItem["priority"]>("NORMAL");

  // #4 End-of-Day Shutdown state
  const [shutdownWins, setShutdownWins] = useState("");
  const [shutdownBlockers, setShutdownBlockers] = useState("");
  const [shutdownTomorrow, setShutdownTomorrow] = useState("");
  const [shutdownStepDone, setShutdownStepDone] = useState({
    rolled: false,
    journal: false,
    checkpoint: false,
  });

  // #5 Clipboard 10-slot Shelf state
  const [shelf, setShelf] = useState<ShelfSlot[]>(() => loadInitialShelf(profile));
  const [copiedSlot, setCopiedSlot] = useState<number | null>(null);

  const persistShelf = (next: ShelfSlot[]) => {
    setShelf(next);
    try {
      localStorage.setItem(SHELF_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const reseedShelfFromProfile = () => {
    const gh = profile.githubHandle
      ? `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
      : "";
    const fresh: ShelfSlot[] = [
      { label: "Full Name", value: profile.fullName || "" },
      { label: "Email", value: profile.email || "" },
      { label: "Phone", value: profile.phone || "" },
      { label: "LinkedIn", value: profile.linkedinUrl || "" },
      { label: "GitHub", value: gh },
      { label: "Portfolio", value: profile.portfolioUrl || "" },
      { label: "Headline", value: profile.headline || "" },
      { label: "Location", value: profile.location || "" },
      { label: "Skills", value: profile.skillsCsv || "" },
      { label: "Cover Note", value: shelf[9]?.value || "" },
    ];
    persistShelf(fresh);
    notifyStatus("Refreshed 10-slot shelf from Candidate Profile.");
  };

  const groupedTasks = useMemo(() => {
    const map: Record<KanbanStatus, DailyTaskItem[]> = {
      BACKLOG: [],
      THIS_WEEK: [],
      TODAY: [],
      WAITING: [],
      DONE: [],
    };
    dailyTasks.forEach((task) => {
      const col = getTaskKanbanColumn(task, todayKey);
      map[col].push(task);
    });
    return map;
  }, [dailyTasks, todayKey]);

  const pastUnfinishedCount = useMemo(
    () => dailyTasks.filter((t) => !t.done && t.dateKey < todayKey).length,
    [dailyTasks, todayKey]
  );

  const tomorrowBlocks = useMemo(
    () =>
      timeBlocks
        .filter((b) => b.dateKey === tomorrowKey)
        .sort((a, b) => a.startHour - b.startHour),
    [timeBlocks, tomorrowKey]
  );

  const handleParse = () => {
    if (!rawPaste.trim()) return;
    setParsed(parseMessyJobText(rawPaste));
    notifyStatus("Extracted structured fields from pasted text.");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <GeminiFilterPill
          label="Weekly Kanban"
          leadingIcon={<Kanban className="w-3 h-3" />}
          selected={section === "KANBAN"}
          onClick={() => setSection("KANBAN")}
        />
        <GeminiFilterPill
          label="Smart Paste-Parser"
          leadingIcon={<Wand2 className="w-3 h-3" />}
          selected={section === "PARSER"}
          onClick={() => setSection("PARSER")}
        />
        <GeminiFilterPill
          label={`Recurring (${recurringTemplates.length})`}
          leadingIcon={<Repeat className="w-3 h-3" />}
          selected={section === "RECURRING"}
          onClick={() => setSection("RECURRING")}
        />
        <GeminiFilterPill
          label="EOD Shutdown Ritual"
          leadingIcon={<Moon className="w-3 h-3" />}
          selected={section === "SHUTDOWN"}
          onClick={() => setSection("SHUTDOWN")}
        />
        <GeminiFilterPill
          label="10-Slot Paste Shelf"
          leadingIcon={<ClipboardList className="w-3 h-3" />}
          selected={section === "SHELF"}
          onClick={() => setSection("SHELF")}
        />
      </div>

      {/* #1 WEEKLY KANBAN BOARD */}
      {section === "KANBAN" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Weekly Kanban Board"
            subtitle="Drag and drop cards across columns on desktop, or use the quick mover on phone"
          />

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={kanbanInput}
              onChange={(e) => setKanbanInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && kanbanInput.trim()) {
                  addDailyTask(kanbanInput.trim(), "NORMAL", kanbanCategory);
                  setKanbanInput("");
                }
              }}
              placeholder="Add card to Today..."
              className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <select
              value={kanbanCategory}
              onChange={(e) => setKanbanCategory(e.target.value as DailyTaskItem["category"])}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
            >
              <option value="APPLY">Apply</option>
              <option value="CODE">Code</option>
              <option value="STUDY">Study</option>
              <option value="ADMIN">Admin</option>
              <option value="PERSONAL">Personal</option>
            </select>
            <OrvionCapsuleButton
              label="Add Card"
              limeFill
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!kanbanInput.trim()) return;
                addDailyTask(kanbanInput.trim(), "NORMAL", kanbanCategory);
                setKanbanInput("");
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {KANBAN_COLS.map((col) => {
              const items = groupedTasks[col.id];
              const isOver = dragOverCol === col.id;
              return (
                <div
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(col.id);
                  }}
                  onDragLeave={() => setDragOverCol((prev) => (prev === col.id ? null : prev))}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData("text/plain") || draggingId;
                    if (id) moveTaskKanban(id, col.id);
                    setDraggingId(null);
                    setDragOverCol(null);
                  }}
                  className={`rounded-2xl border p-2.5 min-h-[160px] flex flex-col gap-2 transition-colors ${
                    isOver
                      ? "border-[#C6F432] bg-[#C6F432]/10"
                      : "border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126]"
                  }`}
                >
                  <div className="flex items-center justify-between px-1">
                    <div>
                      <p className="text-[12px] font-bold">{col.label}</p>
                      <p className="text-[9px] text-[#757B82]">{col.hint}</p>
                    </div>
                    <GeminiPill
                      text={String(items.length)}
                      tone={col.id === "TODAY" && items.length > 0 ? "lime" : "neutral"}
                    />
                  </div>

                  <div className="space-y-2 flex-1">
                    {items.length === 0 ? (
                      <p className="text-[10px] text-[#757B82] text-center py-6 border border-dashed border-[#E0E3E6] dark:border-[#2B313A] rounded-xl">
                        Drop here
                      </p>
                    ) : (
                      items.map((task) => (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggingId(task.id);
                            e.dataTransfer.setData("text/plain", task.id);
                          }}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDragOverCol(null);
                          }}
                          className="rounded-xl bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-2 space-y-1.5 cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-start gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleDailyTask(task.id)}
                              className="mt-0.5 shrink-0 text-[#111315] dark:text-[#C6F432] cursor-pointer"
                            >
                              {task.done ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Circle className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <p
                              className={`text-[11px] font-medium flex-1 leading-snug ${
                                task.done ? "line-through text-[#757B82]" : ""
                              }`}
                            >
                              {task.title}
                            </p>
                            <button
                              type="button"
                              onClick={() => deleteDailyTask(task.id)}
                              className="text-[#757B82] hover:text-red-500 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] text-[#757B82]">
                              {task.priority === "TOP3" ? "TOP 3" : task.category}
                            </span>
                            <select
                              aria-label={`Move ${task.title}`}
                              value={col.id}
                              onChange={(e) =>
                                moveTaskKanban(task.id, e.target.value as KanbanStatus)
                              }
                              className="rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] text-[9px] px-1 py-0.5"
                            >
                              {KANBAN_COLS.map((c) => (
                                <option key={c.id} value={c.id}>
                                  → {c.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </GeminiCard>
      )}

      {/* #2 SMART FORM PASTE-PARSER */}
      {section === "PARSER" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title='Smart Form Paste-Parser ("Clean & Fill")'
            subtitle="Paste a messy JD, recruiter email, or LinkedIn post to extract fields offline with instant actions"
          />
          <textarea
            rows={5}
            value={rawPaste}
            onChange={(e) => setRawPaste(e.target.value)}
            placeholder="Example: Role: Senior Frontend Engineer&#10;Company: Stripe&#10;Comp: $180k - $210k/yr&#10;Deadline: 2027-01-15&#10;Email: talent@stripe.com&#10;Apply: https://stripe.com/jobs/123"
            className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-3 text-[12px]"
          />
          <div className="flex flex-wrap gap-2">
            <OrvionCapsuleButton
              label="Parse & Extract"
              limeFill
              leadingIcon={<Wand2 className="w-3.5 h-3.5" />}
              onClick={handleParse}
            />
            {rawPaste && (
              <OrvionCapsuleButton
                label="Clear"
                onClick={() => {
                  setRawPaste("");
                  setParsed(null);
                }}
              />
            )}
          </div>

          {parsed && (
            <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {(
                  [
                    ["company", "Company"],
                    ["role", "Role / Title"],
                    ["salary", "Salary / Comp"],
                    ["email", "Recruiter Email"],
                    ["deadline", "Deadline (YYYY-MM-DD)"],
                    ["applyUrl", "Apply Link"],
                  ] as Array<[keyof ParsedPasteResult, string]>
                ).map(([key, label]) => (
                  <label key={key} className="block space-y-1 text-[10px] text-[#757B82]">
                    <span className="font-semibold uppercase tracking-wide">{label}</span>
                    <input
                      type="text"
                      value={parsed[key]}
                      onChange={(e) => setParsed({ ...parsed, [key]: e.target.value })}
                      className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <OrvionCapsuleButton
                  label="Save Follow-Up Task"
                  limeFill
                  leadingIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const label = [
                      "Apply / Follow up:",
                      parsed.role || "Role",
                      parsed.company ? `@ ${parsed.company}` : "",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    addDailyTask(label, "TOP3", "APPLY");
                    notifyStatus("Saved as Top 3 Apply task.");
                  }}
                />
                <OrvionCapsuleButton
                  label="Save Deadline"
                  filledDark
                  leadingIcon={<CalendarCheck className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.deadline)
                      ? parsed.deadline
                      : new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
                    addDeadlineItem({
                      title: `${parsed.company || "Company"} — ${parsed.role || "Application"}`,
                      category: "APPLICATION",
                      dueDate,
                      notes: [parsed.salary, parsed.email, parsed.applyUrl].filter(Boolean).join(" | "),
                    });
                    notifyStatus("Added to Document & Deadline Tracker.");
                  }}
                />
                <OrvionCapsuleButton
                  label="Tailor LaTeX Resume"
                  leadingIcon={<FileCode2 className="w-3.5 h-3.5" />}
                  onClick={() =>
                    openLatexResumeBuilder({
                      targetCompany: parsed.company,
                      targetRole: parsed.role,
                      jobDescription: rawPaste,
                    })
                  }
                />
              </div>
            </div>
          )}
        </GeminiCard>
      )}

      {/* #3 RECURRING TASK TEMPLATES */}
      {section === "RECURRING" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Recurring Task Templates"
            subtitle="Auto-generate repeating checklists locally without cloud cron jobs"
            trailing={
              <OrvionCapsuleButton
                label="Run Due Now"
                limeFill
                leadingIcon={<Repeat className="w-3.5 h-3.5" />}
                onClick={() => {
                  const created = runRecurringTemplatesNow();
                  notifyStatus(
                    created > 0
                      ? `Generated ${created} recurring task(s) for today.`
                      : "All recurring templates are already up to date."
                  );
                }}
              />
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input
              type="text"
              value={recTitle}
              onChange={(e) => setRecTitle(e.target.value)}
              placeholder="e.g. Export local backup ZIP"
              className="lg:col-span-2 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <select
              value={recCadence}
              onChange={(e) => setRecCadence(e.target.value as RecurringTaskTemplate["cadence"])}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
            >
              <option value="DAILY">Daily</option>
              <option value="WEEKLY_MON">Every Monday</option>
              <option value="WEEKLY_FRI">Every Friday</option>
              <option value="MONTHLY_1">1st of Month</option>
            </select>
            <select
              value={recCategory}
              onChange={(e) => setRecCategory(e.target.value as DailyTaskItem["category"])}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
            >
              <option value="APPLY">Apply</option>
              <option value="CODE">Code</option>
              <option value="STUDY">Study</option>
              <option value="ADMIN">Admin</option>
              <option value="PERSONAL">Personal</option>
            </select>
            <div className="flex gap-1.5">
              <select
                value={recPriority}
                onChange={(e) => setRecPriority(e.target.value as DailyTaskItem["priority"])}
                className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2 py-1.5 text-[11px]"
              >
                <option value="NORMAL">Normal</option>
                <option value="TOP3">Top 3</option>
              </select>
              <OrvionCapsuleButton
                label="Add"
                filledDark
                onClick={() => {
                  if (!recTitle.trim()) return;
                  addRecurringTemplate({
                    title: recTitle.trim(),
                    cadence: recCadence,
                    category: recCategory,
                    priority: recPriority,
                  });
                  setRecTitle("");
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            {recurringTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] px-3 py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold truncate">{tpl.title}</p>
                  <p className="text-[10px] text-[#757B82]">
                    {tpl.cadence.replace("_", " ")} • {tpl.category}
                    {tpl.lastGeneratedDateKey ? ` • Last run ${tpl.lastGeneratedDateKey}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <GeminiPill
                    text={tpl.priority === "TOP3" ? "TOP 3" : tpl.cadence}
                    tone={tpl.priority === "TOP3" ? "lime" : "neutral"}
                  />
                  <button
                    type="button"
                    onClick={() => deleteRecurringTemplate(tpl.id)}
                    className="text-[#757B82] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </GeminiCard>
      )}

      {/* #4 ONE-CLICK END-OF-DAY SHUTDOWN RITUAL */}
      {section === "SHUTDOWN" && (
        <GeminiCard className="space-y-4">
          <GeminiSectionHeader
            title="One-Click End-of-Day Shutdown Ritual"
            subtitle="Guided 60-second wrap-up: roll tasks, save standup, capture a Time-Machine checkpoint, preview tomorrow"
            trailing={
              <OrvionCapsuleButton
                label="Run Full Shutdown"
                limeFill
                leadingIcon={<Moon className="w-3.5 h-3.5" />}
                onClick={() => {
                  rolloverPendingTasksToToday();
                  saveDailyJournalEntry({
                    dateKey: todayKey,
                    wins: shutdownWins || "Completed focused daily sprint.",
                    blockers: shutdownBlockers,
                    tomorrowFocus: shutdownTomorrow,
                    mood: "GOOD",
                  });
                  void createTimeMachineCheckpoint("End-of-Day Shutdown", "MANUAL");
                  setShutdownStepDone({ rolled: true, journal: true, checkpoint: true });
                  notifyStatus("End-of-Day Shutdown complete!");
                }}
              />
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[12px]">
            <button
              type="button"
              onClick={() => {
                rolloverPendingTasksToToday();
                setShutdownStepDone((s) => ({ ...s, rolled: true }));
              }}
              className={`rounded-2xl border p-3 text-left space-y-1 cursor-pointer ${
                shutdownStepDone.rolled
                  ? "bg-[#C6F432]/15 border-[#C6F432]"
                  : "bg-[#F6F7F7] dark:bg-[#1D2126] border-[#E0E3E6] dark:border-[#2B313A]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">1. Roll Unfinished Tasks</span>
                {shutdownStepDone.rolled ? (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                ) : (
                  <RotateCcw className="w-4 h-4 text-[#757B82]" />
                )}
              </div>
              <p className="text-[11px] text-[#757B82]">
                {pastUnfinishedCount > 0
                  ? `${pastUnfinishedCount} past task(s) ready to roll forward.`
                  : "All caught up from prior days."}
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                saveDailyJournalEntry({
                  dateKey: todayKey,
                  wins: shutdownWins || "Daily wrap-up logged.",
                  blockers: shutdownBlockers,
                  tomorrowFocus: shutdownTomorrow,
                  mood: "GOOD",
                });
                setShutdownStepDone((s) => ({ ...s, journal: true }));
              }}
              className={`rounded-2xl border p-3 text-left space-y-1 cursor-pointer ${
                shutdownStepDone.journal
                  ? "bg-[#C6F432]/15 border-[#C6F432]"
                  : "bg-[#F6F7F7] dark:bg-[#1D2126] border-[#E0E3E6] dark:border-[#2B313A]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">2. Log Standup Note</span>
                {shutdownStepDone.journal ? (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#757B82]" />
                )}
              </div>
              <p className="text-[11px] text-[#757B82]">
                Save today's wins, blockers & #1 focus for tomorrow.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                void createTimeMachineCheckpoint("End-of-Day Shutdown", "MANUAL");
                setShutdownStepDone((s) => ({ ...s, checkpoint: true }));
              }}
              className={`rounded-2xl border p-3 text-left space-y-1 cursor-pointer ${
                shutdownStepDone.checkpoint
                  ? "bg-[#C6F432]/15 border-[#C6F432]"
                  : "bg-[#F6F7F7] dark:bg-[#1D2126] border-[#E0E3E6] dark:border-[#2B313A]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold">3. Snapshot Checkpoint</span>
                {shutdownStepDone.checkpoint ? (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                ) : (
                  <CalendarCheck className="w-4 h-4 text-[#757B82]" />
                )}
              </div>
              <p className="text-[11px] text-[#757B82]">
                Creates a local IndexedDB Time-Machine restore point.
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input
              type="text"
              value={shutdownWins}
              onChange={(e) => setShutdownWins(e.target.value)}
              placeholder="Today's biggest win..."
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px]"
            />
            <input
              type="text"
              value={shutdownBlockers}
              onChange={(e) => setShutdownBlockers(e.target.value)}
              placeholder="Any blocker / note..."
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px]"
            />
            <input
              type="text"
              value={shutdownTomorrow}
              onChange={(e) => setShutdownTomorrow(e.target.value)}
              placeholder="#1 priority for tomorrow..."
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px]"
            />
          </div>

          <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#757B82]">
              Tomorrow's Schedule Preview ({tomorrowKey})
            </p>
            {tomorrowBlocks.length === 0 ? (
              <p className="text-[12px] text-[#757B82]">
                Open slate tomorrow — no time blocks scheduled yet.
              </p>
            ) : (
              tomorrowBlocks.map((b) => (
                <div key={b.id} className="flex items-center gap-2 text-[12px]">
                  <span className="font-mono text-[11px] font-bold text-[#C6F432]">
                    {String(Math.floor(b.startHour)).padStart(2, "0")}:00
                  </span>
                  <span className="font-medium">{b.title}</span>
                  <GeminiPill text={`${b.durationHours}h`} tone="neutral" />
                </div>
              ))
            )}
          </div>
        </GeminiCard>
      )}

      {/* #5 CLIPBOARD MULTI-SLOT SHELF */}
      {section === "SHELF" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Clipboard 10-Slot Paste Shelf"
            subtitle="Rapid-fire job form filling — edit slots freely or refresh directly from your Candidate Profile"
            trailing={
              <OrvionCapsuleButton
                label="Seed from Profile"
                leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={reseedShelfFromProfile}
              />
            }
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {shelf.map((slot, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="w-5 h-5 rounded-full bg-[#111315] text-[#C6F432] text-[10px] font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={slot.label}
                      onChange={(e) => {
                        const next = shelf.map((s, i) =>
                          i === idx ? { ...s, label: e.target.value } : s
                        );
                        persistShelf(next);
                      }}
                      className="text-[11px] font-bold bg-transparent outline-none flex-1 min-w-0"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(slot.value);
                        setCopiedSlot(idx);
                        setTimeout(() => setCopiedSlot(null), 1200);
                        notifyStatus(`Copied slot ${idx + 1}: ${slot.label}`);
                      }}
                      disabled={!slot.value}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-[#C6F432] text-[#111315] text-[10px] font-bold cursor-pointer disabled:opacity-40"
                    >
                      {copiedSlot === idx ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedSlot === idx ? "Copied" : "Copy"}
                    </button>
                    {slot.value && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = shelf.map((s, i) =>
                            i === idx ? { ...s, value: "" } : s
                          );
                          persistShelf(next);
                        }}
                        className="text-[#757B82] hover:text-red-500 cursor-pointer p-1"
                        title="Clear slot"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  value={slot.value}
                  onChange={(e) => {
                    const next = shelf.map((s, i) =>
                      i === idx ? { ...s, value: e.target.value } : s
                    );
                    persistShelf(next);
                  }}
                  placeholder={`Paste ${slot.label.toLowerCase()}...`}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[11px]"
                />
              </div>
            ))}
          </div>
        </GeminiCard>
      )}
    </div>
  );
};
