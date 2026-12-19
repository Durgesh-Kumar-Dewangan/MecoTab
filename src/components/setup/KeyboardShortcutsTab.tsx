import React, { useEffect, useState } from "react";
import { Keyboard, RotateCcw, X } from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import {
  eventToShortcutCombo,
  formatShortcutDisplay,
  getEffectiveShortcuts,
  SHORTCUT_ACTIONS,
  ShortcutActionId,
} from "../../utils/keyboardShortcuts";
import { GeminiCard, GeminiPill, OrvionCapsuleButton } from "../BrandAndPrimitives";

export const KeyboardShortcutsTab: React.FC = () => {
  const {
    settings,
    updateKeyboardShortcut,
    resetKeyboardShortcuts,
    setKeyboardShortcutsEnabled,
    notifyStatus,
  } = useNexus();

  const enabled = settings.keyboardShortcutsEnabled !== false;
  const effective = getEffectiveShortcuts(settings.keyboardShortcuts);
  const [recordingId, setRecordingId] = useState<ShortcutActionId | null>(null);

  useEffect(() => {
    if (!recordingId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setRecordingId(null);
        return;
      }
      const combo = eventToShortcutCombo(e);
      if (!combo) return;
      updateKeyboardShortcut(recordingId, combo);
      setRecordingId(null);
      notifyStatus(`Bound shortcut to ${formatShortcutDisplay(combo)}`);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [notifyStatus, recordingId, updateKeyboardShortcut]);

  const conflictMap = (() => {
    const counts: Record<string, string[]> = {};
    SHORTCUT_ACTIONS.forEach((a) => {
      const c = (effective[a.id] || "").toLowerCase();
      if (!c) return;
      if (!counts[c]) counts[c] = [];
      counts[c].push(a.label);
    });
    return counts;
  })();

  const categories: Array<"Tools" | "Navigation" | "Data"> = [
    "Tools",
    "Navigation",
    "Data",
  ];

  return (
    <div className="space-y-3.5">
      <GeminiCard subtle className="space-y-3 !p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#C6F432]" />
            <h3 className="text-[14px] font-semibold">
              Keyboard Shortcuts (Default & Custom)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 text-[11px] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setKeyboardShortcutsEnabled(e.target.checked)}
                className="accent-[#111315] dark:accent-[#C6F432]"
              />
              <span>Shortcuts Enabled</span>
            </label>
            <OrvionCapsuleButton
              label="Reset Defaults"
              leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={resetKeyboardShortcuts}
            />
          </div>
        </div>
        <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
          Click any key badge below and press your preferred key combination to customize it (press <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] font-mono text-[10px]">Esc</kbd> to cancel). All custom bindings autosave locally.
        </p>
      </GeminiCard>

      {categories.map((cat) => {
        const items = SHORTCUT_ACTIONS.filter((a) => a.category === cat);
        return (
          <GeminiCard key={cat} subtle className="space-y-2 !p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#757B82]">
              {cat}
            </p>
            <div className="divide-y divide-[#E0E3E6] dark:divide-[#2B313A]">
              {items.map((action) => {
                const combo = effective[action.id] || "";
                const isRec = recordingId === action.id;
                const conflicts = combo ? conflictMap[combo.toLowerCase()] ?? [] : [];
                const hasConflict = conflicts.length > 1;
                return (
                  <div
                    key={action.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                          {action.label}
                        </span>
                        {combo !== action.defaultCombo && (
                          <GeminiPill text="Custom" tone="lime" />
                        )}
                        {hasConflict && (
                          <GeminiPill text="Conflict" tone="danger" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                        {action.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setRecordingId(isRec ? null : action.id)}
                        className={`h-8 px-3 rounded-full border text-[11px] font-mono font-semibold cursor-pointer transition-colors ${
                          isRec
                            ? "bg-[#C6F432] text-[#111315] border-transparent animate-pulse"
                            : "bg-white dark:bg-[#16191D] border-[#E0E3E6] dark:border-[#2B313A] hover:border-[#C6F432]"
                        }`}
                      >
                        {isRec ? "Press keys..." : formatShortcutDisplay(combo)}
                      </button>
                      {combo && (
                        <button
                          type="button"
                          title="Clear binding"
                          onClick={() => updateKeyboardShortcut(action.id, "")}
                          className="w-7 h-7 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center text-[#757B82] hover:text-red-500 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </GeminiCard>
        );
      })}
    </div>
  );
};
