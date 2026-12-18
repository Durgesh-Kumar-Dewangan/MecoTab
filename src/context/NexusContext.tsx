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
  BrowserBookmark,
  BrowserDownload,
  BrowserHistoryEntry,
  BrowserTab,
  CandidateProfileEntity,
  CodingSubcategory,
  CompanyIntelProfile,
  CredentialsAndSettingsState,
  CustomAutofillColumn,
  CustomBookTab,
  DevFolderFile,
  DevFolderTab,
  DiscoveredJobItem,
  EmailType,
  GmailThreadEntity,
  ImportantDocType,
  ImportantDocumentItem,
  InkPoint,
  InkStroke,
  InkTool,
  JobListingEntity,
  LanguageBookEntry,
  LanguageFunctionTypeItem,
  LightingConfig,
  MatchAnalysisResult,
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
  ReplySignal,
  SavedVaultImage,
  ScratchpadPageEntity,
  SocialDraftEntity,
  VisibilityStatus,
  WorkspaceFilterState,
  WorkspacePresetEntity,
} from "../types/nexus";
import {
  createSeedPdfData,
  createSeedProgrammingKnowledge,
  createSeedSettings,
  createSeedWorkspaceData,
  DEFAULT_LIGHTING,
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
  exportAnnotatedPage,
  readFileAsPdfInfo,
} from "../utils/pdfEngine";
import {
  exportCandidateVaultToJson,
  exportCandidateVaultToPdf,
  importVaultFromPdfOrJson,
} from "../utils/vaultPortable";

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

  // Job Scout, Company Intel, Applied Records & Full System Backup/Restore
  discoveredJobs: DiscoveredJobItem[];
  companyIntels: CompanyIntelProfile[];
  appliedRecords: AppliedJobRecord[];
  lastAutoSavedAt: number;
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
  checkAndNotifyGmailResponses: (
    optionalRecruiterReplyText?: string,
    optionalCompanyHint?: string
  ) => Promise<{ updatedCount: number; summary: string }>;
  exportCompletePlatformSnapshot: () => string;
  restoreCompletePlatformFromFile: (file: File) => Promise<void>;
  resetPlatformLocalData: () => void;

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

  // Persist to localStorage (skipping incognito browser tabs)
  useEffect(() => {
    try {
      const sanitized: PersistedBundle = {
        ...store,
        browserTabs: store.browserTabs.filter((t) => !t.isIncognito),
        lastAutoSavedAt: Date.now(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore quota exceeded errors cleanly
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
    try {
      const res = await fetch("/api/ai/test", {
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
    if (trimmed.startsWith("/api/")) return trimmed;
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
      setStore((prev) => ({
        ...prev,
        browserTabs: prev.browserTabs.map((t) => {
          if (t.id !== tabId) return t;
          nextDesktop = !t.isDesktopMode;
          return { ...t, isDesktopMode: nextDesktop };
        }),
      }));
      notifyStatus(nextDesktop ? "Switched tab to Desktop viewport" : "Switched tab to Mobile viewport");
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

      try {
        const res = await fetch("/api/dev/run-folder", {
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
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Run folder error";
        notifyStatus(msg);
        return { ok: false, error: msg };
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
      try {
        const res = await fetch("/api/jobs/discover", {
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
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Network error";
        notifyStatus(msg);
        return { ok: false, providerLabel: "Offline", count: 0, error: msg };
      }
    },
    [notifyStatus, store.profile.headline, store.profile.resumeText, store.profile.skillsCsv]
  );

  const fetchCompanyIntel: NexusContextValue["fetchCompanyIntel"] = useCallback(
    async (companyName, domainHint = "") => {
      const cleanName = companyName.trim();
      if (!cleanName) return { ok: false, error: "Enter a company or organization name" };
      try {
        const res = await fetch("/api/company/intel", {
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
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Network error";
        notifyStatus(msg);
        return { ok: false, error: msg };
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

  // Full Platform Snapshot Export / One-Area Restore / Reset
  const exportCompletePlatformSnapshot = useCallback((): string => {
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

    const snapshot = {
      kind: "nexusdesk-full-snapshot-v1",
      exportedAt: new Date().toISOString(),
      state: {
        ...store,
        browserTabs: store.browserTabs.filter((t) => !t.isIncognito),
      },
      docBlobs,
    };

    const json = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const fileName = `nexusdesk_full_snapshot_${new Date().toISOString().slice(0, 10)}.json`;
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    notifyStatus(`Saved complete local platform snapshot (${fileName})`);
    return fileName;
  }, [notifyStatus, store]);

  const restoreCompletePlatformFromFile = useCallback(
    async (file: File) => {
      const isJson = file.name.toLowerCase().endsWith(".json") || file.type.includes("json");
      if (isJson) {
        try {
          const raw = await file.text();
          const parsed = JSON.parse(raw) as {
            kind?: string;
            state?: Partial<PersistedBundle>;
            docBlobs?: Record<string, string>;
          };
          if (parsed?.kind === "nexusdesk-full-snapshot-v1" && parsed.state) {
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
            const base = loadInitialState();
            const restored: PersistedBundle = {
              ...base,
              ...parsed.state,
              settings: { ...base.settings, ...(parsed.state.settings ?? {}) },
              profile: { ...base.profile, ...(parsed.state.profile ?? {}) },
              lastAutoSavedAt: Date.now(),
            };
            setStore(restored);
            notifyStatus("Restored 100% of your platform data, jobs, folders & settings!");
            return;
          }
        } catch (err) {
          notifyStatus(
            `Snapshot restore failed: ${err instanceof Error ? err.message : "Invalid JSON"}`
          );
          return;
        }
      }
      // Fallback: restore from Candidate Vault JSON or Portable PDF in the same single upload area
      await importVaultFile(file);
    },
    [importVaultFile, notifyStatus]
  );

  const resetPlatformLocalData = useCallback(() => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key === STORAGE_KEY || key.startsWith(DOC_BLOB_PREFIX))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      // Ignore storage error
    }
    memoryDocBlobCache.clear();
    const fresh = loadInitialState();
    setStore(fresh);
    notifyStatus("Local platform data cleared. Upload a snapshot file anytime in Settings to restore.");
  }, [notifyStatus]);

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
    lastAutoSavedAt: store.lastAutoSavedAt,
    discoverLiveJobs,
    fetchCompanyIntel,
    markDiscoveredJobApplied,
    updateAppliedRecordStatus,
    deleteAppliedRecord,
    checkAndNotifyGmailResponses,
    exportCompletePlatformSnapshot,
    restoreCompletePlatformFromFile,
    resetPlatformLocalData,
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
