export type OpsRole = 'applicant' | 'student' | 'parent' | 'teacher' | 'admin';

export type EnrollmentStatus = 'new' | 'confirmed' | 'assessing' | 'enrolled';

export type ProposalCategory = 'webapp' | 'pedagogy' | 'schedule_tuition' | 'care_ops';
export type ProposalPriority = 'P1' | 'P2' | 'P3';
export type ProposalOwnerRole = 'admin' | 'teacher' | 'coordinator';
export type ProposalStatus = 'new' | 'triaged' | 'in_progress' | 'resolved' | 'verified';

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  role: OpsRole;
  linkedStudentIds: string[];
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface EnrollmentRecord {
  id: string;
  ticketCode: string;
  applicantUid: string;
  studentName: string;
  grade: string;
  packageId: string;
  packageTitle: string;
  scheduleSlot: string;
  phoneMasked: string;
  note: string;
  status: EnrollmentStatus;
  assignedTeacherUid: string;
  assignedTeacherName: string;
  slaDueAtIso: string;
  roadmapId: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface RoadmapMilestone {
  id: string;
  week: number;
  title: string;
  objective: string;
  assignmentTask: string;
  status: 'pending' | 'submitted' | 'reviewed';
  teacherFeedback: string;
  score: number;
}

export interface RoadmapCheckin {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: OpsRole;
  message: string;
  createdAtIso: string;
}

export interface LearningRoadmapRecord {
  id: string;
  studentUid: string;
  studentName: string;
  parentUid: string;
  parentName: string;
  teacherUid: string;
  teacherName: string;
  grade: string;
  courseTitle: string;
  enrollmentId: string;
  currentWeek: number;
  masteryScore: number;
  completionRate: number;
  milestones: RoadmapMilestone[];
  checkins: RoadmapCheckin[];
  parentAckAtIso: string;
  slaDueAtIso: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface ProposalComment {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: OpsRole;
  text: string;
  createdAtIso: string;
}

export interface KnowledgeProposalRecord {
  id: string;
  proposalCode: string;
  submitterUid: string;
  submitterName: string;
  submitterRole: OpsRole;
  category: ProposalCategory;
  title: string;
  description: string;
  priority: ProposalPriority;
  ownerRole: ProposalOwnerRole;
  assigneeUid: string;
  assigneeName: string;
  aiRationale: string;
  slaDueAtIso: string;
  status: ProposalStatus;
  resolutionNote: string;
  satisfactionRating: number;
  comments: ProposalComment[];
  createdAtIso: string;
  updatedAtIso: string;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: OpsRole;
  actionType: string;
  targetCollection: 'users' | 'enrollments' | 'roadmaps' | 'knowledge_proposals';
  targetId: string;
  summary: string;
  previousState: string;
  nextState: string;
  createdAtIso: string;
}

export interface ProposalTriageResult {
  category: ProposalCategory;
  priority: ProposalPriority;
  ownerRole: ProposalOwnerRole;
  slaHours: number;
  aiRationale: string;
  recommendedNextStep: string;
}

export interface ProcessAiInsight {
  executiveSummary: string;
  bottlenecks: Array<{
    area: string;
    severity: 'high' | 'medium' | 'low';
    evidence: string;
    recommendedAction: string;
  }>;
  webappImprovements: string[];
  teachingImprovements: string[];
}
