export type ActivityCategory =
  | "AUTOFILL"
  | "JOBS"
  | "NAVIGATION"
  | "AI"
  | "PROFILE"
  | "DEVELOPER"
  | "SOCIAL"
  | "STUDY_PDF"
  | "LOGIN"
  | "BACKUP"
  | "SYSTEM";

export interface ActivityHistoryEntry {
  id: string;
  category: ActivityCategory;
  title: string;
  detail?: string;
  target?: string;
  timestamp: number;
}

export const ACTIVITY_CATEGORY_META: Record<
  ActivityCategory,
  { label: string; color: string; bgClass: string }
> = {
  AUTOFILL: { label: "Autofill", color: "#C6F432", bgClass: "bg-[#C6F432]/20 text-[#5A7500] dark:text-[#C6F432]" },
  JOBS: { label: "Jobs & Scout", color: "#38BDF8", bgClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  AI: { label: "AI Agent", color: "#A78BFA", bgClass: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
  LOGIN: { label: "Logins", color: "#F59E0B", bgClass: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  PROFILE: { label: "Profile & Vault", color: "#34D399", bgClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  DEVELOPER: { label: "Developer", color: "#60A5FA", bgClass: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  STUDY_PDF: { label: "Study PDF", color: "#F472B6", bgClass: "bg-pink-500/15 text-pink-700 dark:text-pink-300" },
  SOCIAL: { label: "Social", color: "#FB923C", bgClass: "bg-orange-500/15 text-orange-700 dark:text-orange-300" },
  NAVIGATION: { label: "Browser", color: "#94A3B8", bgClass: "bg-slate-500/15 text-slate-700 dark:text-slate-300" },
  BACKUP: { label: "Backup & Sync", color: "#2DD4BF", bgClass: "bg-teal-500/15 text-teal-700 dark:text-teal-300" },
  SYSTEM: { label: "General", color: "#64748B", bgClass: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300" },
};

const STORAGE_KEY = "mecotab_activity_history";
const MAX_ENTRIES = 600;
const EVENT_NAME = "mecotab-activity-updated";

export function categorizeActivityMessage(msg: string): ActivityCategory {
  const lower = msg.toLowerCase();
  if (/autofill|filled \d+ field|manual fill|form/.test(lower)) return "AUTOFILL";
  if (/login|sign\s*in|signup|saved login|cookie|oauth/.test(lower)) return "LOGIN";
  if (/job|jd|applied|scout|interview|capture/.test(lower)) return "JOBS";
  if (/\bai\b|gemini|groq|openai|synthesiz|cover note|agent/.test(lower)) return "AI";
  if (/profile|column|vault|resume|latex|father|mother|saved \d+ field/.test(lower)) return "PROFILE";
  if (/pdf|study|stroke|highlight|page/.test(lower)) return "STUDY_PDF";
  if (/dev|folder|run|sandbox|code|codolio|leetcode|github/.test(lower)) return "DEVELOPER";
  if (/social|draft|post|linkedin|twitter|broadcast/.test(lower)) return "SOCIAL";
  if (/backup|export|zip|json|sync|opfs|restore|checkpoint/.test(lower)) return "BACKUP";
  if (/tab|open|browser|reader|zoom|resize|navigat/.test(lower)) return "NAVIGATION";
  return "SYSTEM";
}

export function getActivityHistory(): ActivityHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ActivityHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function recordActivity(params: {
  category?: ActivityCategory;
  title: string;
  detail?: string;
  target?: string;
}): void {
  try {
    const title = params.title.trim();
    if (!title) return;
    const existing = getActivityHistory();
    const now = Date.now();
    // Deduplicate identical consecutive message within 2 seconds
    if (
      existing[0] &&
      existing[0].title === title &&
      now - existing[0].timestamp < 2000
    ) {
      return;
    }
    const entry: ActivityHistoryEntry = {
      id: `act_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      category: params.category ?? categorizeActivityMessage(`${title} ${params.detail || ""}`),
      title: title.slice(0, 140),
      detail: params.detail?.slice(0, 220),
      target: params.target?.slice(0, 120),
      timestamp: now,
    };
    const next = [entry, ...existing].slice(0, MAX_ENTRIES);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearActivityHistory(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore
  }
}

export function subscribeActivityHistory(cb: () => void): () => void {
  window.addEventListener(EVENT_NAME, cb);
  return () => window.removeEventListener(EVENT_NAME, cb);
}

export function computeActivityStats(entries: ActivityHistoryEntry[], daysWindow = 14) {
  const byCategory: Record<ActivityCategory, number> = {
    AUTOFILL: 0,
    JOBS: 0,
    AI: 0,
    LOGIN: 0,
    PROFILE: 0,
    DEVELOPER: 0,
    STUDY_PDF: 0,
    SOCIAL: 0,
    NAVIGATION: 0,
    BACKUP: 0,
    SYSTEM: 0,
  };
  const byTarget: Record<string, number> = {};
  const now = new Date();
  const buckets: Array<{ dateKey: string; label: string; count: number }> = [];

  for (let i = daysWindow - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    buckets.push({ dateKey: key, label, count: 0 });
  }
  const bucketMap = new Map(buckets.map((b) => [b.dateKey, b]));

  const todayKey = now.toISOString().slice(0, 10);
  const hourCounts = new Array<number>(24).fill(0);
  const dayStartMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const currentWindowStart = dayStartMs - (daysWindow - 1) * 86_400_000;
  const previousWindowStart = currentWindowStart - daysWindow * 86_400_000;
  let windowTotal = 0;
  let previousWindowTotal = 0;
  let todayCount = 0;

  for (const e of entries) {
    byCategory[e.category] = (byCategory[e.category] || 0) + 1;
    if (e.target) {
      byTarget[e.target] = (byTarget[e.target] || 0) + 1;
    }
    const d = new Date(e.timestamp);
    const key = d.toISOString().slice(0, 10);
    if (key === todayKey) {
      todayCount += 1;
      hourCounts[d.getHours()] += 1;
    }
    const b = bucketMap.get(key);
    if (b) b.count += 1;
    if (e.timestamp >= currentWindowStart) {
      windowTotal += 1;
    } else if (e.timestamp >= previousWindowStart && e.timestamp < currentWindowStart) {
      previousWindowTotal += 1;
    }
  }

  // Fallback hour distribution across all logged events if today has no events yet
  const allHourCounts = new Array<number>(24).fill(0);
  for (const e of entries) {
    allHourCounts[new Date(e.timestamp).getHours()] += 1;
  }
  const activeHourSource = todayCount > 0 ? hourCounts : allHourCounts;
  const hourlyBuckets = activeHourSource.map((count, h) => ({
    dateKey: `h_${String(h).padStart(2, "0")}`,
    label: `${String(h).padStart(2, "0")}:00`,
    count,
  }));

  // Compute consecutive active-day streak ending today (or yesterday)
  let streakDays = 0;
  for (let i = buckets.length - 1; i >= 0; i -= 1) {
    if (buckets[i].count > 0) streakDays += 1;
    else if (i === buckets.length - 1) continue;
    else break;
  }

  const peakHourIdx = allHourCounts.reduce(
    (best, val, idx) => (val > allHourCounts[best] ? idx : best),
    0
  );
  const peakHourLabel =
    allHourCounts[peakHourIdx] > 0
      ? `${String(peakHourIdx).padStart(2, "0")}:00–${String((peakHourIdx + 1) % 24).padStart(2, "0")}:00`
      : "—";

  const categoryBreakdown = (Object.keys(byCategory) as ActivityCategory[])
    .map((cat) => ({
      category: cat,
      label: ACTIVITY_CATEGORY_META[cat].label,
      color: ACTIVITY_CATEGORY_META[cat].color,
      count: byCategory[cat],
      percent: entries.length > 0 ? Math.round((byCategory[cat] / entries.length) * 100) : 0,
    }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);

  const topTargets = Object.entries(byTarget)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    totalLogged: entries.length,
    todayCount,
    windowTotal,
    previousWindowTotal,
    streakDays,
    peakHourLabel,
    buckets,
    hourlyBuckets,
    categoryBreakdown,
    topTargets,
  };
}

export function activityHistoryToCsv(entries: ActivityHistoryEntry[]): string {
  const esc = (v: string) => `"${String(v || "").replace(/"/g, '""')}"`;
  const lines = ["Timestamp,Category,Title,Target,Detail"];
  for (const e of entries) {
    lines.push(
      [
        esc(new Date(e.timestamp).toISOString()),
        esc(e.category),
        esc(e.title),
        esc(e.target || ""),
        esc(e.detail || ""),
      ].join(",")
    );
  }
  return lines.join("\n");
}
