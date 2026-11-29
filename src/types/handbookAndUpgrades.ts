export type HandbookSurface = 'frontend' | 'backend';

export type HandbookRoleTier =
  | 'all'
  | 'student'
  | 'parent'
  | 'teacher'
  | 'admin'
  | 'superadmin';

export type HandbookAnnotationKind =
  | 'highlight_yellow'
  | 'highlight_green'
  | 'highlight_pink'
  | 'highlight_blue'
  | 'circle'
  | 'qa_zpd';

export interface HandbookCrossLink {
  targetChapterId: string;
  targetSurface: HandbookSurface;
  label: string;
  connectionReason: string;
}

export interface HandbookQuickAction {
  label: string;
  actionId:
    | 'open_zpd'
    | 'open_library'
    | 'open_schedule'
    | 'open_recordings'
    | 'open_quick_join'
    | 'open_live_watch'
    | 'open_meet_exam'
    | 'open_backend_platform'
    | 'open_backend_roster'
    | 'open_backend_youtube'
    | 'open_backend_inbox'
    | 'open_backend_cloudflare'
    | 'open_backend_erp';
}

export interface HandbookVisualStepNode {
  stepNumber: string;
  label: string;
  buttonName: string;
  detail: string;
  outcome: string;
  accentTone?: 'navy' | 'crimson' | 'emerald' | 'amber';
}

export interface HandbookVisualWorkflow {
  diagramTitle: string;
  whereToFind: string;
  shortcutHint?: string;
  nodes: HandbookVisualStepNode[];
}

export interface HandbookZpdTierContent {
  level1Independent: {
    headline: string;
    durationLabel: string;
    steps: string[];
    keyTerms: string[];
  };
  level2ZpdDeep: {
    headline: string;
    whyItWorks: string;
    multidimensionalInsights: string[];
    keyTerms: string[];
  };
  level3Mastery: {
    headline: string;
    advancedScenarios: string[];
    proTips: string[];
    keyTerms: string[];
  };
}

export interface HandbookChapter {
  id: string;
  surface: HandbookSurface;
  contextKey: string;
  roleTier: HandbookRoleTier;
  roleLabel: string;
  numberLabel: string;
  title: string;
  subtitle: string;
  readTimeLabel: string;
  visualWorkflow?: HandbookVisualWorkflow;
  zpdContent: HandbookZpdTierContent;
  crossLinks: HandbookCrossLink[];
  masteryChecklist: string[];
  quickAction?: HandbookQuickAction;
}

export interface HandbookAnnotationRecord {
  id: string;
  ownerUid: string;
  surface: HandbookSurface;
  chapterId: string;
  kind: HandbookAnnotationKind;
  quotedText: string;
  note: string;
  aiAnswerSummary: string;
  createdAt: string;
  updatedAt: string;
}

export interface HandbookZpdExplainerResponse {
  phrase: string;
  chapterTitle: string;
  level1Simple: string;
  level2ZpdDeep: string;
  level3MasteryTips: string;
  practicalExample: string;
  relatedConcepts: string[];
  modelUsed: string;
}

// =============================================================================
// Contextual Upgrade Proposals -> Free AI .md for AI Studio -> SuperAdmin Inbox
// =============================================================================

export type UpgradeProposalStatus =
  | 'submitted'
  | 'accepted'
  | 'in_progress'
  | 'upgraded'
  | 'declined';

export type ConflictRiskLevel = 'low' | 'medium' | 'high';

export type ProposalReactionEmoji = '👍' | '❤️' | '💡' | '🔥' | '🎉' | '🙏';

export const PROPOSAL_REACTION_EMOJIS: ProposalReactionEmoji[] = [
  '👍',
  '❤️',
  '💡',
  '🔥',
  '🎉',
  '🙏',
];

export const DECLINE_REASON_PRESETS: string[] = [
  'Xung đột với cơ chế bảo mật lớp học (1 tài khoản/1 thiết bị hoặc giới hạn 2 phụ huynh dự thính).',
  'Hệ thống đã có tính năng tương đương — xem hướng dẫn sử dụng chi tiết trong Cẩm nang ZPD.',
  'Ảnh hưởng đến kiến trúc dữ liệu lõi / phân quyền Firestore — cần chờ đợt nâng cấp hạ tầng giai đoạn sau.',
  'Ưu tiên giữ giao diện lớp học gọn sạch cho học sinh, tránh phân tán tập trung khi đang giảng bài.',
];

export interface ProposalReplyItem {
  id: string;
  authorName: string;
  authorEmail: string;
  authorRole: 'superadmin' | 'admin' | 'teacher' | 'parent' | 'student';
  message: string;
  createdAt: string;
}

export interface UpgradeProposalRecord {
  id: string;
  proposalCode: string;
  submitterUid: string;
  submitterName: string;
  submitterEmail: string;
  submitterRole: 'superadmin' | 'admin' | 'teacher' | 'parent' | 'student';
  contextSurface: HandbookSurface;
  contextModule: string;
  category: 'ux_ui' | 'pedagogy' | 'operations_crm' | 'security_calc' | 'viral_growth';
  urgency: 'normal' | 'high';
  title: string;
  originalIdea: string;
  aiMarkdownSpec: string;
  aiSummaryVi: string;
  conflictRisk: ConflictRiskLevel;
  conflictNotes: string[];
  affectedModules: string[];
  status: UpgradeProposalStatus;
  declineReason: string;
  alternativeGuidance: string;
  superAdminSummary: string;
  releaseNote: string;
  replies: ProposalReplyItem[];
  reactions: Record<string, string[]>; // emoji -> array of user emails/ids who reacted
  createdAt: string;
  updatedAt: string;
}

// =============================================================================
// Exam Calculator Keystroke Log & Viral Referral Attribution
// =============================================================================

export interface ExamCalcKeyLogEntry {
  id: string;
  timestampIso: string;
  modelName: string;
  angleMode: 'DEG' | 'RAD';
  expression: string;
  resultText: string;
  ok: boolean;
  errorText?: string;
}

export interface ExamCalcDiagnosticResult {
  summary: string;
  detectedIssues: Array<{
    expression: string;
    issueType: 'angle_mode' | 'syntax_parentheses' | 'concept_trap' | 'rounding';
    explanation: string;
    fixSuggestion: string;
  }>;
  encouragement: string;
  modelUsed: string;
}

export interface ReferralAttributionRecord {
  id: string;
  refCode: string;
  referrerName: string;
  sourceChannel: 'social_card' | 'resource_link' | 'a4_qr_code' | 'weekend_honor';
  landingPath: string;
  createdAt: string;
}
