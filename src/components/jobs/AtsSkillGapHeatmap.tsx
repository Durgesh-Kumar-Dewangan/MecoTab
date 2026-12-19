import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  FileCode2,
  Flame,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

const TECH_DICTIONARY = [
  "react", "typescript", "javascript", "node", "node.js", "express", "python",
  "java", "kotlin", "android", "jetpack compose", "swift", "ios", "flutter",
  "dart", "c++", "go", "golang", "rust", "sql", "postgresql", "postgres",
  "mysql", "mongodb", "redis", "kafka", "docker", "kubernetes", "aws", "gcp",
  "azure", "graphql", "rest", "api", "microservices", "system design",
  "ci/cd", "git", "github", "testing", "jest", "playwright", "cypress",
  "tailwind", "next.js", "vite", "firebase", "supabase", "oauth", "security",
  "llm", "ai", "ml", "machine learning", "nlp", "rag", "performance",
  "caching", "sharding", "webrtc", "websocket", "agile", "leadership",
  "mentoring", "distributed systems", "data structures", "algorithms", "dsa",
  "figma", "ui/ux", "accessibility", "linux", "terraform", "observability",
];

function extractKeywordsFromText(raw: string): string[] {
  const lower = raw.toLowerCase();
  const found = new Set<string>();

  TECH_DICTIONARY.forEach((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i");
    if (re.test(lower)) found.add(term);
  });

  // Capture capitalized acronyms / product terms (e.g., SDK, ORM, SLO, gRPC)
  const acronyms = raw.match(/\b[A-Z][A-Za-z0-9+#]{1,12}\b/g) ?? [];
  const stopWords = new Set([
    "The", "And", "For", "With", "You", "Our", "Your", "Will", "We", "Are",
    "This", "That", "From", "Have", "Must", "Team", "Work", "Role", "Job",
    "About", "Responsibilities", "Requirements", "Preferred", "Strong",
  ]);
  acronyms.forEach((w) => {
    if (!stopWords.has(w) && w.length >= 2 && w.length <= 14) {
      if (w === w.toUpperCase() || /[+#]/.test(w)) {
        found.add(w.toLowerCase());
      }
    }
  });

  return Array.from(found).slice(0, 32);
}

export const AtsSkillGapHeatmap: React.FC = () => {
  const {
    profile,
    proofSnippets,
    discoveredJobs,
    openLatexResumeBuilder,
  } = useNexus();

  const [targetRole, setTargetRole] = useState("Full-Stack & Android Engineer");
  const [targetCompany, setTargetCompany] = useState("");
  const [jdText, setJdText] = useState(
    "We are looking for a strong Engineer skilled in TypeScript, React, Kotlin, Android, Jetpack Compose, Node.js, PostgreSQL, Redis, Docker, CI/CD, System Design, REST APIs, caching, and automated testing. Experience with LLM integrations, WebRTC, and performance optimization is a plus."
  );

  const analysis = useMemo(() => {
    const jdKeywords = extractKeywordsFromText(jdText);
    const profileCorpus = [
      profile.headline,
      profile.skillsCsv,
      profile.summary,
      profile.aiGeneratedSummary || "",
      profile.experienceSummary,
      profile.educationSummary,
      profile.resumeText,
      ...proofSnippets.map((p) => `${p.title} ${p.summary} ${p.tagsCsv} ${p.metricHighlight}`),
    ]
      .join(" ")
      .toLowerCase();

    const skillCsvLower = (profile.skillsCsv || "").toLowerCase();

    const matched: string[] = [];
    const partial: string[] = [];
    const missing: string[] = [];

    jdKeywords.forEach((kw) => {
      if (skillCsvLower.includes(kw)) {
        matched.push(kw);
      } else if (profileCorpus.includes(kw)) {
        partial.push(kw);
      } else {
        missing.push(kw);
      }
    });

    const total = Math.max(1, jdKeywords.length);
    const score = Math.round(((matched.length * 1 + partial.length * 0.65) / total) * 100);

    const rankedProofs = proofSnippets
      .map((p) => {
        const hay = `${p.title} ${p.summary} ${p.tagsCsv} ${p.metricHighlight}`.toLowerCase();
        const hits = jdKeywords.filter((kw) => hay.includes(kw));
        return { proof: p, hits, boostScore: Math.round((hits.length / Math.max(1, Math.min(6, jdKeywords.length))) * 100) };
      })
      .sort((a, b) => b.hits.length - a.hits.length);

    return { jdKeywords, matched, partial, missing, score, rankedProofs };
  }, [jdText, profile, proofSnippets]);

  return (
    <div className="space-y-4">
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="JD Skill-Gap & ATS Keyword Heatmap"
          subtitle="Paste any job description to inspect matched, partial, and missing skills locally — and see which Proof Snippets boost your score most"
          trailing={
            <OrvionCapsuleButton
              label="Tailor LaTeX Resume PDF"
              limeFill
              leadingIcon={<FileCode2 className="w-3.5 h-3.5" />}
              onClick={() =>
                openLatexResumeBuilder({
                  targetRole: targetRole.trim() || "Software Engineer",
                  targetCompany: targetCompany.trim(),
                  jobDescription: jdText,
                })
              }
            />
          }
        />

        {discoveredJobs.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className="text-[11px] text-[#757B82] shrink-0">Load Job:</span>
            {discoveredJobs.slice(0, 5).map((job) => (
              <button
                key={job.id}
                type="button"
                onClick={() => {
                  setTargetRole(job.title);
                  setTargetCompany(job.company);
                  setJdText(`${job.title} at ${job.company}\n${job.summary}\n${job.genuinenessReason}`);
                }}
                className="shrink-0 px-2.5 py-1 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] text-[11px] cursor-pointer hover:border-[#C6F432]"
              >
                {job.company} — {job.title.slice(0, 20)}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="Target Role..."
            className="h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 text-[12px]"
          />
          <input
            type="text"
            value={targetCompany}
            onChange={(e) => setTargetCompany(e.target.value)}
            placeholder="Company (optional)..."
            className="h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 text-[12px]"
          />
        </div>

        <textarea
          rows={4}
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
          placeholder="Paste full Job Description text here..."
          className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3.5 py-2.5 text-[12px]"
        />

        {/* Score KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-2xl bg-[#111315] text-white dark:bg-[#1D2126] border border-[#2B313A] p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#98A0AA] flex items-center gap-1">
              <Target className="w-3 h-3 text-[#C6F432]" /> ATS Match Score
            </span>
            <p className="text-[22px] font-bold text-[#C6F432] tabular-nums mt-0.5">
              {analysis.score}%
            </p>
          </div>
          <div className="rounded-2xl bg-[#DCFCE7] dark:bg-[#143022] p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#15803D] dark:text-[#4ADE80]">
              Direct Skills Match
            </span>
            <p className="text-[22px] font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums mt-0.5">
              {analysis.matched.length}
            </p>
          </div>
          <div className="rounded-2xl bg-[#FEF3C7] dark:bg-[#3A2B0E] p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#B45309] dark:text-[#FBBF24]">
              Mentioned in Resume/Proof
            </span>
            <p className="text-[22px] font-bold text-[#B45309] dark:text-[#FBBF24] tabular-nums mt-0.5">
              {analysis.partial.length}
            </p>
          </div>
          <div className="rounded-2xl bg-[#FEECEC] dark:bg-[#3A1616] p-3">
            <span className="text-[10px] uppercase tracking-wider text-[#DC2626] dark:text-[#F87171]">
              Missing Skill Gaps
            </span>
            <p className="text-[22px] font-bold text-[#DC2626] dark:text-[#F87171] tabular-nums mt-0.5">
              {analysis.missing.length}
            </p>
          </div>
        </div>
      </GeminiCard>

      {/* Keyword Heatmap Grid */}
      <GeminiCard className="space-y-3">
        <h3 className="text-[14px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
          Keyword Heatmap ({analysis.jdKeywords.length} detected)
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {analysis.matched.map((kw) => (
            <span
              key={`m_${kw}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C6F432] text-[#111315] text-[11px] font-semibold"
            >
              <CheckCircle2 className="w-3 h-3" />
              {kw}
            </span>
          ))}
          {analysis.partial.map((kw) => (
            <span
              key={`p_${kw}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#B45309] dark:bg-[#3A2B0E] dark:text-[#FBBF24] text-[11px] font-semibold"
            >
              <Sparkles className="w-3 h-3" />
              {kw}
            </span>
          ))}
          {analysis.missing.map((kw) => (
            <span
              key={`x_${kw}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEECEC] text-[#DC2626] dark:bg-[#3A1616] dark:text-[#F87171] text-[11px] font-semibold"
            >
              <XCircle className="w-3 h-3" />
              {kw}
            </span>
          ))}
        </div>
      </GeminiCard>

      {/* Ranked Proof Snippets Boosting ATS */}
      <GeminiCard className="space-y-3">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-[#C6F432]" />
          <h3 className="text-[14px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
            Best Proof Snippets to Include for This Role
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {analysis.rankedProofs.slice(0, 6).map(({ proof, hits, boostScore }) => (
            <div
              key={proof.id}
              className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold truncate">{proof.title}</p>
                <GeminiPill
                  text={hits.length > 0 ? `+${boostScore}% boost` : "General Proof"}
                  tone={hits.length > 0 ? "lime" : "neutral"}
                />
              </div>
              <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA] line-clamp-2">
                {proof.metricHighlight} — {proof.summary}
              </p>
              {hits.length > 0 && (
                <p className="text-[10px] font-medium text-[#15803D] dark:text-[#C6F432]">
                  Hits: {hits.join(", ")}
                </p>
              )}
            </div>
          ))}
        </div>
      </GeminiCard>
    </div>
  );
};
