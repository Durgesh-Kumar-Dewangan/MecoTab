import React, { useMemo, useRef, useState } from "react";
import {
  BookMarked,
  Calendar,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  HelpCircle,
  Plus,
  Scale,
  Trash2,
  Upload,
} from "lucide-react";
import { InterviewCategory, InterviewQuestionItem, StarStoryItem } from "../../types/powerSuite";
import { PowerSuiteState } from "../../utils/usePowerSuiteStore";
import {
  buildIcsCalendar,
  exportAppliedRecordsToCsv,
  parseCsvToDiscoveredJobs,
} from "../../utils/icsAndCsv";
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

export const CareerUpgradesPanel: React.FC<Props> = ({ state, setState }) => {
  const {
    appliedRecords,
    timeBlocks,
    deadlines,
    markDiscoveredJobApplied,
    profile,
    notifyStatus,
  } = useNexus();

  const [tab, setTab] = useState<"STAR" | "ICS" | "CSV" | "NEGOTIATE" | "QBANK">("STAR");

  // #1 STAR Stories
  const [starFilter, setStarFilter] = useState<"ALL" | StarStoryItem["tag"]>("ALL");
  const [starTitle, setStarTitle] = useState("");
  const [starTag, setStarTag] = useState<StarStoryItem["tag"]>("LEADERSHIP");
  const [starS, setStarS] = useState("");
  const [starT, setStarT] = useState("");
  const [starA, setStarA] = useState("");
  const [starR, setStarR] = useState("");
  const [starMetrics, setStarMetrics] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // #2 .ics Calendar Export
  const [incInt, setIncInt] = useState(true);
  const [incFollow, setIncFollow] = useState(true);
  const [incBlocks, setIncBlocks] = useState(true);
  const [incDeadlines, setIncDeadlines] = useState(true);

  // #3 CSV Import / Export
  const csvFileRef = useRef<HTMLInputElement>(null);
  const [csvRaw, setCsvRaw] = useState("");
  const csvPreview = useMemo(() => parseCsvToDiscoveredJobs(csvRaw), [csvRaw]);

  // #4 Salary Negotiation Calculator
  const [negCompany, setNegCompany] = useState("Acme Corp");
  const [negRole, setNegRole] = useState("Senior Engineer");
  const [negCurrency, setNegCurrency] = useState("USD");
  const [negCurrentTc, setNegCurrentTc] = useState(110000);
  const [negOfferBase, setNegOfferBase] = useState(135000);
  const [negOfferBonus, setNegOfferBonus] = useState(12000);
  const [negOfferEquity, setNegOfferEquity] = useState(20000);
  const [negTargetTc, setNegTargetTc] = useState(185000);

  // #5 Interview Question Bank
  const [qCat, setQCat] = useState<"ALL" | InterviewCategory>("ALL");
  const [qStatusFilter, setQStatusFilter] = useState<"ALL" | InterviewQuestionItem["status"]>("ALL");
  const [newQCat, setNewQCat] = useState<InterviewCategory>("FRONTEND");
  const [newQ, setNewQ] = useState("");
  const [newA, setNewA] = useState("");

  const filteredStars = useMemo(
    () =>
      starFilter === "ALL"
        ? state.starStories
        : state.starStories.filter((s) => s.tag === starFilter),
    [starFilter, state.starStories]
  );

  const filteredQuestions = useMemo(
    () =>
      state.interviewQuestions.filter((q) => {
        if (qCat !== "ALL" && q.category !== qCat) return false;
        if (qStatusFilter !== "ALL" && q.status !== qStatusFilter) return false;
        return true;
      }),
    [qCat, qStatusFilter, state.interviewQuestions]
  );

  const offerTc = negOfferBase + negOfferBonus + negOfferEquity;
  const askDelta = Math.max(0, negTargetTc - offerTc);
  const askPct = offerTc > 0 ? Math.round((askDelta / offerTc) * 1000) / 10 : 0;
  const upliftVsCurrent =
    negCurrentTc > 0 ? Math.round(((offerTc - negCurrentTc) / negCurrentTc) * 1000) / 10 : 0;
  const fmt = (n: number) => `${negCurrency} ${Math.round(n).toLocaleString()}`;

  const counterScripts = {
    email: `Hi team,\n\nThank you again for the offer to join ${negCompany} as ${negRole} — I'm genuinely excited about the team and roadmap.\n\nReviewing the full package (${fmt(offerTc)} total comp), my market benchmark and recent impact align closer to ${fmt(negTargetTc)} TC (+${askPct}%). If we can bridge that via base, annual bonus, or sign-on/equity, I'm ready to sign right away.\n\nBest,\n${profile.fullName || ""}`,
    call: `"I'm really excited about ${negCompany}. Based on scope and competing benchmarks, I was targeting ${fmt(negTargetTc)}. Is there flexibility to move the offer from ${fmt(offerTc)} closer to ${fmt(negTargetTc)}?"`,
    trade: `If base salary is capped at ${fmt(negOfferBase)}, could we offset the ${fmt(askDelta)} gap with a one-time sign-on bonus or additional annual equity vesting?`,
  };

  const copyWithBadge = (id: string, text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1300);
    notifyStatus(`Copied ${label}`);
  };

  const icsPreview = useMemo(
    () =>
      buildIcsCalendar(appliedRecords, timeBlocks, deadlines, {
        includeInterviews: incInt,
        includeFollowUps: incFollow,
        includeTimeBlocks: incBlocks,
        includeDeadlines: incDeadlines,
      }),
    [appliedRecords, deadlines, incBlocks, incDeadlines, incFollow, incInt, timeBlocks]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <GeminiFilterPill
          label={`STAR Bank (${state.starStories.length})`}
          leadingIcon={<BookMarked className="w-3 h-3" />}
          selected={tab === "STAR"}
          onClick={() => setTab("STAR")}
        />
        <GeminiFilterPill
          label=".ics Calendar"
          leadingIcon={<Calendar className="w-3 h-3" />}
          selected={tab === "ICS"}
          onClick={() => setTab("ICS")}
        />
        <GeminiFilterPill
          label="CSV Jobs Sync"
          leadingIcon={<FileSpreadsheet className="w-3 h-3" />}
          selected={tab === "CSV"}
          onClick={() => setTab("CSV")}
        />
        <GeminiFilterPill
          label="Negotiation Calc"
          leadingIcon={<Scale className="w-3 h-3" />}
          selected={tab === "NEGOTIATE"}
          onClick={() => setTab("NEGOTIATE")}
        />
        <GeminiFilterPill
          label={`Q&A Bank (${state.interviewQuestions.length})`}
          leadingIcon={<HelpCircle className="w-3 h-3" />}
          selected={tab === "QBANK"}
          onClick={() => setTab("QBANK")}
        />
      </div>

      {/* #1 STAR STORY & PROJECT IMPACT BANK */}
      {tab === "STAR" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="STAR Story & Project Impact Bank"
            subtitle="Keep measurable Situation-Task-Action-Result stories tagged for live interviews"
          />
          <div className="flex flex-wrap gap-1.5">
            {(
              ["ALL", "LEADERSHIP", "CONFLICT", "SYSTEM_DESIGN", "BUG_FIX", "DELIVERY", "MENTORING"] as const
            ).map((tag) => (
              <GeminiFilterPill
                key={tag}
                label={tag.replace("_", " ")}
                selected={starFilter === tag}
                onClick={() => setStarFilter(tag)}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredStars.map((st) => {
              const formatted = `${st.title} (${st.metrics})\nSituation: ${st.situation}\nTask: ${st.task}\nAction: ${st.action}\nResult: ${st.result}`;
              return (
                <div
                  key={st.id}
                  className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <GeminiPill text={st.tag.replace("_", " ")} tone="lime" />
                        {st.metrics && <GeminiPill text={st.metrics} tone="neutral" />}
                      </div>
                      <h4 className="text-[13px] font-bold mt-1">{st.title}</h4>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyWithBadge(st.id, formatted, st.title)}
                        className="h-7 px-2 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === st.id ? <Check className="w-3 h-3 text-[#10B981]" /> : <Copy className="w-3 h-3" />}
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            starStories: prev.starStories.filter((x) => x.id !== st.id),
                          }))
                        }
                        className="p-1 text-[#757B82] hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] space-y-1 text-[#4A5056] dark:text-[#B4BBC3]">
                    <p><strong>S:</strong> {st.situation}</p>
                    <p><strong>T:</strong> {st.task}</p>
                    <p><strong>A:</strong> {st.action}</p>
                    <p><strong>R:</strong> {st.result}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#E0E3E6] dark:border-[#2B313A] space-y-2">
            <p className="text-[12px] font-semibold">Add STAR Story</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={starTitle}
                onChange={(e) => setStarTitle(e.target.value)}
                placeholder="Story Title"
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <select
                value={starTag}
                onChange={(e) => setStarTag(e.target.value as StarStoryItem["tag"])}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px]"
              >
                <option value="LEADERSHIP">Leadership</option>
                <option value="CONFLICT">Conflict</option>
                <option value="SYSTEM_DESIGN">System Design</option>
                <option value="BUG_FIX">Bug Fix</option>
                <option value="DELIVERY">Delivery</option>
                <option value="MENTORING">Mentoring</option>
              </select>
              <input
                type="text"
                value={starMetrics}
                onChange={(e) => setStarMetrics(e.target.value)}
                placeholder="Headline Metric (e.g. -40% cost)"
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={starS}
                onChange={(e) => setStarS(e.target.value)}
                placeholder="Situation..."
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                value={starT}
                onChange={(e) => setStarT(e.target.value)}
                placeholder="Task..."
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                value={starA}
                onChange={(e) => setStarA(e.target.value)}
                placeholder="Action..."
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                value={starR}
                onChange={(e) => setStarR(e.target.value)}
                placeholder="Result..."
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
            </div>
            <OrvionCapsuleButton
              label="Save STAR Story"
              limeFill
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!starTitle.trim() || !starA.trim()) return;
                setState((prev) => ({
                  ...prev,
                  starStories: [
                    {
                      id: `star_${Date.now().toString(36)}`,
                      title: starTitle.trim(),
                      tag: starTag,
                      situation: starS.trim(),
                      task: starT.trim(),
                      action: starA.trim(),
                      result: starR.trim(),
                      metrics: starMetrics.trim(),
                      updatedAt: Date.now(),
                    },
                    ...prev.starStories,
                  ],
                }));
                setStarTitle("");
                setStarS("");
                setStarT("");
                setStarA("");
                setStarR("");
                setStarMetrics("");
                notifyStatus("Saved STAR story to bank.");
              }}
            />
          </div>
        </GeminiCard>
      )}

      {/* #2 ONE-CLICK .ICS CALENDAR EXPORTER */}
      {tab === "ICS" && (
        <GeminiCard className="space-y-4">
          <GeminiSectionHeader
            title="One-Click .ics Calendar Exporter"
            subtitle="Import straight into Google Calendar, Apple Calendar, or Outlook — zero OAuth required"
            trailing={
              <OrvionCapsuleButton
                label={`Export ${icsPreview.eventCount} Events`}
                limeFill
                leadingIcon={<Download className="w-3.5 h-3.5" />}
                onClick={() => {
                  triggerBlobDownload(
                    new Blob([icsPreview.ics], { type: "text/calendar;charset=utf-8" }),
                    `nexusdesk_schedule_${new Date().toISOString().slice(0, 10)}.ics`
                  );
                  notifyStatus(`Exported ${icsPreview.eventCount} calendar events (.ics)!`);
                }}
              />
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
            {[
              { label: "Scheduled Interview Rounds", checked: incInt, set: setIncInt },
              { label: "Recruiter 5-Day Follow-Up Nudges", checked: incFollow, set: setIncFollow },
              { label: "Planner Time-Blocks", checked: incBlocks, set: setIncBlocks },
              { label: "Documents & Deadlines", checked: incDeadlines, set: setIncDeadlines },
            ].map((opt) => (
              <label
                key={opt.label}
                className="flex items-center gap-2.5 rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] px-3.5 py-2.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={opt.checked}
                  onChange={(e) => opt.set(e.target.checked)}
                  className="accent-[#C6F432]"
                />
                <span className="font-medium">{opt.label}</span>
              </label>
            ))}
          </div>
          <pre className="rounded-xl bg-[#111315] text-[#C6F432] p-3 text-[10px] font-mono max-h-48 overflow-auto">
            {icsPreview.ics.slice(0, 1800)}
          </pre>
        </GeminiCard>
      )}

      {/* #3 CSV JOB IMPORTER & EXPORTER */}
      {tab === "CSV" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="CSV / Spreadsheet Job Importer & Exporter"
            subtitle="Bulk-import from Notion, Excel, or LinkedIn saved CSVs, or export your Applied tracker"
            trailing={
              <OrvionCapsuleButton
                label={`Export ${appliedRecords.length} Jobs (.csv)`}
                limeFill
                leadingIcon={<Download className="w-3.5 h-3.5" />}
                onClick={() => {
                  const csv = exportAppliedRecordsToCsv(appliedRecords);
                  triggerBlobDownload(
                    new Blob([csv], { type: "text/csv;charset=utf-8" }),
                    `nexusdesk_applied_jobs_${new Date().toISOString().slice(0, 10)}.csv`
                  );
                  notifyStatus("Exported Applied tracker to CSV!");
                }}
              />
            }
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={csvFileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => setCsvRaw(String(reader.result || ""));
                reader.readAsText(file);
                e.currentTarget.value = "";
              }}
            />
            <OrvionCapsuleButton
              label="Upload .csv File"
              filledDark
              leadingIcon={<Upload className="w-3.5 h-3.5" />}
              onClick={() => csvFileRef.current?.click()}
            />
            <span className="text-[11px] text-[#757B82]">
              Detected headers: Company, Title, Location, Platform, Salary, ApplyUrl, Notes
            </span>
          </div>
          <textarea
            rows={4}
            value={csvRaw}
            onChange={(e) => setCsvRaw(e.target.value)}
            placeholder="Company,Title,Location,Platform,Salary,ApplyUrl&#10;Stripe,Frontend Engineer,Remote,LinkedIn,$175k,https://stripe.com/jobs"
            className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5 text-[11px] font-mono"
          />
          {csvPreview.length > 0 && (
            <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <GeminiPill text={`${csvPreview.length} rows ready to import`} tone="lime" />
                <OrvionCapsuleButton
                  label="Import All Into Applied Tracker"
                  limeFill
                  onClick={() => {
                    csvPreview.forEach(({ job, notes }) => markDiscoveredJobApplied(job, notes));
                    setCsvRaw("");
                    notifyStatus(`Imported ${csvPreview.length} jobs into Applied tracker!`);
                  }}
                />
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 text-[11px]">
                {csvPreview.map(({ job }) => (
                  <p key={job.id} className="truncate">
                    <strong>{job.company}</strong> — {job.title} ({job.location})
                  </p>
                ))}
              </div>
            </div>
          )}
        </GeminiCard>
      )}

      {/* #4 SALARY NEGOTIATION SCRIPT & COUNTER-OFFER CALCULATOR */}
      {tab === "NEGOTIATE" && (
        <GeminiCard className="space-y-4">
          <GeminiSectionHeader
            title="Salary Negotiation & Counter-Offer Calculator"
            subtitle="Calculate exact ask percentages and copy polished counter-offer scripts"
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <label className="space-y-1">
              <span className="text-[#757B82]">Company</span>
              <input value={negCompany} onChange={(e) => setNegCompany(e.target.value)} className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5" />
            </label>
            <label className="space-y-1">
              <span className="text-[#757B82]">Role</span>
              <input value={negRole} onChange={(e) => setNegRole(e.target.value)} className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5" />
            </label>
            <label className="space-y-1">
              <span className="text-[#757B82]">Currency</span>
              <select value={negCurrency} onChange={(e) => setNegCurrency(e.target.value)} className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5">
                <option value="USD">USD</option>
                <option value="INR">INR</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[#757B82]">Current TC</span>
              <input type="number" value={negCurrentTc} onChange={(e) => setNegCurrentTc(Number(e.target.value))} className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="text-[#757B82]">Offer Base</span>
              <input type="number" value={negOfferBase} onChange={(e) => setNegOfferBase(Number(e.target.value))} className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="text-[#757B82]">Annual Bonus</span>
              <input type="number" value={negOfferBonus} onChange={(e) => setNegOfferBonus(Number(e.target.value))} className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="text-[#757B82]">Equity / yr</span>
              <input type="number" value={negOfferEquity} onChange={(e) => setNegOfferEquity(Number(e.target.value))} className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="text-[#757B82]">Target TC Ask</span>
              <input type="number" value={negTargetTc} onChange={(e) => setNegTargetTc(Number(e.target.value))} className="w-full rounded-xl border border-[#C6F432] bg-[#C6F432]/10 px-2.5 py-1.5 font-bold tabular-nums" />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3">
              <span className="text-[#757B82]">Offered TC</span>
              <p className="text-[16px] font-bold tabular-nums">{fmt(offerTc)}</p>
              <span className="text-[10px] text-emerald-500">
                {upliftVsCurrent >= 0 ? `+${upliftVsCurrent}%` : `${upliftVsCurrent}%`} vs current
              </span>
            </div>
            <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3">
              <span className="text-[#757B82]">Counter Gap</span>
              <p className="text-[16px] font-bold tabular-nums">{fmt(askDelta)}</p>
            </div>
            <div className="rounded-xl bg-[#C6F432]/20 border border-[#C6F432]/50 p-3">
              <span className="text-[#111315] dark:text-[#C6F432] font-semibold">Ask Increase</span>
              <p className="text-[18px] font-bold tabular-nums">+{askPct}%</p>
            </div>
          </div>

          <div className="space-y-2">
            {(
              [
                ["email", "Counter-Offer Email", counterScripts.email],
                ["call", "Live Call Script", counterScripts.call],
                ["trade", "Sign-On / Equity Trade", counterScripts.trade],
              ] as const
            ).map(([k, label, text]) => (
              <div key={k} className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold">{label}</span>
                  <button
                    type="button"
                    onClick={() => copyWithBadge(`neg_${k}`, text, label)}
                    className="h-7 px-3 rounded-full bg-[#C6F432] text-[#111315] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === `neg_${k}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <p className="text-[11px] whitespace-pre-wrap text-[#4A5056] dark:text-[#B4BBC3]">{text}</p>
              </div>
            ))}
          </div>
        </GeminiCard>
      )}

      {/* #5 ROLE-SPECIFIC INTERVIEW QUESTION BANK */}
      {tab === "QBANK" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Role-Specific Interview Question Bank"
            subtitle="Filter by track and confidence level — mark weak questions for focused revision"
          />
          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "FRONTEND", "BACKEND", "SYSTEM_DESIGN", "BEHAVIORAL", "HR"] as const).map((c) => (
              <GeminiFilterPill key={c} label={c.replace("_", " ")} selected={qCat === c} onClick={() => setQCat(c)} />
            ))}
            <span className="w-px bg-[#E0E3E6] dark:bg-[#2B313A] mx-1" />
            {(["ALL", "NEEDS_WORK", "CONFIDENT", "UNREVIEWED"] as const).map((s) => (
              <GeminiFilterPill key={s} label={s.replace("_", " ")} selected={qStatusFilter === s} onClick={() => setQStatusFilter(s)} />
            ))}
          </div>

          <div className="space-y-2">
            {filteredQuestions.map((q) => (
              <div
                key={q.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-1">
                      <GeminiPill text={q.category.replace("_", " ")} tone="neutral" />
                      <GeminiPill
                        text={q.status.replace("_", " ")}
                        tone={
                          q.status === "CONFIDENT"
                            ? "lime"
                            : q.status === "NEEDS_WORK"
                            ? "amber"
                            : "neutral"
                        }
                      />
                    </div>
                    <p className="text-[13px] font-bold">{q.question}</p>
                    <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA] mt-1">{q.answer}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          interviewQuestions: prev.interviewQuestions.map((x) =>
                            x.id === q.id
                              ? {
                                  ...x,
                                  status:
                                    x.status === "CONFIDENT"
                                      ? "NEEDS_WORK"
                                      : "CONFIDENT",
                                }
                              : x
                          ),
                        }))
                      }
                      className="h-7 px-2.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[10px] font-semibold cursor-pointer"
                    >
                      {q.status === "CONFIDENT" ? "Needs Work" : "Mark Confident"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          interviewQuestions: prev.interviewQuestions.filter((x) => x.id !== q.id),
                        }))
                      }
                      className="p-1 text-[#757B82] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E0E3E6] dark:border-[#2B313A] space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={newQCat}
                onChange={(e) => setNewQCat(e.target.value as InterviewCategory)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px]"
              >
                <option value="FRONTEND">Frontend</option>
                <option value="BACKEND">Backend</option>
                <option value="SYSTEM_DESIGN">System Design</option>
                <option value="BEHAVIORAL">Behavioral</option>
                <option value="HR">HR</option>
              </select>
              <input
                type="text"
                value={newQ}
                onChange={(e) => setNewQ(e.target.value)}
                placeholder="Custom interview question..."
                className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
            </div>
            <textarea
              rows={2}
              value={newA}
              onChange={(e) => setNewA(e.target.value)}
              placeholder="Ideal answer / talking points..."
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
            />
            <OrvionCapsuleButton
              label="Add Question"
              limeFill
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!newQ.trim()) return;
                setState((prev) => ({
                  ...prev,
                  interviewQuestions: [
                    {
                      id: `iq_${Date.now().toString(36)}`,
                      category: newQCat,
                      question: newQ.trim(),
                      answer: newA.trim() || "Draft your talking points here.",
                      status: "UNREVIEWED",
                    },
                    ...prev.interviewQuestions,
                  ],
                }));
                setNewQ("");
                setNewA("");
              }}
            />
          </div>
        </GeminiCard>
      )}
    </div>
  );
};
