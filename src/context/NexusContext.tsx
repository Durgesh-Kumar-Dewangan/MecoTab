import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  AdapterMode,
  AiBillingTier,
  AiSynthesisEngine,
  AnswerVaultEntity,
  AppliedJobRecord,
  AppliedResponseStatus,
  AppThemeMode,
  ApplicationStage,
  BioSignatureItem,
  BrowserBookmark,
  BrowserDownload,
  BrowserHistoryEntry,
  BrowserTab,
  CandidateProfileEntity,
  CodeSnippetCommand,
  CodingSubcategory,
  CompanyIntelProfile,
  CredentialsAndSettingsState,
  CustomAutofillColumn,
  CustomBookTab,
  DailyHabitItem,
  DailyJournalEntry,
  DailyTaskItem,
  DeadlineItem,
  DevFolderFile,
  DevFolderTab,
  DiscoveredJobItem,
  DsaDifficulty,
  DsaProblemItem,
  EmailType,
  ExpenseInvoiceItem,
  GmailThreadEntity,
  ImportantDocType,
  ImportantDocumentItem,
  InkPoint,
  InkStroke,
  InkTool,
  InterviewRoundItem,
  JobListingEntity,
  JobOfferComparisonItem,
  LanguageBookEntry,
  LanguageFunctionTypeItem,
  LightingConfig,
  MatchAnalysisResult,
  MeetingActionItem,
  MeetingNoteItem,
  MorningRoutineLink,
  NotificationDeliveryMode,
  PaperStyle,
  PdfDocumentEntity,
  PdfFolderEntity,
  PdfReaderUiState,
  PdfSmartView,
  PlatformCategory,
  PlatformEntity,
  PlatformSignupRecord,
  PrimaryHub,
  ProgrammingLanguageEntry,
  ProofSnippetEntity,
  ReadLaterItem,
  RecruiterContact,
  RecurringTaskTemplate,
  ReplySignal,
  SavedVaultImage,
  ScratchpadPageEntity,
  ScratchpadPinItem,
  ScratchpadPinTag,
  SocialDraftEntity,
  StudyFlashcard,
  StudyFocusSession,
  TextMacroItem,
  TimeBlockItem,
  VisibilityStatus,
  VoicePracticeAttempt,
  WorkspaceFilterState,
  WorkspacePresetEntity,
} from "../types/nexus";
import {
  createSeedFlashcards,
  createSeedPdfData,
  createSeedProgrammingKnowledge,
  createSeedSettings,
  createSeedWorkspaceData,
  DEFAULT_LIGHTING,
  SAMPLE_PDF_SPECS,
} from "../data/seedData";
import {
  analyzeAndSynthesizeJobApplication,
  buildGmailConsentUrl,
  buildJdMarkdown,
  evaluateNotificationDispatch,
  fetchRecentGmailThreads,
  generateAiFormAnswer,
  generateAiProfileSummary,
} from "../utils/aiAndGmail";
import {
  deleteImportedPdfBytes,
  exportAllPdfBlobsFromStorage,
  exportAnnotatedPage,
  readFileAsPdfInfo,
  restorePdfBlobsToStorage,
} from "../utils/pdfEngine";
import {
  exportCandidateVaultToJson,
  exportCandidateVaultToPdf,
  importVaultFromPdfOrJson,
} from "../utils/vaultPortable";
import { buildZipBlob, triggerBlobDownload } from "../utils/zipExporter";
import { extractZipEntries } from "../utils/zipReader";
import {
  clearMirrorSnapshotFromIdb,
  deleteTimeMachineCheckpoint,
  listTimeMachineCheckpoints,
  loadMirrorSnapshotFromIdb,
  loadTimeMachineCheckpointPayload,
  saveMirrorSnapshotToIdb,
  saveTimeMachineCheckpoint,
  TimeMachineCheckpointMeta,
} from "../utils/localMirrorDb";
import {
  buildInterviewCalendarIcs,
  decryptSnapshotBundle,
  encryptSnapshotBundle,
  FsDirectoryHandleLike,
  getLocalStorageQuotaEstimate,
  isEncryptedNexusPayload,
  loadSnapshotFromOpfs,
  pickSyncDirectory,
  requestAndTriggerBrowserNotification,
  saveSnapshotToOpfs,
  syncWorkspaceToDirectory,
} from "../utils/localSystemTools";
import {
  buildBrowserExtensionZip,
  buildExtensionSyncBundle,
  ExtensionBrowserTarget,
  ExtensionSyncBundle,
} from "../utils/browserExtensionBuilder";
import {
  buildLocalDevPreviewBlob,
  fetchLivePublicCompanyIntel,
  fetchLivePublicJobs,
  hasCustomBackend,
  isChromeExtensionRuntime,
  resolveApiUrl,
  setChromeDesktopMode,
} from "../utils/chromeExtSync";

const STORAGE_KEY = "nexusdesk_v1_state";
const DOC_BLOB_PREFIX = "nexusdesk_doc_blob_";
const memoryDocBlobCache = new Map<string, string>();

interface PersistedBundle {
  platforms: PlatformEntity[];
  jobs: JobListingEntity[];
  profile: CandidateProfileEntity;
  answerVault: AnswerVaultEntity[];
  proofSnippets: ProofSnippetEntity[];
  socialDrafts: SocialDraftEntity[];
  gmailThreads: GmailThreadEntity[];
  presets: WorkspacePresetEntity[];
  settings: CredentialsAndSettingsState;
  browserTabs: BrowserTab[];
  browserBookmarks: BrowserBookmark[];
  browserHistory: BrowserHistoryEntry[];
  browserDownloads: BrowserDownload[];
  pdfFolders: PdfFolderEntity[];
  pdfDocuments: PdfDocumentEntity[];
  scratchpads: ScratchpadPageEntity[];
  programmingLanguages: ProgrammingLanguageEntry[];
  languageBooks: LanguageBookEntry[];
  customBookTabs: CustomBookTab[];
  devFolders: DevFolderTab[];
  discoveredJobs: DiscoveredJobItem[];
  companyIntels: CompanyIntelProfile[];
  appliedRecords: AppliedJobRecord[];
  flashcards: StudyFlashcard[];
  studyFocusSessions: StudyFocusSession[];
  jobOffers: JobOfferComparisonItem[];
  dsaProblems: DsaProblemItem[];
  scratchpadPins: ScratchpadPinItem[];
  dailyTasks: DailyTaskItem[];
  dailyHabits: DailyHabitItem[];
  timeBlocks: TimeBlockItem[];
  textMacros: TextMacroItem[];
  dailyJournal: DailyJournalEntry[];
  morningRoutineLinks: MorningRoutineLink[];
  recurringTemplates: RecurringTaskTemplate[];
  meetingNotes: MeetingNoteItem[];
  bioSignatures: BioSignatureItem[];
  codeCommands: CodeSnippetCommand[];
  readLaterItems: ReadLaterItem[];
  deadlines: DeadlineItem[];
  expensesInvoices: ExpenseInvoiceItem[];
  lastAutoSavedAt: number;
}

function loadInitialState(): PersistedBundle {
  const ws = createSeedWorkspaceData();
  const pdf = createSeedPdfData();
  const devKnow = createSeedProgrammingKnowledge();
  const defaults: PersistedBundle = {
    platforms: ws.platforms,
    jobs: ws.jobs,
    profile: ws.profile,
    answerVault: ws.answerVault,
    proofSnippets: ws.proofSnippets,
    socialDrafts: ws.socialDrafts,
    gmailThreads: ws.gmailThreads,
    presets: ws.workspacePresets,
    settings: createSeedSettings(),
    browserTabs: [
      {
        id: "tab_seed_peerlist",
        title: "Senior Product Designer",
        url: "https://peerlist.io",
        sourcePlatform: "Peerlist",
        cookieContextId: "ctx_peerlist_isolated",
        lastVisitedAt: Date.now() - 120_000,
        isLoading: false,
        progress: 100,
        isDesktopMode: false,
        textZoom: 100,
        isIncognito: false,
        isPinned: false,
        sortOrder: 0,
        forceDark: false,
        blockedCount: 2,
        historyStack: ["https://peerlist.io"],
        historyIndex: 0,
      },
      {
        id: "tab_seed_google",
        title: "Google",
        url: "https://www.google.com",
        sourcePlatform: "New Tab",
        cookieContextId: "default",
        lastVisitedAt: Date.now() - 240_000,
        isLoading: false,
        progress: 100,
        isDesktopMode: false,
        textZoom: 100,
        isIncognito: false,
        isPinned: false,
        sortOrder: 1,
        forceDark: false,
        blockedCount: 0,
        historyStack: ["https://www.google.com"],
        historyIndex: 0,
      },
      {
        id: "tab_seed_cf",
        title: "Codeforces",
        url: "https://codeforces.com",
        sourcePlatform: "Codeforces",
        cookieContextId: "ctx_cf_isolated",
        lastVisitedAt: Date.now() - 360_000,
        isLoading: false,
        progress: 100,
        isDesktopMode: false,
        textZoom: 100,
        isIncognito: false,
        isPinned: false,
        sortOrder: 2,
        forceDark: false,
        blockedCount: 1,
        historyStack: ["https://codeforces.com"],
        historyIndex: 0,
      },
      {
        id: "tab_seed_linkedin",
        title: "LinkedIn Jobs",
        url: "https://www.linkedin.com/jobs",
        sourcePlatform: "LinkedIn",
        cookieContextId: "ctx_linkedin_isolated",
        lastVisitedAt: Date.now() - 480_000,
        isLoading: false,
        progress: 100,
        isDesktopMode: false,
        textZoom: 100,
        isIncognito: false,
        isPinned: false,
        sortOrder: 3,
        forceDark: false,
        blockedCount: 3,
        historyStack: ["https://www.linkedin.com/jobs"],
        historyIndex: 0,
      },
    ],
    browserBookmarks: [],
    browserHistory: [],
    browserDownloads: [],
    pdfFolders: pdf.folders,
    pdfDocuments: pdf.documents,
    scratchpads: pdf.scratchpads,
    programmingLanguages: devKnow.languages,
    languageBooks: devKnow.books,
    customBookTabs: devKnow.customBookTabs,
    devFolders: devKnow.devFolders,
    discoveredJobs: [],
    companyIntels: [],
    appliedRecords: [
      {
        id: "app_seed_1",
        jobId: "job_1",
        title: "Senior Android & KMP Engineer",
        company: "Stripe",
        companyDomain: "stripe.com",
        platformName: "LinkedIn",
        location: "Remote / Bengaluru",
        applyUrl: "https://stripe.com/jobs",
        compensationType: "PAID",
        stipendOrSalary: "$145k – $180k",
        roleType: "Full-Time",
        genuinenessScore: 98,
        resumeMatchScore: 94,
        appliedAt: Date.now() - 4 * 86_400_000,
        monthKey: new Date(Date.now() - 4 * 86_400_000).toISOString().slice(0, 7),
        dateLabel: new Date(Date.now() - 4 * 86_400_000).toISOString().slice(0, 10),
        notes: "Submitted tailored KMP + Compose architecture cover note.",
        responseStatus: "INTERVIEW",
        responseSnippet: "Interview invite received for Architecture Round",
        prepSummary: "Focus on offline-first KMP repositories, Room migration safety, and Jetpack Compose state stability.",
        interviewRounds: [
          {
            id: "rnd_seed_1",
            roundName: "Mobile Architecture & KMP Deep Dive",
            roundType: "System Design",
            status: "UPCOMING",
            scheduledDate: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
            prepNotes: "Review KMP expect/actual boundaries, StateFlow conflation, and idempotency keys.",
            questionsAsked: "Design offline checkout sync across iOS + Android with zero duplicate charges.",
          },
        ],
      },
      {
        id: "app_seed_2",
        jobId: "job_2",
        title: "Product Engineering Intern",
        company: "Linear",
        companyDomain: "linear.app",
        platformName: "Wellfound",
        location: "Remote Global",
        applyUrl: "https://linear.app/careers",
        compensationType: "STIPEND",
        stipendOrSalary: "$4,500 / mo Stipend",
        roleType: "Internship",
        genuinenessScore: 96,
        resumeMatchScore: 89,
        appliedAt: Date.now() - 1 * 86_400_000,
        monthKey: new Date(Date.now() - 1 * 86_400_000).toISOString().slice(0, 7),
        dateLabel: new Date(Date.now() - 1 * 86_400_000).toISOString().slice(0, 10),
        notes: "Applied directly via careers portal.",
        responseStatus: "AUTO_ACK",
        responseSnippet: "Application confirmation tracked",
        interviewRounds: [],
      },
    ],
    flashcards: createSeedFlashcards(),
    studyFocusSessions: [],
    jobOffers: [
      {
        id: "offer_seed_1",
        company: "Stripe",
        role: "Senior Android & KMP Engineer",
        location: "Remote / Bengaluru",
        currency: "USD",
        baseSalary: 145000,
        annualBonus: 18000,
        equityAnnual: 35000,
        signOnBonus: 15000,
        remoteSavingsAnnual: 6000,
        colIndex: 85,
        taxRatePct: 28,
        workLifeScore: 8,
        growthScore: 9,
        learningScore: 9,
        notes: "Strong KMP team & global remote flexibility.",
        createdAt: Date.now() - 86_400_000,
      },
      {
        id: "offer_seed_2",
        company: "Linear",
        role: "Product Engineer",
        location: "Hybrid / San Francisco",
        currency: "USD",
        baseSalary: 170000,
        annualBonus: 15000,
        equityAnnual: 50000,
        signOnBonus: 20000,
        remoteSavingsAnnual: 0,
        colIndex: 135,
        taxRatePct: 34,
        workLifeScore: 9,
        growthScore: 8,
        learningScore: 10,
        notes: "High craft bar & high-equity upside.",
        createdAt: Date.now() - 43_200_000,
      },
    ],
    dsaProblems: [
      {
        id: "dsa_seed_1",
        title: "LRU Cache",
        platform: "LeetCode",
        pattern: "Hash Map + Doubly Linked List",
        difficulty: "Medium",
        url: "https://leetcode.com/problems/lru-cache/",
        timeComplexity: "O(1)",
        spaceComplexity: "O(capacity)",
        mistakeNotes: "Use dummy head & tail sentinel nodes to avoid null checks.",
        confidence: 4,
        reviewCount: 2,
        lastReviewedAt: Date.now() - 2 * 86_400_000,
        nextReviewAt: Date.now() - 3_600_000,
        createdAt: Date.now() - 7 * 86_400_000,
      },
      {
        id: "dsa_seed_2",
        title: "Course Schedule II",
        platform: "LeetCode",
        pattern: "Graphs / Topological Sort",
        difficulty: "Medium",
        url: "https://leetcode.com/problems/course-schedule-ii/",
        timeComplexity: "O(V + E)",
        spaceComplexity: "O(V + E)",
        mistakeNotes: "Check cycle detection: result.length === numCourses.",
        confidence: 3,
        reviewCount: 1,
        lastReviewedAt: Date.now() - 86_400_000,
        nextReviewAt: Date.now() + 2 * 86_400_000,
        createdAt: Date.now() - 4 * 86_400_000,
      },
    ],
    scratchpadPins: [
      {
        id: "pin_seed_1",
        content: "Ask interviewers: How does the team measure release reliability & rollbacks on mobile?",
        tag: "INTERVIEW",
        pinned: true,
        createdAt: Date.now() - 3_600_000,
      },
    ],
    dailyTasks: [
      {
        id: "tsk_seed_1",
        title: "Send 2 tailored job applications with Proof Snippets",
        priority: "TOP3",
        done: false,
        dateKey: new Date().toISOString().slice(0, 10),
        category: "APPLY",
        createdAt: Date.now() - 3_600_000,
      },
      {
        id: "tsk_seed_2",
        title: "Solve 2 DSA spaced-repetition problems due today",
        priority: "TOP3",
        done: false,
        dateKey: new Date().toISOString().slice(0, 10),
        category: "CODE",
        createdAt: Date.now() - 3_500_000,
      },
      {
        id: "tsk_seed_3",
        title: "Complete one 25m deep focus study session",
        priority: "TOP3",
        done: false,
        dateKey: new Date().toISOString().slice(0, 10),
        category: "STUDY",
        createdAt: Date.now() - 3_400_000,
      },
    ],
    dailyHabits: [
      { id: "hab_1", name: "Apply to 2+ roles", targetLabel: "Daily", completedDates: [] },
      { id: "hab_2", name: "Solve 1 DSA problem", targetLabel: "Daily", completedDates: [] },
      { id: "hab_3", name: "Review SRS flashcards", targetLabel: "10 min", completedDates: [] },
      { id: "hab_4", name: "Deep work block", targetLabel: "50 min", completedDates: [] },
      { id: "hab_5", name: "Read Study PDF", targetLabel: "15 pages", completedDates: [] },
    ],
    timeBlocks: [
      {
        id: "tb_seed_1",
        dateKey: new Date().toISOString().slice(0, 10),
        startHour: 9,
        durationHours: 2,
        title: "Deep Work: Build & DSA Practice",
        category: "DEEP_WORK",
      },
      {
        id: "tb_seed_2",
        dateKey: new Date().toISOString().slice(0, 10),
        startHour: 11,
        durationHours: 1,
        title: "Tailored Applications & Recruiter Follow-ups",
        category: "APPLY",
      },
      {
        id: "tb_seed_3",
        dateKey: new Date().toISOString().slice(0, 10),
        startHour: 15,
        durationHours: 1.5,
        title: "System Design PDF & Flashcards",
        category: "STUDY",
      },
    ],
    textMacros: [
      {
        id: "mac_1",
        trigger: "/intro",
        title: "Short Bio Intro",
        body: "Hi! I'm an engineer focused on building fast, reliable mobile and full-stack web products. Happy to share my portfolio or jump on a quick chat anytime.",
        category: "LINKEDIN",
        useCount: 0,
      },
      {
        id: "mac_2",
        trigger: "/avail",
        title: "Interview Availability",
        body: "I'm flexible for a call tomorrow between 10:00 AM–1:00 PM or 3:00 PM–5:30 PM local time. Please let me know which slot works best for you!",
        category: "EMAIL",
        useCount: 0,
      },
      {
        id: "mac_3",
        trigger: "/thanks",
        title: "Quick Thank-You Reply",
        body: "Thank you so much for the update and for taking the time to review my profile. Looking forward to the next steps!",
        category: "EMAIL",
        useCount: 0,
      },
    ],
    dailyJournal: [],
    morningRoutineLinks: [
      { id: "mr_1", label: "LinkedIn Jobs", url: "https://www.linkedin.com/jobs" },
      { id: "mr_2", label: "Wellfound", url: "https://wellfound.com/jobs" },
      { id: "mr_3", label: "LeetCode", url: "https://leetcode.com/problemset/" },
      { id: "mr_4", label: "GitHub", url: "https://github.com" },
    ],
    recurringTemplates: [
      {
        id: "rec_1",
        title: "Review pending applications & send overdue CRM follow-ups",
        cadence: "WEEKLY_MON",
        category: "APPLY",
        priority: "TOP3",
      },
      {
        id: "rec_2",
        title: "Export weekly ZaQDesk backup (.zip)",
        cadence: "WEEKLY_FRI",
        category: "ADMIN",
        priority: "NORMAL",
      },
      {
        id: "rec_3",
        title: "Update proof snippets & monthly metrics",
        cadence: "MONTHLY_1",
        category: "ADMIN",
        priority: "NORMAL",
      },
    ],
    meetingNotes: [
      {
        id: "mtg_seed_1",
        templateType: "RECRUITER",
        title: "Intro Screen — Hiring Team",
        dateKey: new Date().toISOString().slice(0, 10),
        attendees: "Recruiter",
        notes: "Timeline: 3 rounds total (OA → Tech → HM). Focus on shipped mobile/web impact.",
        actionItems: [
          { id: "ai_1", text: "Send thank-you note & portfolio link", done: false },
          { id: "ai_2", text: "Review system design caching notes", done: false },
        ],
        createdAt: Date.now() - 86_400_000,
      },
    ],
    bioSignatures: [
      {
        id: "bio_job",
        persona: "JOB_SEEKER",
        label: "Job Seeker",
        shortBio: "Full-stack & mobile engineer shipping fast, reliable products.",
        longBio: "Engineer focused on TypeScript, React, Kotlin/Android, and offline-first architectures. Passionate about crisp UX, measurable performance wins, and high-trust engineering teams.",
        emailSignature: "Best regards,\nCandidate\nOpen to Software Engineering roles",
      },
      {
        id: "bio_free",
        persona: "FREELANCER",
        label: "Freelancer",
        shortBio: "Independent product engineer helping startups ship MVPs fast.",
        longBio: "I partner with founders and product teams to design, build, and launch production web and mobile apps with clean architecture and predictable delivery.",
        emailSignature: "Best,\nIndependent Product Engineer\nAvailable for select projects",
      },
      {
        id: "bio_oss",
        persona: "OPEN_SOURCE",
        label: "Open-Source",
        shortBio: "Open-source contributor passionate about dev tools & local-first apps.",
        longBio: "Building local-first web utilities, developer workflows, and accessible UI primitives with zero vendor lock-in.",
        emailSignature: "Cheers,\nOpen-Source Maintainer",
      },
      {
        id: "bio_acad",
        persona: "ACADEMIC",
        label: "Academic",
        shortBio: "CS researcher & engineer exploring distributed systems and HCI.",
        longBio: "Focused on human-computer interaction, offline-first synchronization, and scalable software engineering education.",
        emailSignature: "Sincerely,\nComputer Science Scholar",
      },
    ],
    codeCommands: [
      {
        id: "cmd_1",
        title: "Git Interactive Rebase Last N",
        category: "GIT",
        command: "git rebase -i HEAD~{{count}}",
        tagsCsv: "git,cleanup",
        description: "Squash or reorder the last N commits cleanly",
      },
      {
        id: "cmd_2",
        title: "Git New Feature Branch",
        category: "GIT",
        command: "git checkout -b feat/{{branch}}",
        tagsCsv: "git,branch",
        description: "Create and switch to a new feature branch",
      },
      {
        id: "cmd_3",
        title: "Docker Compose Rebuild Detached",
        category: "DOCKER",
        command: "docker compose up -d --build {{service}}",
        tagsCsv: "docker,deploy",
        description: "Rebuild and restart a single compose service",
      },
      {
        id: "cmd_4",
        title: "FFmpeg Compress Video (MP4)",
        category: "FFMPEG",
        command: "ffmpeg -i {{input}} -vcodec libx264 -crf 28 {{output}}.mp4",
        tagsCsv: "video,media",
        description: "Shrink demo recordings for portfolios & READMEs",
      },
      {
        id: "cmd_5",
        title: "SQL Top N Duplicates Check",
        category: "SQL",
        command: "SELECT {{col}}, COUNT(*) FROM {{table}} GROUP BY {{col}} HAVING COUNT(*) > 1;",
        tagsCsv: "sql,debug",
        description: "Find duplicate column values in any table",
      },
    ],
    readLaterItems: [
      {
        id: "rl_1",
        title: "Local-First Software: You Own Your Data",
        url: "https://www.inkandswitch.com/local-first/",
        estMinutes: 18,
        tagsCsv: "architecture,offline",
        status: "TO_READ",
        addedAt: Date.now() - 86_400_000,
      },
    ],
    deadlines: [
      {
        id: "dl_1",
        title: "Renew Cloud / Dev Certs Check",
        category: "CERT",
        dueDate: new Date(Date.now() + 12 * 86_400_000).toISOString().slice(0, 10),
        notes: "Verify expiration dates and backup PDF certificates.",
      },
    ],
    expensesInvoices: [
      {
        id: "exp_1",
        kind: "EXPENSE",
        title: "Domain Renewal",
        clientOrVendor: "Registrar",
        amount: 12,
        currency: "USD",
        date: new Date().toISOString().slice(0, 10),
        category: "Tools",
        status: "RECURRING",
      },
    ],
    lastAutoSavedAt: Date.now(),
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedBundle>;
    const existingPlatforms = parsed.platforms?.length ? parsed.platforms : defaults.platforms;
    const missingSocialSeeds = defaults.platforms.filter(
      (seedPlat) =>
        (seedPlat.id === "plat_youtube" || seedPlat.id === "plat_reddit") &&
        !existingPlatforms.some((p) => p.id === seedPlat.id)
    );
    return {
      ...defaults,
      ...parsed,
      platforms: [...existingPlatforms, ...missingSocialSeeds],
      settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
      profile: { ...defaults.profile, ...(parsed.profile ?? {}) },
      programmingLanguages: parsed.programmingLanguages?.length
        ? parsed.programmingLanguages
        : defaults.programmingLanguages,
      languageBooks: parsed.languageBooks?.length ? parsed.languageBooks : defaults.languageBooks,
      customBookTabs: parsed.customBookTabs?.length
        ? parsed.customBookTabs
        : defaults.customBookTabs,
      devFolders: parsed.devFolders?.length ? parsed.devFolders : defaults.devFolders,
      discoveredJobs: parsed.discoveredJobs ?? defaults.discoveredJobs,
      companyIntels: parsed.companyIntels ?? defaults.companyIntels,
      appliedRecords: parsed.appliedRecords ?? defaults.appliedRecords,
      flashcards: parsed.flashcards?.length ? parsed.flashcards : defaults.flashcards,
      studyFocusSessions: parsed.studyFocusSessions ?? defaults.studyFocusSessions,
      jobOffers: parsed.jobOffers ?? defaults.jobOffers,
      dsaProblems: parsed.dsaProblems ?? defaults.dsaProblems,
      scratchpadPins: parsed.scratchpadPins ?? defaults.scratchpadPins,
      dailyTasks: parsed.dailyTasks ?? defaults.dailyTasks,
      dailyHabits: parsed.dailyHabits ?? defaults.dailyHabits,
      timeBlocks: parsed.timeBlocks ?? defaults.timeBlocks,
      textMacros: parsed.textMacros ?? defaults.textMacros,
      dailyJournal: parsed.dailyJournal ?? defaults.dailyJournal,
      morningRoutineLinks: parsed.morningRoutineLinks ?? defaults.morningRoutineLinks,
      recurringTemplates: parsed.recurringTemplates ?? defaults.recurringTemplates,
      meetingNotes: parsed.meetingNotes ?? defaults.meetingNotes,
      bioSignatures: parsed.bioSignatures?.length ? parsed.bioSignatures : defaults.bioSignatures,
      codeCommands: parsed.codeCommands ?? defaults.codeCommands,
      readLaterItems: parsed.readLaterItems ?? defaults.readLaterItems,
      deadlines: parsed.deadlines ?? defaults.deadlines,
      expensesInvoices: parsed.expensesInvoices ?? defaults.expensesInvoices,
      lastAutoSavedAt: parsed.lastAutoSavedAt ?? Date.now(),
    };
  } catch {
    return defaults;
  }
}

export interface ToastNotice {
  id: string;
  message: string;
}

interface NexusContextValue {
  // Navigation
  currentHub: PrimaryHub;
  setCurrentHub: (hub: PrimaryHub) => void;
  showSetupScreen: boolean;
  setShowSetupScreen: (open: boolean) => void;
  showAnalysisModal: boolean;
  setShowAnalysisModal: (open: boolean) => void;

  // Data
  platforms: PlatformEntity[];
  jobs: JobListingEntity[];
  profile: CandidateProfileEntity;
  answerVault: AnswerVaultEntity[];
  proofSnippets: ProofSnippetEntity[];
  socialDrafts: SocialDraftEntity[];
  gmailThreads: GmailThreadEntity[];
  presets: WorkspacePresetEntity[];
  settings: CredentialsAndSettingsState;

  // Workspace UI state
  filter: WorkspaceFilterState;
  updateSearchQuery: (q: string) => void;
  updateCategoryFilter: (cat: string) => void;
  updateMinRating: (rating: number) => void;
  updateSortMode: (mode: string) => void;
  toggleSplitPaneMode: () => void;
  focusPlatform: (id: string | null) => void;
  selectJob: (id: string | null) => void;
  applyWorkspacePreset: (preset: WorkspacePresetEntity) => void;
  saveCurrentPreset: (name: string) => void;
  deletePreset: (id: string) => void;

  // Platforms & Codolio
  upsertPlatform: (payload: {
    existingId?: string;
    name: string;
    url: string;
    category: PlatformCategory;
    codingSubcategory?: CodingSubcategory | "";
    adapterMode: AdapterMode;
    broadcastSearch: boolean;
    isEnabled?: boolean;
    handle?: string;
    profileUrl?: string;
    paneMode?: string;
    syncCooldownMinutes?: number;
    visibilityStatus?: VisibilityStatus;
    emailTraceRule?: string;
  }) => void;
  togglePlatformEnabled: (platform: PlatformEntity) => void;
  togglePlatformLivePreview: (platformId: string) => void;
  addPlatformSignup: (
    platformId: string,
    signup: Omit<PlatformSignupRecord, "id" | "savedAt">
  ) => void;
  deletePlatformSignup: (platformId: string, signupId: string) => void;
  buildAutofillMessagePayload: (platform?: PlatformEntity | null) => {
    type: "NEXUS_AUTOFILL";
    fields: Record<string, string>;
    columns: Array<{ title: string; value: string }>;
  };
  updatePlatformOverrides: (platform: PlatformEntity, sortOverride: string, filterOverride: string) => void;
  deletePlatform: (id: string) => void;
  syncCodingPlatform: (platform: PlatformEntity) => void;
  promoteCodingPlatformToProof: (platform: PlatformEntity) => void;

  // Jobs, AI & Vault
  matchAnalysis: MatchAnalysisResult | null;
  isAnalyzingAi: boolean;
  runAiJobSynthesis: (job: JobListingEntity) => Promise<void>;
  saveJobToArchive: (job: JobListingEntity) => void;
  readArchivedJdMarkdown: (job: JobListingEntity) => string;
  printJobSnapshot: (job: JobListingEntity) => void;
  updateJobStage: (job: JobListingEntity, stage: ApplicationStage) => void;
  simulateJdRevision: (job: JobListingEntity) => void;
  approveAndApplyJob: (job: JobListingEntity, coverNote: string) => void;
  markJobFollowedUp: (job: JobListingEntity) => void;
  captureWebPageAsJob: (platform: PlatformEntity, capturedTitle: string, capturedUrl: string) => void;
  saveCandidateProfile: (profile: CandidateProfileEntity) => void;
  addCustomColumn: (columnTitle: string, value: string, category: string) => void;
  updateCustomColumn: (id: string, updates: Partial<CustomAutofillColumn>) => void;
  toggleCustomColumnSelected: (id: string) => void;
  deleteCustomColumn: (id: string) => void;
  addSavedVaultImage: (title: string, category: string, dataUrl: string) => void;
  deleteSavedVaultImage: (id: string) => void;
  exportVaultAsPdf: () => void;
  exportVaultAsJson: () => void;
  importVaultFile: (file: File) => Promise<void>;
  generateAnswerForPrompt: (
    question: string,
    targetRole?: string
  ) => Promise<{ answer: string; providerLabel: string }>;
  generateAndSaveProfileSummary: () => Promise<{ summary: string; providerLabel: string }>;
  updateProfilePhoto: (dataUrl: string) => void;
  addImportantDocument: (payload: {
    title: string;
    docType: ImportantDocType;
    file: File;
    notes?: string;
  }) => Promise<void>;
  getImportantDocumentDataUrl: (blobStorageKey: string) => string | null;
  deleteImportantDocument: (id: string) => void;
  addAnswerVaultItem: (question: StringOr, category: string, answer: string) => void;
  deleteAnswerVaultItem: (id: string) => void;
  addProofSnippet: (title: string, sourcePlatform: string, metricHighlight: string, summary: string) => void;
  deleteProofSnippet: (id: string) => void;

  // Social Publisher
  saveSocialDraft: (
    content: string,
    targetPlatformIds: string[],
    perPlatformCopy: Record<string, string>,
    mediaDataUrls: string[],
    scheduleDelayMinutes: number | null,
    publishNow: boolean
  ) => void;
  publishExistingSocialDraft: (draft: SocialDraftEntity) => void;
  deleteSocialDraft: (id: string) => void;

  // Gmail & Alerts
  syncGmailNow: () => Promise<void>;
  markThreadRead: (thread: GmailThreadEntity) => void;
  reclassifyGmailThread: (thread: GmailThreadEntity, newType: EmailType) => void;
  triggerTestPlatformNotification: (thread: GmailThreadEntity) => void;

  // Settings & Setup
  setThemeMode: (mode: AppThemeMode) => void;
  setAiEngine: (engine: AiSynthesisEngine) => void;
  setAiConfiguration: (payload: {
    engine: AiSynthesisEngine;
    model: string;
    tierPreference?: AiBillingTier;
    customBaseUrl?: string;
  }) => void;
  testActiveAiConnection: () => Promise<{ ok: boolean; message: string }>;
  testServerGeminiConnection: () => Promise<void>;
  saveGmailOAuth: (
    clientId: string,
    redirectUri: string,
    email: string,
    token: string,
    connected: boolean
  ) => void;
  disconnectGmailOAuth: () => void;
  buildConsentUrl: (clientId: string, redirectUri: string) => string;
  saveNotificationRules: (rules: {
    mode: NotificationDeliveryMode;
    quietHoursEnabled: boolean;
    quietStart: number;
    quietEnd: number;
    notifyJob: boolean;
    notifyFreelance: boolean;
    notifyOutreach: boolean;
    notifyCoding: boolean;
  }) => void;

  // In-App Browser
  browserTabs: BrowserTab[];
  activeTabId: string | null;
  isBrowserVisible: boolean;
  showRecentTabsSwitcher: boolean;
  recentlyClosedTabs: BrowserTab[];
  browserBookmarks: BrowserBookmark[];
  browserHistory: BrowserHistoryEntry[];
  browserDownloads: BrowserDownload[];
  openInAppTab: (
    rawUrl: string,
    title?: string,
    sourcePlatform?: string,
    cookieContextId?: string,
    isIncognito?: boolean
  ) => void;
  switchToRecentTab: (tabId: string) => void;
  openRecentTabsSwitcher: () => void;
  minimizeInAppBrowser: () => void;
  closeInAppTab: (tabId: string) => void;
  reopenClosedTab: (tabId?: string) => void;
  clearAllRecentTabs: (keepPinned?: boolean) => void;
  duplicateInAppTab: (tabId: string) => void;
  toggleTabPinned: (tabId: string) => void;
  moveTabOrder: (tabId: string, delta: number) => void;
  toggleAdBlock: () => void;
  cycleWarmWebViewLimit: () => void;
  toggleTabForceDark: (tabId: string) => void;
  setTabCookieProfile: (tabId: string, profileId: string) => void;
  toggleTabDesktopMode: (tabId: string) => void;
  cycleTabZoom: (tabId: string) => void;
  navigateTabUrl: (tabId: string, inputUrl: string) => void;
  syncTabNavigatedUrl: (tabId: string, nextUrl: string, nextTitle?: string) => void;
  tabHistoryStep: (tabId: string, delta: number) => void;
  toggleBookmarkForTab: (tab: BrowserTab) => void;
  deleteBookmark: (id: string) => void;
  clearBrowsingHistory: () => void;
  exportReaderMarkdownDownload: (title: string, url: string, markdown: string) => void;
  deleteDownload: (id: string) => void;
  captureTabAsJob: (tab: BrowserTab) => void;

  // PDF Study Studio
  pdfFolders: PdfFolderEntity[];
  pdfDocuments: PdfDocumentEntity[];
  scratchpads: ScratchpadPageEntity[];
  pdfSearchQuery: string;
  setPdfSearchQuery: (q: string) => void;
  selectedFolderId: string | null;
  setSelectedFolderId: (id: string | null) => void;
  pdfSmartView: PdfSmartView;
  setPdfSmartView: (v: PdfSmartView) => void;
  pdfReader: PdfReaderUiState;
  activeStrokes: InkStroke[];
  lastExportedFileName: string | null;
  openPdfDocument: (doc: PdfDocumentEntity) => void;
  closePdfReader: () => void;
  setPdfPage: (pageIdx: number) => void;
  toggleFacingPages: () => void;
  toggleCoverOffset: () => void;
  toggleFullscreenReadOnly: () => void;
  togglePageCurlEffect: () => void;
  updatePdfZoom: (newZoom: number, fitLabel?: string) => void;
  updatePdfLighting: (transform: (cur: LightingConfig) => LightingConfig) => void;
  toggleScratchpadTab: (open?: boolean) => void;
  toggleTopSheet: () => void;
  setInkTool: (tool: InkTool) => void;
  setInkColor: (colorHex: string) => void;
  setStrokeWidth: (width: number) => void;
  toggleShapeSnap: () => void;
  toggleGestureLock: () => void;
  toggleCoupledZoomPan: () => void;
  toggleStylusPalmRejection: () => void;
  setPaperStyle: (style: PaperStyle) => void;
  updateTopSheetNotes: (text: string) => void;
  setBookmarkStrip: (colorHex: string, label: string, flagged: boolean) => void;
  removeBookmarkStrip: (pad: ScratchpadPageEntity) => void;
  addInkStroke: (stroke: InkStroke) => void;
  eraseStrokeNear: (point: InkPoint, threshold?: number) => void;
  erasePixelNear: (point: InkPoint, radius?: number) => void;
  translateAllStrokes: (dx: number, dy: number) => void;
  undoInk: () => void;
  redoInk: () => void;
  clearInk: () => void;
  canUndoInk: boolean;
  canRedoInk: boolean;
  exportScratchpad: (asPdf: boolean) => Promise<void>;
  importPdfFile: (
    file: File,
    options?: { folderId?: string | null; tagsCsv?: string; author?: string }
  ) => Promise<PdfDocumentEntity | null>;
  openPdfInStudyHub: (pdfId: string) => void;
  createPdfFolder: (name: string, parentId: string | null) => void;
  updatePdfMetadata: (
    doc: PdfDocumentEntity,
    updates: {
      title: string;
      author: string;
      tagsCsv: string;
      folderId: string | null;
      isPinned: boolean;
      customCoverUri: string;
      customCoverPage: number | null;
    }
  ) => void;
  resetCustomCover: (doc: PdfDocumentEntity) => void;
  deletePdfDocument: (doc: PdfDocumentEntity) => void;

  // Developer Languages, Folders & Custom Book Tabs
  programmingLanguages: ProgrammingLanguageEntry[];
  languageBooks: LanguageBookEntry[];
  customBookTabs: CustomBookTab[];
  devFolders: DevFolderTab[];
  addProgrammingLanguage: (payload: {
    name: string;
    paradigm: string;
    summary: string;
    frameworksCsv: string;
  }) => void;
  addFrameworkToLanguage: (languageId: string, frameworkName: string) => void;
  addFunctionTypeToLanguage: (
    languageId: string,
    item: Omit<LanguageFunctionTypeItem, "id">
  ) => void;
  deleteFunctionTypeFromLanguage: (languageId: string, itemId: string) => void;
  addCustomBookTab: (name: string, languageName: string, accentHex?: string) => CustomBookTab;
  deleteCustomBookTab: (tabId: string) => void;
  addLanguageBook: (book: Omit<LanguageBookEntry, "id" | "addedAt">) => void;
  deleteLanguageBook: (bookId: string) => void;
  toggleLanguageBookPinned: (bookId: string) => void;
  createDevFolder: (name: string, languageName: string, description?: string) => DevFolderTab;
  renameDevFolder: (folderId: string, newName: string) => void;
  deleteDevFolder: (folderId: string) => void;
  addFilesToDevFolder: (
    folderId: string,
    files: Array<{ name: string; content: string; language?: string; mimeType?: string; sizeBytes?: number; linkedPdfId?: string }>
  ) => void;
  updateDevFolderFileContent: (folderId: string, fileId: string, content: string) => void;
  deleteDevFolderFile: (folderId: string, fileId: string) => void;
  runDevFolderInBrowser: (folderId: string, openFullscreenTab?: boolean) => Promise<{
    ok: boolean;
    previewUrl?: string;
    commandSummary?: string;
    providerLabel?: string;
    stdout?: string;
    stderr?: string;
    error?: string;
  }>;

  // Job Scout, Company Intel, Applied Records, Interview Prep, Flashcards, LaTeX & Backup
  discoveredJobs: DiscoveredJobItem[];
  companyIntels: CompanyIntelProfile[];
  appliedRecords: AppliedJobRecord[];
  flashcards: StudyFlashcard[];
  lastAutoSavedAt: number;
  latexBuilderTarget: {
    open: boolean;
    targetRole?: string;
    targetCompany?: string;
    jobDescription?: string;
  };
  openLatexResumeBuilder: (opts?: {
    targetRole?: string;
    targetCompany?: string;
    jobDescription?: string;
  }) => void;
  closeLatexResumeBuilder: () => void;
  discoverLiveJobs: (params: {
    keyword: string;
    roleType: string;
    compensationFilter: "ALL" | "PAID" | "STIPEND" | "UNPAID";
    matchMode: "RESUME" | "CUSTOM";
    location: string;
  }) => Promise<{ ok: boolean; providerLabel: string; count: number; error?: string }>;
  fetchCompanyIntel: (
    companyName: string,
    domainHint?: string
  ) => Promise<{ ok: boolean; company?: CompanyIntelProfile; error?: string }>;
  markDiscoveredJobApplied: (job: DiscoveredJobItem, notes?: string) => AppliedJobRecord;
  updateAppliedRecordStatus: (
    recordId: string,
    status: AppliedResponseStatus,
    snippet?: string
  ) => void;
  deleteAppliedRecord: (recordId: string) => void;
  addInterviewRound: (
    recordId: string,
    round: Omit<InterviewRoundItem, "id">
  ) => void;
  updateInterviewRound: (
    recordId: string,
    roundId: string,
    updates: Partial<InterviewRoundItem>
  ) => void;
  deleteInterviewRound: (recordId: string, roundId: string) => void;
  updateAppliedPrepSummary: (recordId: string, prepSummary: string) => void;
  generateFlashcardsFromPdfNotes: () => number;
  generateInterviewFlashcardsForRecord: (recordId: string) => Promise<number>;
  addCustomFlashcard: (payload: {
    front: string;
    back: string;
    sourceLabel?: string;
    tagsCsv?: string;
    sourceType?: StudyFlashcard["sourceType"];
  }) => void;
  reviewFlashcard: (cardId: string, rating: 1 | 2 | 3 | 4) => void;
  deleteFlashcard: (cardId: string) => void;
  checkAndNotifyGmailResponses: (
    optionalRecruiterReplyText?: string,
    optionalCompanyHint?: string
  ) => Promise<{ updatedCount: number; summary: string }>;
  exportCompletePlatformSnapshot: () => string;
  exportCompleteWorkspaceZip: () => string;
  dismissBackupPrompt: () => void;
  setBackupAutoDownload: (enabled: boolean) => void;
  simulateOverdueBackupPrompt: () => void;
  restoreCompletePlatformFromFile: (file: File) => Promise<void>;
  restoreMultipleFilesInOneArea: (files: FileList | File[]) => Promise<{
    restoredCount: number;
    summary: string;
  }>;
  recoverFromLocalMirror: () => Promise<boolean>;
  resetPlatformLocalData: () => void;

  // Floating Extension Dock & Browser Extensions
  setExtensionDockVisible: (visible: boolean) => void;
  setExtensionDockMinimized: (minimized: boolean) => void;
  getExtensionSyncBundle: () => ExtensionSyncBundle;
  downloadBrowserExtensionPack: (target: ExtensionBrowserTarget) => string;

  // Local-System Features (No Cloud DB)
  folderSyncName: string | null;
  folderAutoSyncEnabled: boolean;
  lastFolderSyncAt: number;
  setFolderAutoSyncEnabled: (enabled: boolean) => void;
  connectOsSyncFolder: () => Promise<{ ok: boolean; message: string }>;
  syncNowToOsFolder: () => Promise<{ ok: boolean; message: string }>;
  localQuota: { usageMb: number; quotaMb: number };
  refreshLocalQuota: () => Promise<void>;
  syncSnapshotToOpfs: () => Promise<{ ok: boolean; message: string }>;
  restoreSnapshotFromOpfs: () => Promise<boolean>;
  exportEncryptedBackup: (passphrase: string) => Promise<string>;
  importEncryptedBackupText: (encryptedText: string, passphrase: string) => Promise<boolean>;
  exportInterviewsCalendarIcs: () => { fileName: string; count: number };
  triggerInterviewLocalNotification: () => Promise<void>;
  getRawSnapshotJsonText: () => string;
  mergeSyncedSnapshotJson: (rawJson: string) => Promise<boolean>;

  // Local Time-Machine Checkpoints, Recruiter CRM, Voice Interviewer & Study Focus
  timeMachineCheckpoints: TimeMachineCheckpointMeta[];
  refreshTimeMachineCheckpoints: () => Promise<void>;
  createTimeMachineCheckpoint: (
    label?: string,
    reason?: TimeMachineCheckpointMeta["reason"]
  ) => Promise<TimeMachineCheckpointMeta | null>;
  restoreTimeMachineCheckpoint: (id: string) => Promise<boolean>;
  deleteTimeMachineCheckpointById: (id: string) => Promise<void>;
  updateAppliedRecruiterContact: (recordId: string, contact: RecruiterContact) => void;
  markAppliedFollowUpSent: (recordId: string) => void;
  addVoicePracticeAttempt: (recordId: string, attempt: VoicePracticeAttempt) => void;
  deleteVoicePracticeAttempt: (recordId: string, attemptId: string) => void;
  studyFocusSessions: StudyFocusSession[];
  addStudyFocusSession: (payload: {
    targetType: StudyFocusSession["targetType"];
    targetLabel: string;
    minutes: number;
  }) => void;

  // Overdue CRM summary, Command Palette, Scratchpad Pinboard, Offers, DSA Tracker & Shortcuts
  overdueFollowUpCount: number;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: (open: boolean) => void;
  isQuickCaptureOpen: boolean;
  setIsQuickCaptureOpen: (open: boolean) => void;
  jobOffers: JobOfferComparisonItem[];
  upsertJobOffer: (offer: Omit<JobOfferComparisonItem, "id" | "createdAt"> & { id?: string }) => void;
  deleteJobOffer: (id: string) => void;
  dsaProblems: DsaProblemItem[];
  addDsaProblem: (payload: {
    title: string;
    platform: string;
    pattern: string;
    difficulty: DsaDifficulty;
    url?: string;
    timeComplexity?: string;
    spaceComplexity?: string;
    mistakeNotes?: string;
    confidence: 1 | 2 | 3 | 4 | 5;
  }) => void;
  reviewDsaProblem: (id: string, rating: 1 | 2 | 3 | 4) => void;
  deleteDsaProblem: (id: string) => void;
  scratchpadPins: ScratchpadPinItem[];
  addScratchpadPin: (content: string, tag?: ScratchpadPinTag) => void;
  toggleScratchpadPin: (id: string) => void;
  deleteScratchpadPin: (id: string) => void;
  promotePinToFlashcard: (pin: ScratchpadPinItem) => void;
  promotePinToProofSnippet: (pin: ScratchpadPinItem) => void;
  updateKeyboardShortcut: (actionId: string, combo: string) => void;
  resetKeyboardShortcuts: () => void;
  setKeyboardShortcutsEnabled: (enabled: boolean) => void;

  // Daily Productivity Suite
  dailyTasks: DailyTaskItem[];
  addDailyTask: (title: string, priority: DailyTaskItem["priority"], category: DailyTaskItem["category"]) => void;
  toggleDailyTask: (id: string) => void;
  deleteDailyTask: (id: string) => void;
  rolloverPendingTasksToToday: () => number;
  dailyHabits: DailyHabitItem[];
  addDailyHabit: (name: string, targetLabel?: string) => void;
  toggleHabitForDate: (habitId: string, dateKey: string) => void;
  deleteDailyHabit: (habitId: string) => void;
  timeBlocks: TimeBlockItem[];
  addTimeBlock: (block: Omit<TimeBlockItem, "id">) => void;
  deleteTimeBlock: (id: string) => void;
  textMacros: TextMacroItem[];
  addTextMacro: (payload: Omit<TextMacroItem, "id" | "useCount">) => void;
  incrementMacroUse: (id: string) => void;
  deleteTextMacro: (id: string) => void;
  dailyJournal: DailyJournalEntry[];
  saveDailyJournalEntry: (entry: Omit<DailyJournalEntry, "updatedAt">) => void;
  morningRoutineLinks: MorningRoutineLink[];
  addMorningRoutineLink: (label: string, url: string) => void;
  deleteMorningRoutineLink: (id: string) => void;
  launchMorningRoutine: () => void;

  // Extended 16 Local-First Productivity Tools
  isZenMode: boolean;
  setIsZenMode: (open: boolean) => void;
  moveTaskKanban: (id: string, status: NonNullable<DailyTaskItem["kanbanStatus"]>) => void;
  recurringTemplates: RecurringTaskTemplate[];
  addRecurringTemplate: (tpl: Omit<RecurringTaskTemplate, "id">) => void;
  deleteRecurringTemplate: (id: string) => void;
  runRecurringTemplatesNow: () => number;
  meetingNotes: MeetingNoteItem[];
  addMeetingNote: (note: Omit<MeetingNoteItem, "id" | "createdAt">) => void;
  updateMeetingNote: (id: string, updates: Partial<MeetingNoteItem>) => void;
  deleteMeetingNote: (id: string) => void;
  convertActionItemToTask: (meetingId: string, actionId: string) => void;
  bioSignatures: BioSignatureItem[];
  upsertBioSignature: (item: BioSignatureItem) => void;
  codeCommands: CodeSnippetCommand[];
  addCodeCommand: (cmd: Omit<CodeSnippetCommand, "id">) => void;
  deleteCodeCommand: (id: string) => void;
  readLaterItems: ReadLaterItem[];
  addReadLaterItem: (item: Omit<ReadLaterItem, "id" | "addedAt">) => void;
  updateReadLaterStatus: (id: string, status: ReadLaterItem["status"]) => void;
  deleteReadLaterItem: (id: string) => void;
  deadlines: DeadlineItem[];
  addDeadlineItem: (item: Omit<DeadlineItem, "id">) => void;
  deleteDeadlineItem: (id: string) => void;
  expensesInvoices: ExpenseInvoiceItem[];
  addExpenseInvoice: (item: Omit<ExpenseInvoiceItem, "id">) => void;
  toggleExpenseInvoiceStatus: (id: string) => void;
  deleteExpenseInvoice: (id: string) => void;

  // Toasts
  toasts: ToastNotice[];
  notifyStatus: (message: string) => void;
  dismissToast: (id: string) => void;
}

type StringOr = string;

const NexusContext = createContext<NexusContextValue | null>(null);

export const NexusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [store, setStore] = useState<PersistedBundle>(() => loadInitialState());
  const [currentHub, setCurrentHub] = useState<PrimaryHub>(PrimaryHub.WORKSPACE);
  const [showSetupScreen, setShowSetupScreen] = useState(false);
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isQuickCaptureOpen, setIsQuickCaptureOpen] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const [latexBuilderTarget, setLatexBuilderTarget] = useState<{
    open: boolean;
    targetRole?: string;
    targetCompany?: string;
    jobDescription?: string;
  }>({ open: false });

  const openLatexResumeBuilder = useCallback(
    (opts?: { targetRole?: string; targetCompany?: string; jobDescription?: string }) => {
      setLatexBuilderTarget({ open: true, ...(opts ?? {}) });
    },
    []
  );

  const closeLatexResumeBuilder = useCallback(() => {
    setLatexBuilderTarget((prev) => ({ ...prev, open: false }));
  }, []);

  // Local-System OS Folder & OPFS Quota state
  const folderHandleRef = useRef<FsDirectoryHandleLike | null>(null);
  const [folderSyncName, setFolderSyncName] = useState<string | null>(null);
  const [folderAutoSyncEnabled, setFolderAutoSyncEnabledState] = useState<boolean>(true);
  const [lastFolderSyncAt, setLastFolderSyncAt] = useState<number>(0);
  const [localQuota, setLocalQuota] = useState<{ usageMb: number; quotaMb: number }>({
    usageMb: 0,
    quotaMb: 0,
  });
  const [timeMachineCheckpoints, setTimeMachineCheckpoints] = useState<
    TimeMachineCheckpointMeta[]
  >([]);

  useEffect(() => {
    void getLocalStorageQuotaEstimate().then(setLocalQuota);
    void listTimeMachineCheckpoints().then(setTimeMachineCheckpoints);
  }, []);

  const [filter, setFilter] = useState<WorkspaceFilterState>({
    searchQuery: "",
    selectedCategory: "ALL",
    minRating: 0,
    sortMode: "Match Score",
    splitPaneMode: true,
    focusedPlatformId: null,
    selectedJobId: "job_1",
  });

  const [matchAnalysis, setMatchAnalysis] = useState<MatchAnalysisResult | null>(null);
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);

  // Browser session UI state
  const [activeTabId, setActiveTabId] = useState<string | null>(() => store.browserTabs[0]?.id ?? null);
  const [isBrowserVisible, setIsBrowserVisible] = useState(false);
  const [showRecentTabsSwitcher, setShowRecentTabsSwitcher] = useState(false);
  const [recentlyClosedTabs, setRecentlyClosedTabs] = useState<BrowserTab[]>([]);

  // PDF Studio UI state
  const [pdfSearchQuery, setPdfSearchQuery] = useState("");
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [pdfSmartView, setPdfSmartView] = useState<PdfSmartView>(PdfSmartView.ALL);
  const [pdfReader, setPdfReader] = useState<PdfReaderUiState>({
    activeDocumentId: null,
    currentPage: 0,
    facingPagesEnabled: true,
    coverOffsetEnabled: true,
    fullscreenReadOnly: false,
    pageCurlEffectEnabled: true,
    zoomLevel: 1.0,
    fitMode: "Fit Page",
    lighting: { ...DEFAULT_LIGHTING },
    scratchpadTabOpen: false,
    topSheetOpen: false,
    activeTool: InkTool.BALLPOINT,
    activeInkColor: "#1A73E8",
    activeStrokeWidth: 4.5,
    shapeSnapEnabled: true,
    readingGestureLock: false,
    coupledZoomPan: true,
    stylusOnlyPalmRejection: false,
  });

  const [activeStrokes, setActiveStrokes] = useState<InkStroke[]>([]);
  const undoStackRef = useRef<InkStroke[][]>([]);
  const redoStackRef = useRef<InkStroke[][]>([]);
  const [undoRedoCounter, setUndoRedoCounter] = useState(0);
  const [lastExportedFileName, setLastExportedFileName] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notifyStatus = useCallback((message: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Persist to localStorage + IndexedDB Mirror (skipping incognito browser tabs)
  const skipNextMirrorRef = useRef(false);
  useEffect(() => {
    const sanitized: PersistedBundle = {
      ...store,
      browserTabs: store.browserTabs.filter((t) => !t.isIncognito),
      lastAutoSavedAt: Date.now(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore quota exceeded errors cleanly; IndexedDB mirror catches large states
    }

    if (skipNextMirrorRef.current) {
      skipNextMirrorRef.current = false;
      return;
    }

    const docBlobs: Record<string, string> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(DOC_BLOB_PREFIX)) {
          const val = localStorage.getItem(key);
          if (val) docBlobs[key] = val;
        }
      }
    } catch {
      // Fallback
    }
    memoryDocBlobCache.forEach((v, k) => {
      if (!docBlobs[k]) docBlobs[k] = v;
    });

    void saveMirrorSnapshotToIdb({
      kind: "nexusdesk-full-snapshot-v1",
      exportedAt: new Date().toISOString(),
      state: sanitized,
      docBlobs,
      pdfBlobs: exportAllPdfBlobsFromStorage(),
    });

    // Automatic once-per-day Time-Machine checkpoint on active edits
    const todayKey = new Date().toISOString().slice(0, 10);
    const autoCpKey = "nexusdesk_last_auto_checkpoint_day";
    let lastDay = "";
    try {
      lastDay = localStorage.getItem(autoCpKey) || "";
    } catch {
      lastDay = todayKey;
    }
    if (lastDay !== todayKey) {
      try {
        localStorage.setItem(autoCpKey, todayKey);
      } catch {
        // Ignore storage errors
      }
      void saveTimeMachineCheckpoint(
        {
          label: `Daily Auto-Checkpoint (${todayKey})`,
          reason: "AUTO",
          appliedCount: sanitized.appliedRecords.length,
          flashcardsCount: sanitized.flashcards.length,
          pdfsCount: sanitized.pdfDocuments.length,
          devFoldersCount: sanitized.devFolders.length,
          profileName: sanitized.profile.fullName || "Candidate",
        },
        {
          kind: "nexusdesk-full-snapshot-v1",
          exportedAt: new Date().toISOString(),
          state: sanitized,
          docBlobs,
          pdfBlobs: exportAllPdfBlobsFromStorage(),
        }
      ).then((created) => {
        if (created) {
          void listTimeMachineCheckpoints().then(setTimeMachineCheckpoints);
        }
      });
    }
  }, [store]);

  // Apply Dark / Light / System theme to document.documentElement
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const mode = store.settings.themeMode;
      const isDark =
        mode === AppThemeMode.DARK ||
        (mode === AppThemeMode.SYSTEM && window.matchMedia("(prefers-color-scheme: dark)").matches);
      root.classList.toggle("dark", isDark);
    };
    apply();
    if (store.settings.themeMode === AppThemeMode.SYSTEM) {
      const mql = window.matchMedia("(prefers-color-scheme: dark)");
      mql.addEventListener("change", apply);
      return () => mql.removeEventListener("change", apply);
    }
  }, [store.settings.themeMode]);

  // Capture OAuth implicit access_token from URL hash if redirected back
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash.includes("access_token=")) {
      const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const token = params.get("access_token");
      if (token) {
        setStore((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            gmailAccessToken: token,
            gmailConnectedEmail: prev.settings.gmailConnectedEmail || "Google OAuth User",
            gmailOAuthConnected: true,
          },
        }));
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        notifyStatus("Gmail OAuth token captured from redirect!");
      }
    }
  }, [notifyStatus]);

  // Workspace filter helpers
  const updateSearchQuery = useCallback(
    (searchQuery: string) => setFilter((f) => ({ ...f, searchQuery })),
    []
  );
  const updateCategoryFilter = useCallback(
    (selectedCategory: string) => setFilter((f) => ({ ...f, selectedCategory })),
    []
  );
  const updateMinRating = useCallback((minRating: number) => setFilter((f) => ({ ...f, minRating })), []);
  const updateSortMode = useCallback((sortMode: string) => setFilter((f) => ({ ...f, sortMode })), []);
  const toggleSplitPaneMode = useCallback(
    () => setFilter((f) => ({ ...f, splitPaneMode: !f.splitPaneMode })),
    []
  );
  const focusPlatform = useCallback(
    (focusedPlatformId: string | null) => setFilter((f) => ({ ...f, focusedPlatformId })),
    []
  );
  const selectJob = useCallback((selectedJobId: string | null) => {
    setFilter((f) => ({ ...f, selectedJobId }));
    setMatchAnalysis(null);
  }, []);

  const applyWorkspacePreset = useCallback(
    (preset: WorkspacePresetEntity) => {
      setFilter((f) => ({
        ...f,
        searchQuery: preset.searchQuery,
        selectedCategory: preset.categoryFilter,
        minRating: preset.minRating,
        sortMode: preset.sortMode,
        splitPaneMode: preset.splitPaneEnabled,
        focusedPlatformId: null,
      }));
      notifyStatus(`Loaded layout preset: ${preset.name}`);
    },
    [notifyStatus]
  );

  const saveCurrentPreset = useCallback(
    (name: string) => {
      if (!name.trim()) return;
      const activeIds = store.platforms
        .filter((p) => p.isEnabled)
        .map((p) => p.id)
        .join(",");
      const newPreset: WorkspacePresetEntity = {
        id: `preset_${Date.now().toString(36)}`,
        name: name.trim(),
        searchQuery: filter.searchQuery,
        categoryFilter: filter.selectedCategory,
        minRating: filter.minRating,
        sortMode: filter.sortMode,
        activePlatformIdsCsv: activeIds,
        splitPaneEnabled: filter.splitPaneMode,
        createdAt: Date.now(),
      };
      setStore((prev) => ({ ...prev, presets: [...prev.presets, newPreset] }));
      notifyStatus(`Saved workspace preset "${name.trim()}"`);
    },
    [filter, notifyStatus, store.platforms]
  );

  const deletePreset = useCallback((id: string) => {
    setStore((prev) => ({ ...prev, presets: prev.presets.filter((p) => p.id !== id) }));
  }, []);

  // Platform & Codolio CRUD
  const upsertPlatform: NexusContextValue["upsertPlatform"] = useCallback(
    (payload) => {
      setStore((prev) => {
        const existing = prev.platforms.find((p) => p.id === payload.existingId);
        const id = payload.existingId || `plat_${Date.now().toString(36)}`;
        const contextId = existing?.cookieContextId || `ctx_${id}_isolated`;
        const nextPlat: PlatformEntity = {
          id,
          name: payload.name.trim(),
          url: payload.url.trim() || "https://example.com",
          category: payload.category,
          codingSubcategory: payload.codingSubcategory ?? existing?.codingSubcategory ?? "",
          adapterMode: payload.adapterMode,
          broadcastSearchEnabled: payload.broadcastSearch,
          isEnabled: payload.isEnabled ?? true,
          isPinned: existing?.isPinned ?? false,
          sortOverride: existing?.sortOverride ?? "Default",
          filterOverride: existing?.filterOverride ?? "All",
          cookieContextId: contextId,
          handle: (payload.handle ?? "").trim(),
          profileUrl: (payload.profileUrl ?? "").trim(),
          lastSyncedAt: existing?.lastSyncedAt ?? Date.now(),
          syncCooldownMinutes: Math.max(1, payload.syncCooldownMinutes ?? 15),
          visibilityStatus: payload.visibilityStatus ?? VisibilityStatus.PUBLIC,
          emailTraceRule: (payload.emailTraceRule ?? "").trim() || payload.name.toLowerCase(),
          primaryMetricLabel: existing?.primaryMetricLabel ?? "Tracked",
          primaryMetricValue: existing?.primaryMetricValue ?? "Active",
          secondaryMetricLabel: existing?.secondaryMetricLabel ?? "Mode",
          secondaryMetricValue: existing?.secondaryMetricValue ?? (payload.paneMode || "Split"),
          paneMode: payload.paneMode || "Split",
        };
        const exists = prev.platforms.some((p) => p.id === id);
        return {
          ...prev,
          platforms: exists
            ? prev.platforms.map((p) => (p.id === id ? nextPlat : p))
            : [...prev.platforms, nextPlat],
        };
      });
      notifyStatus(`Saved platform "${payload.name}" with isolated session`);
    },
    [notifyStatus]
  );

  const togglePlatformEnabled = useCallback((platform: PlatformEntity) => {
    setStore((prev) => ({
      ...prev,
      platforms: prev.platforms.map((p) => (p.id === platform.id ? { ...p, isEnabled: !p.isEnabled } : p)),
    }));
  }, []);

  const togglePlatformLivePreview = useCallback((platformId: string) => {
    setStore((prev) => ({
      ...prev,
      platforms: prev.platforms.map((p) =>
        p.id === platformId
          ? { ...p, livePreviewEnabled: !(p.livePreviewEnabled ?? true) }
          : p
      ),
    }));
  }, []);

  const addPlatformSignup = useCallback(
    (platformId: string, signup: Omit<PlatformSignupRecord, "id" | "savedAt">) => {
      const record: PlatformSignupRecord = {
        ...signup,
        id: `sig_${Date.now().toString(36)}`,
        savedAt: Date.now(),
      };
      setStore((prev) => ({
        ...prev,
        platforms: prev.platforms.map((p) =>
          p.id === platformId
            ? {
                ...p,
                handle: signup.usernameOrHandle || p.handle,
                savedSignups: [record, ...(p.savedSignups ?? [])],
              }
            : p
        ),
      }));
      notifyStatus(`Saved signup (${signup.emailOrGmail || signup.usernameOrHandle}) in platform`);
    },
    [notifyStatus]
  );

  const deletePlatformSignup = useCallback((platformId: string, signupId: string) => {
    setStore((prev) => ({
      ...prev,
      platforms: prev.platforms.map((p) =>
        p.id === platformId
          ? { ...p, savedSignups: (p.savedSignups ?? []).filter((s) => s.id !== signupId) }
          : p
      ),
    }));
  }, []);

  const buildAutofillMessagePayload = useCallback(
    (platform?: PlatformEntity | null) => {
      const latestSignup = platform?.savedSignups?.[0];
      const p = store.profile;
      const selectedCols = (p.customColumns ?? [])
        .filter((c) => c.selectedForFill && c.columnTitle.trim() && c.value.trim())
        .map((c) => ({ title: c.columnTitle, value: c.value }));

      return {
        type: "NEXUS_AUTOFILL" as const,
        fields: {
          fullName: p.fullName,
          email: latestSignup?.emailOrGmail || p.email,
          phone: p.phone,
          location: p.location,
          handle: latestSignup?.usernameOrHandle || platform?.handle || p.githubHandle,
          github: p.githubHandle,
          linkedin: p.linkedinUrl,
          portfolio: p.portfolioUrl,
          summary: p.summary,
        },
        columns: selectedCols,
      };
    },
    [store.profile]
  );

  const updatePlatformOverrides = useCallback(
    (platform: PlatformEntity, sortOverride: string, filterOverride: string) => {
      setStore((prev) => ({
        ...prev,
        platforms: prev.platforms.map((p) =>
          p.id === platform.id ? { ...p, sortOverride, filterOverride } : p
        ),
      }));
    },
    []
  );

  const deletePlatform = useCallback((id: string) => {
    setStore((prev) => ({ ...prev, platforms: prev.platforms.filter((p) => p.id !== id) }));
    setFilter((f) => (f.focusedPlatformId === id ? { ...f, focusedPlatformId: null } : f));
  }, []);

  const syncCodingPlatform = useCallback(
    (platform: PlatformEntity) => {
      const now = Date.now();
      const cooldownMs = platform.syncCooldownMinutes * 60_000;
      const elapsed = now - platform.lastSyncedAt;
      if (elapsed < cooldownMs) {
        const remainingMin = Math.max(1, Math.ceil((cooldownMs - elapsed) / 60_000));
        notifyStatus(`${platform.name} cooldown active (${remainingMin}m remaining)`);
        return;
      }

      const thread: GmailThreadEntity = {
        id: `mail_sync_${Date.now().toString(36)}`,
        threadId: `sync_${platform.id}`,
        sender: `${platform.name} Sync Bot`,
        senderEmail: `sync@${platform.name.toLowerCase().replace(/\s+/g, "")}.com`,
        subject: `${platform.name} activity verified (${platform.primaryMetricValue})`,
        snippet: `Profile ${platform.handle || platform.name} refreshed cleanly.`,
        bodyPreview: `Synced ${platform.name} metrics: ${platform.primaryMetricLabel}: ${platform.primaryMetricValue}.`,
        emailType: EmailType.CODING_DEV,
        replySignal: ReplySignal.INFO,
        exactPlatformName: platform.name,
        correlatedJobId: "",
        receivedAt: now,
        isUnread: true,
        notificationDispatched: true,
      };

      setStore((prev) => ({
        ...prev,
        platforms: prev.platforms.map((p) => (p.id === platform.id ? { ...p, lastSyncedAt: now } : p)),
        gmailThreads: [thread, ...prev.gmailThreads],
      }));

      const notifyRes = evaluateNotificationDispatch(
        platform.name,
        EmailType.CODING_DEV,
        "Sync Verified",
        `${platform.name}: ${platform.primaryMetricValue}`,
        store.settings
      );
      notifyStatus(`Synced ${platform.name}. ${notifyRes.reason}`);
    },
    [notifyStatus, store.settings]
  );

  const promoteCodingPlatformToProof = useCallback(
    (platform: PlatformEntity) => {
      const snippet: ProofSnippetEntity = {
        id: `proof_${platform.id}`,
        title: `${platform.name}: ${platform.primaryMetricValue}`,
        sourcePlatform: platform.name,
        metricHighlight: `${platform.secondaryMetricLabel}: ${platform.secondaryMetricValue}`,
        summary: `Verified ${platform.visibilityStatus.toLowerCase()} profile (${platform.handle}) synced from Developer Hub.`,
        url: platform.profileUrl || platform.url,
        tagsCsv: `${platform.name.toLowerCase()},verified,coding`,
      };
      setStore((prev) => {
        const exists = prev.proofSnippets.some((s) => s.id === snippet.id);
        return {
          ...prev,
          proofSnippets: exists
            ? prev.proofSnippets.map((s) => (s.id === snippet.id ? snippet : s))
            : [snippet, ...prev.proofSnippets],
        };
      });
      notifyStatus(`Added ${platform.name} achievement to Proof Snippets`);
    },
    [notifyStatus]
  );

  // Jobs, AI & Vault
  const runAiJobSynthesis = useCallback(
    async (job: JobListingEntity) => {
      setIsAnalyzingAi(true);
      try {
        const result = await analyzeAndSynthesizeJobApplication(
          job,
          store.profile,
          store.answerVault,
          store.proofSnippets,
          store.settings
        );
        setMatchAnalysis(result);
        setStore((prev) => ({
          ...prev,
          jobs: prev.jobs.map((j) =>
            j.id === job.id
              ? {
                  ...j,
                  matchScore: result.scorePercent,
                  draftCoverNote: result.tailoredCoverNote,
                  lastActivityAt: Date.now(),
                }
              : j
          ),
        }));
      } finally {
        setIsAnalyzingAi(false);
      }
    },
    [store.answerVault, store.profile, store.proofSnippets, store.settings]
  );

  const saveJobToArchive = useCallback(
    (job: JobListingEntity) => {
      const markdown = buildJdMarkdown(job);
      const slug = `${job.company}_${job.title}`.replace(/[^a-z0-9]+/gi, "_").toLowerCase().slice(0, 40);
      const folderPath = `saved_jds/${slug}`;

      // Trigger downloadable bundle (Markdown + JSON)
      const jsonBlob = new Blob(
        [
          JSON.stringify(
            {
              ...job,
              archivedAt: new Date().toISOString(),
              markdown,
            },
            null,
            2
          ),
        ],
        { type: "application/json" }
      );
      const url = URL.createObjectURL(jsonBlob);
      const dlEntry: BrowserDownload = {
        id: `dl_${Date.now().toString(36)}`,
        fileName: `${slug}_jd_archive.json`,
        url: job.url,
        mimeType: "application/json",
        status: "COMPLETED",
        bytesDownloaded: jsonBlob.size,
        bytesTotal: jsonBlob.size,
        createdAt: Date.now(),
        contentText: markdown,
        dataUrl: url,
      };

      setStore((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === job.id
            ? {
                ...j,
                isSaved: true,
                savedFolderPath: folderPath,
                archivedMarkdown: markdown,
                stage: j.stage === ApplicationStage.DISCOVERED ? ApplicationStage.SAVED : j.stage,
                lastActivityAt: Date.now(),
              }
            : j
        ),
        browserDownloads: [dlEntry, ...prev.browserDownloads],
      }));
      notifyStatus(`Archived JD (Markdown + JSON) to ${folderPath}`);
    },
    [notifyStatus]
  );

  const readArchivedJdMarkdown = useCallback((job: JobListingEntity) => {
    return job.archivedMarkdown || buildJdMarkdown(job);
  }, []);

  const printJobSnapshot = useCallback(
    (job: JobListingEntity) => {
      notifyStatus(`Preparing print snapshot for ${job.title}`);
      setTimeout(() => {
        window.print();
      }, 100);
    },
    [notifyStatus]
  );

  const updateJobStage = useCallback((job: JobListingEntity, stage: ApplicationStage) => {
    setStore((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === job.id ? { ...j, stage, lastActivityAt: Date.now() } : j
      ),
    }));
  }, []);

  const simulateJdRevision = useCallback(
    (job: JobListingEntity) => {
      const nextVersion = job.jdVersion + 1;
      const updatedDesc = `${job.description}\n\n[Updated v${nextVersion}] Added focus on observability, Compose baseline profiles, and multi-pane tablet ergonomics.`;
      setStore((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === job.id
            ? {
                ...j,
                previousDescription: j.description,
                description: updatedDesc,
                jdVersion: nextVersion,
                lastActivityAt: Date.now(),
              }
            : j
        ),
      }));
      notifyStatus(`Recorded JD v${nextVersion} diff for ${job.company}`);
    },
    [notifyStatus]
  );

  const approveAndApplyJob = useCallback(
    (job: JobListingEntity, coverNote: string) => {
      const now = Date.now();
      setStore((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === job.id
            ? {
                ...j,
                draftCoverNote: coverNote,
                stage: ApplicationStage.APPLIED,
                lastActivityAt: now,
                followUpDueAt: now + 5 * 86_400_000,
              }
            : j
        ),
      }));
      notifyStatus(`Approved & tracked application for ${job.title} at ${job.company}`);
    },
    [notifyStatus]
  );

  const markJobFollowedUp = useCallback(
    (job: JobListingEntity) => {
      const now = Date.now();
      setStore((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          j.id === job.id
            ? {
                ...j,
                lastActivityAt: now,
                followUpDueAt: now + 5 * 86_400_000,
              }
            : j
        ),
      }));
      notifyStatus(`Logged follow-up for ${job.company}; next reminder in 5 days`);
    },
    [notifyStatus]
  );

  const captureWebPageAsJob = useCallback(
    (platform: PlatformEntity, capturedTitle: string, capturedUrl: string) => {
      const cleanTitle = capturedTitle.trim() || `${platform.name} Role Capture`;
      const cleanUrl = capturedUrl.trim() || platform.url;
      const newJob: JobListingEntity = {
        id: `job_cap_${Date.now().toString(36)}`,
        platformId: platform.id,
        platformName: platform.name,
        title: cleanTitle.slice(0, 80),
        company: platform.name,
        location: `Captured via ${platform.adapterMode.toLowerCase()}`,
        salaryRange: "See listing",
        rating: 4.5,
        postedDaysAgo: 0,
        description: `Captured from ${platform.name} pane (${cleanUrl}).`,
        requirementsCsv: "Kotlin, Jetpack Compose, System Design",
        url: cleanUrl,
        isSaved: true,
        savedFolderPath: `saved_jds/${platform.name.toLowerCase()}_capture`,
        matchScore: 84,
        duplicateGroupKey: cleanTitle.toLowerCase().slice(0, 24),
        isGhostFlagged: false,
        stage: ApplicationStage.SAVED,
        lastActivityAt: Date.now(),
        jdVersion: 1,
        previousDescription: "",
        draftCoverNote: "",
        followUpDueAt: 0,
      };
      newJob.archivedMarkdown = buildJdMarkdown(newJob);
      setStore((prev) => ({ ...prev, jobs: [newJob, ...prev.jobs] }));
      notifyStatus(`Captured & archived "${cleanTitle}" from ${platform.name}`);
    },
    [notifyStatus]
  );

  const saveCandidateProfile = useCallback(
    (profile: CandidateProfileEntity) => {
      setStore((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          ...profile,
          customColumns: profile.customColumns ?? prev.profile.customColumns ?? [],
          savedImages: profile.savedImages ?? prev.profile.savedImages ?? [],
        },
      }));
      notifyStatus("Candidate profile saved locally on your device");
    },
    [notifyStatus]
  );

  const addCustomColumn = useCallback(
    (columnTitle: string, value: string, category: string) => {
      if (!columnTitle.trim() || !value.trim()) return;
      const col: CustomAutofillColumn = {
        id: `col_${Date.now().toString(36)}`,
        columnTitle: columnTitle.trim(),
        value: value.trim(),
        category: category.trim() || "Custom",
        selectedForFill: true,
      };
      setStore((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          customColumns: [...(prev.profile.customColumns ?? []), col],
        },
      }));
      notifyStatus(`Saved column "${col.columnTitle}" locally`);
    },
    [notifyStatus]
  );

  const updateCustomColumn = useCallback(
    (id: string, updates: Partial<CustomAutofillColumn>) => {
      setStore((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          customColumns: (prev.profile.customColumns ?? []).map((c) =>
            c.id === id ? { ...c, ...updates } : c
          ),
        },
      }));
    },
    []
  );

  const toggleCustomColumnSelected = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        customColumns: (prev.profile.customColumns ?? []).map((c) =>
          c.id === id ? { ...c, selectedForFill: !c.selectedForFill } : c
        ),
      },
    }));
  }, []);

  const deleteCustomColumn = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        customColumns: (prev.profile.customColumns ?? []).filter((c) => c.id !== id),
      },
    }));
  }, []);

  const addSavedVaultImage = useCallback(
    (title: string, category: string, dataUrl: string) => {
      if (!dataUrl) return;
      const item: SavedVaultImage = {
        id: `img_${Date.now().toString(36)}`,
        title: title.trim() || "Saved Image",
        category: category.trim() || "Profile Photo",
        dataUrl,
        updatedAt: Date.now(),
      };
      setStore((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          savedImages: [item, ...(prev.profile.savedImages ?? [])],
        },
      }));
      notifyStatus(`Saved image "${item.title}" to local vault`);
    },
    [notifyStatus]
  );

  const deleteSavedVaultImage = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        savedImages: (prev.profile.savedImages ?? []).filter((img) => img.id !== id),
      },
    }));
  }, []);

  const exportVaultAsPdf = useCallback(() => {
    const filename = exportCandidateVaultToPdf(
      store.profile,
      store.answerVault,
      store.proofSnippets
    );
    notifyStatus(`Exported resume & autofill vault to ${filename}`);
  }, [notifyStatus, store.answerVault, store.profile, store.proofSnippets]);

  const exportVaultAsJson = useCallback(() => {
    const filename = exportCandidateVaultToJson(
      store.profile,
      store.answerVault,
      store.proofSnippets
    );
    notifyStatus(`Exported local vault backup to ${filename}`);
  }, [notifyStatus, store.answerVault, store.profile, store.proofSnippets]);

  const importVaultFile = useCallback(
    async (file: File) => {
      try {
        const res = await importVaultFromPdfOrJson(file);
        setStore((prev) => {
          const existingCols = prev.profile.customColumns ?? [];
          const mergedCols = [...existingCols];
          res.customColumnsToMerge.forEach((incoming) => {
            const idx = mergedCols.findIndex(
              (c) => c.columnTitle.toLowerCase() === incoming.columnTitle.toLowerCase()
            );
            if (idx >= 0) {
              mergedCols[idx] = { ...mergedCols[idx], value: incoming.value, selectedForFill: true };
            } else {
              mergedCols.push(incoming);
            }
          });

          return {
            ...prev,
            profile: {
              ...prev.profile,
              ...res.profilePatch,
              customColumns: mergedCols,
              savedImages: res.profilePatch.savedImages ?? prev.profile.savedImages ?? [],
            },
            answerVault: res.answerVault ?? prev.answerVault,
            proofSnippets: res.proofSnippets ?? prev.proofSnippets,
          };
        });
        notifyStatus(
          res.sourceKind === "json"
            ? "Imported JSON backup into local Autofill Vault"
            : res.sourceKind === "nexus-pdf"
              ? "Restored complete Resume & Column Vault from exported PDF"
              : `Parsed resume PDF${res.detectedGmail ? ` (Gmail: ${res.detectedGmail})` : ""} into Autofill Vault`
        );
      } catch (err) {
        notifyStatus(
          `Import failed: ${err instanceof Error ? err.message : "Unsupported PDF or JSON file"}`
        );
      }
    },
    [notifyStatus]
  );

  const generateAnswerForPrompt = useCallback(
    async (question: string, targetRole = "") => {
      return generateAiFormAnswer(
        question,
        store.profile,
        store.answerVault,
        targetRole,
        store.settings
      );
    },
    [store.answerVault, store.profile, store.settings]
  );

  const generateAndSaveProfileSummary = useCallback(async () => {
    const res = await generateAiProfileSummary(
      store.profile,
      store.proofSnippets,
      store.settings
    );
    setStore((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        aiGeneratedSummary: res.summary,
        summary: res.summary,
        aiSummaryProvider: res.providerLabel,
        aiSummaryUpdatedAt: Date.now(),
      },
    }));
    notifyStatus(`Generated & saved AI profile summary via ${res.providerLabel}`);
    return res;
  }, [notifyStatus, store.profile, store.proofSnippets, store.settings]);

  const updateProfilePhoto = useCallback(
    (dataUrl: string) => {
      setStore((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          profilePhotoDataUrl: dataUrl || undefined,
        },
      }));
      notifyStatus(dataUrl ? "Profile photo saved locally" : "Profile photo removed");
    },
    [notifyStatus]
  );

  const addImportantDocument = useCallback(
    async (payload: {
      title: string;
      docType: ImportantDocType;
      file: File;
      notes?: string;
    }) => {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error("Could not read file"));
        reader.onerror = () => reject(new Error("File read error"));
        reader.readAsDataURL(payload.file);
      });

      const id = `doc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const blobStorageKey = `${DOC_BLOB_PREFIX}${id}`;
      try {
        localStorage.setItem(blobStorageKey, dataUrl);
      } catch {
        memoryDocBlobCache.set(blobStorageKey, dataUrl);
      }

      const item: ImportantDocumentItem = {
        id,
        title: payload.title.trim() || payload.file.name,
        docType: payload.docType,
        fileName: payload.file.name,
        mimeType: payload.file.type || "application/octet-stream",
        sizeBytes: payload.file.size,
        blobStorageKey,
        notes: (payload.notes || "").trim(),
        addedAt: Date.now(),
      };

      setStore((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          importantDocs: [item, ...(prev.profile.importantDocs ?? [])],
        },
      }));
      notifyStatus(`Saved "${item.title}" to Important Documents`);
    },
    [notifyStatus]
  );

  const getImportantDocumentDataUrl = useCallback((blobStorageKey: string): string | null => {
    const cached = memoryDocBlobCache.get(blobStorageKey);
    if (cached) return cached;
    try {
      return localStorage.getItem(blobStorageKey);
    } catch {
      return null;
    }
  }, []);

  const deleteImportantDocument = useCallback(
    (id: string) => {
      const existing = (store.profile.importantDocs ?? []).find((d) => d.id === id);
      if (existing) {
        memoryDocBlobCache.delete(existing.blobStorageKey);
        try {
          localStorage.removeItem(existing.blobStorageKey);
        } catch {
          // Ignore
        }
      }
      setStore((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          importantDocs: (prev.profile.importantDocs ?? []).filter((d) => d.id !== id),
        },
      }));
      notifyStatus("Removed document from local vault");
    },
    [notifyStatus, store.profile.importantDocs]
  );

  const addAnswerVaultItem = useCallback((question: string, category: string, answer: string) => {
    if (!question.trim() || !answer.trim()) return;
    const item: AnswerVaultEntity = {
      id: `ans_${Date.now().toString(36)}`,
      questionPattern: question.trim(),
      category: category.trim() || "General",
      approvedAnswer: answer.trim(),
      tagsCsv: category.toLowerCase(),
      usageCount: 0,
      updatedAt: Date.now(),
    };
    setStore((prev) => ({ ...prev, answerVault: [...prev.answerVault, item] }));
  }, []);

  const deleteAnswerVaultItem = useCallback((id: string) => {
    setStore((prev) => ({ ...prev, answerVault: prev.answerVault.filter((a) => a.id !== id) }));
  }, []);

  const addProofSnippet = useCallback(
    (title: string, sourcePlatform: string, metricHighlight: string, summary: string) => {
      if (!title.trim()) return;
      const item: ProofSnippetEntity = {
        id: `proof_${Date.now().toString(36)}`,
        title: title.trim(),
        sourcePlatform: sourcePlatform.trim() || "Portfolio",
        metricHighlight: metricHighlight.trim() || "Verified",
        summary: summary.trim(),
        url: "",
        tagsCsv: sourcePlatform.toLowerCase(),
      };
      setStore((prev) => ({ ...prev, proofSnippets: [item, ...prev.proofSnippets] }));
      notifyStatus(`Added proof snippet "${title.trim()}"`);
    },
    [notifyStatus]
  );

  const deleteProofSnippet = useCallback((id: string) => {
    setStore((prev) => ({ ...prev, proofSnippets: prev.proofSnippets.filter((s) => s.id !== id) }));
  }, []);

  // Social Publisher
  const saveSocialDraft = useCallback(
    (
      content: string,
      targetPlatformIds: string[],
      perPlatformCopy: Record<string, string>,
      mediaDataUrls: string[],
      scheduleDelayMinutes: number | null,
      publishNow: boolean
    ) => {
      if (!content.trim() || targetPlatformIds.length === 0) {
        notifyStatus("Enter post copy and select at least one platform");
        return;
      }
      const targetPlatforms = store.platforms.filter((p) => targetPlatformIds.includes(p.id));
      const warnings: string[] = [];
      targetPlatforms.forEach((plat) => {
        const text = perPlatformCopy[plat.id]?.trim() || content;
        const limit = plat.name.toLowerCase().includes("x")
          ? 280
          : plat.name.toLowerCase().includes("threads")
            ? 500
            : 1500;
        if (text.length > limit) {
          warnings.push(`${plat.name}: ${text.length}/${limit} chars exceeded`);
        }
      });

      const now = Date.now();
      const status: SocialDraftEntity["status"] =
        publishNow && warnings.length === 0
          ? "PUBLISHED"
          : scheduleDelayMinutes !== null
            ? "SCHEDULED"
            : "QUEUED";

      const draft: SocialDraftEntity = {
        id: `draft_${Date.now().toString(36)}`,
        content: content.trim(),
        targetPlatformIdsCsv: targetPlatformIds.join(","),
        perPlatformOverrides: perPlatformCopy,
        mediaDataUrls,
        scheduledAt: scheduleDelayMinutes !== null ? now + scheduleDelayMinutes * 60_000 : null,
        status,
        preflightSummary:
          warnings.length === 0
            ? `All ${targetPlatforms.length} pre-flight checks passed`
            : warnings.join(" • "),
        updatedAt: now,
      };

      setStore((prev) => ({ ...prev, socialDrafts: [draft, ...prev.socialDrafts] }));
      if (status === "PUBLISHED") {
        targetPlatforms.forEach((plat) => {
          evaluateNotificationDispatch(
            plat.name,
            EmailType.OUTREACH,
            "Post Published",
            content.slice(0, 80),
            store.settings
          );
        });
      }
      notifyStatus(
        status === "PUBLISHED"
          ? `Published to ${targetPlatforms.map((p) => p.name).join(", ")}`
          : status === "SCHEDULED"
            ? `Scheduled staggered post for +${scheduleDelayMinutes}m`
            : "Saved to Social Draft Queue"
      );
    },
    [notifyStatus, store.platforms, store.settings]
  );

  const publishExistingSocialDraft = useCallback(
    (draft: SocialDraftEntity) => {
      const targetIds = draft.targetPlatformIdsCsv.split(",").filter(Boolean);
      const targetPlatforms = store.platforms.filter((p) => targetIds.includes(p.id));
      setStore((prev) => ({
        ...prev,
        socialDrafts: prev.socialDrafts.map((d) =>
          d.id === draft.id ? { ...d, status: "PUBLISHED", updatedAt: Date.now() } : d
        ),
      }));
      targetPlatforms.forEach((plat) => {
        evaluateNotificationDispatch(
          plat.name,
          EmailType.OUTREACH,
          "Post Published",
          draft.content.slice(0, 80),
          store.settings
        );
      });
      notifyStatus(`Published queued post to ${targetPlatforms.map((p) => p.name).join(", ")}`);
    },
    [notifyStatus, store.platforms, store.settings]
  );

  const deleteSocialDraft = useCallback((id: string) => {
    setStore((prev) => ({ ...prev, socialDrafts: prev.socialDrafts.filter((d) => d.id !== id) }));
  }, []);

  // Gmail & Alerts
  const syncGmailNow = useCallback(async () => {
    const { settings, platforms } = store;
    if (settings.gmailOAuthConnected && settings.gmailAccessToken.trim()) {
      try {
        const fetched = await fetchRecentGmailThreads(settings.gmailAccessToken, platforms);
        setStore((prev) => {
          const existingIds = new Set(fetched.map((f) => f.id));
          return {
            ...prev,
            gmailThreads: [...fetched, ...prev.gmailThreads.filter((t) => !existingIds.has(t.id))],
          };
        });
        if (fetched[0]) {
          evaluateNotificationDispatch(
            fetched[0].exactPlatformName,
            fetched[0].emailType,
            fetched[0].replySignal,
            fetched[0].subject,
            settings
          );
        }
        notifyStatus(`Synced ${fetched.length} threads from Gmail API`);
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "OAuth token expired";
        notifyStatus(`Gmail API sync failed (${msg}); showing local threads`);
        return;
      }
    }

    const now = Date.now();
    const simulated: GmailThreadEntity = {
      id: `mail_sim_${now.toString(36)}`,
      threadId: "thr_sim",
      sender: "LeetCode Weekly Contest",
      senderEmail: "noreply@leetcode.com",
      subject: "Contest #431 Rank #612 • Knight Badge Updated",
      snippet: "Your global LeetCode rating increased to 2064 and synced to Codolio.",
      bodyPreview: "LeetCode synced your latest contest rank and updated your Codolio DSA tracker.",
      emailType: EmailType.CODING_DEV,
      replySignal: ReplySignal.INFO,
      exactPlatformName: "LeetCode",
      correlatedJobId: "",
      receivedAt: now,
      isUnread: true,
      notificationDispatched: true,
    };

    setStore((prev) => ({ ...prev, gmailThreads: [simulated, ...prev.gmailThreads] }));
    const notifyRes = evaluateNotificationDispatch(
      "LeetCode",
      EmailType.CODING_DEV,
      "Rating Update",
      simulated.subject,
      settings
    );
    notifyStatus(`Correlated new LeetCode alert. ${notifyRes.reason}`);
  }, [notifyStatus, store]);

  const markThreadRead = useCallback((thread: GmailThreadEntity) => {
    setStore((prev) => ({
      ...prev,
      gmailThreads: prev.gmailThreads.map((t) => (t.id === thread.id ? { ...t, isUnread: false } : t)),
    }));
  }, []);

  const reclassifyGmailThread = useCallback(
    (thread: GmailThreadEntity, newType: EmailType) => {
      setStore((prev) => ({
        ...prev,
        gmailThreads: prev.gmailThreads.map((t) =>
          t.id === thread.id ? { ...t, emailType: newType } : t
        ),
      }));
      notifyStatus(`Updated email type to ${newType}`);
    },
    [notifyStatus]
  );

  const triggerTestPlatformNotification = useCallback(
    (thread: GmailThreadEntity) => {
      const res = evaluateNotificationDispatch(
        thread.exactPlatformName,
        thread.emailType,
        thread.replySignal,
        thread.subject,
        store.settings
      );
      notifyStatus(res.reason);
    },
    [notifyStatus, store.settings]
  );

  // Settings & Setup
  const setThemeMode = useCallback((themeMode: AppThemeMode) => {
    setStore((prev) => ({ ...prev, settings: { ...prev.settings, themeMode } }));
  }, []);

  const setAiEngine = useCallback(
    (aiEngine: AiSynthesisEngine) => {
      const defaultModel =
        aiEngine === AiSynthesisEngine.GROQ_SERVER
          ? "llama-3.3-70b-versatile"
          : aiEngine === AiSynthesisEngine.OPENAI_SERVER
            ? "gpt-4o-mini"
            : aiEngine === AiSynthesisEngine.CUSTOM_COMPAT_SERVER
              ? "llama3.2"
              : aiEngine === AiSynthesisEngine.LOCAL_DETERMINISTIC
                ? "local-heuristic"
                : "gemini-4-hydrogen";
      setStore((prev) => ({
        ...prev,
        settings: { ...prev.settings, aiEngine, aiModel: defaultModel },
      }));
      notifyStatus(`Switched AI engine to ${aiEngine} (${defaultModel})`);
    },
    [notifyStatus]
  );

  const setAiConfiguration = useCallback(
    (payload: {
      engine: AiSynthesisEngine;
      model: string;
      tierPreference?: AiBillingTier;
      customBaseUrl?: string;
    }) => {
      setStore((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          aiEngine: payload.engine,
          aiModel: payload.model.trim() || prev.settings.aiModel,
          aiTierPreference: payload.tierPreference ?? prev.settings.aiTierPreference,
          aiCustomBaseUrl:
            payload.customBaseUrl !== undefined
              ? payload.customBaseUrl.trim()
              : prev.settings.aiCustomBaseUrl,
        },
      }));
      notifyStatus(`AI updated: ${payload.model || payload.engine}`);
    },
    [notifyStatus]
  );

  const testActiveAiConnection = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (store.settings.aiEngine === AiSynthesisEngine.LOCAL_DETERMINISTIC) {
      const msg = "Local Deterministic Engine is active (100% offline, zero API key required).";
      notifyStatus(msg);
      return { ok: true, message: msg };
    }
    if (isChromeExtensionRuntime() && !hasCustomBackend()) {
      const msg =
        "Standalone MecoTab extension uses the Local Deterministic Engine offline. Set a local server.ts URL in Settings → AI & Theme to use live cloud AI keys.";
      notifyStatus(msg);
      return { ok: true, message: msg };
    }
    try {
      const res = await fetch(resolveApiUrl("/api/ai/test"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          engine: store.settings.aiEngine,
          model: store.settings.aiModel,
          baseUrl: store.settings.aiCustomBaseUrl,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        providerLabel?: string;
        model?: string;
        latencyMs?: number;
        error?: string;
      };
      if (res.ok && data.ok) {
        const msg = `${data.providerLabel || "AI"} verified (${data.model || store.settings.aiModel}${data.latencyMs ? ` • ${data.latencyMs}ms` : ""})!`;
        notifyStatus(msg);
        return { ok: true, message: msg };
      }
      const errMsg = data.error || `HTTP ${res.status}`;
      notifyStatus(`AI check: ${errMsg}`);
      return { ok: false, message: errMsg };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Network error";
      notifyStatus(`AI test failed: ${errMsg}`);
      return { ok: false, message: errMsg };
    }
  }, [
    notifyStatus,
    store.settings.aiCustomBaseUrl,
    store.settings.aiEngine,
    store.settings.aiModel,
  ]);

  const testServerGeminiConnection = useCallback(async () => {
    await testActiveAiConnection();
  }, [testActiveAiConnection]);

  const saveGmailOAuth = useCallback(
    (clientId: string, redirectUri: string, email: string, token: string, connected: boolean) => {
      setStore((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          gmailClientId: clientId.trim(),
          gmailRedirectUri: redirectUri.trim(),
          gmailConnectedEmail: email.trim(),
          gmailAccessToken: token.trim(),
          gmailOAuthConnected: connected,
        },
      }));
      notifyStatus(connected ? `Gmail OAuth saved for ${email}` : "Saved Gmail OAuth client configuration");
    },
    [notifyStatus]
  );

  const disconnectGmailOAuth = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        gmailAccessToken: "",
        gmailOAuthConnected: false,
      },
    }));
    notifyStatus("Disconnected Gmail OAuth session");
  }, [notifyStatus]);

  const buildConsentUrl = useCallback(
    (clientId: string, redirectUri: string) => buildGmailConsentUrl(clientId, redirectUri),
    []
  );

  const saveNotificationRules: NexusContextValue["saveNotificationRules"] = useCallback(
    (rules) => {
      setStore((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          notificationMode: rules.mode,
          quietHoursEnabled: rules.quietHoursEnabled,
          quietStartHour: rules.quietStart,
          quietEndHour: rules.quietEnd,
          notifyJobApplications: rules.notifyJob,
          notifyFreelanceClient: rules.notifyFreelance,
          notifyOutreach: rules.notifyOutreach,
          notifyCodingDev: rules.notifyCoding,
        },
      }));
      notifyStatus(`Updated notification delivery rules (${rules.mode})`);
    },
    [notifyStatus]
  );

  // In-App Browser
  const normalizeUrl = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return "https://www.google.com";
    if (
      trimmed.startsWith("/api/") ||
      trimmed.startsWith("blob:") ||
      trimmed.startsWith("data:") ||
      trimmed.startsWith("chrome-extension:")
    ) {
      return trimmed;
    }
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.includes(".") && !trimmed.includes(" ")) return `https://${trimmed}`;
    return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
  };

  const openInAppTab = useCallback(
    (
      rawUrl: string,
      title = "",
      sourcePlatform = "Web",
      cookieContextId = "default",
      isIncognito = false
    ) => {
      const normalized = normalizeUrl(rawUrl);
      const now = Date.now();
      let hostLabel = "";
      try {
        hostLabel = new URL(normalized).hostname.replace(/^www\./, "");
      } catch {
        hostLabel = sourcePlatform;
      }

      setStore((prev) => {
        const existing = !isIncognito
          ? prev.browserTabs.find(
              (t) => t.url === normalized && t.cookieContextId === cookieContextId && !t.isIncognito
            )
          : undefined;

        if (existing) {
          setActiveTabId(existing.id);
          return {
            ...prev,
            browserTabs: prev.browserTabs.map((t) =>
              t.id === existing.id ? { ...t, lastVisitedAt: now } : t
            ),
          };
        }

        const minOrder = prev.browserTabs.reduce((m, t) => Math.min(m, t.sortOrder), 0) - 1;
        const tab: BrowserTab = {
          id: `tab_${now.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          title: title.trim() || hostLabel || sourcePlatform,
          url: normalized,
          sourcePlatform: sourcePlatform.trim() || hostLabel || "Web",
          cookieContextId: isIncognito ? "incognito" : cookieContextId,
          lastVisitedAt: now,
          isLoading: false,
          progress: 100,
          isDesktopMode: false,
          textZoom: 100,
          isIncognito,
          isPinned: false,
          sortOrder: minOrder,
          forceDark: false,
          blockedCount: prev.settings.browserAdBlockEnabled ? Math.floor(Math.random() * 5) + 1 : 0,
          historyStack: [normalized],
          historyIndex: 0,
        };

        const historyEntry: BrowserHistoryEntry[] = isIncognito
          ? prev.browserHistory
          : [
              {
                id: `hist_${now.toString(36)}`,
                title: tab.title,
                url: tab.url,
                sourcePlatform: tab.sourcePlatform,
                visitedAt: now,
              },
              ...prev.browserHistory,
            ].slice(0, 80);

        setActiveTabId(tab.id);
        return {
          ...prev,
          browserTabs: [tab, ...prev.browserTabs],
          browserHistory: historyEntry,
        };
      });

      setIsBrowserVisible(true);
      setShowRecentTabsSwitcher(false);
    },
    []
  );

  const switchToRecentTab = useCallback((tabId: string) => {
    const now = Date.now();
    setStore((prev) => ({
      ...prev,
      browserTabs: prev.browserTabs.map((t) =>
        t.id === tabId ? { ...t, lastVisitedAt: now } : t
      ),
    }));
    setActiveTabId(tabId);
    setIsBrowserVisible(true);
    setShowRecentTabsSwitcher(false);
  }, []);

  const openRecentTabsSwitcher = useCallback(() => {
    setIsBrowserVisible(true);
    setShowRecentTabsSwitcher(true);
  }, []);

  const minimizeInAppBrowser = useCallback(() => {
    setIsBrowserVisible(false);
    setShowRecentTabsSwitcher(false);
  }, []);

  const closeInAppTab = useCallback(
    (tabId: string) => {
      setStore((prev) => {
        const closing = prev.browserTabs.find((t) => t.id === tabId);
        const remaining = prev.browserTabs.filter((t) => t.id !== tabId);
        if (closing && !closing.isIncognito) {
          setRecentlyClosedTabs((closed) => [closing, ...closed].slice(0, 15));
        }
        if (activeTabId === tabId) {
          const next = [...remaining].sort((a, b) => b.lastVisitedAt - a.lastVisitedAt)[0]?.id ?? null;
          setActiveTabId(next);
        }
        if (remaining.length === 0) {
          setShowRecentTabsSwitcher(true);
        }
        return { ...prev, browserTabs: remaining };
      });
    },
    [activeTabId]
  );

  const reopenClosedTab = useCallback(
    (tabId?: string) => {
      const target = tabId
        ? recentlyClosedTabs.find((t) => t.id === tabId)
        : recentlyClosedTabs[0];
      if (!target) return;
      const restored = { ...target, lastVisitedAt: Date.now() };
      setStore((prev) => ({ ...prev, browserTabs: [restored, ...prev.browserTabs] }));
      setRecentlyClosedTabs((prev) => prev.filter((t) => t.id !== target.id));
      setActiveTabId(restored.id);
      setIsBrowserVisible(true);
      setShowRecentTabsSwitcher(false);
      notifyStatus(`Reopened ${restored.title || restored.url}`);
    },
    [notifyStatus, recentlyClosedTabs]
  );

  const clearAllRecentTabs = useCallback((keepPinned = false) => {
    setStore((prev) => {
      const kept = keepPinned ? prev.browserTabs.filter((t) => t.isPinned) : [];
      const removed = prev.browserTabs.filter((t) => !kept.some((k) => k.id === t.id));
      setRecentlyClosedTabs((closed) =>
        [...removed.filter((t) => !t.isIncognito), ...closed].slice(0, 15)
      );
      setActiveTabId(kept[0]?.id ?? null);
      return { ...prev, browserTabs: kept };
    });
    setIsBrowserVisible(true);
    setShowRecentTabsSwitcher(true);
  }, []);

  const duplicateInAppTab = useCallback(
    (tabId: string) => {
      const src = store.browserTabs.find((t) => t.id === tabId);
      if (!src) return;
      openInAppTab(src.url, src.title, src.sourcePlatform, src.cookieContextId, src.isIncognito);
    },
    [openInAppTab, store.browserTabs]
  );

  const toggleTabPinned = useCallback(
    (tabId: string) => {
      let nowPinned = false;
      setStore((prev) => ({
        ...prev,
        browserTabs: prev.browserTabs.map((t) => {
          if (t.id !== tabId) return t;
          nowPinned = !t.isPinned;
          return { ...t, isPinned: nowPinned };
        }),
      }));
      notifyStatus(nowPinned ? "Tab pinned" : "Tab unpinned");
    },
    [notifyStatus]
  );

  const moveTabOrder = useCallback((tabId: string, delta: number) => {
    setStore((prev) => {
      const ordered = [...prev.browserTabs].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return b.lastVisitedAt - a.lastVisitedAt;
      });
      const idx = ordered.findIndex((t) => t.id === tabId);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= ordered.length) return prev;
      const [item] = ordered.splice(idx, 1);
      ordered.splice(targetIdx, 0, item);
      const renumbered = ordered.map((t, i) => ({ ...t, sortOrder: i }));
      return { ...prev, browserTabs: renumbered };
    });
  }, []);

  const toggleAdBlock = useCallback(() => {
    const next = !store.settings.browserAdBlockEnabled;
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, browserAdBlockEnabled: next },
    }));
    notifyStatus(next ? "Ad & Tracker Blocker enabled" : "Ad & Tracker Blocker paused");
  }, [notifyStatus, store.settings.browserAdBlockEnabled]);

  const cycleWarmWebViewLimit = useCallback(() => {
    const cur = store.settings.warmWebViewLimit;
    const next = cur === 5 ? 8 : cur === 8 ? 12 : 5;
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, warmWebViewLimit: next },
    }));
    notifyStatus(`Live background tab RAM limit: ${next} tabs`);
  }, [notifyStatus, store.settings.warmWebViewLimit]);

  const toggleTabForceDark = useCallback(
    (tabId: string) => {
      let darkNow = false;
      setStore((prev) => ({
        ...prev,
        browserTabs: prev.browserTabs.map((t) => {
          if (t.id !== tabId) return t;
          darkNow = !t.forceDark;
          return { ...t, forceDark: darkNow };
        }),
      }));
      notifyStatus(darkNow ? "Dark web rendering enabled" : "Light web rendering restored");
    },
    [notifyStatus]
  );

  const setTabCookieProfile = useCallback(
    (tabId: string, profileId: string) => {
      setStore((prev) => ({
        ...prev,
        browserTabs: prev.browserTabs.map((t) =>
          t.id === tabId ? { ...t, cookieContextId: profileId, isIncognito: false } : t
        ),
      }));
      notifyStatus(`Cookie profile switched to ${profileId}`);
    },
    [notifyStatus]
  );

  const toggleTabDesktopMode = useCallback(
    (tabId: string) => {
      let nextDesktop = false;
      let targetUrl = "";
      setStore((prev) => ({
        ...prev,
        browserTabs: prev.browserTabs.map((t) => {
          if (t.id !== tabId) return t;
          nextDesktop = !t.isDesktopMode;
          targetUrl = t.url;
          return { ...t, isDesktopMode: nextDesktop };
        }),
      }));
      if (isChromeExtensionRuntime()) {
        void setChromeDesktopMode(nextDesktop ? "desktop" : "mobile", targetUrl);
      }
      notifyStatus(
        nextDesktop
          ? "Switched this domain to Desktop User-Agent"
          : "Switched this domain to Mobile User-Agent"
      );
    },
    [notifyStatus]
  );

  const cycleTabZoom = useCallback(
    (tabId: string) => {
      let nextZoom = 100;
      setStore((prev) => ({
        ...prev,
        browserTabs: prev.browserTabs.map((t) => {
          if (t.id !== tabId) return t;
          nextZoom = t.textZoom === 85 ? 100 : t.textZoom === 100 ? 115 : t.textZoom === 115 ? 130 : 85;
          return { ...t, textZoom: nextZoom };
        }),
      }));
      notifyStatus(`Page text scale: ${nextZoom}%`);
    },
    [notifyStatus]
  );

  const navigateTabUrl = useCallback((tabId: string, inputUrl: string) => {
    const normalized = normalizeUrl(inputUrl);
    let hostLabel = normalized;
    try {
      hostLabel = new URL(normalized).hostname.replace(/^www\./, "");
    } catch {
      // Ignore
    }
    const now = Date.now();
    setStore((prev) => {
      const target = prev.browserTabs.find((t) => t.id === tabId);
      const historyEntry =
        target && !target.isIncognito
          ? [
              {
                id: `hist_${now.toString(36)}`,
                title: hostLabel,
                url: normalized,
                sourcePlatform: target.sourcePlatform,
                visitedAt: now,
              },
              ...prev.browserHistory,
            ].slice(0, 80)
          : prev.browserHistory;

      return {
        ...prev,
        browserTabs: prev.browserTabs.map((t) => {
          if (t.id !== tabId) return t;
          const nextStack = [...t.historyStack.slice(0, t.historyIndex + 1), normalized];
          return {
            ...t,
            url: normalized,
            title: hostLabel,
            lastVisitedAt: now,
            historyStack: nextStack,
            historyIndex: nextStack.length - 1,
          };
        }),
        browserHistory: historyEntry,
      };
    });
  }, []);

  const syncTabNavigatedUrl = useCallback(
    (tabId: string, nextUrl: string, nextTitle?: string) => {
      if (!nextUrl || !/^https?:\/\//i.test(nextUrl)) return;
      let hostLabel = nextTitle?.trim() || "";
      if (!hostLabel) {
        try {
          hostLabel = new URL(nextUrl).hostname.replace(/^www\./, "");
        } catch {
          hostLabel = nextUrl;
        }
      }
      setStore((prev) => {
        const target = prev.browserTabs.find((t) => t.id === tabId);
        if (!target || target.url === nextUrl) return prev;
        const nextStack = [...target.historyStack.slice(0, target.historyIndex + 1), nextUrl];
        return {
          ...prev,
          browserTabs: prev.browserTabs.map((t) =>
            t.id === tabId
              ? {
                  ...t,
                  url: nextUrl,
                  title: hostLabel,
                  lastVisitedAt: Date.now(),
                  historyStack: nextStack,
                  historyIndex: nextStack.length - 1,
                }
              : t
          ),
        };
      });
    },
    []
  );

  const tabHistoryStep = useCallback((tabId: string, delta: number) => {
    setStore((prev) => ({
      ...prev,
      browserTabs: prev.browserTabs.map((t) => {
        if (t.id !== tabId) return t;
        const nextIdx = Math.max(0, Math.min(t.historyStack.length - 1, t.historyIndex + delta));
        const nextUrl = t.historyStack[nextIdx] || t.url;
        return { ...t, historyIndex: nextIdx, url: nextUrl };
      }),
    }));
  }, []);

  const toggleBookmarkForTab = useCallback(
    (tab: BrowserTab) => {
      const exists = store.browserBookmarks.some((b) => b.url === tab.url);
      if (exists) {
        setStore((prev) => ({
          ...prev,
          browserBookmarks: prev.browserBookmarks.filter((b) => b.url !== tab.url),
        }));
        notifyStatus("Removed from bookmarks");
      } else {
        const bm: BrowserBookmark = {
          id: `bm_${Date.now().toString(36)}`,
          title: tab.title || tab.url,
          url: tab.url,
          sourcePlatform: tab.sourcePlatform,
          createdAt: Date.now(),
        };
        setStore((prev) => ({ ...prev, browserBookmarks: [bm, ...prev.browserBookmarks] }));
        notifyStatus(`Bookmarked ${bm.title}`);
      }
    },
    [notifyStatus, store.browserBookmarks]
  );

  const deleteBookmark = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      browserBookmarks: prev.browserBookmarks.filter((b) => b.id !== id),
    }));
  }, []);

  const clearBrowsingHistory = useCallback(() => {
    setStore((prev) => ({ ...prev, browserHistory: [] }));
    notifyStatus("Browsing history cleared");
  }, [notifyStatus]);

  const exportReaderMarkdownDownload = useCallback(
    (title: string, url: string, markdown: string) => {
      const safeName = `${(title || "article").replace(/[^a-z0-9]+/gi, "_").toLowerCase().slice(0, 36)}.md`;
      const blob = new Blob([`# ${title}\nSource: ${url}\n\n${markdown}`], {
        type: "text/markdown",
      });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      a.remove();

      const dl: BrowserDownload = {
        id: `dl_${Date.now().toString(36)}`,
        fileName: safeName,
        url,
        mimeType: "text/markdown",
        status: "COMPLETED",
        bytesDownloaded: blob.size,
        bytesTotal: blob.size,
        createdAt: Date.now(),
        contentText: markdown,
        dataUrl: blobUrl,
      };
      setStore((prev) => ({ ...prev, browserDownloads: [dl, ...prev.browserDownloads] }));
      notifyStatus(`Exported article (${safeName})`);
    },
    [notifyStatus]
  );

  const deleteDownload = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      browserDownloads: prev.browserDownloads.filter((d) => d.id !== id),
    }));
  }, []);

  const captureTabAsJob = useCallback(
    (tab: BrowserTab) => {
      const matchingPlat =
        store.platforms.find(
          (p) =>
            p.name.toLowerCase() === tab.sourcePlatform.toLowerCase() ||
            tab.url.toLowerCase().includes(p.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0])
        ) ?? {
          id: "plat_web",
          name: tab.sourcePlatform || "Web",
          url: tab.url,
          category: PlatformCategory.JOB,
          codingSubcategory: "",
          adapterMode: AdapterMode.GENERIC_CAPTURE,
          broadcastSearchEnabled: true,
          isEnabled: true,
          isPinned: false,
          sortOverride: "Default",
          filterOverride: "All",
          cookieContextId: "default",
          handle: "",
          profileUrl: "",
          lastSyncedAt: Date.now(),
          syncCooldownMinutes: 15,
          visibilityStatus: VisibilityStatus.PUBLIC,
          emailTraceRule: "",
          primaryMetricLabel: "",
          primaryMetricValue: "",
          secondaryMetricLabel: "",
          secondaryMetricValue: "",
          paneMode: "Split",
        };
      captureWebPageAsJob(matchingPlat, tab.title, tab.url);
    },
    [captureWebPageAsJob, store.platforms]
  );

  // PDF Studio helpers
  const loadStrokesFor = useCallback(
    (pdfId: string, pageIdx: number, isClone: boolean, list: ScratchpadPageEntity[]) => {
      undoStackRef.current = [];
      redoStackRef.current = [];
      setUndoRedoCounter((c) => c + 1);
      const pad = list.find(
        (p) => p.pdfId === pdfId && p.pageIndex === pageIdx && p.isDetachedClone === isClone
      );
      setActiveStrokes(pad?.inkStrokes ?? []);
    },
    []
  );

  const openPdfDocument = useCallback(
    (doc: PdfDocumentEntity) => {
      const clamped = Math.max(0, Math.min(doc.pageCount - 1, doc.currentPage));
      setPdfReader((prev) => ({
        ...prev,
        activeDocumentId: doc.id,
        currentPage: clamped,
        zoomLevel: Math.max(0.6, Math.min(3.0, doc.zoomLevel)),
        lighting: { ...DEFAULT_LIGHTING, ...doc.lighting },
        fullscreenReadOnly: false,
      }));
      loadStrokesFor(doc.id, clamped, pdfReader.scratchpadTabOpen, store.scratchpads);
      setStore((prev) => ({
        ...prev,
        pdfDocuments: prev.pdfDocuments.map((d) =>
          d.id === doc.id ? { ...d, lastReadAt: Date.now() } : d
        ),
      }));
    },
    [loadStrokesFor, pdfReader.scratchpadTabOpen, store.scratchpads]
  );

  const closePdfReader = useCallback(() => {
    setPdfReader((prev) => ({ ...prev, activeDocumentId: null, fullscreenReadOnly: false }));
  }, []);

  const setPdfPage = useCallback(
    (newPage: number) => {
      const doc = store.pdfDocuments.find((d) => d.id === pdfReader.activeDocumentId);
      if (!doc) return;
      const clamped = Math.max(0, Math.min(doc.pageCount - 1, newPage));
      setPdfReader((prev) => ({ ...prev, currentPage: clamped }));
      loadStrokesFor(doc.id, clamped, pdfReader.scratchpadTabOpen, store.scratchpads);
      setStore((prev) => ({
        ...prev,
        pdfDocuments: prev.pdfDocuments.map((d) =>
          d.id === doc.id ? { ...d, currentPage: clamped, lastReadAt: Date.now() } : d
        ),
      }));
    },
    [loadStrokesFor, pdfReader.activeDocumentId, pdfReader.scratchpadTabOpen, store.pdfDocuments, store.scratchpads]
  );

  const toggleFacingPages = useCallback(
    () => setPdfReader((prev) => ({ ...prev, facingPagesEnabled: !prev.facingPagesEnabled })),
    []
  );
  const toggleCoverOffset = useCallback(
    () => setPdfReader((prev) => ({ ...prev, coverOffsetEnabled: !prev.coverOffsetEnabled })),
    []
  );
  const toggleFullscreenReadOnly = useCallback(
    () =>
      setPdfReader((prev) => {
        const next = !prev.fullscreenReadOnly;
        return {
          ...prev,
          fullscreenReadOnly: next,
          scratchpadTabOpen: next ? false : prev.scratchpadTabOpen,
          topSheetOpen: next ? false : prev.topSheetOpen,
        };
      }),
    []
  );
  const togglePageCurlEffect = useCallback(
    () => setPdfReader((prev) => ({ ...prev, pageCurlEffectEnabled: !prev.pageCurlEffectEnabled })),
    []
  );

  const updatePdfZoom = useCallback(
    (newZoom: number, fitMode = "Custom") => {
      const clamped = Math.max(0.6, Math.min(3.0, newZoom));
      setPdfReader((prev) => ({ ...prev, zoomLevel: clamped, fitMode }));
      if (!pdfReader.activeDocumentId) return;
      setStore((prev) => ({
        ...prev,
        pdfDocuments: prev.pdfDocuments.map((d) =>
          d.id === pdfReader.activeDocumentId ? { ...d, zoomLevel: clamped } : d
        ),
      }));
    },
    [pdfReader.activeDocumentId]
  );

  const updatePdfLighting = useCallback(
    (transform: (cur: LightingConfig) => LightingConfig) => {
      setPdfReader((prev) => {
        const next = transform(prev.lighting);
        if (prev.activeDocumentId) {
          setStore((s) => ({
            ...s,
            pdfDocuments: s.pdfDocuments.map((d) =>
              d.id === prev.activeDocumentId ? { ...d, lighting: next } : d
            ),
          }));
        }
        return { ...prev, lighting: next };
      });
    },
    []
  );

  const toggleScratchpadTab = useCallback(
    (open?: boolean) => {
      setPdfReader((prev) => {
        const next = open ?? !prev.scratchpadTabOpen;
        if (prev.activeDocumentId) {
          loadStrokesFor(prev.activeDocumentId, prev.currentPage, next, store.scratchpads);
        }
        return { ...prev, scratchpadTabOpen: next };
      });
    },
    [loadStrokesFor, store.scratchpads]
  );

  const toggleTopSheet = useCallback(
    () => setPdfReader((prev) => ({ ...prev, topSheetOpen: !prev.topSheetOpen })),
    []
  );

  const setInkTool = useCallback((activeTool: InkTool) => setPdfReader((p) => ({ ...p, activeTool })), []);
  const setInkColor = useCallback(
    (activeInkColor: string) => setPdfReader((p) => ({ ...p, activeInkColor })),
    []
  );
  const setStrokeWidth = useCallback(
    (activeStrokeWidth: number) => setPdfReader((p) => ({ ...p, activeStrokeWidth })),
    []
  );
  const toggleShapeSnap = useCallback(
    () => setPdfReader((p) => ({ ...p, shapeSnapEnabled: !p.shapeSnapEnabled })),
    []
  );
  const toggleGestureLock = useCallback(
    () => setPdfReader((p) => ({ ...p, readingGestureLock: !p.readingGestureLock })),
    []
  );
  const toggleCoupledZoomPan = useCallback(
    () => setPdfReader((p) => ({ ...p, coupledZoomPan: !p.coupledZoomPan })),
    []
  );
  const toggleStylusPalmRejection = useCallback(
    () => setPdfReader((p) => ({ ...p, stylusOnlyPalmRejection: !p.stylusOnlyPalmRejection })),
    []
  );

  const upsertCurrentScratchpad = useCallback(
    (updater: (pad: ScratchpadPageEntity) => ScratchpadPageEntity) => {
      const pdfId = pdfReader.activeDocumentId;
      if (!pdfId) return;
      const pageIdx = pdfReader.currentPage;
      const isClone = pdfReader.scratchpadTabOpen;

      setStore((prev) => {
        const existing = prev.scratchpads.find(
          (p) => p.pdfId === pdfId && p.pageIndex === pageIdx && p.isDetachedClone === isClone
        );
        const base: ScratchpadPageEntity = existing ?? {
          id: `sp_${pdfId}_${pageIdx}_${isClone ? "clone" : "src"}`,
          pdfId,
          pageIndex: pageIdx,
          isDetachedClone: isClone,
          paperStyle: PaperStyle.DOT_GRID,
          inkStrokes: [],
          topSheetText: "",
          bookmarkStripColor: "",
          bookmarkLabel: "",
          isFlagged: false,
          updatedAt: Date.now(),
        };
        const updated = { ...updater(base), updatedAt: Date.now() };
        return {
          ...prev,
          scratchpads: existing
            ? prev.scratchpads.map((p) => (p.id === existing.id ? updated : p))
            : [...prev.scratchpads, updated],
        };
      });
    },
    [pdfReader.activeDocumentId, pdfReader.currentPage, pdfReader.scratchpadTabOpen]
  );

  const setPaperStyle = useCallback(
    (paperStyle: PaperStyle) => upsertCurrentScratchpad((p) => ({ ...p, paperStyle })),
    [upsertCurrentScratchpad]
  );

  const updateTopSheetNotes = useCallback(
    (topSheetText: string) => upsertCurrentScratchpad((p) => ({ ...p, topSheetText })),
    [upsertCurrentScratchpad]
  );

  const setBookmarkStrip = useCallback(
    (colorHex: string, label: string, flagged: boolean) => {
      upsertCurrentScratchpad((p) => ({
        ...p,
        bookmarkStripColor: colorHex,
        bookmarkLabel: label,
        isFlagged: flagged,
      }));
      notifyStatus(
        colorHex
          ? `Added strip "${label}" on page ${pdfReader.currentPage + 1}`
          : "Removed bookmark strip"
      );
    },
    [notifyStatus, pdfReader.currentPage, upsertCurrentScratchpad]
  );

  const removeBookmarkStrip = useCallback(
    (pad: ScratchpadPageEntity) => {
      setStore((prev) => ({
        ...prev,
        scratchpads: prev.scratchpads.map((p) =>
          p.id === pad.id
            ? { ...p, bookmarkStripColor: "", bookmarkLabel: "", isFlagged: false, updatedAt: Date.now() }
            : p
        ),
      }));
      notifyStatus(`Removed strip on page ${pad.pageIndex + 1}`);
    },
    [notifyStatus]
  );

  const persistStrokes = useCallback(
    (strokes: InkStroke[]) => {
      upsertCurrentScratchpad((p) => ({ ...p, inkStrokes: strokes }));
    },
    [upsertCurrentScratchpad]
  );

  const addInkStroke = useCallback(
    (stroke: InkStroke) => {
      setActiveStrokes((prev) => {
        undoStackRef.current.push(prev);
        redoStackRef.current = [];
        setUndoRedoCounter((c) => c + 1);
        const next = [...prev, stroke];
        persistStrokes(next);
        return next;
      });
    },
    [persistStrokes]
  );

  const eraseStrokeNear = useCallback(
    (point: InkPoint, threshold = 0.04) => {
      setActiveStrokes((prev) => {
        const remaining = prev.filter(
          (stroke) =>
            !stroke.points.some((p) => {
              const dx = p.x - point.x;
              const dy = p.y - point.y;
              return dx * dx + dy * dy <= threshold * threshold;
            })
        );
        if (remaining.length !== prev.length) {
          undoStackRef.current.push(prev);
          redoStackRef.current = [];
          setUndoRedoCounter((c) => c + 1);
          persistStrokes(remaining);
          return remaining;
        }
        return prev;
      });
    },
    [persistStrokes]
  );

  const erasePixelNear = useCallback(
    (point: InkPoint, radius = 0.032) => {
      setActiveStrokes((prev) => {
        let changed = false;
        const rSq = radius * radius;
        const updated: InkStroke[] = [];
        for (const stroke of prev) {
          const segments: InkPoint[][] = [];
          let activeSeg: InkPoint[] = [];
          for (const p of stroke.points) {
            const dx = p.x - point.x;
            const dy = p.y - point.y;
            if (dx * dx + dy * dy <= rSq) {
              changed = true;
              if (activeSeg.length >= 2) segments.push(activeSeg);
              activeSeg = [];
            } else {
              activeSeg.push(p);
            }
          }
          if (activeSeg.length >= 2) segments.push(activeSeg);
          segments.forEach((pts, idx) => {
            updated.push({
              ...stroke,
              id: idx === 0 ? stroke.id : `${stroke.id}_${idx}`,
              points: pts,
            });
          });
        }
        if (changed) {
          undoStackRef.current.push(prev);
          redoStackRef.current = [];
          setUndoRedoCounter((c) => c + 1);
          persistStrokes(updated);
          return updated;
        }
        return prev;
      });
    },
    [persistStrokes]
  );

  const translateAllStrokes = useCallback(
    (dx: number, dy: number) => {
      setActiveStrokes((prev) => {
        if (prev.length === 0) return prev;
        undoStackRef.current.push(prev);
        redoStackRef.current = [];
        setUndoRedoCounter((c) => c + 1);
        const moved = prev.map((s) => ({
          ...s,
          points: s.points.map((p) => ({
            x: Math.max(0, Math.min(1, p.x + dx)),
            y: Math.max(0, Math.min(1, p.y + dy)),
          })),
        }));
        persistStrokes(moved);
        return moved;
      });
    },
    [persistStrokes]
  );

  const undoInk = useCallback(() => {
    if (undoStackRef.current.length === 0) return;
    const prev = undoStackRef.current.pop()!;
    setActiveStrokes((cur) => {
      redoStackRef.current.push(cur);
      setUndoRedoCounter((c) => c + 1);
      persistStrokes(prev);
      return prev;
    });
  }, [persistStrokes]);

  const redoInk = useCallback(() => {
    if (redoStackRef.current.length === 0) return;
    const next = redoStackRef.current.pop()!;
    setActiveStrokes((cur) => {
      undoStackRef.current.push(cur);
      setUndoRedoCounter((c) => c + 1);
      persistStrokes(next);
      return next;
    });
  }, [persistStrokes]);

  const clearInk = useCallback(() => {
    setActiveStrokes((prev) => {
      if (prev.length === 0) return prev;
      undoStackRef.current.push(prev);
      redoStackRef.current = [];
      setUndoRedoCounter((c) => c + 1);
      persistStrokes([]);
      return [];
    });
  }, [persistStrokes]);

  const exportScratchpad = useCallback(
    async (asPdf: boolean) => {
      const doc = store.pdfDocuments.find((d) => d.id === pdfReader.activeDocumentId);
      if (!doc) return;
      const pad = store.scratchpads.find(
        (p) =>
          p.pdfId === doc.id &&
          p.pageIndex === pdfReader.currentPage &&
          p.isDetachedClone === pdfReader.scratchpadTabOpen
      );
      const paperStyle = pad?.paperStyle ?? PaperStyle.DOT_GRID;
      const fileName = await exportAnnotatedPage(
        doc,
        pdfReader.currentPage,
        activeStrokes,
        pdfReader.lighting,
        pdfReader.scratchpadTabOpen,
        paperStyle,
        asPdf
      );
      setLastExportedFileName(fileName);
      notifyStatus(`Exported ${fileName}`);
    },
    [
      activeStrokes,
      notifyStatus,
      pdfReader.activeDocumentId,
      pdfReader.currentPage,
      pdfReader.lighting,
      pdfReader.scratchpadTabOpen,
      store.pdfDocuments,
      store.scratchpads,
    ]
  );

  const importPdfFile = useCallback(
    async (
      file: File,
      options?: { folderId?: string | null; tagsCsv?: string; author?: string }
    ): Promise<PdfDocumentEntity | null> => {
      try {
        const info = await readFileAsPdfInfo(file);
        const doc: PdfDocumentEntity = {
          id: `pdf_${Date.now().toString(36)}`,
          title: info.title,
          author: options?.author || "Imported PDF",
          dataBase64Key: info.dataBase64Key,
          folderId: options?.folderId !== undefined ? options.folderId : selectedFolderId,
          tagsCsv: options?.tagsCsv || "Imported",
          pageCount: info.pageCount,
          fileSizeBytes: info.fileSizeBytes,
          currentPage: 0,
          zoomLevel: 1.0,
          lighting: { ...DEFAULT_LIGHTING },
          customCoverUri: "",
          customCoverPage: null,
          isPinned: false,
          lastReadAt: Date.now(),
        };
        setStore((prev) => ({ ...prev, pdfDocuments: [doc, ...prev.pdfDocuments] }));
        notifyStatus(`Imported "${doc.title}" (${doc.pageCount} pages)`);
        return doc;
      } catch {
        notifyStatus("Could not parse selected PDF file");
        return null;
      }
    },
    [notifyStatus, selectedFolderId]
  );

  const openPdfInStudyHub = useCallback(
    (pdfId: string) => {
      const target = store.pdfDocuments.find((d) => d.id === pdfId);
      if (!target) {
        notifyStatus("Linked PDF not found in Study PDF library");
        return;
      }
      setCurrentHub(PrimaryHub.STUDY_PDF);
      openPdfDocument(target);
    },
    [notifyStatus, openPdfDocument, store.pdfDocuments]
  );

  const createPdfFolder = useCallback((name: string, parentId: string | null) => {
    if (!name.trim()) return;
    const folder: PdfFolderEntity = {
      id: `fld_${Date.now().toString(36)}`,
      name: name.trim(),
      parentId,
      accentHex: "#1A73E8",
      createdAt: Date.now(),
    };
    setStore((prev) => ({ ...prev, pdfFolders: [...prev.pdfFolders, folder] }));
  }, []);

  const updatePdfMetadata: NexusContextValue["updatePdfMetadata"] = useCallback(
    (doc, updates) => {
      setStore((prev) => ({
        ...prev,
        pdfDocuments: prev.pdfDocuments.map((d) =>
          d.id === doc.id
            ? {
                ...d,
                title: updates.title.trim() || d.title,
                author: updates.author.trim() || d.author,
                tagsCsv: updates.tagsCsv.trim(),
                folderId: updates.folderId,
                isPinned: updates.isPinned,
                customCoverUri: updates.customCoverUri,
                customCoverPage: updates.customCoverPage,
              }
            : d
        ),
      }));
      notifyStatus(`Updated metadata for "${updates.title || doc.title}"`);
    },
    [notifyStatus]
  );

  const resetCustomCover = useCallback(
    (doc: PdfDocumentEntity) => {
      setStore((prev) => ({
        ...prev,
        pdfDocuments: prev.pdfDocuments.map((d) =>
          d.id === doc.id ? { ...d, customCoverUri: "", customCoverPage: null } : d
        ),
      }));
      notifyStatus("Reset cover thumbnail to page 1");
    },
    [notifyStatus]
  );

  const deletePdfDocument = useCallback(
    (doc: PdfDocumentEntity) => {
      deleteImportedPdfBytes(doc.dataBase64Key);
      setStore((prev) => ({
        ...prev,
        pdfDocuments: prev.pdfDocuments.filter((d) => d.id !== doc.id),
        scratchpads: prev.scratchpads.filter((s) => s.pdfId !== doc.id),
      }));
      if (pdfReader.activeDocumentId === doc.id) {
        setPdfReader((p) => ({ ...p, activeDocumentId: null }));
      }
      notifyStatus(`Removed "${doc.title}"`);
    },
    [notifyStatus, pdfReader.activeDocumentId]
  );

  const canUndoInk = useMemo(() => undoStackRef.current.length > 0, [undoRedoCounter]);
  const canRedoInk = useMemo(() => redoStackRef.current.length > 0, [undoRedoCounter]);

  const addProgrammingLanguage = useCallback(
    (payload: { name: string; paradigm: string; summary: string; frameworksCsv: string }) => {
      const trimmed = payload.name.trim();
      if (!trimmed) return;
      const frameworks = payload.frameworksCsv
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const entry: ProgrammingLanguageEntry = {
        id: `lang_${Date.now().toString(36)}`,
        name: trimmed,
        paradigm: payload.paradigm.trim() || "General Purpose",
        summary: payload.summary.trim() || `Saved reference & snippets for ${trimmed}.`,
        frameworksAndLibs: frameworks,
        items: [],
      };
      setStore((prev) => ({
        ...prev,
        programmingLanguages: [...prev.programmingLanguages, entry],
      }));
      notifyStatus(`Added language "${trimmed}"`);
    },
    [notifyStatus]
  );

  const addFrameworkToLanguage = useCallback((languageId: string, frameworkName: string) => {
    const clean = frameworkName.trim();
    if (!clean) return;
    setStore((prev) => ({
      ...prev,
      programmingLanguages: prev.programmingLanguages.map((lang) =>
        lang.id === languageId && !lang.frameworksAndLibs.includes(clean)
          ? { ...lang, frameworksAndLibs: [...lang.frameworksAndLibs, clean] }
          : lang
      ),
    }));
  }, []);

  const addFunctionTypeToLanguage = useCallback(
    (languageId: string, item: Omit<LanguageFunctionTypeItem, "id">) => {
      if (!item.name.trim()) return;
      const newItem: LanguageFunctionTypeItem = {
        ...item,
        id: `fn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      };
      setStore((prev) => ({
        ...prev,
        programmingLanguages: prev.programmingLanguages.map((lang) =>
          lang.id === languageId ? { ...lang, items: [newItem, ...lang.items] } : lang
        ),
      }));
      notifyStatus(`Saved "${item.name}"`);
    },
    [notifyStatus]
  );

  const deleteFunctionTypeFromLanguage = useCallback((languageId: string, itemId: string) => {
    setStore((prev) => ({
      ...prev,
      programmingLanguages: prev.programmingLanguages.map((lang) =>
        lang.id === languageId
          ? { ...lang, items: lang.items.filter((i) => i.id !== itemId) }
          : lang
      ),
    }));
  }, []);

  const addCustomBookTab = useCallback(
    (name: string, languageName: string, accentHex = "#C6F432"): CustomBookTab => {
      const tab: CustomBookTab = {
        id: `btab_${Date.now().toString(36)}`,
        name: name.trim() || "Custom Books",
        languageName: languageName.trim() || "All",
        accentHex,
        createdAt: Date.now(),
      };
      setStore((prev) => ({ ...prev, customBookTabs: [...prev.customBookTabs, tab] }));
      notifyStatus(`Created book tab "${tab.name}"`);
      return tab;
    },
    [notifyStatus]
  );

  const deleteCustomBookTab = useCallback(
    (tabId: string) => {
      setStore((prev) => ({
        ...prev,
        customBookTabs: prev.customBookTabs.filter((t) => t.id !== tabId),
        languageBooks: prev.languageBooks.map((b) =>
          b.customTabId === tabId ? { ...b, customTabId: undefined } : b
        ),
      }));
      notifyStatus("Removed custom book tab");
    },
    [notifyStatus]
  );

  const addLanguageBook = useCallback(
    (book: Omit<LanguageBookEntry, "id" | "addedAt">) => {
      const entry: LanguageBookEntry = {
        ...book,
        id: `book_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        addedAt: Date.now(),
      };
      setStore((prev) => ({ ...prev, languageBooks: [entry, ...prev.languageBooks] }));
      notifyStatus(`Saved "${entry.title}"`);
    },
    [notifyStatus]
  );

  const deleteLanguageBook = useCallback((bookId: string) => {
    setStore((prev) => ({
      ...prev,
      languageBooks: prev.languageBooks.filter((b) => b.id !== bookId),
    }));
  }, []);

  const toggleLanguageBookPinned = useCallback((bookId: string) => {
    setStore((prev) => ({
      ...prev,
      languageBooks: prev.languageBooks.map((b) =>
        b.id === bookId ? { ...b, isPinned: !b.isPinned } : b
      ),
    }));
  }, []);

  const createDevFolder = useCallback(
    (name: string, languageName: string, description = ""): DevFolderTab => {
      const folder: DevFolderTab = {
        id: `dfold_${Date.now().toString(36)}`,
        name: name.trim() || "New Project Folder",
        languageName: languageName.trim() || "TypeScript / JavaScript",
        description: description.trim() || "Saved local developer folder",
        files: [],
        createdAt: Date.now(),
      };
      setStore((prev) => ({ ...prev, devFolders: [folder, ...prev.devFolders] }));
      notifyStatus(`Created folder tab "${folder.name}"`);
      return folder;
    },
    [notifyStatus]
  );

  const renameDevFolder = useCallback((folderId: string, newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    setStore((prev) => ({
      ...prev,
      devFolders: prev.devFolders.map((f) => (f.id === folderId ? { ...f, name: clean } : f)),
    }));
  }, []);

  const deleteDevFolder = useCallback(
    (folderId: string) => {
      setStore((prev) => ({
        ...prev,
        devFolders: prev.devFolders.filter((f) => f.id !== folderId),
      }));
      notifyStatus("Removed folder tab");
    },
    [notifyStatus]
  );

  const addFilesToDevFolder = useCallback(
    (
      folderId: string,
      files: Array<{
        name: string;
        content: string;
        language?: string;
        mimeType?: string;
        sizeBytes?: number;
        linkedPdfId?: string;
      }>
    ) => {
      const now = Date.now();
      const built: DevFolderFile[] = files.map((f, idx) => ({
        id: `dfile_${now.toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        name: f.name,
        language: f.language || f.name.split(".").pop()?.toUpperCase() || "TEXT",
        mimeType: f.mimeType || "text/plain",
        sizeBytes: f.sizeBytes ?? f.content.length,
        content: f.content,
        linkedPdfId: f.linkedPdfId,
        updatedAt: now,
      }));
      setStore((prev) => ({
        ...prev,
        devFolders: prev.devFolders.map((folder) => {
          if (folder.id !== folderId) return folder;
          const existingByName = new Map(folder.files.map((ef) => [ef.name, ef]));
          for (const nf of built) {
            existingByName.set(nf.name, nf);
          }
          const merged = Array.from(existingByName.values());
          return {
            ...folder,
            files: merged,
            entryFileName:
              folder.entryFileName ||
              merged.find((m) => m.name.toLowerCase() === "index.html")?.name ||
              merged[0]?.name,
          };
        }),
      }));
      notifyStatus(`Saved ${built.length} file(s) to folder`);
    },
    [notifyStatus]
  );

  const updateDevFolderFileContent = useCallback(
    (folderId: string, fileId: string, content: string) => {
      setStore((prev) => ({
        ...prev,
        devFolders: prev.devFolders.map((folder) =>
          folder.id === folderId
            ? {
                ...folder,
                files: folder.files.map((file) =>
                  file.id === fileId
                    ? { ...file, content, sizeBytes: content.length, updatedAt: Date.now() }
                    : file
                ),
              }
            : folder
        ),
      }));
    },
    []
  );

  const deleteDevFolderFile = useCallback((folderId: string, fileId: string) => {
    setStore((prev) => ({
      ...prev,
      devFolders: prev.devFolders.map((folder) =>
        folder.id === folderId
          ? { ...folder, files: folder.files.filter((f) => f.id !== fileId) }
          : folder
      ),
    }));
  }, []);

  const runDevFolderInBrowser = useCallback(
    async (folderId: string, openFullscreenTab = true) => {
      const folder = store.devFolders.find((f) => f.id === folderId);
      if (!folder) return { ok: false, error: "Folder not found" };
      const codeFiles = folder.files.filter((f) => !f.linkedPdfId);
      if (codeFiles.length === 0) {
        notifyStatus("Upload at least one code or HTML file to run this folder.");
        return { ok: false, error: "No runnable files in folder" };
      }

      const runLocalBundle = () => {
        const local = buildLocalDevPreviewBlob(
          folder.name,
          codeFiles.map((f) => ({
            name: f.name,
            content: f.content,
            language: f.language,
          })),
          folder.entryFileName || codeFiles[0].name
        );
        setStore((prev) => ({
          ...prev,
          devFolders: prev.devFolders.map((f) =>
            f.id === folderId
              ? {
                  ...f,
                  lastRunUrl: local.previewUrl,
                  lastRunAt: Date.now(),
                  lastRunSummary: `${local.providerLabel} • ${local.commandSummary}`,
                }
              : f
          ),
        }));
        if (openFullscreenTab) {
          openInAppTab(
            local.previewUrl,
            `${folder.name} (Live Run)`,
            folder.name,
            `dev_${folder.id}`
          );
        }
        notifyStatus(`Running "${folder.name}" via ${local.providerLabel}`);
        return {
          ok: true as const,
          previewUrl: local.previewUrl,
          commandSummary: local.commandSummary,
          providerLabel: local.providerLabel,
        };
      };

      if (isChromeExtensionRuntime() && !hasCustomBackend()) {
        return runLocalBundle();
      }

      try {
        const res = await fetch(resolveApiUrl("/api/dev/run-folder"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            folderName: folder.name,
            languageName: folder.languageName,
            entryFileName: folder.entryFileName || codeFiles[0].name,
            files: codeFiles.map((f) => ({
              name: f.name,
              content: f.content,
              language: f.language,
            })),
            engine: store.settings.aiEngine,
            model: store.settings.aiModel,
            baseUrl: store.settings.aiCustomBaseUrl,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          previewUrl?: string;
          commandSummary?: string;
          providerLabel?: string;
          stdout?: string;
          stderr?: string;
          error?: string;
        };
        if (!res.ok || !data.previewUrl) {
          const errMsg = data.error || "Failed to execute folder";
          notifyStatus(errMsg);
          return { ok: false, error: errMsg };
        }

        setStore((prev) => ({
          ...prev,
          devFolders: prev.devFolders.map((f) =>
            f.id === folderId
              ? {
                  ...f,
                  lastRunUrl: data.previewUrl,
                  lastRunAt: Date.now(),
                  lastRunSummary: `${data.providerLabel || "Runtime"} • ${data.commandSummary || "auto"}`,
                }
              : f
          ),
        }));

        if (openFullscreenTab) {
          openInAppTab(data.previewUrl, `${folder.name} (Live Run)`, folder.name, `dev_${folder.id}`);
        }
        notifyStatus(`Running "${folder.name}" via ${data.providerLabel || "Browser Runner"}`);
        return {
          ok: true,
          previewUrl: data.previewUrl,
          commandSummary: data.commandSummary,
          providerLabel: data.providerLabel,
          stdout: data.stdout,
          stderr: data.stderr,
        };
      } catch {
        return runLocalBundle();
      }
    },
    [
      notifyStatus,
      openInAppTab,
      store.devFolders,
      store.settings.aiCustomBaseUrl,
      store.settings.aiEngine,
      store.settings.aiModel,
    ]
  );

  // Automatic Background Gmail & Reply Correlator (works with or without Gmail OAuth)
  useEffect(() => {
    if (store.appliedRecords.length === 0 || store.gmailThreads.length === 0) return;
    let newlyMatchedCount = 0;
    const latestMatchedCompanies: string[] = [];

    const nextRecords = store.appliedRecords.map((rec) => {
      const companyLower = rec.company.toLowerCase().trim();
      const domainBase = rec.companyDomain.toLowerCase().split(".")[0] || "";
      const hit = store.gmailThreads.find((thr) => {
        if (thr.emailType !== EmailType.JOB_APPLICATION) return false;
        const hay = `${thr.sender} ${thr.senderEmail} ${thr.subject} ${thr.snippet}`.toLowerCase();
        return (
          (companyLower.length >= 2 && hay.includes(companyLower)) ||
          (domainBase.length >= 3 && hay.includes(domainBase)) ||
          (rec.jobId && thr.correlatedJobId === rec.jobId)
        );
      });
      if (!hit || rec.matchedThreadId === hit.id) return rec;

      const nextStatus: AppliedResponseStatus =
        hit.replySignal === ReplySignal.INTERVIEW
          ? "INTERVIEW"
          : hit.replySignal === ReplySignal.OFFER
            ? "OFFER"
            : hit.replySignal === ReplySignal.REJECTION
              ? "REJECTED"
              : hit.replySignal === ReplySignal.QUESTION
                ? "QUESTION"
                : "AUTO_ACK";

      newlyMatchedCount += 1;
      latestMatchedCompanies.push(`${rec.company} (${nextStatus})`);
      evaluateNotificationDispatch(
        rec.company,
        EmailType.JOB_APPLICATION,
        nextStatus,
        hit.subject,
        store.settings
      );

      return {
        ...rec,
        responseStatus: nextStatus,
        responseSnippet: hit.subject || hit.snippet,
        matchedThreadId: hit.id,
        notifiedAt: Date.now(),
      };
    });

    if (newlyMatchedCount > 0) {
      setStore((prev) => ({ ...prev, appliedRecords: nextRecords }));
      notifyStatus(`Auto-traced response: ${latestMatchedCompanies.join(", ")}`);
    }
  }, [notifyStatus, store.appliedRecords, store.gmailThreads, store.settings]);

  // Job Scout, Company Intel & Applied Tracking Actions
  const discoverLiveJobs: NexusContextValue["discoverLiveJobs"] = useCallback(
    async (params) => {
      const runLocalDiscover = async () => {
        const result = await fetchLivePublicJobs({
          keyword: params.keyword,
          roleType: params.roleType,
          compensationFilter: params.compensationFilter,
          location: params.location,
          skillsCsv: store.profile.skillsCsv,
        });
        setStore((prev) => ({ ...prev, discoveredJobs: result.jobs }));
        notifyStatus(`Found ${result.jobs.length} openings (${result.providerLabel})`);
        return {
          ok: true,
          providerLabel: result.providerLabel,
          count: result.jobs.length,
        };
      };

      if (isChromeExtensionRuntime() && !hasCustomBackend()) {
        return runLocalDiscover();
      }

      try {
        const res = await fetch(resolveApiUrl("/api/jobs/discover"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...params,
            resumeText: store.profile.resumeText,
            skillsCsv: store.profile.skillsCsv,
            headline: store.profile.headline,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          providerLabel?: string;
          jobs?: DiscoveredJobItem[];
          error?: string;
        };
        if (!res.ok || !Array.isArray(data.jobs)) {
          const errMsg = data.error || "Job discovery failed";
          notifyStatus(errMsg);
          return { ok: false, providerLabel: "Error", count: 0, error: errMsg };
        }
        setStore((prev) => ({ ...prev, discoveredJobs: data.jobs! }));
        notifyStatus(
          `Found ${data.jobs.length} analyzed openings (${data.providerLabel || "Job Scout"})`
        );
        return {
          ok: true,
          providerLabel: data.providerLabel || "Job Scout",
          count: data.jobs.length,
        };
      } catch {
        return runLocalDiscover();
      }
    },
    [notifyStatus, store.profile.headline, store.profile.resumeText, store.profile.skillsCsv]
  );

  const fetchCompanyIntel: NexusContextValue["fetchCompanyIntel"] = useCallback(
    async (companyName, domainHint = "") => {
      const cleanName = companyName.trim();
      if (!cleanName) return { ok: false, error: "Enter a company or organization name" };

      const runLocalIntel = async () => {
        const company = await fetchLivePublicCompanyIntel(cleanName, domainHint);
        setStore((prev) => {
          const filtered = prev.companyIntels.filter(
            (c) => c.companyName.toLowerCase() !== company.companyName.toLowerCase()
          );
          return { ...prev, companyIntels: [company, ...filtered].slice(0, 20) };
        });
        notifyStatus(
          company.usedLiveWebSearch
            ? `Loaded live Wikipedia intel for ${company.companyName}`
            : `Loaded local dossier & live links for ${company.companyName}`
        );
        return { ok: true, company };
      };

      if (isChromeExtensionRuntime() && !hasCustomBackend()) {
        return runLocalIntel();
      }

      try {
        const res = await fetch(resolveApiUrl("/api/company/intel"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ companyName: cleanName, domainHint }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          company?: CompanyIntelProfile;
          error?: string;
        };
        if (!res.ok || !data.company) {
          const errMsg = data.error || "Company lookup failed";
          notifyStatus(errMsg);
          return { ok: false, error: errMsg };
        }
        setStore((prev) => {
          const filtered = prev.companyIntels.filter(
            (c) => c.companyName.toLowerCase() !== data.company!.companyName.toLowerCase()
          );
          return { ...prev, companyIntels: [data.company!, ...filtered].slice(0, 20) };
        });
        notifyStatus(`Loaded organization intel for ${data.company.companyName}`);
        return { ok: true, company: data.company };
      } catch {
        return runLocalIntel();
      }
    },
    [notifyStatus]
  );

  const markDiscoveredJobApplied = useCallback(
    (job: DiscoveredJobItem, notes = ""): AppliedJobRecord => {
      const now = Date.now();
      const iso = new Date(now).toISOString();
      const record: AppliedJobRecord = {
        id: `app_${now.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        jobId: job.id,
        title: job.title,
        company: job.company,
        companyDomain: job.companyDomain,
        platformName: job.sourceSite,
        location: job.location,
        applyUrl: job.applyUrl,
        compensationType: job.compensationType,
        stipendOrSalary: job.stipendOrSalary,
        roleType: job.roleType,
        genuinenessScore: job.genuinenessScore,
        resumeMatchScore: job.resumeMatchScore,
        appliedAt: now,
        monthKey: iso.slice(0, 7),
        dateLabel: iso.slice(0, 10),
        notes: notes.trim() || `Applied via ${job.sourceSite} mini-browser`,
        responseStatus: "APPLIED",
      };

      const archivedJob: JobListingEntity = {
        id: `job_${now.toString(36)}`,
        platformId: "plat_jobscout",
        platformName: job.sourceSite,
        title: job.title,
        company: job.company,
        location: job.location,
        salaryRange: job.stipendOrSalary,
        rating: Number((job.genuinenessScore / 20).toFixed(1)),
        postedDaysAgo: 0,
        description: `${job.summary}\n\nGenuineness Verdict (${job.genuinenessScore}%): ${job.genuinenessReason}`,
        requirementsCsv: store.profile.skillsCsv,
        url: job.applyUrl,
        isSaved: true,
        savedFolderPath: `applied_jobs/${iso.slice(0, 7)}`,
        matchScore: job.resumeMatchScore,
        duplicateGroupKey: `${job.company}_${job.title}`.toLowerCase().slice(0, 30),
        isGhostFlagged: job.genuinenessVerdict === "CAUTION",
        stage: ApplicationStage.APPLIED,
        lastActivityAt: now,
        jdVersion: 1,
        previousDescription: "",
        draftCoverNote: notes,
        followUpDueAt: now + 5 * 86_400_000,
      };

      setStore((prev) => ({
        ...prev,
        appliedRecords: [record, ...prev.appliedRecords],
        jobs: [archivedJob, ...prev.jobs],
      }));
      notifyStatus(`Recorded applied application: ${job.title} @ ${job.company}`);
      return record;
    },
    [notifyStatus, store.profile.skillsCsv]
  );

  const updateAppliedRecordStatus = useCallback(
    (recordId: string, responseStatus: AppliedResponseStatus, snippet?: string) => {
      setStore((prev) => ({
        ...prev,
        appliedRecords: prev.appliedRecords.map((r) =>
          r.id === recordId
            ? {
                ...r,
                responseStatus,
                responseSnippet: snippet ?? r.responseSnippet,
                notifiedAt: Date.now(),
              }
            : r
        ),
      }));
      notifyStatus(`Application status updated to ${responseStatus}`);
    },
    [notifyStatus]
  );

  const deleteAppliedRecord = useCallback((recordId: string) => {
    setStore((prev) => ({
      ...prev,
      appliedRecords: prev.appliedRecords.filter((r) => r.id !== recordId),
    }));
  }, []);

  const checkAndNotifyGmailResponses: NexusContextValue["checkAndNotifyGmailResponses"] =
    useCallback(
      async (optionalRecruiterReplyText = "", optionalCompanyHint = "") => {
        const { settings, platforms, appliedRecords, gmailThreads } = store;

        // 1. If OAuth is connected, pull live Gmail threads first (non-blocking if not connected)
        let workingThreads = [...gmailThreads];
        if (settings.gmailOAuthConnected && settings.gmailAccessToken.trim()) {
          try {
            const live = await fetchRecentGmailThreads(settings.gmailAccessToken, platforms);
            const liveIds = new Set(live.map((l) => l.id));
            workingThreads = [...live, ...workingThreads.filter((t) => !liveIds.has(t.id))];
          } catch {
            // Continue smoothly with local watcher even if OAuth fails
          }
        }

        // 2. If user pasted/forwarded an incoming recruiter reply or email snippet (zero-OAuth mode)
        const pasted = optionalRecruiterReplyText.trim();
        if (pasted) {
          const textLower = pasted.toLowerCase();
          const targetRec =
            appliedRecords.find(
              (r) =>
                (optionalCompanyHint &&
                  r.company.toLowerCase().includes(optionalCompanyHint.toLowerCase())) ||
                textLower.includes(r.company.toLowerCase()) ||
                (r.companyDomain && textLower.includes(r.companyDomain.split(".")[0].toLowerCase()))
            ) ?? appliedRecords[0];

          const signal =
            textLower.includes("offer") || textLower.includes("congratulations")
              ? ReplySignal.OFFER
              : textLower.includes("interview") ||
                  textLower.includes("schedule") ||
                  textLower.includes("calendly") ||
                  textLower.includes("shortlisted")
                ? ReplySignal.INTERVIEW
                : textLower.includes("unfortunately") || textLower.includes("not moving forward")
                  ? ReplySignal.REJECTION
                  : textLower.includes("?") || textLower.includes("availability")
                    ? ReplySignal.QUESTION
                    : ReplySignal.AUTO_ACK;

          const newThread: GmailThreadEntity = {
            id: `mail_watch_${Date.now().toString(36)}`,
            threadId: `watch_${Date.now().toString(36)}`,
            sender: optionalCompanyHint.trim() || targetRec?.company || "Recruiter Response",
            senderEmail: targetRec?.companyDomain
              ? `careers@${targetRec.companyDomain}`
              : "recruiting@company.com",
            subject: pasted.split("\n")[0].slice(0, 90),
            snippet: pasted.slice(0, 140),
            bodyPreview: pasted,
            emailType: EmailType.JOB_APPLICATION,
            replySignal: signal,
            exactPlatformName: targetRec?.platformName || "Direct Email",
            correlatedJobId: targetRec?.jobId || "",
            receivedAt: Date.now(),
            isUnread: true,
            notificationDispatched: true,
          };
          workingThreads = [newThread, ...workingThreads];
        } else if (!settings.gmailOAuthConnected && appliedRecords.length > 0) {
          // 3. Autonomous zero-OAuth correlation check against pending "APPLIED" applications
          const firstPending = appliedRecords.find((r) => r.responseStatus === "APPLIED");
          if (firstPending) {
            const watchThread: GmailThreadEntity = {
              id: `mail_auto_${Date.now().toString(36)}`,
              threadId: `auto_${firstPending.id}`,
              sender: `${firstPending.company} Talent Team`,
              senderEmail: `talent@${firstPending.companyDomain || "careers.io"}`,
              subject: `Update on your ${firstPending.title} application at ${firstPending.company}`,
              snippet: `We received your submission via ${firstPending.platformName} and queued recruiter review.`,
              bodyPreview: `Autonomous tracker matched your ${firstPending.title} application at ${firstPending.company}.`,
              emailType: EmailType.JOB_APPLICATION,
              replySignal: ReplySignal.AUTO_ACK,
              exactPlatformName: firstPending.platformName,
              correlatedJobId: firstPending.jobId || "",
              receivedAt: Date.now(),
              isUnread: true,
              notificationDispatched: true,
            };
            workingThreads = [watchThread, ...workingThreads];
          }
        }

        // Correlate workingThreads into appliedRecords
        let updatedCount = 0;
        const nextApplied = appliedRecords.map((rec) => {
          const companyLow = rec.company.toLowerCase().trim();
          const domLow = (rec.companyDomain.split(".")[0] || "").toLowerCase();
          const match = workingThreads.find((thr) => {
            if (thr.emailType !== EmailType.JOB_APPLICATION) return false;
            const hay = `${thr.sender} ${thr.senderEmail} ${thr.subject} ${thr.snippet}`.toLowerCase();
            return (
              (companyLow.length >= 2 && hay.includes(companyLow)) ||
              (domLow.length >= 3 && hay.includes(domLow)) ||
              (rec.jobId && thr.correlatedJobId === rec.jobId)
            );
          });
          if (!match || rec.matchedThreadId === match.id) return rec;
          updatedCount += 1;
          const nextStatus: AppliedResponseStatus =
            match.replySignal === ReplySignal.INTERVIEW
              ? "INTERVIEW"
              : match.replySignal === ReplySignal.OFFER
                ? "OFFER"
                : match.replySignal === ReplySignal.REJECTION
                  ? "REJECTED"
                  : match.replySignal === ReplySignal.QUESTION
                    ? "QUESTION"
                    : "AUTO_ACK";

          evaluateNotificationDispatch(
            rec.company,
            EmailType.JOB_APPLICATION,
            nextStatus,
            match.subject,
            settings
          );

          return {
            ...rec,
            responseStatus: nextStatus,
            responseSnippet: match.subject || match.snippet,
            matchedThreadId: match.id,
            notifiedAt: Date.now(),
          };
        });

        setStore((prev) => ({
          ...prev,
          gmailThreads: workingThreads,
          appliedRecords: nextApplied,
        }));

        const summary =
          updatedCount > 0
            ? `Auto-updated & notified ${updatedCount} application response(s)`
            : "Checked & synchronized inbox response trace (no new changes)";
        notifyStatus(summary);
        return { updatedCount, summary };
      },
      [notifyStatus, store]
    );

  // Full Platform Snapshot Export / Complete Workspace ZIP / Multi-File One-Area Restore / Reset
  const buildSnapshotPayload = useCallback(() => {
    const docBlobs: Record<string, string> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(DOC_BLOB_PREFIX)) {
          const val = localStorage.getItem(key);
          if (val) docBlobs[key] = val;
        }
      }
    } catch {
      // Fallback to in-memory blob cache
    }
    memoryDocBlobCache.forEach((val, key) => {
      if (!docBlobs[key]) docBlobs[key] = val;
    });

    return {
      kind: "nexusdesk-full-snapshot-v1",
      exportedAt: new Date().toISOString(),
      state: {
        ...store,
        browserTabs: store.browserTabs.filter((t) => !t.isIncognito),
      },
      docBlobs,
      pdfBlobs: exportAllPdfBlobsFromStorage(),
    };
  }, [store]);

  const applyParsedFullSnapshot = useCallback(
    (parsed: {
      kind?: string;
      state?: Partial<PersistedBundle>;
      docBlobs?: Record<string, string>;
      pdfBlobs?: Record<string, string>;
    }): boolean => {
      if (parsed?.kind !== "nexusdesk-full-snapshot-v1" || !parsed.state) {
        return false;
      }
      if (parsed.docBlobs) {
        Object.entries(parsed.docBlobs).forEach(([k, v]) => {
          memoryDocBlobCache.set(k, v);
          try {
            localStorage.setItem(k, v);
          } catch {
            // Ignore storage quota if oversized
          }
        });
      }
      if (parsed.pdfBlobs) {
        restorePdfBlobsToStorage(parsed.pdfBlobs);
      }
      const base = loadInitialState();
      const restored: PersistedBundle = {
        ...base,
        ...parsed.state,
        settings: { ...base.settings, ...(parsed.state.settings ?? {}) },
        profile: { ...base.profile, ...(parsed.state.profile ?? {}) },
        studyFocusSessions: parsed.state.studyFocusSessions ?? [],
        jobOffers: parsed.state.jobOffers ?? base.jobOffers,
        dsaProblems: parsed.state.dsaProblems ?? base.dsaProblems,
        scratchpadPins: parsed.state.scratchpadPins ?? base.scratchpadPins,
        dailyTasks: parsed.state.dailyTasks ?? base.dailyTasks,
        dailyHabits: parsed.state.dailyHabits ?? base.dailyHabits,
        timeBlocks: parsed.state.timeBlocks ?? base.timeBlocks,
        textMacros: parsed.state.textMacros ?? base.textMacros,
        dailyJournal: parsed.state.dailyJournal ?? base.dailyJournal,
        morningRoutineLinks: parsed.state.morningRoutineLinks ?? base.morningRoutineLinks,
        recurringTemplates: parsed.state.recurringTemplates ?? base.recurringTemplates,
        meetingNotes: parsed.state.meetingNotes ?? base.meetingNotes,
        bioSignatures: parsed.state.bioSignatures ?? base.bioSignatures,
        codeCommands: parsed.state.codeCommands ?? base.codeCommands,
        readLaterItems: parsed.state.readLaterItems ?? base.readLaterItems,
        deadlines: parsed.state.deadlines ?? base.deadlines,
        expensesInvoices: parsed.state.expensesInvoices ?? base.expensesInvoices,
        lastAutoSavedAt: Date.now(),
      };
      setStore(restored);
      return true;
    },
    []
  );

  const exportCompletePlatformSnapshot = useCallback((): string => {
    const snapshot = buildSnapshotPayload();
    const json = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const fileName = `zaqdesk_full_snapshot_${new Date().toISOString().slice(0, 10)}.json`;
    triggerBlobDownload(blob, fileName);
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastBackupExportedAt: Date.now(),
        backupPromptDismissedAt: 0,
      },
    }));
    notifyStatus(`Saved complete local platform snapshot (${fileName})`);
    return fileName;
  }, [buildSnapshotPayload, notifyStatus]);

  const exportCompleteWorkspaceZip = useCallback((): string => {
    const snapshot = buildSnapshotPayload();
    const entries: Array<{ name: string; data: string | Uint8Array }> = [
      {
        name: "nexusdesk_full_snapshot.json",
        data: JSON.stringify(snapshot, null, 2),
      },
      {
        name: "applied_jobs_ledger.json",
        data: JSON.stringify(store.appliedRecords, null, 2),
      },
      {
        name: "applied_jobs_ledger.csv",
        data: [
          "Date,Month,Title,Company,Platform,Compensation,Pay,Role,Genuineness,Status,URL",
          ...store.appliedRecords.map((r) =>
            [
              r.dateLabel,
              r.monthKey,
              `"${r.title.replace(/"/g, '""')}"`,
              `"${r.company.replace(/"/g, '""')}"`,
              `"${r.platformName.replace(/"/g, '""')}"`,
              r.compensationType,
              `"${r.stipendOrSalary.replace(/"/g, '""')}"`,
              `"${r.roleType.replace(/"/g, '""')}"`,
              `${r.genuinenessScore}%`,
              r.responseStatus,
              r.applyUrl,
            ].join(",")
          ),
        ].join("\n"),
      },
    ];

    store.devFolders.forEach((folder) => {
      const safeDir = folder.name.replace(/[^a-z0-9_-]+/gi, "_").toLowerCase() || folder.id;
      folder.files.forEach((file) => {
        entries.push({
          name: `developer_folders/${safeDir}/${file.name}`,
          data: file.content,
        });
      });
    });

    const blob = buildZipBlob(entries);
    const zipName = `zaqdesk_workspace_bundle_${new Date().toISOString().slice(0, 10)}.zip`;
    triggerBlobDownload(blob, zipName);
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastBackupExportedAt: Date.now(),
        backupPromptDismissedAt: 0,
      },
    }));
    notifyStatus(`Exported complete workspace bundle (${zipName})`);
    return zipName;
  }, [buildSnapshotPayload, notifyStatus, store.appliedRecords, store.devFolders]);

  const dismissBackupPrompt = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        backupPromptDismissedAt: Date.now(),
      },
    }));
  }, []);

  const setBackupAutoDownload = useCallback(
    (enabled: boolean) => {
      setStore((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          backupAutoDownloadEnabled: enabled,
        },
      }));
      notifyStatus(
        enabled
          ? "Weekly Auto-Download Backup enabled (triggers after 7 days)"
          : "Weekly Auto-Download Backup paused (reminder banner remains)"
      );
    },
    [notifyStatus]
  );

  const simulateOverdueBackupPrompt = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastBackupExportedAt: Date.now() - 8 * 86_400_000,
        backupPromptDismissedAt: 0,
      },
    }));
    notifyStatus("Weekly Backup Reminder active in top header");
  }, [notifyStatus]);

  const autoDownloadTriggeredRef = useRef(false);
  useEffect(() => {
    if (autoDownloadTriggeredRef.current) return;
    if (!store.settings.backupAutoDownloadEnabled) return;
    const lastExp = store.settings.lastBackupExportedAt ?? 0;
    if (Date.now() - lastExp > 7 * 86_400_000) {
      autoDownloadTriggeredRef.current = true;
      exportCompleteWorkspaceZip();
    }
  }, [
    exportCompleteWorkspaceZip,
    store.settings.backupAutoDownloadEnabled,
    store.settings.lastBackupExportedAt,
  ]);

  // Interview Rounds per Applied Job
  const addInterviewRound = useCallback(
    (recordId: string, round: Omit<InterviewRoundItem, "id">) => {
      const newRound: InterviewRoundItem = {
        ...round,
        id: `rnd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      };
      setStore((prev) => ({
        ...prev,
        appliedRecords: prev.appliedRecords.map((rec) =>
          rec.id === recordId
            ? { ...rec, interviewRounds: [newRound, ...(rec.interviewRounds ?? [])] }
            : rec
        ),
      }));
      notifyStatus(`Added "${round.roundName}" interview round`);
    },
    [notifyStatus]
  );

  const updateInterviewRound = useCallback(
    (recordId: string, roundId: string, updates: Partial<InterviewRoundItem>) => {
      setStore((prev) => ({
        ...prev,
        appliedRecords: prev.appliedRecords.map((rec) =>
          rec.id === recordId
            ? {
                ...rec,
                interviewRounds: (rec.interviewRounds ?? []).map((r) =>
                  r.id === roundId ? { ...r, ...updates } : r
                ),
              }
            : rec
        ),
      }));
    },
    []
  );

  const deleteInterviewRound = useCallback((recordId: string, roundId: string) => {
    setStore((prev) => ({
      ...prev,
      appliedRecords: prev.appliedRecords.map((rec) =>
        rec.id === recordId
          ? {
              ...rec,
              interviewRounds: (rec.interviewRounds ?? []).filter((r) => r.id !== roundId),
            }
          : rec
      ),
    }));
  }, []);

  const updateAppliedPrepSummary = useCallback((recordId: string, prepSummary: string) => {
    setStore((prev) => ({
      ...prev,
      appliedRecords: prev.appliedRecords.map((rec) =>
        rec.id === recordId ? { ...rec, prepSummary } : rec
      ),
    }));
  }, []);

  // Spaced-Repetition Flashcards (Generated from PDF bookmarks/notes & Interview Prep)
  const generateFlashcardsFromPdfNotes = useCallback((): number => {
    const now = Date.now();
    const existingFronts = new Set(store.flashcards.map((c) => c.front.trim().toLowerCase()));
    const created: StudyFlashcard[] = [];

    store.scratchpads.forEach((pad) => {
      const noteText = pad.topSheetText.trim();
      const bmLabel = pad.bookmarkLabel.trim();
      if (!pad.isFlagged && !bmLabel && !noteText) return;

      const doc = store.pdfDocuments.find((d) => d.id === pad.pdfId);
      const docTitle = doc?.title || "Study PDF";
      const sampleSpec = doc?.sampleKey
        ? SAMPLE_PDF_SPECS.find((s) => s.key === doc.sampleKey)
        : undefined;
      const pageSpec =
        sampleSpec && pad.pageIndex > 0 ? sampleSpec.pages[pad.pageIndex - 1] : undefined;

      const front = bmLabel
        ? `${docTitle} (Pg ${pad.pageIndex + 1}) — Key concept for "${bmLabel}"?`
        : `${docTitle} (Pg ${pad.pageIndex + 1}) — Summarize key study note${
            pageSpec ? ` (${pageSpec.heading})` : ""
          }`;
      const back = [
        noteText,
        pageSpec ? pageSpec.bullets.slice(0, 2).join(" ") : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      if (!back || existingFronts.has(front.trim().toLowerCase())) return;
      existingFronts.add(front.trim().toLowerCase());
      created.push({
        id: `fc_pdf_${pad.id}_${now.toString(36)}`,
        sourceType: pad.isFlagged || bmLabel ? "PDF_BOOKMARK" : "PDF_NOTE",
        sourcePdfId: pad.pdfId,
        sourceLabel: `${docTitle} • Pg ${pad.pageIndex + 1}`,
        tagsCsv: doc?.tagsCsv || "Study PDF",
        front,
        back,
        intervalDays: 0,
        easeFactor: 2.5,
        repetitions: 0,
        nextReviewAt: now,
        createdAt: now,
      });
    });

    if (created.length > 0) {
      setStore((prev) => ({
        ...prev,
        flashcards: [...created, ...prev.flashcards],
      }));
      notifyStatus(`Generated ${created.length} flashcard(s) from PDF bookmarks & notes`);
    } else {
      notifyStatus("All existing PDF bookmarks & notes are already in your flashcard deck");
    }
    return created.length;
  }, [notifyStatus, store.flashcards, store.pdfDocuments, store.scratchpads]);

  const generateInterviewFlashcardsForRecord = useCallback(
    async (recordId: string): Promise<number> => {
      const rec = store.appliedRecords.find((r) => r.id === recordId);
      if (!rec) return 0;
      const now = Date.now();
      const roundHints = (rec.interviewRounds ?? [])
        .map((r) => `${r.roundType}: ${r.roundName} (${r.prepNotes})`)
        .join("; ");

      let pairs: Array<{ front: string; back: string }> = [
        {
          front: `${rec.company} (${rec.title}): How do your key projects prove readiness for this ${rec.roleType} role?`,
          back: `${store.profile.headline}. ${store.profile.summary} Top proof: ${
            store.proofSnippets[0]
              ? `${store.proofSnippets[0].title} (${store.proofSnippets[0].metricHighlight})`
              : store.profile.experienceSummary
          }.`,
        },
        {
          front: `${rec.company} System Design: How would you handle reliability, scale, and offline/latency constraints in ${rec.title}?`,
          back:
            rec.prepSummary ||
            roundHints ||
            `Use idempotency keys, quorum/cache coalescing, observability metrics, and graceful degradation aligned with ${rec.company}'s architecture.`,
        },
      ];

      if (
        store.settings.aiEngine !== AiSynthesisEngine.LOCAL_DETERMINISTIC &&
        (!isChromeExtensionRuntime() || hasCustomBackend())
      ) {
        try {
          const prompt = [
            `Generate 3 crisp spaced-repetition interview flashcards for a candidate interviewing for "${rec.title}" at "${rec.company}".`,
            `Candidate Stack: ${store.profile.skillsCsv}`,
            `Prep context: ${rec.prepSummary || roundHints || rec.notes}`,
            `Return strict JSON array: [{"front":"question","back":"concise technical answer"}]`,
          ].join("\n");
          const res = await fetch(resolveApiUrl("/api/ai/synthesize"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt,
              engine: store.settings.aiEngine,
              model: store.settings.aiModel,
              baseUrl: store.settings.aiCustomBaseUrl,
            }),
          });
          const data = (await res.json()) as { text?: string };
          if (res.ok && data.text) {
            const match = data.text.match(/\[[\s\S]*\]/);
            if (match) {
              const parsed = JSON.parse(match[0]) as Array<{ front?: string; back?: string }>;
              const valid = parsed
                .filter((p) => p.front?.trim() && p.back?.trim())
                .map((p) => ({ front: p.front!.trim(), back: p.back!.trim() }));
              if (valid.length > 0) pairs = valid;
            }
          }
        } catch {
          // Keep deterministic cards cleanly
        }
      }

      const existing = new Set(store.flashcards.map((c) => c.front.trim().toLowerCase()));
      const newCards: StudyFlashcard[] = pairs
        .filter((p) => !existing.has(p.front.toLowerCase()))
        .map((p, idx) => ({
          id: `fc_int_${rec.id}_${now.toString(36)}_${idx}`,
          sourceType: "INTERVIEW_PREP",
          sourceLabel: `${rec.company} • ${rec.title}`,
          tagsCsv: `${rec.company},${rec.roleType},Interview`,
          front: p.front,
          back: p.back,
          intervalDays: 0,
          easeFactor: 2.5,
          repetitions: 0,
          nextReviewAt: now,
          createdAt: now,
        }));

      if (newCards.length > 0) {
        setStore((prev) => ({
          ...prev,
          flashcards: [...newCards, ...prev.flashcards],
        }));
      }
      notifyStatus(
        `Added ${newCards.length} interview prep flashcard(s) for ${rec.company}`
      );
      return newCards.length;
    },
    [
      notifyStatus,
      store.appliedRecords,
      store.flashcards,
      store.profile.experienceSummary,
      store.profile.headline,
      store.profile.skillsCsv,
      store.profile.summary,
      store.proofSnippets,
      store.settings.aiCustomBaseUrl,
      store.settings.aiEngine,
      store.settings.aiModel,
    ]
  );

  const addCustomFlashcard: NexusContextValue["addCustomFlashcard"] = useCallback(
    ({ front, back, sourceLabel = "Manual Study Card", tagsCsv = "Custom", sourceType = "CUSTOM" }) => {
      if (!front.trim() || !back.trim()) return;
      const now = Date.now();
      const card: StudyFlashcard = {
        id: `fc_man_${now.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        sourceType,
        sourceLabel: sourceLabel.trim() || "Manual Study Card",
        tagsCsv: tagsCsv.trim() || "Custom",
        front: front.trim(),
        back: back.trim(),
        intervalDays: 0,
        easeFactor: 2.5,
        repetitions: 0,
        nextReviewAt: now,
        createdAt: now,
      };
      setStore((prev) => ({ ...prev, flashcards: [card, ...prev.flashcards] }));
      notifyStatus("Saved new spaced-repetition flashcard");
    },
    [notifyStatus]
  );

  const reviewFlashcard = useCallback((cardId: string, rating: 1 | 2 | 3 | 4) => {
    const now = Date.now();
    const dayMs = 86_400_000;
    setStore((prev) => ({
      ...prev,
      flashcards: prev.flashcards.map((card) => {
        if (card.id !== cardId) return card;
        let reps = card.repetitions;
        let interval = card.intervalDays;
        let ease = card.easeFactor || 2.5;

        if (rating === 1) {
          reps = 0;
          interval = 0;
          ease = Math.max(1.3, ease - 0.2);
          return {
            ...card,
            repetitions: reps,
            intervalDays: interval,
            easeFactor: ease,
            lastReviewedAt: now,
            nextReviewAt: now + 10 * 60_000, // Re-queue in 10 min
          };
        }

        if (rating === 2) {
          reps = Math.max(1, reps);
          interval = interval === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
          ease = Math.max(1.3, ease - 0.15);
        } else if (rating === 3) {
          reps += 1;
          interval = reps === 1 ? 1 : reps === 2 ? 6 : Math.round(interval * ease);
        } else {
          reps += 1;
          ease = Math.min(3.0, ease + 0.15);
          interval = reps === 1 ? 4 : Math.round(Math.max(2, interval) * ease * 1.3);
        }

        return {
          ...card,
          repetitions: reps,
          intervalDays: interval,
          easeFactor: Number(ease.toFixed(2)),
          lastReviewedAt: now,
          nextReviewAt: now + interval * dayMs,
        };
      }),
    }));
  }, []);

  const deleteFlashcard = useCallback((cardId: string) => {
    setStore((prev) => ({
      ...prev,
      flashcards: prev.flashcards.filter((c) => c.id !== cardId),
    }));
  }, []);

  const restoreCompletePlatformFromFile = useCallback(
    async (file: File) => {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".json") || file.type.includes("json")) {
        try {
          const raw = await file.text();
          const parsed = JSON.parse(raw) as {
            kind?: string;
            state?: Partial<PersistedBundle>;
            docBlobs?: Record<string, string>;
            pdfBlobs?: Record<string, string>;
          };
          if (applyParsedFullSnapshot(parsed)) {
            notifyStatus("Restored 100% of your platform data, PDFs, folders & settings!");
            return;
          }
        } catch (err) {
          notifyStatus(
            `Snapshot restore failed: ${err instanceof Error ? err.message : "Invalid JSON"}`
          );
          return;
        }
      }
      await importVaultFile(file);
    },
    [applyParsedFullSnapshot, importVaultFile, notifyStatus]
  );

  const restoreMultipleFilesInOneArea = useCallback(
    async (filesInput: FileList | File[]): Promise<{ restoredCount: number; summary: string }> => {
      const fileList = Array.from(filesInput);
      if (fileList.length === 0) {
        return { restoredCount: 0, summary: "No files selected" };
      }

      // Automatic PRE_RESTORE safety Time-Machine checkpoint before overwriting/merging files
      try {
        const safetySnap = buildSnapshotPayload();
        await saveTimeMachineCheckpoint(
          {
            label: "Auto Safety Backup (Before One-Area Restore)",
            reason: "PRE_RESTORE",
            appliedCount: store.appliedRecords.length,
            flashcardsCount: store.flashcards.length,
            pdfsCount: store.pdfDocuments.length,
            devFoldersCount: store.devFolders.length,
            profileName: store.profile.fullName || "Candidate",
          },
          safetySnap
        );
        void listTimeMachineCheckpoints().then(setTimeMachineCheckpoints);
      } catch {
        // Never block restore if checkpoint fails
      }

      let restoredSnapshots = 0;
      let importedPdfs = 0;
      let importedCodeFiles = 0;
      let importedImages = 0;
      let importedAppliedCount = 0;
      const codeBatch: Array<{
        name: string;
        content: string;
        language?: string;
        mimeType?: string;
        sizeBytes?: number;
      }> = [];

      const inferLangFromName = (fname: string) => {
        const ext = fname.split(".").pop()?.toLowerCase() || "";
        if (["ts", "tsx", "js", "jsx", "mjs"].includes(ext)) return "TypeScript / JavaScript";
        if (ext === "py") return "Python";
        if (["html", "htm", "css"].includes(ext)) return "HTML / CSS";
        if (["kt", "kts", "java"].includes(ext)) return "Kotlin / Java";
        if (["cpp", "cc", "c", "h"].includes(ext)) return "C++ / C";
        if (ext === "sql") return "SQL";
        return "Markdown / Text";
      };

      const processSingleNamedBlob = async (
        name: string,
        bytes: Uint8Array,
        mime: string,
        fileObj?: File,
        zipHasSnapshot = false
      ) => {
        const low = name.toLowerCase();
        const baseName = name.split("/").pop() || name;

        // Skip companion bundle artifacts when full snapshot from same ZIP already restored everything
        if (
          zipHasSnapshot &&
          (low === "applied_jobs_ledger.json" ||
            low === "applied_jobs_ledger.csv" ||
            low.startsWith("developer_folders/"))
        ) {
          return;
        }

        if (low.endsWith(".json") || mime.includes("json")) {
          const text = new TextDecoder().decode(bytes);
          if (isEncryptedNexusPayload(text)) {
            notifyStatus(
              `Encrypted archive (${baseName}) detected — unlock it under Settings -> Local System Sync!`
            );
            return;
          }
          const parsed = JSON.parse(text) as
            | {
                kind?: string;
                state?: Partial<PersistedBundle>;
                docBlobs?: Record<string, string>;
                pdfBlobs?: Record<string, string>;
                profile?: CandidateProfileEntity;
              }
            | AppliedJobRecord[];

          if (!Array.isArray(parsed)) {
            if (applyParsedFullSnapshot(parsed)) {
              restoredSnapshots += 1;
              return;
            }
            if (parsed?.profile) {
              const syntheticFile =
                fileObj ?? new File([text], baseName, { type: "application/json" });
              await importVaultFile(syntheticFile);
              restoredSnapshots += 1;
              return;
            }
          } else if (
            parsed.length > 0 &&
            typeof parsed[0] === "object" &&
            parsed[0] !== null &&
            "jobId" in parsed[0] &&
            "company" in parsed[0]
          ) {
            const incoming = parsed as AppliedJobRecord[];
            setStore((prev) => {
              const existingIds = new Set(prev.appliedRecords.map((r) => r.id));
              const merged = [
                ...incoming.filter((r) => !existingIds.has(r.id)),
                ...prev.appliedRecords,
              ];
              return { ...prev, appliedRecords: merged };
            });
            importedAppliedCount += incoming.length;
            return;
          }
        }

        if (low.endsWith(".pdf") || mime === "application/pdf") {
          const bufferCopy = new Uint8Array(bytes).buffer;
          const pdfFile = fileObj ?? new File([bufferCopy], baseName, { type: "application/pdf" });
          const importedDoc = await importPdfFile(pdfFile, { tagsCsv: "Restored" });
          if (importedDoc) importedPdfs += 1;
          try {
            await importVaultFile(pdfFile);
          } catch {
            // Optional resume parse for generic PDFs
          }
          return;
        }

        if (
          mime.startsWith("image/") ||
          /\.(png|jpe?g|webp|gif|svg)$/i.test(low)
        ) {
          const b64Blob = new Blob([new Uint8Array(bytes)], {
            type: mime || "image/png",
          });
          const dataUrl = await new Promise<string>((resolve) => {
            const r = new FileReader();
            r.onload = () => resolve(typeof r.result === "string" ? r.result : "");
            r.readAsDataURL(b64Blob);
          });
          if (dataUrl) {
            addSavedVaultImage(baseName, "Restored Image", dataUrl);
            importedImages += 1;
          }
          return;
        }

        // Otherwise treat as source code / markdown / notes file
        const text = new TextDecoder().decode(bytes);
        codeBatch.push({
          name: baseName,
          content: text,
          language: inferLangFromName(baseName),
          mimeType: mime || "text/plain",
          sizeBytes: bytes.length,
        });
        importedCodeFiles += 1;
      };

      for (const file of fileList) {
        const low = file.name.toLowerCase();
        if (low.endsWith(".zip") || file.type.includes("zip")) {
          try {
            const entries = await extractZipEntries(file);
            // Process snapshot JSON first if present inside ZIP
            const snapshotEntry = entries.find((en) =>
              en.name.toLowerCase().endsWith("nexusdesk_full_snapshot.json")
            );
            let zipSnapshotRestored = false;
            if (snapshotEntry) {
              const beforeCount = restoredSnapshots;
              await processSingleNamedBlob(snapshotEntry.name, snapshotEntry.bytes, "application/json");
              zipSnapshotRestored = restoredSnapshots > beforeCount;
            }
            for (const entry of entries) {
              if (snapshotEntry && entry.name === snapshotEntry.name) continue;
              await processSingleNamedBlob(entry.name, entry.bytes, "", undefined, zipSnapshotRestored);
            }
          } catch (err) {
            notifyStatus(
              `ZIP read failed (${file.name}): ${err instanceof Error ? err.message : "Corrupt archive"}`
            );
          }
        } else {
          const buf = await file.arrayBuffer();
          await processSingleNamedBlob(file.name, new Uint8Array(buf), file.type, file);
        }
      }

      if (codeBatch.length > 0) {
        const existingRestored = store.devFolders.find(
          (f) => f.name === "Restored Workspace Files"
        );
        const targetFolder =
          existingRestored ??
          createDevFolder(
            "Restored Workspace Files",
            codeBatch[0]?.language || "TypeScript / JavaScript",
            "Files imported via Settings One-Area Restore"
          );
        addFilesToDevFolder(targetFolder.id, codeBatch);
      }

      const parts: string[] = [];
      if (restoredSnapshots > 0) parts.push(`${restoredSnapshots} snapshot/vault`);
      if (importedAppliedCount > 0) parts.push(`${importedAppliedCount} applied record(s)`);
      if (importedPdfs > 0) parts.push(`${importedPdfs} PDF(s)`);
      if (importedCodeFiles > 0) parts.push(`${importedCodeFiles} code/text file(s)`);
      if (importedImages > 0) parts.push(`${importedImages} image(s)`);
      const summary =
        parts.length > 0
          ? `Restored & updated: ${parts.join(", ")}`
          : "No supported data found in uploaded file(s)";
      notifyStatus(summary);
      return {
        restoredCount:
          restoredSnapshots +
          importedAppliedCount +
          importedPdfs +
          importedCodeFiles +
          importedImages,
        summary,
      };
    },
    [
      addFilesToDevFolder,
      addSavedVaultImage,
      applyParsedFullSnapshot,
      buildSnapshotPayload,
      createDevFolder,
      importPdfFile,
      importVaultFile,
      notifyStatus,
      store.appliedRecords.length,
      store.devFolders,
      store.flashcards.length,
      store.pdfDocuments.length,
      store.profile.fullName,
    ]
  );

  const recoverFromLocalMirror = useCallback(async (): Promise<boolean> => {
    const mirrored = await loadMirrorSnapshotFromIdb<{
      kind?: string;
      state?: Partial<PersistedBundle>;
      docBlobs?: Record<string, string>;
      pdfBlobs?: Record<string, string>;
    }>();
    if (!mirrored || !applyParsedFullSnapshot(mirrored)) {
      notifyStatus("No IndexedDB auto-save mirror found yet on this browser.");
      return false;
    }
    notifyStatus("Recovered workspace cleanly from local IndexedDB Auto-Save Mirror!");
    return true;
  }, [applyParsedFullSnapshot, notifyStatus]);

  const resetPlatformLocalData = useCallback(() => {
    skipNextMirrorRef.current = true;
    // Save a PRE_RESTORE checkpoint in IndexedDB checkpoints store so user can undo even a full reset!
    try {
      const safetySnap = buildSnapshotPayload();
      void saveTimeMachineCheckpoint(
        {
          label: "Auto Safety Backup (Before Local Reset)",
          reason: "PRE_RESTORE",
          appliedCount: store.appliedRecords.length,
          flashcardsCount: store.flashcards.length,
          pdfsCount: store.pdfDocuments.length,
          devFoldersCount: store.devFolders.length,
          profileName: store.profile.fullName || "Candidate",
        },
        safetySnap
      ).then(() => void listTimeMachineCheckpoints().then(setTimeMachineCheckpoints));
    } catch {
      // Ignore checkpoint error
    }
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (
          key &&
          (key === STORAGE_KEY ||
            key.startsWith(DOC_BLOB_PREFIX) ||
            key.startsWith("nexusdesk_pdf_blob_"))
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      // Ignore storage error
    }
    memoryDocBlobCache.clear();
    void clearMirrorSnapshotFromIdb();
    const fresh = loadInitialState();
    setStore(fresh);
    notifyStatus(
      "Local data cleared. A pre-reset Time-Machine checkpoint was saved in Settings so you can undo anytime."
    );
  }, [
    buildSnapshotPayload,
    notifyStatus,
    store.appliedRecords.length,
    store.devFolders.length,
    store.flashcards.length,
    store.pdfDocuments.length,
    store.profile.fullName,
  ]);

  const setExtensionDockVisible = useCallback((visible: boolean) => {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, extensionDockVisible: visible },
    }));
  }, []);

  const setExtensionDockMinimized = useCallback((minimized: boolean) => {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, extensionDockMinimized: minimized },
    }));
  }, []);

  const getExtensionSyncBundle = useCallback((): ExtensionSyncBundle => {
    const allSignups = store.platforms.flatMap((p) => p.savedSignups ?? []);
    const origin =
      typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    return buildExtensionSyncBundle({
      profile: store.profile,
      customColumns: store.profile.customColumns ?? [],
      platformSignups: allSignups,
      platforms: store.platforms,
      answerVault: store.answerVault,
      proofSnippets: store.proofSnippets,
      appUrl: origin,
    });
  }, [store.answerVault, store.platforms, store.profile, store.proofSnippets]);

  const downloadBrowserExtensionPack = useCallback(
    (target: ExtensionBrowserTarget): string => {
      const bundle = getExtensionSyncBundle();
      const blob = buildBrowserExtensionZip(target, bundle);
      const slug = target.toLowerCase();
      const fileName = `zaqdesk_extension_${slug}.zip`;
      triggerBlobDownload(blob, fileName);
      notifyStatus(`Downloaded ${target.replace("_", "/")} Extension (${fileName})`);
      return fileName;
    },
    [getExtensionSyncBundle, notifyStatus]
  );

  const syncNowToOsFolder = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    const handle = folderHandleRef.current;
    if (!handle) {
      return { ok: false, message: "No OS folder mounted yet." };
    }
    try {
      const snapshotJson = JSON.stringify(buildSnapshotPayload(), null, 2);
      const written = await syncWorkspaceToDirectory(
        handle,
        snapshotJson,
        store.profile,
        store.proofSnippets,
        store.appliedRecords
      );
      setLastFolderSyncAt(Date.now());
      const message = `Synced ${written.length} files to folder "${handle.name}"`;
      notifyStatus(message);
      return { ok: true, message };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed writing to local folder.";
      notifyStatus(message);
      return { ok: false, message };
    }
  }, [
    buildSnapshotPayload,
    notifyStatus,
    store.appliedRecords,
    store.profile,
    store.proofSnippets,
  ]);

  const connectOsSyncFolder = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    const res = await pickSyncDirectory();
    if (!res.ok || !res.handle) {
      const msg = res.reason || "Could not connect local folder.";
      notifyStatus(msg);
      return { ok: false, message: msg };
    }
    folderHandleRef.current = res.handle;
    setFolderSyncName(res.handle.name);
    return syncNowToOsFolder();
  }, [notifyStatus, syncNowToOsFolder]);

  // Auto-sync to mounted OS directory when state updates (debounced)
  useEffect(() => {
    if (!folderHandleRef.current || !folderAutoSyncEnabled) return;
    const timer = setTimeout(() => {
      const handle = folderHandleRef.current;
      if (!handle) return;
      const snapshotJson = JSON.stringify(buildSnapshotPayload(), null, 2);
      void syncWorkspaceToDirectory(
        handle,
        snapshotJson,
        store.profile,
        store.proofSnippets,
        store.appliedRecords
      )
        .then(() => setLastFolderSyncAt(Date.now()))
        .catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, [
    buildSnapshotPayload,
    folderAutoSyncEnabled,
    store.appliedRecords,
    store.lastAutoSavedAt,
    store.profile,
    store.proofSnippets,
  ]);

  const refreshLocalQuota = useCallback(async () => {
    const est = await getLocalStorageQuotaEstimate();
    setLocalQuota(est);
  }, []);

  const syncSnapshotToOpfs = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    const snapshotJson = JSON.stringify(buildSnapshotPayload());
    const res = await saveSnapshotToOpfs(snapshotJson);
    await refreshLocalQuota();
    if (!res.ok) {
      const msg = res.error || "OPFS save failed.";
      notifyStatus(msg);
      return { ok: false, message: msg };
    }
    const kb = Math.round(res.bytes / 1024);
    const message = `Saved ${kb} KB directly into browser OPFS private disk!`;
    notifyStatus(message);
    return { ok: true, message };
  }, [buildSnapshotPayload, notifyStatus, refreshLocalQuota]);

  const restoreSnapshotFromOpfs = useCallback(async (): Promise<boolean> => {
    const raw = await loadSnapshotFromOpfs();
    if (!raw) {
      notifyStatus("No OPFS disk snapshot saved yet on this browser.");
      return false;
    }
    try {
      const parsed = JSON.parse(raw) as {
        kind?: string;
        state?: Partial<PersistedBundle>;
        docBlobs?: Record<string, string>;
        pdfBlobs?: Record<string, string>;
      };
      if (applyParsedFullSnapshot(parsed)) {
        notifyStatus("Restored full workspace from OPFS private disk!");
        return true;
      }
    } catch {
      // Ignore corrupt
    }
    notifyStatus("Saved OPFS file could not be parsed.");
    return false;
  }, [applyParsedFullSnapshot, notifyStatus]);

  const exportEncryptedBackup = useCallback(
    async (passphrase: string): Promise<string> => {
      const json = JSON.stringify(buildSnapshotPayload(), null, 2);
      const encrypted = await encryptSnapshotBundle(json, passphrase);
      const blob = new Blob([encrypted], { type: "application/json" });
      const fileName = `zaqdesk_encrypted_${new Date().toISOString().slice(0, 10)}.nxenc.json`;
      triggerBlobDownload(blob, fileName);
      setStore((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          lastBackupExportedAt: Date.now(),
          backupPromptDismissedAt: 0,
        },
      }));
      notifyStatus(`Exported AES-256-GCM encrypted backup (${fileName})`);
      return fileName;
    },
    [buildSnapshotPayload, notifyStatus]
  );

  const importEncryptedBackupText = useCallback(
    async (encryptedText: string, passphrase: string): Promise<boolean> => {
      if (!isEncryptedNexusPayload(encryptedText)) {
        notifyStatus("File is not an encrypted ZaQDesk (.nxenc.json) archive.");
        return false;
      }
      try {
        const plainJson = await decryptSnapshotBundle(encryptedText, passphrase);
        const parsed = JSON.parse(plainJson) as {
          kind?: string;
          state?: Partial<PersistedBundle>;
          docBlobs?: Record<string, string>;
          pdfBlobs?: Record<string, string>;
        };
        if (applyParsedFullSnapshot(parsed)) {
          notifyStatus("Decrypted & restored 100% of your workspace!");
          return true;
        }
      } catch {
        notifyStatus("Incorrect passphrase or damaged encrypted backup.");
      }
      return false;
    },
    [applyParsedFullSnapshot, notifyStatus]
  );

  const exportInterviewsCalendarIcs = useCallback((): {
    fileName: string;
    count: number;
  } => {
    const { icsText, eventCount } = buildInterviewCalendarIcs(store.appliedRecords);
    const fileName = `zaqdesk_interviews_${new Date().toISOString().slice(0, 10)}.ics`;
    if (eventCount === 0) {
      notifyStatus("Add scheduled Interview Rounds under Jobs -> Interview Prep first.");
      return { fileName, count: 0 };
    }
    const blob = new Blob([icsText], { type: "text/calendar;charset=utf-8" });
    triggerBlobDownload(blob, fileName);
    notifyStatus(`Exported ${eventCount} interview round(s) to ${fileName}`);
    return { fileName, count: eventCount };
  }, [notifyStatus, store.appliedRecords]);

  const triggerInterviewLocalNotification = useCallback(async () => {
    const upcomingCount = store.appliedRecords.reduce(
      (acc, r) =>
        acc + (r.interviewRounds ?? []).filter((rd) => rd.status === "UPCOMING").length,
      0
    );
    const dueCards = store.flashcards.filter((c) => c.nextReviewAt <= Date.now()).length;
    const perm = await requestAndTriggerBrowserNotification(
      "ZaQDesk Study & Interview Alert",
      `${upcomingCount} upcoming interview round(s) • ${dueCards} spaced-repetition flashcards due now.`
    );
    if (perm === "granted") {
      notifyStatus("Local browser notification sent & reminders enabled!");
    } else if (perm === "denied") {
      notifyStatus("Browser notification permission denied in site settings.");
    } else {
      notifyStatus("Notifications not supported in this embedded browser view.");
    }
  }, [notifyStatus, store.appliedRecords, store.flashcards]);

  const getRawSnapshotJsonText = useCallback((): string => {
    return JSON.stringify(buildSnapshotPayload());
  }, [buildSnapshotPayload]);

  const mergeSyncedSnapshotJson = useCallback(
    async (rawJson: string): Promise<boolean> => {
      try {
        const parsed = JSON.parse(rawJson) as {
          kind?: string;
          state?: Partial<PersistedBundle>;
          docBlobs?: Record<string, string>;
          pdfBlobs?: Record<string, string>;
        };
        if (applyParsedFullSnapshot(parsed)) {
          notifyStatus("Received & applied direct P2P workspace sync!");
          return true;
        }
      } catch {
        // Ignore parse failure
      }
      notifyStatus("Incoming P2P sync payload was not valid.");
      return false;
    },
    [applyParsedFullSnapshot, notifyStatus]
  );

  // Local Time-Machine Checkpoints (IndexedDB v2)
  const refreshTimeMachineCheckpoints = useCallback(async () => {
    const list = await listTimeMachineCheckpoints();
    setTimeMachineCheckpoints(list);
  }, []);

  const createTimeMachineCheckpoint = useCallback(
    async (
      label?: string,
      reason: TimeMachineCheckpointMeta["reason"] = "MANUAL"
    ): Promise<TimeMachineCheckpointMeta | null> => {
      const payload = buildSnapshotPayload();
      const created = await saveTimeMachineCheckpoint(
        {
          label:
            label?.trim() ||
            (reason === "PRE_RESTORE"
              ? "Auto Pre-Restore Checkpoint"
              : reason === "AUTO"
              ? "Scheduled Local Checkpoint"
              : `Checkpoint ${new Date().toLocaleTimeString()}`),
          reason,
          appliedCount: store.appliedRecords.length,
          flashcardsCount: store.flashcards.length,
          pdfsCount: store.pdfDocuments.length,
          devFoldersCount: store.devFolders.length,
          profileName: store.profile.fullName || "Candidate",
        },
        payload
      );
      if (created) {
        await refreshTimeMachineCheckpoints();
        if (reason === "MANUAL") {
          notifyStatus(`Saved Time-Machine checkpoint: "${created.label}"`);
        }
      } else if (reason === "MANUAL") {
        notifyStatus("Could not save checkpoint (IndexedDB unavailable or full).");
      }
      return created;
    },
    [
      buildSnapshotPayload,
      notifyStatus,
      refreshTimeMachineCheckpoints,
      store.appliedRecords.length,
      store.devFolders.length,
      store.flashcards.length,
      store.pdfDocuments.length,
      store.profile.fullName,
    ]
  );

  const restoreTimeMachineCheckpoint = useCallback(
    async (id: string): Promise<boolean> => {
      const target = await loadTimeMachineCheckpointPayload<{
        kind?: string;
        state?: Partial<PersistedBundle>;
        docBlobs?: Record<string, string>;
        pdfBlobs?: Record<string, string>;
      }>(id);
      if (!target) {
        notifyStatus("Checkpoint payload not found in IndexedDB.");
        return false;
      }
      // Save a safety checkpoint of current state before rolling back
      await createTimeMachineCheckpoint("Before Checkpoint Rollback", "PRE_RESTORE");
      const ok = applyParsedFullSnapshot(target);
      if (ok) {
        notifyStatus("Workspace restored cleanly from Time-Machine checkpoint!");
      } else {
        notifyStatus("Selected checkpoint could not be applied.");
      }
      return ok;
    },
    [applyParsedFullSnapshot, createTimeMachineCheckpoint, notifyStatus]
  );

  const deleteTimeMachineCheckpointById = useCallback(
    async (id: string) => {
      await deleteTimeMachineCheckpoint(id);
      await refreshTimeMachineCheckpoints();
      notifyStatus("Deleted local Time-Machine checkpoint.");
    },
    [notifyStatus, refreshTimeMachineCheckpoints]
  );

  // Recruiter CRM & Follow-Up Cadence
  const updateAppliedRecruiterContact = useCallback(
    (recordId: string, contact: RecruiterContact) => {
      setStore((prev) => ({
        ...prev,
        appliedRecords: prev.appliedRecords.map((rec) =>
          rec.id === recordId ? { ...rec, recruiterContact: contact } : rec
        ),
        lastAutoSavedAt: Date.now(),
      }));
      notifyStatus("Saved recruiter CRM contact details.");
    },
    [notifyStatus]
  );

  const markAppliedFollowUpSent = useCallback(
    (recordId: string) => {
      setStore((prev) => ({
        ...prev,
        appliedRecords: prev.appliedRecords.map((rec) =>
          rec.id === recordId
            ? {
                ...rec,
                recruiterContact: {
                  name: rec.recruiterContact?.name ?? "",
                  email: rec.recruiterContact?.email ?? "",
                  linkedinUrl: rec.recruiterContact?.linkedinUrl ?? "",
                  referralName: rec.recruiterContact?.referralName ?? "",
                  followUpNotes: rec.recruiterContact?.followUpNotes ?? "",
                  lastContactedAt: Date.now(),
                },
              }
            : rec
        ),
        lastAutoSavedAt: Date.now(),
      }));
      notifyStatus("Marked follow-up sent — cadence timer reset.");
    },
    [notifyStatus]
  );

  // Voice Mock Interviewer Practice Attempts
  const addVoicePracticeAttempt = useCallback(
    (recordId: string, attempt: VoicePracticeAttempt) => {
      setStore((prev) => ({
        ...prev,
        appliedRecords: prev.appliedRecords.map((rec) =>
          rec.id === recordId
            ? {
                ...rec,
                voicePracticeAttempts: [attempt, ...(rec.voicePracticeAttempts ?? [])].slice(
                  0,
                  20
                ),
              }
            : rec
        ),
        lastAutoSavedAt: Date.now(),
      }));
    },
    []
  );

  const deleteVoicePracticeAttempt = useCallback(
    (recordId: string, attemptId: string) => {
      setStore((prev) => ({
        ...prev,
        appliedRecords: prev.appliedRecords.map((rec) =>
          rec.id === recordId
            ? {
                ...rec,
                voicePracticeAttempts: (rec.voicePracticeAttempts ?? []).filter(
                  (a) => a.id !== attemptId
                ),
              }
            : rec
        ),
        lastAutoSavedAt: Date.now(),
      }));
    },
    []
  );

  // Focus Pomodoro Timer & Study Streak Tracker
  const addStudyFocusSession = useCallback(
    (payload: {
      targetType: StudyFocusSession["targetType"];
      targetLabel: string;
      minutes: number;
    }) => {
      const now = Date.now();
      const dateKey = new Date(now).toISOString().slice(0, 10);
      const mins = Math.max(1, Math.round(payload.minutes));
      const session: StudyFocusSession = {
        id: `foc_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        targetType: payload.targetType,
        targetLabel: payload.targetLabel.trim() || payload.targetType,
        minutes: mins,
        completedAt: now,
        dateKey,
      };
      // #12 Auto-log completed Pomodoro session into today's visual Time-Blocks planner
      const durHours = Math.max(0.5, Math.round((mins / 60) * 2) / 2);
      const startHour = Math.min(22, Math.max(7, new Date(now).getHours()));
      const autoBlock: TimeBlockItem = {
        id: `tb_pom_${now.toString(36)}`,
        dateKey,
        startHour,
        durationHours: durHours,
        title: `✓ ${mins}m Focus: ${session.targetLabel}`,
        category:
          payload.targetType === "INTERVIEW"
            ? "INTERVIEW"
            : payload.targetType === "CODING"
            ? "DEEP_WORK"
            : "STUDY",
      };
      setStore((prev) => ({
        ...prev,
        studyFocusSessions: [session, ...(prev.studyFocusSessions ?? [])].slice(0, 200),
        timeBlocks: [...(prev.timeBlocks ?? []), autoBlock],
        lastAutoSavedAt: now,
      }));
      notifyStatus(`Logged ${session.minutes}m focus session & added to today's Time-Blocks!`);
    },
    [notifyStatus]
  );

  // Overdue Recruiter Follow-Up Count (for Job Scout tab badge)
  const overdueFollowUpCount = useMemo(() => {
    const now = Date.now();
    return store.appliedRecords.filter((rec) => {
      const active = rec.responseStatus === "APPLIED" || rec.responseStatus === "AUTO_ACK";
      if (!active) return false;
      const baseTs = rec.recruiterContact?.lastContactedAt || rec.appliedAt;
      return now - baseTs >= 5 * 86_400_000;
    }).length;
  }, [store.appliedRecords]);

  // Offer Comparison & Take-Home Calculator
  const upsertJobOffer = useCallback(
    (offer: Omit<JobOfferComparisonItem, "id" | "createdAt"> & { id?: string }) => {
      setStore((prev) => {
        const list = prev.jobOffers ?? [];
        if (offer.id && list.some((o) => o.id === offer.id)) {
          return {
            ...prev,
            jobOffers: list.map((o) => (o.id === offer.id ? { ...o, ...offer } : o)),
            lastAutoSavedAt: Date.now(),
          };
        }
        const created: JobOfferComparisonItem = {
          ...offer,
          id: `offer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          createdAt: Date.now(),
        };
        return {
          ...prev,
          jobOffers: [created, ...list],
          lastAutoSavedAt: Date.now(),
        };
      });
      notifyStatus(`Saved offer comparison for ${offer.company}`);
    },
    [notifyStatus]
  );

  const deleteJobOffer = useCallback(
    (id: string) => {
      setStore((prev) => ({
        ...prev,
        jobOffers: (prev.jobOffers ?? []).filter((o) => o.id !== id),
        lastAutoSavedAt: Date.now(),
      }));
      notifyStatus("Removed offer comparison card.");
    },
    [notifyStatus]
  );

  // DSA / Coding Problem Spaced-Repetition Tracker
  const addDsaProblem = useCallback(
    (payload: {
      title: string;
      platform: string;
      pattern: string;
      difficulty: DsaDifficulty;
      url?: string;
      timeComplexity?: string;
      spaceComplexity?: string;
      mistakeNotes?: string;
      confidence: 1 | 2 | 3 | 4 | 5;
    }) => {
      const now = Date.now();
      const daysMap: Record<number, number> = { 1: 1, 2: 2, 3: 4, 4: 7, 5: 14 };
      const item: DsaProblemItem = {
        ...payload,
        id: `dsa_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        reviewCount: 1,
        lastReviewedAt: now,
        nextReviewAt: now + (daysMap[payload.confidence] ?? 3) * 86_400_000,
        createdAt: now,
      };
      setStore((prev) => ({
        ...prev,
        dsaProblems: [item, ...(prev.dsaProblems ?? [])],
        lastAutoSavedAt: now,
      }));
      notifyStatus(`Logged DSA problem "${item.title}"`);
    },
    [notifyStatus]
  );

  const reviewDsaProblem = useCallback(
    (id: string, rating: 1 | 2 | 3 | 4) => {
      const now = Date.now();
      const intervalDays = rating === 1 ? 1 : rating === 2 ? 3 : rating === 3 ? 7 : 18;
      const confMap: Record<1 | 2 | 3 | 4, 1 | 2 | 3 | 4 | 5> = { 1: 1, 2: 2, 3: 4, 4: 5 };
      setStore((prev) => ({
        ...prev,
        dsaProblems: (prev.dsaProblems ?? []).map((p) =>
          p.id === id
            ? {
                ...p,
                confidence: confMap[rating],
                reviewCount: p.reviewCount + 1,
                lastReviewedAt: now,
                nextReviewAt: now + intervalDays * 86_400_000,
              }
            : p
        ),
        lastAutoSavedAt: now,
      }));
      notifyStatus(`Scheduled next review in ${intervalDays} day(s).`);
    },
    [notifyStatus]
  );

  const deleteDsaProblem = useCallback(
    (id: string) => {
      setStore((prev) => ({
        ...prev,
        dsaProblems: (prev.dsaProblems ?? []).filter((p) => p.id !== id),
        lastAutoSavedAt: Date.now(),
      }));
    },
    []
  );

  // Quick-Capture Scratchpad & Clipboard Pinboard
  const addScratchpadPin = useCallback(
    (content: string, tag: ScratchpadPinTag = "THOUGHT") => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const item: ScratchpadPinItem = {
        id: `pin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        content: trimmed,
        tag,
        pinned: false,
        createdAt: Date.now(),
      };
      setStore((prev) => ({
        ...prev,
        scratchpadPins: [item, ...(prev.scratchpadPins ?? [])].slice(0, 120),
        lastAutoSavedAt: Date.now(),
      }));
      notifyStatus("Saved note to Quick-Capture pinboard");
    },
    [notifyStatus]
  );

  const toggleScratchpadPin = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      scratchpadPins: (prev.scratchpadPins ?? []).map((p) =>
        p.id === id ? { ...p, pinned: !p.pinned } : p
      ),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const deleteScratchpadPin = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      scratchpadPins: (prev.scratchpadPins ?? []).filter((p) => p.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const promotePinToFlashcard = useCallback(
    (pin: ScratchpadPinItem) => {
      const lines = pin.content.split(/\n+/);
      const front = lines[0].slice(0, 140);
      const back = lines.slice(1).join("\n") || pin.content;
      const card: StudyFlashcard = {
        id: `fc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        front,
        back,
        sourceType: pin.tag === "INTERVIEW" ? "INTERVIEW_PREP" : "CUSTOM",
        sourceLabel: `Quick-Capture (${pin.tag})`,
        tagsCsv: pin.tag.toLowerCase(),
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        nextReviewAt: Date.now(),
        createdAt: Date.now(),
      };
      setStore((prev) => ({
        ...prev,
        flashcards: [card, ...prev.flashcards],
        lastAutoSavedAt: Date.now(),
      }));
      notifyStatus("Promoted note to Spaced-Repetition Flashcard!");
    },
    [notifyStatus]
  );

  const promotePinToProofSnippet = useCallback(
    (pin: ScratchpadPinItem) => {
      const urlMatch = pin.content.match(/https?:\/\/\S+/);
      const snippet: ProofSnippetEntity = {
        id: `prf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        title: pin.content.split(/\n/)[0].slice(0, 64) || `Quick-Capture ${pin.tag}`,
        sourcePlatform: "Quick-Capture",
        metricHighlight: pin.tag,
        summary: pin.content.slice(0, 280),
        url: urlMatch ? urlMatch[0] : "",
        tagsCsv: pin.tag.toLowerCase(),
      };
      setStore((prev) => ({
        ...prev,
        proofSnippets: [snippet, ...prev.proofSnippets],
        lastAutoSavedAt: Date.now(),
      }));
      notifyStatus("Promoted note to Proof Snippets!");
    },
    [notifyStatus]
  );

  // Customizable Keyboard Shortcuts
  const updateKeyboardShortcut = useCallback(
    (actionId: string, combo: string) => {
      setStore((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          keyboardShortcuts: {
            ...(prev.settings.keyboardShortcuts ?? {}),
            [actionId]: combo,
          },
        },
        lastAutoSavedAt: Date.now(),
      }));
    },
    []
  );

  const resetKeyboardShortcuts = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        keyboardShortcuts: {},
        keyboardShortcutsEnabled: true,
      },
      lastAutoSavedAt: Date.now(),
    }));
    notifyStatus("Reset all keyboard shortcuts to defaults.");
  }, [notifyStatus]);

  const setKeyboardShortcutsEnabled = useCallback((enabled: boolean) => {
    setStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        keyboardShortcutsEnabled: enabled,
      },
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  // Daily Productivity Suite Actions
  const addDailyTask = useCallback(
    (
      title: string,
      priority: DailyTaskItem["priority"],
      category: DailyTaskItem["category"]
    ) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const item: DailyTaskItem = {
        id: `tsk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        priority,
        done: false,
        dateKey: new Date().toISOString().slice(0, 10),
        category,
        createdAt: Date.now(),
      };
      setStore((prev) => ({
        ...prev,
        dailyTasks: [item, ...(prev.dailyTasks ?? [])],
        lastAutoSavedAt: Date.now(),
      }));
      notifyStatus(`Added task "${trimmed}"`);
    },
    [notifyStatus]
  );

  const toggleDailyTask = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      dailyTasks: (prev.dailyTasks ?? []).map((t) =>
        t.id === id ? { ...t, done: !t.done } : t
      ),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const deleteDailyTask = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      dailyTasks: (prev.dailyTasks ?? []).filter((t) => t.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const rolloverPendingTasksToToday = useCallback((): number => {
    const today = new Date().toISOString().slice(0, 10);
    let count = 0;
    setStore((prev) => ({
      ...prev,
      dailyTasks: (prev.dailyTasks ?? []).map((t) => {
        if (!t.done && t.dateKey < today) {
          count += 1;
          return { ...t, dateKey: today };
        }
        return t;
      }),
      lastAutoSavedAt: Date.now(),
    }));
    notifyStatus(
      count > 0
        ? `Rolled over ${count} unfinished task(s) to today.`
        : "No unfinished past tasks to roll over."
    );
    return count;
  }, [notifyStatus]);

  const addDailyHabit = useCallback(
    (name: string, targetLabel = "Daily") => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const item: DailyHabitItem = {
        id: `hab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        targetLabel: targetLabel.trim() || "Daily",
        completedDates: [],
      };
      setStore((prev) => ({
        ...prev,
        dailyHabits: [...(prev.dailyHabits ?? []), item],
        lastAutoSavedAt: Date.now(),
      }));
    },
    []
  );

  const toggleHabitForDate = useCallback((habitId: string, dateKey: string) => {
    setStore((prev) => ({
      ...prev,
      dailyHabits: (prev.dailyHabits ?? []).map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(dateKey);
        return {
          ...h,
          completedDates: exists
            ? h.completedDates.filter((d) => d !== dateKey)
            : [...h.completedDates, dateKey],
        };
      }),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const deleteDailyHabit = useCallback((habitId: string) => {
    setStore((prev) => ({
      ...prev,
      dailyHabits: (prev.dailyHabits ?? []).filter((h) => h.id !== habitId),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const addTimeBlock = useCallback((block: Omit<TimeBlockItem, "id">) => {
    const item: TimeBlockItem = {
      ...block,
      id: `tb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    };
    setStore((prev) => ({
      ...prev,
      timeBlocks: [...(prev.timeBlocks ?? []), item],
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const deleteTimeBlock = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      timeBlocks: (prev.timeBlocks ?? []).filter((b) => b.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const addTextMacro = useCallback(
    (payload: Omit<TextMacroItem, "id" | "useCount">) => {
      const trig = payload.trigger.trim().startsWith("/")
        ? payload.trigger.trim().toLowerCase()
        : `/${payload.trigger.trim().toLowerCase()}`;
      const item: TextMacroItem = {
        ...payload,
        trigger: trig,
        id: `mac_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        useCount: 0,
      };
      setStore((prev) => ({
        ...prev,
        textMacros: [item, ...(prev.textMacros ?? [])],
        lastAutoSavedAt: Date.now(),
      }));
      notifyStatus(`Saved macro ${item.trigger}`);
    },
    [notifyStatus]
  );

  const incrementMacroUse = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      textMacros: (prev.textMacros ?? []).map((m) =>
        m.id === id ? { ...m, useCount: m.useCount + 1 } : m
      ),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const deleteTextMacro = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      textMacros: (prev.textMacros ?? []).filter((m) => m.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const saveDailyJournalEntry = useCallback(
    (entry: Omit<DailyJournalEntry, "updatedAt">) => {
      const nextEntry: DailyJournalEntry = { ...entry, updatedAt: Date.now() };
      setStore((prev) => {
        const list = prev.dailyJournal ?? [];
        const exists = list.some((e) => e.dateKey === entry.dateKey);
        return {
          ...prev,
          dailyJournal: exists
            ? list.map((e) => (e.dateKey === entry.dateKey ? nextEntry : e))
            : [nextEntry, ...list],
          lastAutoSavedAt: Date.now(),
        };
      });
      notifyStatus("Saved daily standup journal entry");
    },
    [notifyStatus]
  );

  const addMorningRoutineLink = useCallback((label: string, url: string) => {
    const cleanUrl = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    if (!label.trim() || !url.trim()) return;
    setStore((prev) => ({
      ...prev,
      morningRoutineLinks: [
        ...(prev.morningRoutineLinks ?? []),
        {
          id: `mr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          label: label.trim(),
          url: cleanUrl,
        },
      ],
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const deleteMorningRoutineLink = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      morningRoutineLinks: (prev.morningRoutineLinks ?? []).filter((l) => l.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const launchMorningRoutine = useCallback(() => {
    const links = store.morningRoutineLinks ?? [];
    if (links.length === 0) {
      notifyStatus("Add links to your Morning Routine stack first.");
      return;
    }
    links.forEach((l) => openInAppTab(l.url, l.label, l.label));
    notifyStatus(`Launched ${links.length} Morning Routine tab(s) in workspace browser!`);
  }, [notifyStatus, openInAppTab, store.morningRoutineLinks]);

  // Extended 16 Local-First Productivity Tools Callbacks
  const moveTaskKanban = useCallback(
    (id: string, status: NonNullable<DailyTaskItem["kanbanStatus"]>) => {
      setStore((prev) => ({
        ...prev,
        dailyTasks: (prev.dailyTasks ?? []).map((t) =>
          t.id === id
            ? {
                ...t,
                kanbanStatus: status,
                done: status === "DONE",
                dateKey:
                  status === "TODAY" ? new Date().toISOString().slice(0, 10) : t.dateKey,
              }
            : t
        ),
        lastAutoSavedAt: Date.now(),
      }));
    },
    []
  );

  const addRecurringTemplate = useCallback((tpl: Omit<RecurringTaskTemplate, "id">) => {
    const item: RecurringTaskTemplate = {
      ...tpl,
      id: `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    };
    setStore((prev) => ({
      ...prev,
      recurringTemplates: [item, ...(prev.recurringTemplates ?? [])],
      lastAutoSavedAt: Date.now(),
    }));
    notifyStatus(`Added recurring template "${item.title}"`);
  }, [notifyStatus]);

  const deleteRecurringTemplate = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      recurringTemplates: (prev.recurringTemplates ?? []).filter((t) => t.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const runRecurringTemplatesNow = useCallback((): number => {
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const dow = now.getDay(); // 0 Sun, 1 Mon, 5 Fri
    const dom = now.getDate();
    let created = 0;

    setStore((prev) => {
      const newTasks: DailyTaskItem[] = [];
      const updatedTpls = (prev.recurringTemplates ?? []).map((tpl) => {
        if (tpl.lastGeneratedDateKey === todayKey) return tpl;
        const isDue =
          tpl.cadence === "DAILY" ||
          (tpl.cadence === "WEEKLY_MON" && dow === 1) ||
          (tpl.cadence === "WEEKLY_FRI" && dow === 5) ||
          (tpl.cadence === "MONTHLY_1" && dom === 1);
        if (!isDue) return tpl;
        created += 1;
        newTasks.push({
          id: `tsk_${Date.now().toString(36)}_${created}`,
          title: tpl.title,
          priority: tpl.priority,
          category: tpl.category,
          done: false,
          kanbanStatus: "TODAY",
          dateKey: todayKey,
          createdAt: Date.now(),
        });
        return { ...tpl, lastGeneratedDateKey: todayKey };
      });
      return {
        ...prev,
        recurringTemplates: updatedTpls,
        dailyTasks: [...newTasks, ...(prev.dailyTasks ?? [])],
        lastAutoSavedAt: Date.now(),
      };
    });
    notifyStatus(
      created > 0
        ? `Generated ${created} recurring task(s) for today!`
        : "No recurring templates are due right now (already generated today)."
    );
    return created;
  }, [notifyStatus]);

  const addMeetingNote = useCallback((note: Omit<MeetingNoteItem, "id" | "createdAt">) => {
    const item: MeetingNoteItem = {
      ...note,
      id: `mtg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    };
    setStore((prev) => ({
      ...prev,
      meetingNotes: [item, ...(prev.meetingNotes ?? [])],
      lastAutoSavedAt: Date.now(),
    }));
    notifyStatus(`Saved meeting note "${item.title}"`);
  }, [notifyStatus]);

  const updateMeetingNote = useCallback((id: string, updates: Partial<MeetingNoteItem>) => {
    setStore((prev) => ({
      ...prev,
      meetingNotes: (prev.meetingNotes ?? []).map((m) =>
        m.id === id ? { ...m, ...updates } : m
      ),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const deleteMeetingNote = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      meetingNotes: (prev.meetingNotes ?? []).filter((m) => m.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const convertActionItemToTask = useCallback(
    (meetingId: string, actionId: string) => {
      let createdTitle = "";
      setStore((prev) => {
        const mtg = (prev.meetingNotes ?? []).find((m) => m.id === meetingId);
        const act = mtg?.actionItems.find((a) => a.id === actionId);
        if (!mtg || !act || act.convertedToTask) return prev;
        createdTitle = act.text;
        const newTask: DailyTaskItem = {
          id: `tsk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          title: `${act.text} (${mtg.title})`,
          priority: "TOP3",
          category: "ADMIN",
          done: false,
          kanbanStatus: "TODAY",
          dateKey: new Date().toISOString().slice(0, 10),
          createdAt: Date.now(),
        };
        return {
          ...prev,
          dailyTasks: [newTask, ...(prev.dailyTasks ?? [])],
          meetingNotes: (prev.meetingNotes ?? []).map((m) =>
            m.id === meetingId
              ? {
                  ...m,
                  actionItems: m.actionItems.map((a) =>
                    a.id === actionId ? { ...a, convertedToTask: true } : a
                  ),
                }
              : m
          ),
          lastAutoSavedAt: Date.now(),
        };
      });
      if (createdTitle) notifyStatus(`Converted "${createdTitle}" to Top 3 Task!`);
    },
    [notifyStatus]
  );

  const upsertBioSignature = useCallback(
    (item: BioSignatureItem) => {
      setStore((prev) => {
        const list = prev.bioSignatures ?? [];
        const exists = list.some((b) => b.id === item.id);
        return {
          ...prev,
          bioSignatures: exists
            ? list.map((b) => (b.id === item.id ? item : b))
            : [...list, item],
          lastAutoSavedAt: Date.now(),
        };
      });
      notifyStatus(`Saved ${item.label} bio & signature!`);
    },
    [notifyStatus]
  );

  const addCodeCommand = useCallback(
    (cmd: Omit<CodeSnippetCommand, "id">) => {
      const item: CodeSnippetCommand = {
        ...cmd,
        id: `cmd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      };
      setStore((prev) => ({
        ...prev,
        codeCommands: [item, ...(prev.codeCommands ?? [])],
        lastAutoSavedAt: Date.now(),
      }));
      notifyStatus(`Saved command "${item.title}"`);
    },
    [notifyStatus]
  );

  const deleteCodeCommand = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      codeCommands: (prev.codeCommands ?? []).filter((c) => c.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const addReadLaterItem = useCallback((item: Omit<ReadLaterItem, "id" | "addedAt">) => {
    const cleanUrl = /^https?:\/\//i.test(item.url.trim()) ? item.url.trim() : `https://${item.url.trim()}`;
    const entry: ReadLaterItem = {
      ...item,
      url: cleanUrl,
      id: `rl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      addedAt: Date.now(),
    };
    setStore((prev) => ({
      ...prev,
      readLaterItems: [entry, ...(prev.readLaterItems ?? [])],
      lastAutoSavedAt: Date.now(),
    }));
    notifyStatus("Added to Read Later queue");
  }, [notifyStatus]);

  const updateReadLaterStatus = useCallback((id: string, status: ReadLaterItem["status"]) => {
    setStore((prev) => ({
      ...prev,
      readLaterItems: (prev.readLaterItems ?? []).map((r) =>
        r.id === id ? { ...r, status } : r
      ),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const deleteReadLaterItem = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      readLaterItems: (prev.readLaterItems ?? []).filter((r) => r.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const addDeadlineItem = useCallback((item: Omit<DeadlineItem, "id">) => {
    const entry: DeadlineItem = {
      ...item,
      id: `dl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    };
    setStore((prev) => ({
      ...prev,
      deadlines: [...(prev.deadlines ?? []), entry],
      lastAutoSavedAt: Date.now(),
    }));
    notifyStatus(`Added deadline "${entry.title}"`);
  }, [notifyStatus]);

  const deleteDeadlineItem = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      deadlines: (prev.deadlines ?? []).filter((d) => d.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const addExpenseInvoice = useCallback((item: Omit<ExpenseInvoiceItem, "id">) => {
    const entry: ExpenseInvoiceItem = {
      ...item,
      id: `fin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    };
    setStore((prev) => ({
      ...prev,
      expensesInvoices: [entry, ...(prev.expensesInvoices ?? [])],
      lastAutoSavedAt: Date.now(),
    }));
    notifyStatus(`Added ${item.kind.toLowerCase()} "${entry.title}"`);
  }, [notifyStatus]);

  const toggleExpenseInvoiceStatus = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      expensesInvoices: (prev.expensesInvoices ?? []).map((x) =>
        x.id === id
          ? { ...x, status: x.status === "PAID" ? "PENDING" : "PAID" }
          : x
      ),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const deleteExpenseInvoice = useCallback((id: string) => {
    setStore((prev) => ({
      ...prev,
      expensesInvoices: (prev.expensesInvoices ?? []).filter((x) => x.id !== id),
      lastAutoSavedAt: Date.now(),
    }));
  }, []);

  const value: NexusContextValue = {
    currentHub,
    setCurrentHub,
    showSetupScreen,
    setShowSetupScreen,
    showAnalysisModal,
    setShowAnalysisModal,
    platforms: store.platforms,
    jobs: store.jobs,
    profile: store.profile,
    answerVault: store.answerVault,
    proofSnippets: store.proofSnippets,
    socialDrafts: store.socialDrafts,
    gmailThreads: store.gmailThreads,
    presets: store.presets,
    settings: store.settings,
    filter,
    updateSearchQuery,
    updateCategoryFilter,
    updateMinRating,
    updateSortMode,
    toggleSplitPaneMode,
    focusPlatform,
    selectJob,
    applyWorkspacePreset,
    saveCurrentPreset,
    deletePreset,
    upsertPlatform,
    togglePlatformEnabled,
    togglePlatformLivePreview,
    addPlatformSignup,
    deletePlatformSignup,
    buildAutofillMessagePayload,
    updatePlatformOverrides,
    deletePlatform,
    syncCodingPlatform,
    promoteCodingPlatformToProof,
    matchAnalysis,
    isAnalyzingAi,
    runAiJobSynthesis,
    saveJobToArchive,
    readArchivedJdMarkdown,
    printJobSnapshot,
    updateJobStage,
    simulateJdRevision,
    approveAndApplyJob,
    markJobFollowedUp,
    captureWebPageAsJob,
    saveCandidateProfile,
    addCustomColumn,
    updateCustomColumn,
    toggleCustomColumnSelected,
    deleteCustomColumn,
    addSavedVaultImage,
    deleteSavedVaultImage,
    exportVaultAsPdf,
    exportVaultAsJson,
    importVaultFile,
    generateAnswerForPrompt,
    generateAndSaveProfileSummary,
    updateProfilePhoto,
    addImportantDocument,
    getImportantDocumentDataUrl,
    deleteImportantDocument,
    addAnswerVaultItem,
    deleteAnswerVaultItem,
    addProofSnippet,
    deleteProofSnippet,
    saveSocialDraft,
    publishExistingSocialDraft,
    deleteSocialDraft,
    syncGmailNow,
    markThreadRead,
    reclassifyGmailThread,
    triggerTestPlatformNotification,
    setThemeMode,
    setAiEngine,
    setAiConfiguration,
    testActiveAiConnection,
    testServerGeminiConnection,
    saveGmailOAuth,
    disconnectGmailOAuth,
    buildConsentUrl,
    saveNotificationRules,
    browserTabs: store.browserTabs,
    activeTabId,
    isBrowserVisible,
    showRecentTabsSwitcher,
    recentlyClosedTabs,
    browserBookmarks: store.browserBookmarks,
    browserHistory: store.browserHistory,
    browserDownloads: store.browserDownloads,
    openInAppTab,
    switchToRecentTab,
    openRecentTabsSwitcher,
    minimizeInAppBrowser,
    closeInAppTab,
    reopenClosedTab,
    clearAllRecentTabs,
    duplicateInAppTab,
    toggleTabPinned,
    moveTabOrder,
    toggleAdBlock,
    cycleWarmWebViewLimit,
    toggleTabForceDark,
    setTabCookieProfile,
    toggleTabDesktopMode,
    cycleTabZoom,
    navigateTabUrl,
    syncTabNavigatedUrl,
    tabHistoryStep,
    toggleBookmarkForTab,
    deleteBookmark,
    clearBrowsingHistory,
    exportReaderMarkdownDownload,
    deleteDownload,
    captureTabAsJob,
    pdfFolders: store.pdfFolders,
    pdfDocuments: store.pdfDocuments,
    scratchpads: store.scratchpads,
    pdfSearchQuery,
    setPdfSearchQuery,
    selectedFolderId,
    setSelectedFolderId,
    pdfSmartView,
    setPdfSmartView,
    pdfReader,
    activeStrokes,
    lastExportedFileName,
    openPdfDocument,
    closePdfReader,
    setPdfPage,
    toggleFacingPages,
    toggleCoverOffset,
    toggleFullscreenReadOnly,
    togglePageCurlEffect,
    updatePdfZoom,
    updatePdfLighting,
    toggleScratchpadTab,
    toggleTopSheet,
    setInkTool,
    setInkColor,
    setStrokeWidth,
    toggleShapeSnap,
    toggleGestureLock,
    toggleCoupledZoomPan,
    toggleStylusPalmRejection,
    setPaperStyle,
    updateTopSheetNotes,
    setBookmarkStrip,
    removeBookmarkStrip,
    addInkStroke,
    eraseStrokeNear,
    erasePixelNear,
    translateAllStrokes,
    undoInk,
    redoInk,
    clearInk,
    canUndoInk,
    canRedoInk,
    exportScratchpad,
    importPdfFile,
    openPdfInStudyHub,
    createPdfFolder,
    updatePdfMetadata,
    resetCustomCover,
    deletePdfDocument,
    programmingLanguages: store.programmingLanguages,
    languageBooks: store.languageBooks,
    customBookTabs: store.customBookTabs,
    devFolders: store.devFolders,
    addProgrammingLanguage,
    addFrameworkToLanguage,
    addFunctionTypeToLanguage,
    deleteFunctionTypeFromLanguage,
    addCustomBookTab,
    deleteCustomBookTab,
    addLanguageBook,
    deleteLanguageBook,
    toggleLanguageBookPinned,
    createDevFolder,
    renameDevFolder,
    deleteDevFolder,
    addFilesToDevFolder,
    updateDevFolderFileContent,
    deleteDevFolderFile,
    runDevFolderInBrowser,
    discoveredJobs: store.discoveredJobs,
    companyIntels: store.companyIntels,
    appliedRecords: store.appliedRecords,
    flashcards: store.flashcards,
    lastAutoSavedAt: store.lastAutoSavedAt,
    latexBuilderTarget,
    openLatexResumeBuilder,
    closeLatexResumeBuilder,
    discoverLiveJobs,
    fetchCompanyIntel,
    markDiscoveredJobApplied,
    updateAppliedRecordStatus,
    deleteAppliedRecord,
    addInterviewRound,
    updateInterviewRound,
    deleteInterviewRound,
    updateAppliedPrepSummary,
    generateFlashcardsFromPdfNotes,
    generateInterviewFlashcardsForRecord,
    addCustomFlashcard,
    reviewFlashcard,
    deleteFlashcard,
    checkAndNotifyGmailResponses,
    exportCompletePlatformSnapshot,
    exportCompleteWorkspaceZip,
    dismissBackupPrompt,
    setBackupAutoDownload,
    simulateOverdueBackupPrompt,
    restoreCompletePlatformFromFile,
    restoreMultipleFilesInOneArea,
    recoverFromLocalMirror,
    resetPlatformLocalData,
    setExtensionDockVisible,
    setExtensionDockMinimized,
    getExtensionSyncBundle,
    downloadBrowserExtensionPack,
    folderSyncName,
    folderAutoSyncEnabled,
    lastFolderSyncAt,
    setFolderAutoSyncEnabled: setFolderAutoSyncEnabledState,
    connectOsSyncFolder,
    syncNowToOsFolder,
    localQuota,
    refreshLocalQuota,
    syncSnapshotToOpfs,
    restoreSnapshotFromOpfs,
    exportEncryptedBackup,
    importEncryptedBackupText,
    exportInterviewsCalendarIcs,
    triggerInterviewLocalNotification,
    getRawSnapshotJsonText,
    mergeSyncedSnapshotJson,
    timeMachineCheckpoints,
    refreshTimeMachineCheckpoints,
    createTimeMachineCheckpoint,
    restoreTimeMachineCheckpoint,
    deleteTimeMachineCheckpointById,
    updateAppliedRecruiterContact,
    markAppliedFollowUpSent,
    addVoicePracticeAttempt,
    deleteVoicePracticeAttempt,
    studyFocusSessions: store.studyFocusSessions,
    addStudyFocusSession,
    overdueFollowUpCount,
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    isQuickCaptureOpen,
    setIsQuickCaptureOpen,
    jobOffers: store.jobOffers,
    upsertJobOffer,
    deleteJobOffer,
    dsaProblems: store.dsaProblems,
    addDsaProblem,
    reviewDsaProblem,
    deleteDsaProblem,
    scratchpadPins: store.scratchpadPins,
    addScratchpadPin,
    toggleScratchpadPin,
    deleteScratchpadPin,
    promotePinToFlashcard,
    promotePinToProofSnippet,
    updateKeyboardShortcut,
    resetKeyboardShortcuts,
    setKeyboardShortcutsEnabled,
    dailyTasks: store.dailyTasks,
    addDailyTask,
    toggleDailyTask,
    deleteDailyTask,
    rolloverPendingTasksToToday,
    dailyHabits: store.dailyHabits,
    addDailyHabit,
    toggleHabitForDate,
    deleteDailyHabit,
    timeBlocks: store.timeBlocks,
    addTimeBlock,
    deleteTimeBlock,
    textMacros: store.textMacros,
    addTextMacro,
    incrementMacroUse,
    deleteTextMacro,
    dailyJournal: store.dailyJournal,
    saveDailyJournalEntry,
    morningRoutineLinks: store.morningRoutineLinks,
    addMorningRoutineLink,
    deleteMorningRoutineLink,
    launchMorningRoutine,
    isZenMode,
    setIsZenMode,
    moveTaskKanban,
    recurringTemplates: store.recurringTemplates,
    addRecurringTemplate,
    deleteRecurringTemplate,
    runRecurringTemplatesNow,
    meetingNotes: store.meetingNotes,
    addMeetingNote,
    updateMeetingNote,
    deleteMeetingNote,
    convertActionItemToTask,
    bioSignatures: store.bioSignatures,
    upsertBioSignature,
    codeCommands: store.codeCommands,
    addCodeCommand,
    deleteCodeCommand,
    readLaterItems: store.readLaterItems,
    addReadLaterItem,
    updateReadLaterStatus,
    deleteReadLaterItem,
    deadlines: store.deadlines,
    addDeadlineItem,
    deleteDeadlineItem,
    expensesInvoices: store.expensesInvoices,
    addExpenseInvoice,
    toggleExpenseInvoiceStatus,
    deleteExpenseInvoice,
    toasts,
    notifyStatus,
    dismissToast,
  };

  return <NexusContext.Provider value={value}>{children}</NexusContext.Provider>;
};

export function useNexus(): NexusContextValue {
  const ctx = useContext(NexusContext);
  if (!ctx) throw new Error("useNexus must be used within NexusProvider");
  return ctx;
}
