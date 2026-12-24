import React, { useState } from "react";
import { Briefcase, FilePlus2, ShieldCheck, Sparkles } from "lucide-react";
import { usePowerSuiteStore } from "../../utils/usePowerSuiteStore";
import { CareerUpgradesPanel } from "./CareerUpgradesPanel";
import { OfflineFilesWikiPanel } from "./OfflineFilesWikiPanel";
import { SecuritySyncRulesPanel } from "./SecuritySyncRulesPanel";
import { PlanningFocusSuitePanel } from "./PlanningFocusSuitePanel";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
} from "../BrandAndPrimitives";

type PowerGroup = "CAREER" | "FILES_WIKI" | "SECURITY_SYNC" | "PLANNING_OPS";

export const PowerSuiteHub: React.FC = () => {
  const { state, setState } = usePowerSuiteStore();
  const [group, setGroup] = useState<PowerGroup>("CAREER");

  return (
    <div className="space-y-4">
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="Local-First Power Suite"
          subtitle="18 advanced offline tools — STAR bank, .ics/CSV sync, PDF/image utilities, Wiki backlinks, AES-GCM vault, P2P QR drop, OKRs, whiteboard & voice memos"
          trailing={<GeminiPill text="Zero Cloud DB" tone="lime" />}
        />
        <div className="flex flex-wrap gap-1.5">
          <GeminiFilterPill
            label="Career & Offers (5)"
            leadingIcon={<Briefcase className="w-3.5 h-3.5" />}
            selected={group === "CAREER"}
            onClick={() => setGroup("CAREER")}
          />
          <GeminiFilterPill
            label="PDF, Image & Wiki (3)"
            leadingIcon={<FilePlus2 className="w-3.5 h-3.5" />}
            selected={group === "FILES_WIKI"}
            onClick={() => setGroup("FILES_WIKI")}
          />
          <GeminiFilterPill
            label="Vault, P2P & Rules (4)"
            leadingIcon={<ShieldCheck className="w-3.5 h-3.5" />}
            selected={group === "SECURITY_SYNC"}
            onClick={() => setGroup("SECURITY_SYNC")}
          />
          <GeminiFilterPill
            label="Planning & Studio (6)"
            leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
            selected={group === "PLANNING_OPS"}
            onClick={() => setGroup("PLANNING_OPS")}
          />
        </div>
      </GeminiCard>

      {group === "CAREER" && <CareerUpgradesPanel state={state} setState={setState} />}
      {group === "FILES_WIKI" && <OfflineFilesWikiPanel state={state} setState={setState} />}
      {group === "SECURITY_SYNC" && <SecuritySyncRulesPanel state={state} setState={setState} />}
      {group === "PLANNING_OPS" && <PlanningFocusSuitePanel state={state} setState={setState} />}
    </div>
  );
};
