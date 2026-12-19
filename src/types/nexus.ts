export enum PlatformCategory {
  JOB = "JOB",
  SOCIAL = "SOCIAL",
  CODING = "CODING",
  CUSTOM = "CUSTOM",
}

export enum CodingSubcategory {
  DSA_PROBLEM_SOLVING = "DSA_PROBLEM_SOLVING",
  COMPETITIVE_PROGRAMMING = "COMPETITIVE_PROGRAMMING",
  DEVELOPMENT_PROJECTS = "DEVELOPMENT_PROJECTS",
  AGGREGATED_PORTFOLIO = "AGGREGATED_PORTFOLIO",
}

export enum AdapterMode {
  DEDICATED = "DEDICATED",
  GENERIC_CAPTURE = "GENERIC_CAPTURE",
}

export enum VisibilityStatus {
  PUBLIC = "PUBLIC",
  VERIFIED = "VERIFIED",
  PRIVATE = "PRIVATE",
}

export enum ApplicationStage {
  DISCOVERED = "DISCOVERED",
  SAVED = "SAVED",
  DRAFTING = "DRAFTING",
  APPLIED = "APPLIED",
  INTERVIEW = "INTERVIEW",
  OFFER = "OFFER",
  REJECTED = "REJECTED",
}

export enum EmailType {
  JOB_APPLICATION = "JOB_APPLICATION",
  FREELANCE_CLIENT = "FREELANCE_CLIENT",
  OUTREACH = "OUTREACH",
  CODING_DEV = "CODING_DEV",
}

export const EMAIL_TYPE_LABELS: Record<EmailType, string> = {
  [EmailType.JOB_APPLICATION]: "Job Applications",
  [EmailType.FREELANCE_CLIENT]: "Freelance / Client",
  [EmailType.OUTREACH]: "Outreach",
  [EmailType.CODING_DEV]: "Coding / Dev",
};

export enum ReplySignal {
  INTERVIEW = "INTERVIEW",
  QUESTION = "QUESTION",
  OFFER = "OFFER",
  REJECTION = "REJECTION",
  AUTO_ACK = "AUTO_ACK",
  INFO = "INFO",
}

export const REPLY_SIGNAL_LABELS: Record<ReplySignal, string> = {
  [ReplySignal.INTERVIEW]: "Interview",
  [ReplySignal.QUESTION]: "Question",
  [ReplySignal.OFFER]: "Offer",
  [ReplySignal.REJECTION]: "Rejection",
  [ReplySignal.AUTO_ACK]: "Auto-Ack",
  [ReplySignal.INFO]: "Update",
};

export enum PrimaryHub {
  WORKSPACE = "WORKSPACE",
  JOB_SCOUT = "JOB_SCOUT",
  CODOLIO = "CODOLIO",
  SOCIAL = "SOCIAL",
  GMAIL = "GMAIL",
  STUDY_PDF = "STUDY_PDF",
  PROFILE = "PROFILE",
}

export enum AppThemeMode {
  SYSTEM = "SYSTEM",
  LIGHT = "LIGHT",
  DARK = "DARK",
}

export enum NotificationDeliveryMode {
  INSTANT = "INSTANT",
  DAILY_DIGEST = "DAILY_DIGEST",
  SILENT = "SILENT",
}

export const NOTIFICATION_MODE_LABELS: Record<NotificationDeliveryMode, string> = {
  [NotificationDeliveryMode.INSTANT]: "Instant",
  [NotificationDeliveryMode.DAILY_DIGEST]: "Daily Digest",
  [NotificationDeliveryMode.SILENT]: "Silent",
};

export enum AiSynthesisEngine {
  GEMINI_SERVER = "GEMINI_SERVER",
  GROQ_SERVER = "GROQ_SERVER",
  OPENAI_SERVER = "OPENAI_SERVER",
  CUSTOM_COMPAT_SERVER = "CUSTOM_COMPAT_SERVER",
  LOCAL_DETERMINISTIC = "LOCAL_DETERMINISTIC",
}

export type AiBillingTier = "UNPAID" | "PAID";

export interface AiModelPreset {
  id: string;
  provider: AiSynthesisEngine;
  providerName: string;
  modelId: string;
  label: string;
  tier: AiBillingTier;
  tierBadge: string;
  envSecretName: string;
}

export enum PdfSmartView {
  ALL = "ALL",
  PINNED = "PINNED",
  UNLABELED = "UNLABELED",
  RECENT = "RECENT",
  CUSTOM_COVER = "CUSTOM_COVER",
}

export const PDF_SMART_VIEW_LABELS: Record<PdfSmartView, string> = {
  [PdfSmartView.ALL]: "All PDFs",
  [PdfSmartView.PINNED]: "Pinned",
  [PdfSmartView.UNLABELED]: "Unlabeled",
  [PdfSmartView.RECENT]: "Recently Read",
  [PdfSmartView.CUSTOM_COVER]: "Custom Cover",
};

export enum PaperStyle {
  BLANK = "BLANK",
  RULED = "RULED",
  DOT_GRID = "DOT_GRID",
}

export const PAPER_STYLE_LABELS: Record<PaperStyle, string> = {
  [PaperStyle.BLANK]: "Blank",
  [PaperStyle.RULED]: "Ruled",
  [PaperStyle.DOT_GRID]: "Dot Grid",
};

export enum InkTool {
  PENCIL = "PENCIL",
  BALLPOINT = "BALLPOINT",
  SHAPE_LINE = "SHAPE_LINE",
  SHAPE_ARROW = "SHAPE_ARROW",
  SHAPE_RECT = "SHAPE_RECT",
  SHAPE_CIRCLE = "SHAPE_CIRCLE",
  STROKE_ERASER = "STROKE_ERASER",
  PIXEL_ERASER = "PIXEL_ERASER",
  SELECT_MOVE = "SELECT_MOVE",
}

export const INK_TOOL_LABELS: Record<InkTool, string> = {
  [InkTool.PENCIL]: "Pencil",
  [InkTool.BALLPOINT]: "Ballpoint",
  [InkTool.SHAPE_LINE]: "Line",
  [InkTool.SHAPE_ARROW]: "Arrow",
  [InkTool.SHAPE_RECT]: "Rect",
  [InkTool.SHAPE_CIRCLE]: "Circle",
  [InkTool.STROKE_ERASER]: "Stroke Eraser",
  [InkTool.PIXEL_ERASER]: "Pixel Eraser",
  [InkTool.SELECT_MOVE]: "Select/Move",
};

export enum FieldMappingSource {
  PROFILE = "PROFILE",
  AI = "AI",
  UNMAPPED = "UNMAPPED",
}

export const FIELD_SOURCE_LABELS: Record<FieldMappingSource, string> = {
  [FieldMappingSource.PROFILE]: "Profile",
  [FieldMappingSource.AI]: "AI Synthesized",
  [FieldMappingSource.UNMAPPED]: "Unmapped",
};

export interface PlatformSignupRecord {
  id: string;
  accountLabel: string;
  emailOrGmail: string;
  usernameOrHandle: string;
  signupUrl: string;
  status: "SIGNED_UP" | "LOGGED_IN" | "VERIFIED";
  notes: string;
  savedAt: number;
}

export interface PlatformEntity {
  id: string;
  name: string;
  url: string;
  category: PlatformCategory;
  codingSubcategory: CodingSubcategory | "";
  adapterMode: AdapterMode;
  broadcastSearchEnabled: boolean;
  isEnabled: boolean;
  isPinned: boolean;
  sortOverride: string;
  filterOverride: string;
  cookieContextId: string;
  handle: string;
  profileUrl: string;
  lastSyncedAt: number;
  syncCooldownMinutes: number;
  visibilityStatus: VisibilityStatus;
  emailTraceRule: string;
  primaryMetricLabel: string;
  primaryMetricValue: string;
  secondaryMetricLabel: string;
  secondaryMetricValue: string;
  paneMode: string;
  livePreviewEnabled?: boolean;
  savedSignups?: PlatformSignupRecord[];
}

export interface JobListingEntity {
  id: string;
  platformId: string;
  platformName: string;
  title: string;
  company: string;
  location: string;
  salaryRange: string;
  rating: number;
  postedDaysAgo: number;
  description: string;
  requirementsCsv: string;
  url: string;
  isSaved: boolean;
  savedFolderPath: string;
  matchScore: number;
  duplicateGroupKey: string;
  isGhostFlagged: boolean;
  stage: ApplicationStage;
  lastActivityAt: number;
  jdVersion: number;
  previousDescription: string;
  draftCoverNote: string;
  followUpDueAt: number;
  archivedMarkdown?: string;
}

export interface CustomAutofillColumn {
  id: string;
  columnTitle: string;
  value: string;
  category: string;
  selectedForFill: boolean;
}

export interface SavedVaultImage {
  id: string;
  title: string;
  category: string;
  dataUrl: string;
  updatedAt: number;
}

export type ImportantDocType =
  | "Resume"
  | "Certificate"
  | "ID / Verification"
  | "Transcript"
  | "Cover Letter"
  | "Portfolio"
  | "Other";

export interface ImportantDocumentItem {
  id: string;
  title: string;
  docType: ImportantDocType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  blobStorageKey: string;
  notes: string;
  addedAt: number;
}

export interface CandidateProfileEntity {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  headline: string;
  summary: string;
  skillsCsv: string;
  experienceSummary: string;
  educationSummary: string;
  resumeText: string;
  portfolioUrl: string;
  githubHandle: string;
  linkedinUrl: string;
  profilePhotoDataUrl?: string;
  aiGeneratedSummary?: string;
  aiSummaryProvider?: string;
  aiSummaryUpdatedAt?: number;
  importantDocs?: ImportantDocumentItem[];
  customColumns?: CustomAutofillColumn[];
  savedImages?: SavedVaultImage[];
}

export interface LanguageFunctionTypeItem {
  id: string;
  name: string;
  kind: "Function" | "Type" | "Hook" | "Class / Interface" | "Pattern";
  signature: string;
  frameworkOrLib: string;
  description: string;
  exampleCode: string;
}

export interface ProgrammingLanguageEntry {
  id: string;
  name: string;
  paradigm: string;
  summary: string;
  frameworksAndLibs: string[];
  items: LanguageFunctionTypeItem[];
}

export interface LanguageBookEntry {
  id: string;
  languageName: string;
  customTabId?: string;
  title: string;
  author: string;
  category: "Book" | "Official Docs" | "Cheatsheet" | "Course Notes" | "Code File";
  notes: string;
  linkedPdfId?: string;
  referenceUrl?: string;
  fileName?: string;
  fileContent?: string;
  isPinned: boolean;
  addedAt: number;
}

export interface CustomBookTab {
  id: string;
  name: string;
  languageName: string;
  accentHex: string;
  createdAt: number;
}

export interface DevFolderFile {
  id: string;
  name: string;
  language: string;
  mimeType: string;
  sizeBytes: number;
  content: string;
  linkedPdfId?: string;
  updatedAt: number;
}

export interface DevFolderTab {
  id: string;
  name: string;
  languageName: string;
  description: string;
  entryFileName?: string;
  files: DevFolderFile[];
  lastRunUrl?: string;
  lastRunAt?: number;
  lastRunSummary?: string;
  createdAt: number;
}

export interface AnswerVaultEntity {
  id: string;
  questionPattern: string;
  category: string;
  approvedAnswer: string;
  tagsCsv: string;
  usageCount: number;
  updatedAt: number;
}

export interface ProofSnippetEntity {
  id: string;
  title: string;
  sourcePlatform: string;
  metricHighlight: string;
  summary: string;
  url: string;
  tagsCsv: string;
}

export interface SocialDraftEntity {
  id: string;
  content: string;
  targetPlatformIdsCsv: string;
  perPlatformOverrides: Record<string, string>;
  mediaDataUrls: string[];
  scheduledAt: number | null;
  status: "DRAFT" | "QUEUED" | "SCHEDULED" | "PUBLISHED";
  preflightSummary: string;
  updatedAt: number;
}

export interface GmailThreadEntity {
  id: string;
  threadId: string;
  sender: string;
  senderEmail: string;
  subject: string;
  snippet: string;
  bodyPreview: string;
  emailType: EmailType;
  replySignal: ReplySignal;
  exactPlatformName: string;
  correlatedJobId: string;
  receivedAt: number;
  isUnread: boolean;
  notificationDispatched: boolean;
}

export interface WorkspacePresetEntity {
  id: string;
  name: string;
  searchQuery: string;
  categoryFilter: string;
  minRating: number;
  sortMode: string;
  activePlatformIdsCsv: string;
  splitPaneEnabled: boolean;
  createdAt: number;
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  sourcePlatform: string;
  cookieContextId: string;
  lastVisitedAt: number;
  isLoading: boolean;
  progress: number;
  isDesktopMode: boolean;
  textZoom: number;
  isIncognito: boolean;
  isPinned: boolean;
  sortOrder: number;
  forceDark: boolean;
  blockedCount: number;
  historyStack: string[];
  historyIndex: number;
}

export interface BrowserBookmark {
  id: string;
  title: string;
  url: string;
  sourcePlatform: string;
  createdAt: number;
}

export interface BrowserHistoryEntry {
  id: string;
  title: string;
  url: string;
  sourcePlatform: string;
  visitedAt: number;
}

export interface BrowserDownload {
  id: string;
  fileName: string;
  url: string;
  mimeType: string;
  status: "DOWNLOADING" | "COMPLETED" | "FAILED" | "CANCELLED";
  bytesDownloaded: number;
  bytesTotal: number;
  createdAt: number;
  contentText?: string;
  dataUrl?: string;
}

export interface PdfFolderEntity {
  id: string;
  name: string;
  parentId: string | null;
  accentHex: string;
  createdAt: number;
}

export interface LightingConfig {
  brightness: number; // -0.45 .. +0.45
  contrast: number; // 0.6 .. 1.8
  scanThreshold: boolean;
  sepiaWarmth: number; // 0 .. 1
  darkInvert: boolean;
  smartCropMargin: number; // 0 .. 0.14
  roiEnabled: boolean;
  roiLeft: number;
  roiTop: number;
  roiRight: number;
  roiBottom: number;
}

export interface PdfDocumentEntity {
  id: string;
  title: string;
  author: string;
  sampleKey?: string; // built-in sample guide key
  dataBase64Key?: string; // key in IndexedDB or localStorage for imported PDFs
  folderId: string | null;
  tagsCsv: string;
  pageCount: number;
  fileSizeBytes: number;
  currentPage: number;
  zoomLevel: number;
  lighting: LightingConfig;
  customCoverUri: string;
  customCoverPage: number | null;
  isPinned: boolean;
  lastReadAt: number;
}

export interface InkPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface InkStroke {
  id: string;
  tool: InkTool;
  color: string; // hex e.g. "#1A73E8"
  strokeWidth: number;
  points: InkPoint[];
  snapShape?: boolean;
}

export interface ScratchpadPageEntity {
  id: string;
  pdfId: string;
  pageIndex: number;
  isDetachedClone: boolean;
  paperStyle: PaperStyle;
  inkStrokes: InkStroke[];
  topSheetText: string;
  bookmarkStripColor: string;
  bookmarkLabel: string;
  isFlagged: boolean;
  updatedAt: number;
}

export interface CredentialsAndSettingsState {
  themeMode: AppThemeMode;
  aiEngine: AiSynthesisEngine;
  aiModel: string;
  aiTierPreference: AiBillingTier;
  aiCustomBaseUrl: string;
  gmailClientId: string;
  gmailRedirectUri: string;
  gmailConnectedEmail: string;
  gmailAccessToken: string;
  gmailOAuthConnected: boolean;
  notificationMode: NotificationDeliveryMode;
  quietHoursEnabled: boolean;
  quietStartHour: number;
  quietEndHour: number;
  notifyJobApplications: boolean;
  notifyFreelanceClient: boolean;
  notifyOutreach: boolean;
  notifyCodingDev: boolean;
  browserAdBlockEnabled: boolean;
  warmWebViewLimit: number;
  lastBackupExportedAt?: number;
  backupPromptDismissedAt?: number;
  backupAutoDownloadEnabled?: boolean;
  extensionDockVisible?: boolean;
  extensionDockMinimized?: boolean;
  keyboardShortcutsEnabled?: boolean;
  keyboardShortcuts?: Record<string, string>;
}

export interface AutofillFieldPreview {
  fieldName: string;
  proposedValue: string;
  source: FieldMappingSource;
  confidenceNote: string;
}

export interface MatchAnalysisResult {
  scorePercent: number;
  matchedKeywords: string[];
  missingGaps: string[];
  tailoredCoverNote: string;
  fieldMappings: AutofillFieldPreview[];
  usedLiveAi: boolean;
  providerUsedLabel: string;
}

export interface WorkspaceFilterState {
  searchQuery: string;
  selectedCategory: string;
  minRating: number;
  sortMode: string;
  splitPaneMode: boolean;
  focusedPlatformId: string | null;
  selectedJobId: string | null;
}

export interface PdfReaderUiState {
  activeDocumentId: string | null;
  currentPage: number;
  facingPagesEnabled: boolean;
  coverOffsetEnabled: boolean;
  fullscreenReadOnly: boolean;
  pageCurlEffectEnabled: boolean;
  zoomLevel: number;
  fitMode: string;
  lighting: LightingConfig;
  scratchpadTabOpen: boolean;
  topSheetOpen: boolean;
  activeTool: InkTool;
  activeInkColor: string;
  activeStrokeWidth: number;
  shapeSnapEnabled: boolean;
  readingGestureLock: boolean;
  coupledZoomPan: boolean;
  stylusOnlyPalmRejection: boolean;
}

export type CompensationType = "PAID" | "STIPEND" | "UNPAID";

export type AppliedResponseStatus =
  | "APPLIED"
  | "AUTO_ACK"
  | "QUESTION"
  | "INTERVIEW"
  | "OFFER"
  | "REJECTED";

export interface DiscoveredJobItem {
  id: string;
  title: string;
  company: string;
  companyDomain: string;
  location: string;
  sourceSite: string;
  applyUrl: string;
  compensationType: CompensationType;
  stipendOrSalary: string;
  roleType: string;
  genuinenessScore: number;
  genuinenessVerdict: "VERIFIED_GENUINE" | "LIKELY_GENUINE" | "CAUTION";
  genuinenessReason: string;
  resumeMatchScore: number;
  summary: string;
  citations: Array<{ title: string; url: string }>;
  discoveredAt: number;
}

export interface CompanyProductItem {
  name: string;
  category: string;
  description: string;
}

export interface CompanyOfficePhoto {
  title: string;
  imageUrl: string;
  sourceUrl: string;
}

export interface CompanyIntelProfile {
  id: string;
  companyName: string;
  domain: string;
  logoUrl: string;
  orgType: string;
  headquarters: string;
  locations: string[];
  valuationOrNetWorth: string;
  founded: string;
  employeeCount: string;
  summary: string;
  careersUrl: string;
  products: CompanyProductItem[];
  officePhotos: CompanyOfficePhoto[];
  citations: Array<{ title: string; url: string }>;
  usedLiveWebSearch: boolean;
  fetchedAt: number;
}

export type InterviewRoundStatus =
  | "UPCOMING"
  | "COMPLETED"
  | "PASSED"
  | "PENDING_RESULT";

export type InterviewRoundType =
  | "OA / Coding"
  | "Technical"
  | "System Design"
  | "Hiring Manager"
  | "HR / Behavioral";

export interface InterviewRoundItem {
  id: string;
  roundName: string;
  roundType: InterviewRoundType;
  status: InterviewRoundStatus;
  scheduledDate: string;
  prepNotes: string;
  questionsAsked: string;
}

export interface StudyFlashcard {
  id: string;
  sourceType: "PDF_BOOKMARK" | "PDF_NOTE" | "INTERVIEW_PREP" | "CUSTOM";
  sourcePdfId?: string;
  sourceLabel: string;
  tagsCsv: string;
  front: string;
  back: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: number;
  lastReviewedAt?: number;
  createdAt: number;
}

export interface RecruiterContact {
  name: string;
  email: string;
  linkedinUrl: string;
  referralName?: string;
  lastContactedAt?: number;
  followUpNotes?: string;
}

export interface VoicePracticeAttempt {
  id: string;
  prompt: string;
  transcript: string;
  durationSec: number;
  wordCount: number;
  wpm: number;
  fillerCount: number;
  fillerWordsFound: string[];
  starScore: number;
  keywordScore: number;
  overallScore: number;
  feedback: string;
  practicedAt: number;
}

export interface StudyFocusSession {
  id: string;
  targetType: "PDF" | "FLASHCARDS" | "CODING" | "INTERVIEW";
  targetLabel: string;
  minutes: number;
  completedAt: number;
  dateKey: string; // YYYY-MM-DD
}

export interface AppliedJobRecord {
  id: string;
  jobId?: string;
  title: string;
  company: string;
  companyDomain: string;
  platformName: string;
  location: string;
  applyUrl: string;
  compensationType: CompensationType;
  stipendOrSalary: string;
  roleType: string;
  genuinenessScore: number;
  resumeMatchScore: number;
  appliedAt: number;
  monthKey: string;
  dateLabel: string;
  notes: string;
  responseStatus: AppliedResponseStatus;
  responseSnippet?: string;
  matchedThreadId?: string;
  notifiedAt?: number;
  interviewRounds?: InterviewRoundItem[];
  prepSummary?: string;
  recruiterContact?: RecruiterContact;
  voicePracticeAttempts?: VoicePracticeAttempt[];
}

export interface JobOfferComparisonItem {
  id: string;
  company: string;
  role: string;
  location: string;
  currency: "USD" | "INR" | "EUR" | "GBP";
  baseSalary: number;
  annualBonus: number;
  equityAnnual: number;
  signOnBonus: number;
  remoteSavingsAnnual: number;
  colIndex: number; // 100 = baseline
  taxRatePct: number;
  workLifeScore: number; // 1-10
  growthScore: number; // 1-10
  learningScore: number; // 1-10
  notes?: string;
  createdAt: number;
}

export type DsaDifficulty = "Easy" | "Medium" | "Hard";

export interface DsaProblemItem {
  id: string;
  title: string;
  platform: string;
  pattern: string;
  difficulty: DsaDifficulty;
  url?: string;
  timeComplexity?: string;
  spaceComplexity?: string;
  mistakeNotes?: string;
  confidence: 1 | 2 | 3 | 4 | 5;
  reviewCount: number;
  lastReviewedAt: number;
  nextReviewAt: number;
  createdAt: number;
}

export type ScratchpadPinTag = "LINK" | "SNIPPET" | "THOUGHT" | "INTERVIEW";

export interface ScratchpadPinItem {
  id: string;
  content: string;
  tag: ScratchpadPinTag;
  pinned?: boolean;
  createdAt: number;
}

export interface DailyTaskItem {
  id: string;
  title: string;
  priority: "TOP3" | "NORMAL";
  done: boolean;
  dateKey: string; // YYYY-MM-DD
  category: "APPLY" | "STUDY" | "CODE" | "ADMIN" | "PERSONAL";
  kanbanStatus?: "BACKLOG" | "THIS_WEEK" | "TODAY" | "WAITING" | "DONE";
  createdAt: number;
}

export interface DailyHabitItem {
  id: string;
  name: string;
  targetLabel: string;
  completedDates: string[]; // YYYY-MM-DD[]
}

export interface TimeBlockItem {
  id: string;
  dateKey: string; // YYYY-MM-DD
  startHour: number; // e.g. 9
  durationHours: number; // e.g. 1.5
  title: string;
  category: "DEEP_WORK" | "APPLY" | "STUDY" | "INTERVIEW" | "BREAK" | "ADMIN";
}

export interface TextMacroItem {
  id: string;
  trigger: string; // e.g. /intro
  title: string;
  body: string;
  category: "EMAIL" | "LINKEDIN" | "APPLY" | "CODE" | "GENERAL";
  useCount: number;
}

export interface DailyJournalEntry {
  dateKey: string; // YYYY-MM-DD
  wins: string;
  blockers: string;
  tomorrowFocus: string;
  mood: "GREAT" | "GOOD" | "OKAY" | "TIRED";
  updatedAt: number;
}

export interface MorningRoutineLink {
  id: string;
  label: string;
  url: string;
}

export interface RecurringTaskTemplate {
  id: string;
  title: string;
  cadence: "DAILY" | "WEEKLY_MON" | "WEEKLY_FRI" | "MONTHLY_1";
  category: DailyTaskItem["category"];
  priority: DailyTaskItem["priority"];
  lastGeneratedDateKey?: string;
}

export interface MeetingActionItem {
  id: string;
  text: string;
  done: boolean;
  convertedToTask?: boolean;
}

export interface MeetingNoteItem {
  id: string;
  templateType: "RECRUITER" | "TECHNICAL" | "ONE_ON_ONE" | "CLIENT";
  title: string;
  dateKey: string;
  attendees: string;
  notes: string;
  actionItems: MeetingActionItem[];
  createdAt: number;
}

export interface BioSignatureItem {
  id: string;
  persona: "JOB_SEEKER" | "FREELANCER" | "OPEN_SOURCE" | "ACADEMIC";
  label: string;
  shortBio: string;
  longBio: string;
  emailSignature: string;
}

export interface CodeSnippetCommand {
  id: string;
  title: string;
  category: "GIT" | "DOCKER" | "NPM" | "SQL" | "FFMPEG" | "SHELL";
  command: string;
  tagsCsv: string;
  description?: string;
}

export interface ReadLaterItem {
  id: string;
  title: string;
  url: string;
  estMinutes: number;
  tagsCsv: string;
  status: "TO_READ" | "READING" | "ARCHIVED";
  addedAt: number;
}

export interface DeadlineItem {
  id: string;
  title: string;
  category: "VISA_ID" | "CERT" | "HACKATHON" | "APPLICATION" | "OTHER";
  dueDate: string; // YYYY-MM-DD
  notes?: string;
}

export interface ExpenseInvoiceItem {
  id: string;
  kind: "EXPENSE" | "INVOICE";
  title: string;
  clientOrVendor: string;
  amount: number;
  currency: "USD" | "INR" | "EUR" | "GBP";
  date: string; // YYYY-MM-DD
  category: string;
  status: "PAID" | "PENDING" | "RECURRING";
  notes?: string;
}
