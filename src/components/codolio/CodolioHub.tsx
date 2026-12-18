import React, { useMemo, useState } from "react";
import { Award, ExternalLink, Plus, RefreshCw, Settings, Sparkles } from "lucide-react";
import {
  CodingSubcategory,
  PlatformCategory,
  PlatformEntity,
} from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiMonogramBadge,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
  OrvionHatchBarChart,
  OrvionHatchSplineChart,
  OrvionRatioBarRow,
} from "../BrandAndPrimitives";
import { PlatformManagerModal } from "../workspace/PlatformManagerModal";

export const CodolioHub: React.FC = () => {
  const {
    platforms,
    syncCodingPlatform,
    promoteCodingPlatformToProof,
    openInAppTab,
  } = useNexus();

  const [selectedTrack, setSelectedTrack] = useState<string>("ALL");
  const [editingPlatform, setEditingPlatform] = useState<PlatformEntity | null | undefined>(undefined);

  const codingPlatforms = useMemo(() => {
    const all = platforms.filter((p) => p.category === PlatformCategory.CODING);
    if (selectedTrack === "ALL") return all;
    return all.filter((p) => p.codingSubcategory === selectedTrack);
  }, [platforms, selectedTrack]);

  return (
    <div className="space-y-4">
      {/* Top Hero Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <GeminiCard className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[12px] font-medium text-[#757B82] dark:text-[#98A0AA]">
                Activity
              </p>
              <p className="text-[28px] font-semibold tracking-tight text-[#111315] dark:text-[#F3F5F7] tabular-nums">
                842
              </p>
              <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                Total solved across DSA & Competitive
              </p>
            </div>
            <GeminiPill text="47d streak" tone="lime" />
          </div>
          <OrvionHatchBarChart
            labels={["Jan", "Feb", "Mar", "Apr", "May", "Jun"]}
            values={[120, 145, 118, 174, 152, 133]}
            highlightIndex={3}
            highlightBadgeText="174 solved"
          />
        </GeminiCard>

        <GeminiCard className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[12px] font-medium text-[#757B82] dark:text-[#98A0AA]">
                Comparison of Rating
              </p>
              <p className="text-[28px] font-semibold tracking-tight text-[#111315] dark:text-[#F3F5F7] tabular-nums">
                2048
              </p>
              <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                LeetCode Knight • Codeforces Specialist
              </p>
            </div>
            <GeminiPill text="Codolio Synced" tone="dark" />
          </div>
          <OrvionHatchSplineChart
            points={[1790, 1845, 1910, 1880, 1975, 2048]}
            deltaBadgeText="+9%"
          />
        </GeminiCard>
      </div>

      {/* Track Distribution */}
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="Track Distribution"
          subtitle="Weighted coding activity across verified handles"
          trailing={
            <OrvionCapsuleButton
              label="Register Handle"
              filledDark
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setEditingPlatform(null)}
            />
          }
        />
        <div className="space-y-2">
          <OrvionRatioBarRow label="DSA" percent={82} highlightLime />
          <OrvionRatioBarRow label="Competitive" percent={64} />
          <OrvionRatioBarRow label="Projects" percent={91} highlightLime />
        </div>
      </GeminiCard>

      {/* Track Filters */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { key: "ALL", label: "All Tracks" },
          { key: CodingSubcategory.AGGREGATED_PORTFOLIO, label: "Codolio" },
          { key: CodingSubcategory.DSA_PROBLEM_SOLVING, label: "DSA" },
          { key: CodingSubcategory.COMPETITIVE_PROGRAMMING, label: "Competitive" },
          { key: CodingSubcategory.DEVELOPMENT_PROJECTS, label: "Projects" },
        ].map((track) => (
          <GeminiFilterPill
            key={track.key}
            label={track.label}
            selected={selectedTrack === track.key}
            onClick={() => setSelectedTrack(track.key)}
          />
        ))}
      </div>

      {/* Coding Platform Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {codingPlatforms.map((plat) => {
          const minsAgo = Math.max(0, Math.floor((Date.now() - plat.lastSyncedAt) / 60_000));
          return (
            <GeminiCard key={plat.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <GeminiMonogramBadge initials={plat.name.slice(0, 2)} lime={plat.isPinned} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-[16px] font-semibold text-[#111315] dark:text-[#F3F5F7] truncate">
                        {plat.name}
                      </h3>
                      <GeminiPill text={plat.visibilityStatus} tone="neutral" />
                    </div>
                    <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA] truncate font-mono">
                      {plat.handle || "Unlinked handle"} • Cooldown {plat.syncCooldownMinutes}m
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPlatform(plat)}
                  aria-label={`Edit ${plat.name}`}
                  className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3">
                  <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                    {plat.primaryMetricLabel || "Primary"}
                  </p>
                  <p className="text-[16px] font-semibold text-[#111315] dark:text-[#F3F5F7] tabular-nums">
                    {plat.primaryMetricValue || "Active"}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3">
                  <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                    {plat.secondaryMetricLabel || "Secondary"}
                  </p>
                  <p className="text-[16px] font-semibold text-[#111315] dark:text-[#F3F5F7] tabular-nums">
                    {plat.secondaryMetricValue || "Synced"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                  Synced {minsAgo === 0 ? "just now" : `${minsAgo}m ago`}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <OrvionCapsuleButton
                    label="Sync"
                    limeFill
                    leadingIcon={<RefreshCw className="w-3.5 h-3.5" />}
                    onClick={() => syncCodingPlatform(plat)}
                  />
                  <OrvionCapsuleButton
                    label="Proof"
                    leadingIcon={<Award className="w-3.5 h-3.5" />}
                    onClick={() => promoteCodingPlatformToProof(plat)}
                  />
                  <OrvionCapsuleButton
                    label="Open"
                    leadingIcon={<ExternalLink className="w-3.5 h-3.5" />}
                    onClick={() =>
                      openInAppTab(
                        plat.profileUrl || plat.url,
                        plat.name,
                        plat.name,
                        plat.cookieContextId
                      )
                    }
                  />
                </div>
              </div>
            </GeminiCard>
          );
        })}
      </div>

      {editingPlatform !== undefined && (
        <PlatformManagerModal
          existing={editingPlatform}
          defaultCategory={PlatformCategory.CODING}
          onClose={() => setEditingPlatform(undefined)}
        />
      )}
    </div>
  );
};
