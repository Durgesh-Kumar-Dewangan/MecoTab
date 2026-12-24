import { useEffect, useState } from "react";
import {
  AutoRuleItem,
  EncryptedVaultEntry,
  InterviewQuestionItem,
  OkrGoalItem,
  SavedTabSessionItem,
  StarStoryItem,
  WikiPageItem,
} from "../types/powerSuite";

const STORAGE_KEY = "nexusdesk_power_suite_v1";

export interface PowerSuiteState {
  starStories: StarStoryItem[];
  interviewQuestions: InterviewQuestionItem[];
  wikiPages: WikiPageItem[];
  tabSessions: SavedTabSessionItem[];
  autoRules: AutoRuleItem[];
  okrGoals: OkrGoalItem[];
  habitFreezeDates: string[]; // YYYY-MM-DD[]
  dailyBurnoutCapHours: number;
  vaultEntries: EncryptedVaultEntry[];
}

function createSeedState(): PowerSuiteState {
  const now = Date.now();
  return {
    starStories: [
      {
        id: "star_perf",
        title: "Cut Dashboard Load Time by 62%",
        tag: "SYSTEM_DESIGN",
        situation: "Analytics page took 5.8s to become interactive during peak traffic.",
        task: "Reduce LCP under 2.5s without altering existing API contracts.",
        action:
          "Profiled bundle bottlenecks, introduced route-level code splitting, memoized heavy chart selectors, and moved filtering to indexed workers.",
        result: "Cut LCP from 5.8s to 2.2s and improved weekly user retention by 14%.",
        metrics: "-62% LCP, +14% retention",
        updatedAt: now,
      },
      {
        id: "star_conflict",
        title: "Aligned Product & Infra on Phased Launch",
        tag: "CONFLICT",
        situation: "Product wanted an immediate launch while infra flagged migration risk.",
        task: "Unblock release without sacrificing database reliability.",
        action:
          "Proposed a feature-flagged 5% canary rollout with automated rollback metrics and a 24h observation checklist.",
        result: "Shipped on schedule with zero downtime and reused the checklist for 4 subsequent releases.",
        metrics: "0 downtime, 4× reuse",
        updatedAt: now,
      },
    ],
    interviewQuestions: [
      {
        id: "iq_fe_1",
        category: "FRONTEND",
        question: "Explain how React reconciliation works and when keys matter.",
        answer:
          "React compares element trees using Fiber. Stable keys preserve component identity and state across list reorders; array indices cause stale state bugs on insert/delete.",
        status: "CONFIDENT",
      },
      {
        id: "iq_be_1",
        category: "BACKEND",
        question: "How do you prevent duplicate charges on retried payment requests?",
        answer:
          "Use client-supplied idempotency keys stored in a unique DB constraint so retries return the original transaction result instead of re-executing.",
        status: "NEEDS_WORK",
      },
      {
        id: "iq_sd_1",
        category: "SYSTEM_DESIGN",
        question: "Design a rate limiter for a multi-region API gateway.",
        answer:
          "Token bucket or sliding window counter in Redis near the edge, with local L1 fallback counters and clear 429 Retry-After headers.",
        status: "UNREVIEWED",
      },
      {
        id: "iq_bh_1",
        category: "BEHAVIORAL",
        question: "Tell me about a time you disagreed with a technical decision.",
        answer:
          "Lead with context, how you tested assumptions with data, respected team consensus, and measured the outcome afterward.",
        status: "CONFIDENT",
      },
      {
        id: "iq_hr_1",
        category: "HR",
        question: "What are your compensation expectations?",
        answer:
          "Anchor on total compensation market bands for the level/location after confirming full scope, bonus, and equity structure.",
        status: "NEEDS_WORK",
      },
    ],
    wikiPages: [
      {
        id: "wiki_home",
        title: "Home Index",
        tagsCsv: "index,hub",
        content:
          "Welcome to your local Knowledge Wiki.\n\nQuick jumps:\n- [[System Design Notes]]\n- [[Interview Prep Checklist]]\n\nTip: Wrap any note title in double brackets to create live links and backlinks.",
        updatedAt: now,
      },
      {
        id: "wiki_sd",
        title: "System Design Notes",
        tagsCsv: "architecture,interviews",
        content:
          "Core patterns to revisit:\n1. Caching: Cache-aside vs Write-through\n2. Queues & Backpressure\n3. Sharding & Read Replicas\n\nRelated: [[Home Index]] and [[Interview Prep Checklist]].",
        updatedAt: now,
      },
      {
        id: "wiki_prep",
        title: "Interview Prep Checklist",
        tagsCsv: "career,checklist",
        content:
          "Before any technical screen:\n- Review 3 STAR stories\n- Re-read [[System Design Notes]]\n- Test audio & camera 10m early\n- Back to [[Home Index]]",
        updatedAt: now,
      },
    ],
    tabSessions: [
      {
        id: "sess_morning",
        name: "Morning Apply Stack",
        tabs: [
          {
            title: "LinkedIn Jobs",
            url: "https://www.linkedin.com/jobs/",
            sourcePlatform: "LinkedIn",
            cookieContextId: "linkedin",
          },
          {
            title: "Wellfound",
            url: "https://wellfound.com/jobs",
            sourcePlatform: "Wellfound",
            cookieContextId: "wellfound",
          },
        ],
        createdAt: now,
      },
      {
        id: "sess_dsa",
        name: "DSA Focus Stack",
        tabs: [
          {
            title: "LeetCode",
            url: "https://leetcode.com/problemset/",
            sourcePlatform: "LeetCode",
            cookieContextId: "leetcode",
          },
        ],
        createdAt: now,
      },
    ],
    autoRules: [
      {
        id: "rule_interview",
        name: "Interview stage → Create Top 3 prep task",
        trigger: "INTERVIEW_STAGE",
        action: "CREATE_TOP3_TASK",
        enabled: true,
      },
      {
        id: "rule_dl",
        name: "Deadline ≤ 3 days → Create urgent Top 3 task",
        trigger: "DEADLINE_3D",
        action: "CREATE_TOP3_TASK",
        enabled: true,
      },
      {
        id: "rule_crm",
        name: "CRM follow-up overdue ≥ 5d → Create ping reminder",
        trigger: "CRM_OVERDUE_5D",
        action: "CREATE_FOLLOWUP_REMINDER",
        enabled: true,
      },
    ],
    okrGoals: [
      {
        id: "okr_apps",
        title: "Submit 30 High-Fit Applications",
        quarter: "Q1 2027",
        target: 30,
        current: 0,
        unit: "apps",
        autoLink: "APPLIED_COUNT",
      },
      {
        id: "okr_dsa",
        title: "Master 50 Core DSA Patterns",
        quarter: "Q1 2027",
        target: 50,
        current: 0,
        unit: "problems",
        autoLink: "DSA_SOLVED",
      },
      {
        id: "okr_focus",
        title: "Log 40 Deep-Work Focus Hours",
        quarter: "Q1 2027",
        target: 40,
        current: 0,
        unit: "hrs",
        autoLink: "FOCUS_HOURS",
      },
    ],
    habitFreezeDates: [],
    dailyBurnoutCapHours: 8,
    vaultEntries: [],
  };
}

function loadState(): PowerSuiteState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<PowerSuiteState>;
    const defaults = createSeedState();
    return {
      starStories: parsed.starStories ?? defaults.starStories,
      interviewQuestions: parsed.interviewQuestions ?? defaults.interviewQuestions,
      wikiPages: parsed.wikiPages?.length ? parsed.wikiPages : defaults.wikiPages,
      tabSessions: parsed.tabSessions ?? defaults.tabSessions,
      autoRules: parsed.autoRules ?? defaults.autoRules,
      okrGoals: parsed.okrGoals ?? defaults.okrGoals,
      habitFreezeDates: parsed.habitFreezeDates ?? [],
      dailyBurnoutCapHours: parsed.dailyBurnoutCapHours ?? 8,
      vaultEntries: parsed.vaultEntries ?? [],
    };
  } catch {
    return createSeedState();
  }
}

export function usePowerSuiteStore() {
  const [state, setState] = useState<PowerSuiteState>(() => loadState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors gracefully
    }
  }, [state]);

  return { state, setState };
}
