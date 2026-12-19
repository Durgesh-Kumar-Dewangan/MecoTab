import React, { useMemo } from "react";
import { BarChart3, Clock, Flame, TrendingUp } from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiPill,
  GeminiSectionHeader,
} from "../BrandAndPrimitives";

export const ApplicationAnalyticsPanel: React.FC = () => {
  const { appliedRecords, studyFocusSessions, overdueFollowUpCount } = useNexus();

  const funnel = useMemo(() => {
    const total = appliedRecords.length;
    const ackOrMore = appliedRecords.filter((r) =>
      ["AUTO_ACK", "QUESTION", "INTERVIEW", "OFFER"].includes(r.responseStatus)
    ).length;
    const questionOrMore = appliedRecords.filter((r) =>
      ["QUESTION", "INTERVIEW", "OFFER"].includes(r.responseStatus)
    ).length;
    const interviewOrMore = appliedRecords.filter((r) =>
      ["INTERVIEW", "OFFER"].includes(r.responseStatus)
    ).length;
    const offers = appliedRecords.filter((r) => r.responseStatus === "OFFER").length;

    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
    return [
      { label: "Total Applied", count: total, pct: 100, color: "#111315" },
      { label: "Acknowledged / Active", count: ackOrMore, pct: pct(ackOrMore), color: "#3B82F6" },
      { label: "Recruiter Question", count: questionOrMore, pct: pct(questionOrMore), color: "#8B5CF6" },
      { label: "Interview Stage", count: interviewOrMore, pct: pct(interviewOrMore), color: "#C6F432" },
      { label: "Offers", count: offers, pct: pct(offers), color: "#10B981" },
    ];
  }, [appliedRecords]);

  const platformBreakdown = useMemo(() => {
    const map: Record<string, { total: number; responses: number }> = {};
    appliedRecords.forEach((r) => {
      const p = r.platformName || "Direct";
      if (!map[p]) map[p] = { total: 0, responses: 0 };
      map[p].total += 1;
      if (["QUESTION", "INTERVIEW", "OFFER"].includes(r.responseStatus)) {
        map[p].responses += 1;
      }
    });
    return Object.entries(map)
      .map(([platform, stats]) => ({
        platform,
        total: stats.total,
        responses: stats.responses,
        rate: stats.total > 0 ? Math.round((stats.responses / stats.total) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [appliedRecords]);

  const last7Days = useMemo(() => {
    const days: Array<{ key: string; label: string; applied: number; focusMins: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(undefined, { weekday: "short" });
      const applied = appliedRecords.filter((r) => r.dateLabel === key).length;
      const focusMins = studyFocusSessions
        .filter((s) => s.dateKey === key)
        .reduce((acc, s) => acc + s.minutes, 0);
      days.push({ key, label, applied, focusMins });
    }
    return days;
  }, [appliedRecords, studyFocusSessions]);

  const totalFocusMins = studyFocusSessions.reduce((acc, s) => acc + s.minutes, 0);
  const maxApplied = Math.max(1, ...last7Days.map((d) => d.applied));
  const maxFocus = Math.max(25, ...last7Days.map((d) => d.focusMins));

  const avgMatch = appliedRecords.length
    ? Math.round(
        appliedRecords.reduce((acc, r) => acc + (r.resumeMatchScore || 0), 0) /
          appliedRecords.length
      )
    : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <GeminiCard className="space-y-1 !p-4">
          <div className="flex items-center gap-1.5 text-[11px] text-[#757B82]">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Total Applied</span>
          </div>
          <p className="text-[24px] font-bold tabular-nums">{appliedRecords.length}</p>
        </GeminiCard>
        <GeminiCard className="space-y-1 !p-4">
          <div className="flex items-center gap-1.5 text-[11px] text-[#757B82]">
            <TrendingUp className="w-3.5 h-3.5 text-[#C6F432]" />
            <span>Avg Resume Match</span>
          </div>
          <p className="text-[24px] font-bold tabular-nums">{avgMatch}%</p>
        </GeminiCard>
        <GeminiCard className="space-y-1 !p-4">
          <div className="flex items-center gap-1.5 text-[11px] text-[#757B82]">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            <span>Overdue Follow-Ups</span>
          </div>
          <p className="text-[24px] font-bold tabular-nums">{overdueFollowUpCount}</p>
        </GeminiCard>
        <GeminiCard className="space-y-1 !p-4">
          <div className="flex items-center gap-1.5 text-[11px] text-[#757B82]">
            <Flame className="w-3.5 h-3.5 text-[#C6F432]" />
            <span>Logged Study Time</span>
          </div>
          <p className="text-[24px] font-bold tabular-nums">{totalFocusMins}m</p>
        </GeminiCard>
      </div>

      {/* Conversion Funnel */}
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="Application Conversion Funnel"
          subtitle="Live local conversion rates across every tracked stage"
        />
        <div className="space-y-2.5">
          {funnel.map((stage) => (
            <div key={stage.label} className="space-y-1">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium">{stage.label}</span>
                <span className="tabular-nums text-[#757B82] dark:text-[#98A0AA]">
                  <strong className="text-[#111315] dark:text-[#F3F5F7]">{stage.count}</strong> ({stage.pct}%)
                </span>
              </div>
              <div className="h-3 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] overflow-hidden border border-[#E0E3E6] dark:border-[#2B313A]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(stage.count > 0 ? 6 : 0, stage.pct)}%`,
                    backgroundColor: stage.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </GeminiCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Platform Response Rate */}
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Response Rate by Platform"
            subtitle="Which channels actually generate recruiter replies & interviews"
          />
          {platformBreakdown.length === 0 ? (
            <p className="text-[12px] text-[#757B82]">No applied records tracked yet.</p>
          ) : (
            <div className="space-y-2.5">
              {platformBreakdown.map((p) => (
                <div
                  key={p.platform}
                  className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-semibold">{p.platform}</span>
                    <div className="flex items-center gap-1.5">
                      <GeminiPill text={`${p.total} applied`} />
                      <GeminiPill
                        text={`${p.rate}% reply rate`}
                        tone={p.rate >= 25 ? "lime" : "neutral"}
                      />
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-white dark:bg-[#16191D] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#C6F432]"
                      style={{ width: `${Math.max(p.responses > 0 ? 8 : 0, p.rate)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </GeminiCard>

        {/* Weekly Study vs Applications Chart */}
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="7-Day Study vs. Apply Activity"
            subtitle="Blue/dark = applications • Lime = focus study minutes"
          />
          <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
            {last7Days.map((d) => {
              const appH = d.applied > 0 ? Math.max(12, Math.round((d.applied / maxApplied) * 100)) : 4;
              const focH = d.focusMins > 0 ? Math.max(12, Math.round((d.focusMins / maxFocus) * 100)) : 4;
              return (
                <div key={d.key} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <div className="flex items-end gap-1 h-28 w-full justify-center">
                    <div
                      title={`${d.applied} applied`}
                      className="w-2.5 rounded-t-full bg-[#111315] dark:bg-[#3B82F6] transition-all"
                      style={{ height: `${appH}%` }}
                    />
                    <div
                      title={`${d.focusMins}m focus`}
                      className="w-2.5 rounded-t-full bg-[#C6F432] transition-all"
                      style={{ height: `${focH}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-medium text-[#757B82]">{d.label}</span>
                </div>
              );
            })}
          </div>
        </GeminiCard>
      </div>
    </div>
  );
};
