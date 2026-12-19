import React, { useMemo, useState } from "react";
import { Code2, ExternalLink, Plus, Trash2 } from "lucide-react";
import { DsaDifficulty } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

const DSA_PATTERNS = [
  "Arrays & Hashing",
  "Two Pointers",
  "Sliding Window",
  "Binary Search",
  "Stack / Queue",
  "Trees & Trie",
  "Graphs / Topological Sort",
  "Heap / Priority Queue",
  "Dynamic Programming",
  "Greedy",
  "Backtracking",
  "Hash Map + Doubly Linked List",
  "Bit Manipulation",
];

export const DsaTrackerPanel: React.FC = () => {
  const { dsaProblems, addDsaProblem, reviewDsaProblem, deleteDsaProblem } = useNexus();

  const [filterMode, setFilterMode] = useState<"ALL" | "DUE">("ALL");
  const [patternFilter, setPatternFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("LeetCode");
  const [pattern, setPattern] = useState(DSA_PATTERNS[0]);
  const [difficulty, setDifficulty] = useState<DsaDifficulty>("Medium");
  const [url, setUrl] = useState("");
  const [timeComplexity, setTimeComplexity] = useState("O(n)");
  const [spaceComplexity, setSpaceComplexity] = useState("O(1)");
  const [mistakeNotes, setMistakeNotes] = useState("");
  const [confidence, setConfidence] = useState<1 | 2 | 3 | 4 | 5>(3);

  const dueCount = useMemo(
    () => dsaProblems.filter((p) => p.nextReviewAt <= Date.now()).length,
    [dsaProblems]
  );

  const visible = useMemo(() => {
    return dsaProblems
      .filter((p) => {
        if (filterMode === "DUE" && p.nextReviewAt > Date.now()) return false;
        if (patternFilter !== "ALL" && p.pattern !== patternFilter) return false;
        return true;
      })
      .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  }, [dsaProblems, filterMode, patternFilter]);

  const handleSave = () => {
    if (!title.trim()) return;
    addDsaProblem({
      title: title.trim(),
      platform: platform.trim() || "LeetCode",
      pattern,
      difficulty,
      url: url.trim(),
      timeComplexity: timeComplexity.trim(),
      spaceComplexity: spaceComplexity.trim(),
      mistakeNotes: mistakeNotes.trim(),
      confidence,
    });
    setTitle("");
    setUrl("");
    setMistakeNotes("");
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="DSA / Coding Problem Spaced-Repetition Tracker"
          subtitle="Log solved problems by pattern, complexity & mistake notes — auto-schedules revisit dates"
          trailing={
            <OrvionCapsuleButton
              label={showForm ? "Close Form" : "Log Problem"}
              limeFill={!showForm}
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowForm((v) => !v)}
            />
          }
        />

        <div className="flex flex-wrap items-center gap-1.5">
          <GeminiFilterPill
            label={`All (${dsaProblems.length})`}
            selected={filterMode === "ALL"}
            onClick={() => setFilterMode("ALL")}
          />
          <GeminiFilterPill
            label={`Due for Revisit (${dueCount})`}
            selected={filterMode === "DUE"}
            onClick={() => setFilterMode("DUE")}
          />
          <select
            value={patternFilter}
            onChange={(e) => setPatternFilter(e.target.value)}
            className="h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 text-[11px] font-medium"
          >
            <option value="ALL">All Patterns</option>
            {DSA_PATTERNS.map((pat) => (
              <option key={pat} value={pat}>
                {pat}
              </option>
            ))}
          </select>
        </div>

        {showForm && (
          <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <input
                type="text"
                placeholder="Problem Title (e.g. Trapping Rain Water)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <select
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px]"
              >
                {DSA_PATTERNS.map((pat) => (
                  <option key={pat} value={pat}>
                    {pat}
                  </option>
                ))}
              </select>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DsaDifficulty)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px]"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
              <input
                type="text"
                placeholder="Platform (LeetCode / CF)"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                placeholder="Time Complexity (e.g. O(n log n))"
                value={timeComplexity}
                onChange={(e) => setTimeComplexity(e.target.value)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                placeholder="Space Complexity (e.g. O(n))"
                value={spaceComplexity}
                onChange={(e) => setSpaceComplexity(e.target.value)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <input
                type="url"
                placeholder="Problem URL (optional)"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <select
                value={confidence}
                onChange={(e) => setConfidence(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px]"
              >
                <option value={1}>Confidence 1/5 (review 1d)</option>
                <option value={2}>Confidence 2/5 (review 2d)</option>
                <option value={3}>Confidence 3/5 (review 4d)</option>
                <option value={4}>Confidence 4/5 (review 7d)</option>
                <option value={5}>Confidence 5/5 (review 14d)</option>
              </select>
            </div>
            <textarea
              rows={2}
              placeholder="Mistake notes, edge cases, invariant to remember..."
              value={mistakeNotes}
              onChange={(e) => setMistakeNotes(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
            />
            <div className="flex justify-end">
              <OrvionCapsuleButton label="Save Problem" limeFill onClick={handleSave} />
            </div>
          </div>
        )}
      </GeminiCard>

      {visible.length === 0 ? (
        <GeminiCard className="text-center py-8 space-y-2">
          <Code2 className="w-6 h-6 mx-auto text-[#757B82]" />
          <p className="text-[13px] font-medium">No problems match this filter.</p>
        </GeminiCard>
      ) : (
        <div className="space-y-2.5">
          {visible.map((p) => {
            const isDue = p.nextReviewAt <= Date.now();
            return (
              <GeminiCard key={p.id} className="space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GeminiPill
                        text={p.difficulty}
                        tone={
                          p.difficulty === "Hard"
                            ? "danger"
                            : p.difficulty === "Medium"
                            ? "lime"
                            : "neutral"
                        }
                      />
                      <GeminiPill text={p.pattern} />
                      <GeminiPill text={p.platform} />
                      {isDue ? (
                        <GeminiPill text="Due Today" tone="danger" />
                      ) : (
                        <GeminiPill
                          text={`Next: ${new Date(p.nextReviewAt).toLocaleDateString()}`}
                        />
                      )}
                    </div>
                    <h4 className="text-[15px] font-semibold flex items-center gap-2">
                      <span>{p.title}</span>
                      {p.url && (
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#757B82] hover:text-[#C6F432]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </h4>
                    <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                      Time: <code className="font-mono">{p.timeComplexity || "—"}</code> • Space:{" "}
                      <code className="font-mono">{p.spaceComplexity || "—"}</code> • Confidence{" "}
                      {p.confidence}/5 • Reviewed {p.reviewCount}x
                    </p>
                    {p.mistakeNotes && (
                      <p className="text-[12px] text-[#111315] dark:text-[#F3F5F7] bg-[#F6F7F7] dark:bg-[#1D2126] rounded-xl px-3 py-1.5">
                        {p.mistakeNotes}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteDsaProblem(p.id)}
                    className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center text-[#757B82] hover:text-red-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E0E3E6] dark:border-[#2B313A]">
                  <span className="text-[10px] font-semibold text-[#757B82] mr-1">
                    Re-schedule recall:
                  </span>
                  <button
                    type="button"
                    onClick={() => reviewDsaProblem(p.id, 1)}
                    className="h-7 px-2.5 rounded-full bg-red-500/15 text-red-500 text-[10px] font-semibold cursor-pointer"
                  >
                    Again (1d)
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewDsaProblem(p.id, 2)}
                    className="h-7 px-2.5 rounded-full bg-amber-500/15 text-amber-500 text-[10px] font-semibold cursor-pointer"
                  >
                    Hard (3d)
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewDsaProblem(p.id, 3)}
                    className="h-7 px-2.5 rounded-full bg-[#C6F432]/20 text-[#111315] dark:text-[#C6F432] text-[10px] font-semibold cursor-pointer"
                  >
                    Good (7d)
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewDsaProblem(p.id, 4)}
                    className="h-7 px-2.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-semibold cursor-pointer"
                  >
                    Easy (18d)
                  </button>
                </div>
              </GeminiCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
