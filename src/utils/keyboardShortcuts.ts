export type ShortcutActionId =
  | "commandPalette"
  | "quickCapture"
  | "openSettings"
  | "toggleTheme"
  | "saveCheckpoint"
  | "toggleExtensionDock"
  | "hubWorkspace"
  | "hubJobs"
  | "hubDeveloper"
  | "hubSocial"
  | "hubGmail"
  | "hubStudyPdf"
  | "hubProfile"
  | "openLatexBuilder"
  | "exportSnapshot";

export interface ShortcutActionMeta {
  id: ShortcutActionId;
  label: string;
  category: "Navigation" | "Tools" | "Data";
  description: string;
  defaultCombo: string;
}

export const SHORTCUT_ACTIONS: ShortcutActionMeta[] = [
  {
    id: "commandPalette",
    label: "Open Command Palette",
    category: "Tools",
    description: "Instant fuzzy search across jobs, PDFs, snippets & actions",
    defaultCombo: "mod+k",
  },
  {
    id: "quickCapture",
    label: "Toggle Quick-Capture Scratchpad",
    category: "Tools",
    description: "Open or close the floating clipboard pinboard & note drawer",
    defaultCombo: "alt+n",
  },
  {
    id: "openSettings",
    label: "Open Settings & Shortcuts",
    category: "Tools",
    description: "Open Settings modal directly",
    defaultCombo: "mod+,",
  },
  {
    id: "toggleTheme",
    label: "Cycle Theme (System / Light / Dark)",
    category: "Tools",
    description: "Quickly toggle visual theme mode",
    defaultCombo: "alt+t",
  },
  {
    id: "toggleExtensionDock",
    label: "Show / Hide Floating Dock",
    category: "Tools",
    description: "Toggle the draggable floating extension dock",
    defaultCombo: "alt+d",
  },
  {
    id: "openLatexBuilder",
    label: "Open LaTeX Resume Builder",
    category: "Tools",
    description: "Launch tailored ATS LaTeX resume preview & export",
    defaultCombo: "alt+r",
  },
  {
    id: "saveCheckpoint",
    label: "Save Time-Machine Checkpoint",
    category: "Data",
    description: "Capture an instant IndexedDB restore point right now",
    defaultCombo: "alt+s",
  },
  {
    id: "exportSnapshot",
    label: "Download Full Snapshot (.json)",
    category: "Data",
    description: "Export a complete local backup JSON immediately",
    defaultCombo: "alt+e",
  },
  {
    id: "hubWorkspace",
    label: "Go to Workspace Hub",
    category: "Navigation",
    description: "Jump to Multi-Pane Workspace",
    defaultCombo: "alt+1",
  },
  {
    id: "hubJobs",
    label: "Go to Job Scout Hub",
    category: "Navigation",
    description: "Jump to Jobs, CRM, Analytics, Offers & Prep",
    defaultCombo: "alt+2",
  },
  {
    id: "hubDeveloper",
    label: "Go to Developer / Codolio Hub",
    category: "Navigation",
    description: "Jump to Coding Sites, Dev Folders & DSA Tracker",
    defaultCombo: "alt+3",
  },
  {
    id: "hubSocial",
    label: "Go to Social Hub",
    category: "Navigation",
    description: "Jump to Social Publisher & Drafts",
    defaultCombo: "alt+4",
  },
  {
    id: "hubGmail",
    label: "Go to Gmail Alerts Hub",
    category: "Navigation",
    description: "Jump to Inbox Signals & Replies",
    defaultCombo: "alt+5",
  },
  {
    id: "hubStudyPdf",
    label: "Go to Study PDF Library",
    category: "Navigation",
    description: "Jump to PDFs, Flashcards & Focus Timer",
    defaultCombo: "alt+6",
  },
  {
    id: "hubProfile",
    label: "Go to Candidate Profile",
    category: "Navigation",
    description: "Jump to Bio, Resume, Portfolio HTML & QR vCard",
    defaultCombo: "alt+7",
  },
];

export const DEFAULT_KEYBOARD_SHORTCUTS: Record<ShortcutActionId, string> = SHORTCUT_ACTIONS.reduce(
  (acc, item) => {
    acc[item.id] = item.defaultCombo;
    return acc;
  },
  {} as Record<ShortcutActionId, string>
);

export function getEffectiveShortcuts(
  custom?: Record<string, string>
): Record<ShortcutActionId, string> {
  return {
    ...DEFAULT_KEYBOARD_SHORTCUTS,
    ...(custom ?? {}),
  };
}

function normalizeKeyName(rawKey: string): string {
  const k = rawKey.toLowerCase();
  if (k === " ") return "space";
  if (k === "escape") return "esc";
  if (k === "arrowup") return "up";
  if (k === "arrowdown") return "down";
  if (k === "arrowleft") return "left";
  if (k === "arrowright") return "right";
  return k;
}

export function eventToShortcutCombo(e: KeyboardEvent): string | null {
  const key = normalizeKeyName(e.key);
  if (["control", "meta", "shift", "alt"].includes(key)) {
    return null;
  }
  const parts: string[] = [];
  if (e.metaKey || e.ctrlKey) parts.push("mod");
  if (e.altKey) parts.push("alt");
  if (e.shiftKey) parts.push("shift");
  parts.push(key);
  return parts.join("+");
}

export function matchesShortcut(e: KeyboardEvent, combo: string): boolean {
  if (!combo || !combo.trim()) return false;
  const parts = combo.toLowerCase().split("+").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return false;
  const mainKey = parts[parts.length - 1];
  const needsMod = parts.includes("mod") || parts.includes("ctrl") || parts.includes("cmd");
  const needsAlt = parts.includes("alt");
  const needsShift = parts.includes("shift");

  const hasMod = e.metaKey || e.ctrlKey;
  if (hasMod !== needsMod) return false;
  if (e.altKey !== needsAlt) return false;
  if (e.shiftKey !== needsShift) return false;

  const pressedKey = normalizeKeyName(e.key);
  // Also allow e.code fallback for digit/letter combos with Alt on macOS (e.g. Option+N produces '˜')
  const codeKey = e.code.startsWith("Key")
    ? e.code.slice(3).toLowerCase()
    : e.code.startsWith("Digit")
    ? e.code.slice(5)
    : "";

  return pressedKey === mainKey || (needsAlt && codeKey === mainKey);
}

export function formatShortcutDisplay(combo: string): string {
  if (!combo || !combo.trim()) return "Unbound";
  const isMac =
    typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
  return combo
    .split("+")
    .map((part) => {
      const p = part.trim().toLowerCase();
      if (p === "mod") return isMac ? "⌘" : "Ctrl";
      if (p === "alt") return isMac ? "⌥" : "Alt";
      if (p === "shift") return isMac ? "⇧" : "Shift";
      if (p === "esc") return "Esc";
      if (p === "space") return "Space";
      if (p.length === 1) return p.toUpperCase();
      return p.charAt(0).toUpperCase() + p.slice(1);
    })
    .join(isMac ? "" : " + ");
}
