export type Lang = 'vi' | 'en';

export type TutorMode = 'socratic' | 'verify' | 'concept';

export interface CourseCertificate {
  code: string;
  titleVi: string;
  titleEn: string;
  criteriaVi: string;
  criteriaEn: string;
}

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
  certificate?: CourseCertificate;
}

export interface CmsFaq {
  id: string;
  questionVi: string;
  questionEn: string;
  answerVi: string;
  answerEn: string;
}

export interface CmsArticle {
  id: string;
  slug: string;
  categoryVi: string;
  categoryEn: string;
  titleVi: string;
  titleEn: string;
  excerptVi: string;
  excerptEn: string;
  bodyVi: string[];
  bodyEn: string[];
  readMinutes: number;
  publishedDate: string;
  source: 'editorial' | 'ai-autopilot';
}

export interface CmsSeo {
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  schemaType: string;
  schemaSummary: string;
  lastOptimizedAt: string;
}

export interface CmsPromotion {
  active: boolean;
  headlineVi: string;
  headlineEn: string;
  detailVi: string;
  detailEn: string;
  validUntil: string;
}

export interface CmsFaculty {
  id: string;
  initials?: string;
  name: string;
  roleVi: string;
  roleEn: string;
  credentialsVi: string;
  credentialsEn: string;
  focusVi: string;
  focusEn: string;
  philosophyVi: string;
  philosophyEn: string;
}

export interface CmsContactInfo {
  hotline: string;
  email: string;
  zaloUrl: string;
  addressVi: string;
  addressEn: string;
  workingHoursVi: string;
}

export interface CmsFrontendAppearance {
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  headerStyle: 'light' | 'navy';
  heroStyle: 'editorial' | 'academic_card';
  logoDataUrl?: string;
  showPromoBar: boolean;
  showTutorSection: boolean;
  showOutcomesSection: boolean;
  showArticlesSection: boolean;
  showFaqSection: boolean;
  footerNoteVi?: string;
  footerNoteEn?: string;
}

export const DEFAULT_CMS_CONTACT: CmsContactInfo = {
  hotline: '0908 123 456',
  email: 'toankhaisang@gmail.com',
  zaloUrl: 'https://zalo.me',
  addressVi: 'Cơ sở Phú Nhuận, TP. Hồ Chí Minh & Lớp học Trực tuyến Toàn quốc',
  addressEn: 'Phu Nhuan Campus, Ho Chi Minh City & Nationwide Online ZPD Classes',
  workingHoursVi: '08:00 – 21:00 (Thứ 2 – Chủ nhật)',
};

export const DEFAULT_CMS_APPEARANCE: CmsFrontendAppearance = {
  primaryColor: '#0F2D52',
  accentColor: '#C8102E',
  surfaceColor: '#F8FAFC',
  headerStyle: 'light',
  heroStyle: 'editorial',
  logoDataUrl: '',
  showPromoBar: true,
  showTutorSection: true,
  showOutcomesSection: true,
  showArticlesSection: true,
  showFaqSection: true,
  footerNoteVi: '',
  footerNoteEn: '',
};

export interface CmsData {
  brandName?: string;
  brandShortName?: string;
  domain?: string;
  sloganVi?: string;
  sloganEn?: string;
  philosophyVi?: string;
  philosophyEn?: string;
  announcementVi: string;
  announcementEn: string;
  heroHeadlineVi: string;
  heroHeadlineEn: string;
  heroSubheadVi: string;
  heroSubheadEn: string;
  contact?: CmsContactInfo;
  appearance?: CmsFrontendAppearance;
  courses: CmsCourse[];
  faculty?: CmsFaculty[];
  faqs: CmsFaq[];
  articles: CmsArticle[];
  seo: CmsSeo;
  promotion: CmsPromotion;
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

export type SheetsSyncStatus = 'synced' | 'queued-local' | 'error';

export interface BookingReceipt {
  ticketCode: string;
  fullName: string;
  phoneMasked: string;
  grade: string;
  packageTitle: string;
  scheduleSlot: string;
  notePreview: string;
  createdAt: string;
  sheetsSyncStatus?: SheetsSyncStatus;
}

export interface GoogleFormFieldMap {
  ticket: string;
  name: string;
  phone: string;
  grade: string;
  packageTitle: string;
  slot: string;
  note: string;
}

export interface GoogleFormSyncStatus {
  configured: boolean;
  source: 'env' | 'runtime' | 'none';
  maskedFormId: string | null;
  mappedFieldsCount: number;
  entries: GoogleFormFieldMap;
  lastSyncAt: string | null;
  lastSyncStatus: SheetsSyncStatus | 'idle';
  totalSynced: number;
}

export interface LeadAggregateSummary {
  totalBookings: number;
  byGrade: Array<{ grade: string; count: number }>;
  byPackage: Array<{ packageId: string; title: string; count: number }>;
  peakSlot: string;
}

export interface AutopilotPromoReport {
  promotion: CmsPromotion;
  executiveSummary: string;
  topDemandInsight: string;
  actionItems: string[];
}
