import React, { useMemo, useState } from "react";
import {
  BookMarked,
  Brain,
  CheckCircle2,
  Eye,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { StudyFlashcard } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiEmptyState,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

type DeckFilter = "DUE" | "ALL" | "PDF" | "INTERVIEW";

export const FlashcardsAndPrepPanel: React.FC<{
  compactTitle?: string;
  initialFilter?: DeckFilter;
}> = ({
  compactTitle = "Spaced-Repetition Study Flashcards",
  initialFilter = "DUE",
}) => {
  const {
    flashcards,
    generateFlashcardsFromPdfNotes,
    addCustomFlashcard,
    reviewFlashcard,
    deleteFlashcard,
  } = useNexus();

  const [deckFilter, setDeckFilter] = useState<DeckFilter>(initialFilter);
  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [frontInput, setFrontInput] = useState("");
  const [backInput, setBackInput] = useState("");
  const [tagsInput, setTagsInput] = useState("System Design,Interview");

  const now = Date.now();
  const dueCards = useMemo(
    () => flashcards.filter((c) => c.nextReviewAt <= now),
    [flashcards, now]
  );

  const visibleCards = useMemo(() => {
    if (deckFilter === "DUE") return dueCards;
    if (deckFilter === "PDF") {
      return flashcards.filter(
        (c) => c.sourceType === "PDF_BOOKMARK" || c.sourceType === "PDF_NOTE"
      );
    }
    if (deckFilter === "INTERVIEW") {
      return flashcards.filter((c) => c.sourceType === "INTERVIEW_PREP");
    }
    return flashcards;
  }, [deckFilter, dueCards, flashcards]);

  const activeReviewCard: StudyFlashcard | null =
    dueCards[0] ?? visibleCards[0] ?? null;
  const isRevealed = activeReviewCard
    ? revealedCardId === activeReviewCard.id
    : false;

  const formatNextDue = (card: StudyFlashcard) => {
    const diffMs = card.nextReviewAt - Date.now();
    if (diffMs <= 0) return "Due Now";
    const mins = Math.round(diffMs / 60_000);
    if (mins < 60) return `In ${mins}m`;
    const hrs = Math.round(diffMs / 3_600_000);
    if (hrs < 24) return `In ${hrs}h`;
    const days = Math.round(diffMs / 86_400_000);
    return `In ${days}d`;
  };

  return (
    <div className="space-y-4">
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title={compactTitle}
          subtitle={`${dueCards.length} due now • ${flashcards.length} total cards synced from PDF bookmarks, notes & interview rounds`}
          trailing={
            <div className="flex flex-wrap gap-2">
              <OrvionCapsuleButton
                label="Generate from PDF Bookmarks & Notes"
                limeFill
                leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
                onClick={() => generateFlashcardsFromPdfNotes()}
              />
              <OrvionCapsuleButton
                label={showAddForm ? "Close Form" : "Add Flashcard"}
                filledDark
                leadingIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setShowAddForm((v) => !v)}
              />
            </div>
          }
        />

        {showAddForm && (
          <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={frontInput}
                onChange={(e) => setFrontInput(e.target.value)}
                placeholder="Question / Prompt (Front)..."
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-2 text-[12px]"
              />
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Tags CSV (e.g. DSA,Stripe,Caching)"
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-2 text-[12px]"
              />
            </div>
            <textarea
              rows={2}
              value={backInput}
              onChange={(e) => setBackInput(e.target.value)}
              placeholder="Concise Technical Answer (Back)..."
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-2 text-[12px]"
            />
            <div className="flex justify-end">
              <OrvionCapsuleButton
                label="Save Flashcard"
                limeFill
                onClick={() => {
                  addCustomFlashcard({
                    front: frontInput,
                    back: backInput,
                    tagsCsv: tagsInput,
                  });
                  setFrontInput("");
                  setBackInput("");
                  setShowAddForm(false);
                }}
              />
            </div>
          </div>
        )}

        {/* Active Spaced-Repetition Study Card */}
        {activeReviewCard ? (
          <div className="rounded-[22px] bg-[#111315] text-white dark:bg-[#1D2126] border border-[#2B313A] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C6F432] text-[#111315] text-[10px] font-bold">
                  <Brain className="w-3 h-3" />
                  {dueCards.length > 0 ? "ACTIVE SRS QUEUE" : "PRACTICE CARD"}
                </span>
                <span className="text-[11px] text-[#98A0AA]">{activeReviewCard.sourceLabel}</span>
              </div>
              <span className="text-[11px] font-mono text-[#C6F432]">
                Reps: {activeReviewCard.repetitions} • Ease {activeReviewCard.easeFactor.toFixed(2)}
              </span>
            </div>

            <p className="text-[16px] sm:text-[18px] font-semibold leading-snug">
              {activeReviewCard.front}
            </p>

            {!isRevealed ? (
              <div className="pt-1">
                <OrvionCapsuleButton
                  label="Reveal Answer"
                  limeFill
                  leadingIcon={<Eye className="w-3.5 h-3.5" />}
                  onClick={() => setRevealedCardId(activeReviewCard.id)}
                />
              </div>
            ) : (
              <div className="space-y-3 pt-2 border-t border-[#2B313A]">
                <p className="text-[13px] leading-relaxed text-[#E6EDF3] whitespace-pre-wrap">
                  {activeReviewCard.back}
                </p>
                <div className="space-y-2">
                  <span className="text-[11px] text-[#98A0AA] block">Rate Recall:</span>
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                    {[
                      { rating: 1 as const, label: "Again (10m)", cls: "bg-[#FEECEC] text-[#DC2626]" },
                      { rating: 2 as const, label: "Hard (1d)", cls: "bg-[#FEF3C7] text-[#B45309]" },
                      { rating: 3 as const, label: "Good (1–6d)", cls: "bg-[#C6F432] text-[#111315]" },
                      { rating: 4 as const, label: "Easy (4d+)", cls: "bg-[#DCFCE7] text-[#15803D]" },
                    ].map((btn) => (
                      <button
                        key={btn.rating}
                        type="button"
                        onClick={() => {
                          reviewFlashcard(activeReviewCard.id, btn.rating);
                          setRevealedCardId(null);
                        }}
                        className={`px-3.5 py-2 sm:py-1.5 rounded-full text-[12px] font-semibold cursor-pointer text-center ${btn.cls}`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <GeminiEmptyState
            icon={<CheckCircle2 className="w-5 h-5" />}
            title="All caught up!"
            message="Generate flashcards from your PDF bookmarks & notes or add custom review cards."
          />
        )}
      </GeminiCard>

      {/* Deck Filter & Card Library */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: "DUE", label: `Due Now (${dueCards.length})` },
            { id: "ALL", label: `All Cards (${flashcards.length})` },
            { id: "PDF", label: "PDF Bookmarks & Notes" },
            { id: "INTERVIEW", label: "Interview Prep" },
          ] as Array<{ id: DeckFilter; label: string }>
        ).map((f) => (
          <GeminiFilterPill
            key={f.id}
            label={f.label}
            selected={deckFilter === f.id}
            onClick={() => setDeckFilter(f.id)}
          />
        ))}
      </div>

      {visibleCards.length === 0 ? (
        <GeminiEmptyState
          icon={<BookMarked className="w-5 h-5" />}
          title="No cards in this filter"
          message="Switch filter above or click 'Generate from PDF Bookmarks & Notes' to populate your study queue."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visibleCards.map((card) => (
            <GeminiCard key={card.id} className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <GeminiPill
                    text={card.sourceType.replace("_", " ")}
                    tone={card.nextReviewAt <= now ? "lime" : "neutral"}
                  />
                  <GeminiPill text={formatNextDue(card)} tone="dark" />
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title="Reset & review now"
                    onClick={() => reviewFlashcard(card.id, 1)}
                    className="p-1.5 rounded-full hover:bg-[#F6F7F7] dark:hover:bg-[#1D2126] text-[#757B82] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete card"
                    onClick={() => deleteFlashcard(card.id)}
                    className="p-1.5 rounded-full hover:bg-[#FEECEC] text-[#757B82] hover:text-[#DC2626] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-[13px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                {card.front}
              </p>
              <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA] line-clamp-3">
                {card.back}
              </p>
              <p className="text-[10px] text-[#757B82] dark:text-[#98A0AA]">
                Source: {card.sourceLabel}
              </p>
            </GeminiCard>
          ))}
        </div>
      )}
    </div>
  );
};
