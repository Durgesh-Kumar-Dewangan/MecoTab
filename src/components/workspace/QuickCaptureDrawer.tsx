import React, { useMemo, useState } from "react";
import {
  Award,
  Brain,
  Copy,
  Pin,
  Plus,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { ScratchpadPinTag } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import { GeminiFilterPill, GeminiPill, OrvionCapsuleButton } from "../BrandAndPrimitives";

const TAG_OPTIONS: ScratchpadPinTag[] = ["THOUGHT", "LINK", "SNIPPET", "INTERVIEW"];

export const QuickCaptureDrawer: React.FC = () => {
  const {
    isQuickCaptureOpen,
    setIsQuickCaptureOpen,
    scratchpadPins,
    addScratchpadPin,
    toggleScratchpadPin,
    deleteScratchpadPin,
    promotePinToFlashcard,
    promotePinToProofSnippet,
    notifyStatus,
  } = useNexus();

  const [draft, setDraft] = useState("");
  const [tag, setTag] = useState<ScratchpadPinTag>("THOUGHT");
  const [filterTag, setFilterTag] = useState<"ALL" | ScratchpadPinTag>("ALL");

  const sortedPins = useMemo(() => {
    const filtered =
      filterTag === "ALL"
        ? scratchpadPins
        : scratchpadPins.filter((p) => p.tag === filterTag);
    return [...filtered].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
  }, [filterTag, scratchpadPins]);

  if (!isQuickCaptureOpen) return null;

  const handleAdd = () => {
    if (!draft.trim()) return;
    addScratchpadPin(draft, tag);
    setDraft("");
  };

  return (
    <div className="fixed inset-y-0 right-0 z-[65] w-full max-w-sm bg-white dark:bg-[#16191D] border-l border-[#E0E3E6] dark:border-[#2B313A] shadow-2xl flex flex-col">
      <div className="px-4 py-3.5 border-b border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <StickyNote className="w-4 h-4 text-[#C6F432]" />
          <h3 className="text-[15px] font-semibold">Quick-Capture Pinboard</h3>
        </div>
        <button
          type="button"
          onClick={() => setIsQuickCaptureOpen(false)}
          aria-label="Close scratchpad"
          className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3.5 space-y-2.5 border-b border-[#E0E3E6] dark:border-[#2B313A]">
        <textarea
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder="Paste a job link, recruiter note, code snippet, or interview question... (Ctrl/Cmd + Enter to save)"
          className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px]"
        />
        <div className="flex flex-wrap gap-1.5">
          {TAG_OPTIONS.map((t) => (
            <GeminiFilterPill
              key={t}
              label={t}
              selected={tag === t}
              onClick={() => setTag(t)}
            />
          ))}
        </div>
        <div className="flex justify-end">
          <OrvionCapsuleButton
            label="Pin Note"
            limeFill
            leadingIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={handleAdd}
          />
        </div>
      </div>

      <div className="px-3.5 pt-2.5 flex flex-wrap gap-1">
        <GeminiFilterPill
          label={`All (${scratchpadPins.length})`}
          selected={filterTag === "ALL"}
          onClick={() => setFilterTag("ALL")}
        />
        {TAG_OPTIONS.map((t) => (
          <GeminiFilterPill
            key={t}
            label={t}
            selected={filterTag === t}
            onClick={() => setFilterTag(t)}
          />
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
        {sortedPins.length === 0 ? (
          <p className="text-[12px] text-[#757B82] text-center py-8">
            No pinned notes yet. Save anything from anywhere and promote it later.
          </p>
        ) : (
          sortedPins.map((pin) => (
            <div
              key={pin.id}
              className={`rounded-2xl border p-3 space-y-2 ${
                pin.pinned
                  ? "bg-[#C6F432]/10 border-[#C6F432]/60"
                  : "bg-[#F6F7F7] dark:bg-[#1D2126] border-[#E0E3E6] dark:border-[#2B313A]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <GeminiPill text={pin.tag} tone={pin.pinned ? "lime" : "neutral"} />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title={pin.pinned ? "Unpin" : "Pin to top"}
                    onClick={() => toggleScratchpadPin(pin.id)}
                    className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer ${
                      pin.pinned ? "text-[#111315] dark:text-[#C6F432]" : "text-[#757B82]"
                    }`}
                  >
                    <Pin className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Copy note"
                    onClick={() => {
                      void navigator.clipboard.writeText(pin.content);
                      notifyStatus("Copied pinned note");
                    }}
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Delete note"
                    onClick={() => deleteScratchpadPin(pin.id)}
                    className="w-6 h-6 rounded-full flex items-center justify-center text-[#757B82] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <p className="text-[12px] whitespace-pre-wrap break-words text-[#111315] dark:text-[#F3F5F7]">
                {pin.content}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => promotePinToFlashcard(pin)}
                  className="inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[10px] font-medium cursor-pointer hover:border-[#C6F432]"
                >
                  <Brain className="w-2.5 h-2.5" />
                  → Flashcard
                </button>
                <button
                  type="button"
                  onClick={() => promotePinToProofSnippet(pin)}
                  className="inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[10px] font-medium cursor-pointer hover:border-[#C6F432]"
                >
                  <Award className="w-2.5 h-2.5" />
                  → Proof Snippet
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
