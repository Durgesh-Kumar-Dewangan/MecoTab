export interface StarStoryItem {
  id: string;
  title: string;
  tag: "LEADERSHIP" | "CONFLICT" | "SYSTEM_DESIGN" | "BUG_FIX" | "DELIVERY" | "MENTORING";
  situation: string;
  task: string;
  action: string;
  result: string;
  metrics: string;
  updatedAt: number;
}

export type InterviewCategory =
  | "FRONTEND"
  | "BACKEND"
  | "SYSTEM_DESIGN"
  | "BEHAVIORAL"
  | "HR";

export interface InterviewQuestionItem {
  id: string;
  category: InterviewCategory;
  question: string;
  answer: string;
  status: "UNREVIEWED" | "NEEDS_WORK" | "CONFIDENT";
}

export interface WikiPageItem {
  id: string;
  title: string;
  tagsCsv: string;
  content: string; // supports [[Page Title]] backlinks
  updatedAt: number;
}

export interface SavedTabSessionItem {
  id: string;
  name: string;
  tabs: Array<{
    title: string;
    url: string;
    sourcePlatform: string;
    cookieContextId: string;
  }>;
  createdAt: number;
}

export type AutoRuleTrigger =
  | "INTERVIEW_STAGE"
  | "DEADLINE_3D"
  | "CRM_OVERDUE_5D"
  | "DSA_DUE_3PLUS";

export type AutoRuleAction =
  | "CREATE_TOP3_TASK"
  | "CREATE_FOLLOWUP_REMINDER"
  | "LOG_STANDUP_NOTE";

export interface AutoRuleItem {
  id: string;
  name: string;
  trigger: AutoRuleTrigger;
  action: AutoRuleAction;
  enabled: boolean;
  lastRunKey?: string;
}

export type OkrAutoLinkMetric =
  | "NONE"
  | "APPLIED_COUNT"
  | "DSA_SOLVED"
  | "FOCUS_HOURS"
  | "TASKS_DONE";

export interface OkrGoalItem {
  id: string;
  title: string;
  quarter: string;
  target: number;
  current: number;
  unit: string;
  autoLink: OkrAutoLinkMetric;
}

export interface EncryptedVaultEntry {
  id: string;
  label: string;
  category: "ID_NOTE" | "RECOVERY" | "CREDENTIAL" | "PRIVATE";
  ivBase64: string;
  saltBase64: string;
  cipherBase64: string;
  createdAt: number;
}

export interface VoiceMemoMarker {
  id: string;
  timeSec: number;
  note: string;
}

export interface VoiceMemoMeta {
  id: string;
  title: string;
  durationSec: number;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
  markers: VoiceMemoMarker[];
}

export type WhiteboardTool = "PEN" | "RECT" | "CIRCLE" | "ARROW" | "TEXT";

export interface WhiteboardShape {
  id: string;
  tool: WhiteboardTool;
  color: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  text?: string;
  points?: Array<{ x: number; y: number }>;
}
