import React, { useRef, useState } from "react";
import { ImagePlus, Send, Trash2, Clock, CheckCircle2, AlertTriangle, X } from "lucide-react";
import { PlatformCategory } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

export const SocialPublisherPanel: React.FC = () => {
  const {
    platforms,
    proofSnippets,
    socialDrafts,
    saveSocialDraft,
    publishExistingSocialDraft,
    deleteSocialDraft,
  } = useNexus();

  const socialPlatforms = platforms.filter((p) => p.category === PlatformCategory.SOCIAL);

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    socialPlatforms.map((p) => p.id)
  );
  const [content, setContent] = useState("");
  const [perPlatformCopy, setPerPlatformCopy] = useState<Record<string, string>>({});
  const [mediaDataUrls, setMediaDataUrls] = useState<string[]>([]);
  const [scheduleDelay, setScheduleDelay] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleTarget = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleImagePick = (files: FileList | null) => {
    if (!files) return;
    Array.from(files)
      .slice(0, 4 - mediaDataUrls.length)
      .forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            setMediaDataUrls((prev) => [...prev, reader.result as string]);
          }
        };
        reader.readAsDataURL(file);
      });
  };

  const selectedTargets = socialPlatforms.filter((p) => selectedIds.includes(p.id));
  const preflightWarnings = selectedTargets
    .map((plat) => {
      const effectiveText = (perPlatformCopy[plat.id] ?? "").trim() || content;
      const limit = plat.name.toLowerCase().includes("x")
        ? 280
        : plat.name.toLowerCase().includes("threads")
          ? 500
          : 1500;
      return {
        plat,
        length: effectiveText.length,
        limit,
        ok: effectiveText.length > 0 && effectiveText.length <= limit,
      };
    });

  return (
    <div className="space-y-4">
      <GeminiCard className="space-y-4">
        <GeminiSectionHeader
          title="Multi-Platform Social Publisher"
          subtitle="Compose once, tailor copy per network, run pre-flight limit checks & stagger delivery"
        />

        {/* Target networks */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82] dark:text-[#98A0AA]">
            Target Networks
          </span>
          <div className="flex flex-wrap gap-1.5">
            {socialPlatforms.map((plat) => (
              <GeminiFilterPill
                key={plat.id}
                label={plat.name}
                selected={selectedIds.includes(plat.id)}
                onClick={() => toggleTarget(plat.id)}
              />
            ))}
          </div>
        </div>

        {/* Proof snippets quick insert */}
        {proofSnippets.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82] dark:text-[#98A0AA]">
              Insert Verified Proof Snippet
            </span>
            <div className="flex flex-wrap gap-1.5">
              {proofSnippets.map((snippet) => (
                <button
                  key={snippet.id}
                  type="button"
                  onClick={() =>
                    setContent((prev) =>
                      prev
                        ? `${prev}\n\n${snippet.title} — ${snippet.metricHighlight}`
                        : `${snippet.title} — ${snippet.metricHighlight}`
                    )
                  }
                  className="px-3 py-1 rounded-full bg-[#EFFCC2] dark:bg-[#2B3510] text-[#111315] dark:text-[#C6F432] text-[11px] font-medium hover:opacity-85 cursor-pointer"
                >
                  + {snippet.title}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Shared post copy */}
        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-[#111315] dark:text-[#F3F5F7]">
            Shared Post Copy
          </label>
          <textarea
            rows={4}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share a shipped feature, contest milestone, or technical thread..."
            className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3.5 py-2.5 text-[13px] text-[#111315] dark:text-[#F3F5F7] focus:outline-none focus:border-[#111315] dark:focus:border-[#C6F432]"
          />
        </div>

        {/* Media attachment */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => handleImagePick(e.target.files)}
            />
            <OrvionCapsuleButton
              label={`Attach Image (${mediaDataUrls.length}/4)`}
              leadingIcon={<ImagePlus className="w-3.5 h-3.5" />}
              onClick={() => fileInputRef.current?.click()}
            />
          </div>
          {mediaDataUrls.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {mediaDataUrls.map((url, idx) => (
                <div key={idx} className="relative w-20 h-20 rounded-xl overflow-hidden border border-[#E0E3E6] dark:border-[#2B313A]">
                  <img src={url} alt={`Attachment ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    aria-label="Remove attachment"
                    onClick={() => setMediaDataUrls((prev) => prev.filter((_, i) => i !== idx))}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Per-platform copy overrides & Pre-Flight checks */}
        {selectedTargets.length > 0 && (
          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82] dark:text-[#98A0AA]">
              Per-Platform Overrides & Pre-Flight Checks
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {preflightWarnings.map(({ plat, length, limit, ok }) => (
                <div
                  key={plat.id}
                  className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                      {plat.name}
                    </span>
                    <GeminiPill
                      text={`${length}/${limit}`}
                      tone={length === 0 ? "neutral" : ok ? "lime" : "danger"}
                      icon={
                        ok ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : length > limit ? (
                          <AlertTriangle className="w-3 h-3" />
                        ) : undefined
                      }
                    />
                  </div>
                  <input
                    type="text"
                    value={perPlatformCopy[plat.id] ?? ""}
                    onChange={(e) =>
                      setPerPlatformCopy((prev) => ({ ...prev, [plat.id]: e.target.value }))
                    }
                    placeholder={`Optional custom override for ${plat.name}...`}
                    className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px]"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stagger Schedule & Submit */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA] mr-1">
              Stagger:
            </span>
            {[
              { label: "Now", delay: null },
              { label: "+15m", delay: 15 },
              { label: "+1h", delay: 60 },
              { label: "+4h", delay: 240 },
            ].map((opt) => (
              <GeminiFilterPill
                key={opt.label}
                label={opt.label}
                selected={scheduleDelay === opt.delay}
                onClick={() => setScheduleDelay(opt.delay)}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <OrvionCapsuleButton
              label={scheduleDelay ? "Schedule Post" : "Save Draft"}
              leadingIcon={<Clock className="w-3.5 h-3.5" />}
              onClick={() => {
                saveSocialDraft(content, selectedIds, perPlatformCopy, mediaDataUrls, scheduleDelay, false);
                setContent("");
                setPerPlatformCopy({});
                setMediaDataUrls([]);
              }}
            />
            <OrvionCapsuleButton
              label="Publish Now"
              limeFill
              leadingIcon={<Send className="w-3.5 h-3.5" />}
              onClick={() => {
                saveSocialDraft(content, selectedIds, perPlatformCopy, mediaDataUrls, null, true);
                setContent("");
                setPerPlatformCopy({});
                setMediaDataUrls([]);
              }}
            />
          </div>
        </div>
      </GeminiCard>

      {/* Draft & Scheduled Queue */}
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="Draft & Scheduled Queue"
          subtitle={`${socialDrafts.length} posts tracked locally`}
        />
        <div className="space-y-2.5">
          {socialDrafts.map((draft) => {
            const targetNames = platforms
              .filter((p) => draft.targetPlatformIdsCsv.split(",").includes(p.id))
              .map((p) => p.name);
            return (
              <div
                key={draft.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GeminiPill
                      text={draft.status}
                      tone={draft.status === "PUBLISHED" ? "lime" : draft.status === "SCHEDULED" ? "amber" : "dark"}
                    />
                    {targetNames.map((n) => (
                      <GeminiPill key={n} text={n} tone="neutral" />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setContent(draft.content);
                        setSelectedIds(draft.targetPlatformIdsCsv.split(",").filter(Boolean));
                        setPerPlatformCopy(draft.perPlatformOverrides || {});
                      }}
                      className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] cursor-pointer"
                    >
                      Load
                    </button>
                    {draft.status !== "PUBLISHED" && (
                      <button
                        type="button"
                        onClick={() => publishExistingSocialDraft(draft)}
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#C6F432] text-[#111315] cursor-pointer"
                      >
                        Publish
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Delete draft"
                      onClick={() => deleteSocialDraft(draft.id)}
                      className="text-[#757B82] hover:text-[#DC2626] p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-[13px] text-[#111315] dark:text-[#F3F5F7] whitespace-pre-wrap">
                  {draft.content}
                </p>
                {draft.preflightSummary && (
                  <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                    {draft.preflightSummary}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </GeminiCard>
    </div>
  );
};
