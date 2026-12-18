import React, { useEffect, useState } from "react";
import {
  Archive,
  Check,
  ExternalLink,
  GitCompare,
  Printer,
  Sparkles,
  X,
} from "lucide-react";
import {
  ApplicationStage,
  FieldMappingSource,
  FIELD_SOURCE_LABELS,
  JobListingEntity,
} from "../../types/nexus";
import { formatActiveAiLabel } from "../../utils/aiAndGmail";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiPill,
  GeminiScoreBadge,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

export const JobAiAutofillModal: React.FC<{
  job: JobListingEntity;
  onClose: () => void;
}> = ({ job, onClose }) => {
  const {
    matchAnalysis,
    isAnalyzingAi,
    runAiJobSynthesis,
    saveJobToArchive,
    readArchivedJdMarkdown,
    printJobSnapshot,
    approveAndApplyJob,
    openInAppTab,
    settings,
  } = useNexus();

  const [draftCoverNote, setDraftCoverNote] = useState(job.draftCoverNote);
  const [approvalConfirmed, setApprovalConfirmed] = useState(false);
  const [showArchivePreview, setShowArchivePreview] = useState(false);
  const [showVersionDiff, setShowVersionDiff] = useState(false);
  const [manualOverrides, setManualOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    setDraftCoverNote(matchAnalysis?.tailoredCoverNote || job.draftCoverNote);
  }, [job.draftCoverNote, matchAnalysis?.tailoredCoverNote]);

  const archivedMarkdown = readArchivedJdMarkdown(job);
  const isAlreadyApplied = job.stage === ApplicationStage.APPLIED;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[19px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                {job.title}
              </h2>
              <GeminiScoreBadge scorePercent={matchAnalysis?.scorePercent ?? job.matchScore} />
            </div>
            <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA] mt-0.5">
              {job.company} • {job.location} • {job.salaryRange}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close job autofill modal"
            className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <GeminiPill text={job.platformName} tone="neutral" />
          <GeminiPill text={job.stage} tone={isAlreadyApplied ? "lime" : "dark"} />
          <GeminiPill text={`JD v${job.jdVersion}`} tone="neutral" />
          {job.isSaved && <GeminiPill text="Archived" tone="lime" />}
        </div>

        {/* Action Strip */}
        <div className="flex flex-wrap gap-2">
          <OrvionCapsuleButton
            label={job.isSaved ? "Saved JD" : "Save JD"}
            filledDark={job.isSaved}
            leadingIcon={<Archive className="w-3.5 h-3.5" />}
            onClick={() => saveJobToArchive(job)}
          />
          <OrvionCapsuleButton
            label="Print"
            leadingIcon={<Printer className="w-3.5 h-3.5" />}
            onClick={() => printJobSnapshot(job)}
          />
          <OrvionCapsuleButton
            label="Open URL"
            leadingIcon={<ExternalLink className="w-3.5 h-3.5" />}
            onClick={() => openInAppTab(job.url, job.title, job.platformName)}
          />
          <OrvionCapsuleButton
            label={showArchivePreview ? "Hide Archived MD" : "Inspect Archived JD"}
            onClick={() => setShowArchivePreview((v) => !v)}
          />
          {job.previousDescription && (
            <OrvionCapsuleButton
              label={showVersionDiff ? "Hide Diff" : `Compare v${Math.max(1, job.jdVersion - 1)} -> v${job.jdVersion}`}
              leadingIcon={<GitCompare className="w-3.5 h-3.5" />}
              onClick={() => setShowVersionDiff((v) => !v)}
            />
          )}
        </div>

        {showArchivePreview && (
          <GeminiCard subtle className="space-y-1.5 !p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82] dark:text-[#98A0AA]">
              Archived Offline Snapshot (Markdown)
            </p>
            <pre className="text-[11px] font-mono text-[#111315] dark:text-[#F3F5F7] whitespace-pre-wrap overflow-x-auto max-h-52">
              {archivedMarkdown}
            </pre>
          </GeminiCard>
        )}

        {showVersionDiff && job.previousDescription && (
          <GeminiCard subtle className="space-y-2 !p-3.5">
            <p className="text-[11px] font-semibold text-[#B45309] dark:text-[#FCD34D]">
              JD Version Diff (v{Math.max(1, job.jdVersion - 1)} vs v{job.jdVersion})
            </p>
            <div className="space-y-1 text-[12px]">
              <p className="text-[#757B82] dark:text-[#98A0AA] line-through">
                Previous: {job.previousDescription.slice(0, 140)}...
              </p>
              <p className="text-[#111315] dark:text-[#F3F5F7] font-medium">
                Current: {job.description}
              </p>
            </div>
          </GeminiCard>
        )}

        {/* AI Match & Autofill */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <OrvionCapsuleButton
            label={isAnalyzingAi ? "Synthesizing..." : "Run Match Score & AI Autofill"}
            limeFill
            disabled={isAnalyzingAi}
            leadingIcon={<Sparkles className="w-4 h-4" />}
            onClick={() => void runAiJobSynthesis(job)}
          />
          <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
            Engine: {formatActiveAiLabel(settings)}
          </span>
        </div>

        {matchAnalysis && (
          <div className="space-y-3">
            <GeminiCard className="space-y-2.5 !p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                  JD-to-Resume Match Breakdown
                </p>
                <GeminiPill text={matchAnalysis.providerUsedLabel} tone="lime" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {matchAnalysis.matchedKeywords.map((kw) => (
                  <GeminiPill key={kw} text={`✓ ${kw}`} tone="lime" />
                ))}
                {matchAnalysis.missingGaps.map((gap) => (
                  <GeminiPill key={gap} text={`Gap: ${gap}`} tone="amber" />
                ))}
              </div>
            </GeminiCard>

            <div className="space-y-2">
              <p className="text-[12px] font-semibold uppercase tracking-wider text-[#757B82] dark:text-[#98A0AA]">
                Dry-Run Field Mapping Preview (No Auto-Submit)
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {matchAnalysis.fieldMappings.map((mapping) => {
                  const tone =
                    mapping.source === FieldMappingSource.PROFILE
                      ? "lime"
                      : mapping.source === FieldMappingSource.AI
                        ? "dark"
                        : "danger";
                  const val =
                    manualOverrides[mapping.fieldName] !== undefined
                      ? manualOverrides[mapping.fieldName]
                      : mapping.proposedValue;
                  return (
                    <GeminiCard key={mapping.fieldName} subtle className="!p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                          {mapping.fieldName}
                        </span>
                        <GeminiPill text={FIELD_SOURCE_LABELS[mapping.source]} tone={tone} />
                      </div>
                      {mapping.source === FieldMappingSource.UNMAPPED ? (
                        <input
                          type="text"
                          value={val}
                          onChange={(e) =>
                            setManualOverrides((prev) => ({
                              ...prev,
                              [mapping.fieldName]: e.target.value,
                            }))
                          }
                          placeholder={mapping.confidenceNote}
                          className="w-full rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
                        />
                      ) : (
                        <p className="text-[12px] text-[#111315] dark:text-[#F3F5F7] line-clamp-2">
                          {val}
                        </p>
                      )}
                      <p className="text-[10px] text-[#757B82] dark:text-[#98A0AA]">
                        {mapping.confidenceNote}
                      </p>
                    </GeminiCard>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
            Editable Tailored Cover Note / Recruiter Pitch
          </label>
          <textarea
            rows={4}
            value={draftCoverNote}
            onChange={(e) => setDraftCoverNote(e.target.value)}
            placeholder="Run AI Autofill or draft your custom pitch..."
            className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3.5 py-2.5 text-[13px] text-[#111315] dark:text-[#F3F5F7] focus:outline-none focus:border-[#111315] dark:focus:border-[#C6F432]"
          />
        </div>

        <label className="flex items-center gap-2.5 text-[12px] text-[#111315] dark:text-[#F3F5F7] cursor-pointer">
          <input
            type="checkbox"
            checked={approvalConfirmed}
            onChange={(e) => setApprovalConfirmed(e.target.checked)}
            className="w-4 h-4 accent-[#111315] dark:accent-[#C6F432]"
          />
          <span>
            I reviewed all mapped form fields and approve marking this role as Applied (no blind auto-submit).
          </span>
        </label>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
          <OrvionCapsuleButton label="Close" onClick={onClose} />
          <OrvionCapsuleButton
            label={isAlreadyApplied ? "Update Application Note" : "Approve & Track Applied"}
            limeFill
            disabled={!approvalConfirmed}
            leadingIcon={<Check className="w-4 h-4" />}
            onClick={() => {
              approveAndApplyJob(job, draftCoverNote);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
};
