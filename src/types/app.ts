export type Lang = 'vi' | 'en';

export type TutorMode = 'socratic' | 'verify' | 'concept';

export interface CmsCourse {
  id: string;
  index: string;
  titleVi: string;
  titleEn: string;
  gradeRange: string;
  classSize: string;
  tuitionVnd: string;
  billingUnitVi: string;
  billingUnitEn: string;
  summaryVi: string;
  summaryEn: string;
  outcomesVi: string[];
  outcomesEn: string[];
  featured: boolean;
}

export interface CmsFaq {
  id: string;
  questionVi: string;
  questionEn: string;
  answerVi: string;
  answerEn: string;
}

export interface CmsData {
  announcementVi: string;
  announcementEn: string;
  heroHeadlineVi: string;
  heroHeadlineEn: string;
  heroSubheadVi: string;
  heroSubheadEn: string;
  courses: CmsCourse[];
  faqs: CmsFaq[];
  updatedAt: string;
}

export interface TutorMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

export interface DiagnosticWeek {
  weekNumber: number;
  focusTitle: string;
  coreSkill: string;
  practiceQuota: string;
}

export interface DiagnosticPlan {
  summary: string;
  recommendedPackageId: string;
  expectedOutcome: string;
  weeks: DiagnosticWeek[];
}

export interface BookingReceipt {
  ticketCode: string;
  fullName: string;
  phoneMasked: string;
  grade: string;
  packageTitle: string;
  scheduleSlot: string;
  notePreview: string;
  createdAt: string;
}
