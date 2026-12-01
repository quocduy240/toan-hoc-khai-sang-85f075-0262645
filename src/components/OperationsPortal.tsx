import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  ShieldCheck,
  GitBranch,
  ClipboardList,
  Inbox,
  BarChart3,
  ScrollText,
  Users,
  LogOut,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Cpu,
  Send,
  Plus,
  Search,
  Star,
  Database,
  Loader2,
  MessageSquare,
  ArrowRight,
  Menu,
  X,
  Globe,
  Check,
  UserCheck,
  Target,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutGoogle } from '../firebase';
import type { CmsCourse, Lang } from '../types/app';
import type {
  AuditLogRecord,
  EnrollmentRecord,
  EnrollmentStatus,
  KnowledgeProposalRecord,
  LearningRoadmapRecord,
  OpsRole,
  ProcessAiInsight,
  ProposalCategory,
  ProposalOwnerRole,
  ProposalPriority,
  ProposalTriageResult,
  RoadmapMilestone,
  UserProfileRecord,
} from '../types/operations';
import {
  computeAccountabilityScorecards,
  convertEnrollmentToRoadmapAndAudit,
  createEnrollmentAndAudit,
  createProposalAndAudit,
  dispatchHighPriorityTicketAlert,
  ensureUserProfile,
  evaluateSla,
  fetchProcessAiInsights,
  isBootstrappedAdminUser,
  requestAiProposalTriage,
  seedSampleOperationsData,
  SLA_SAMPLE_PROPOSAL_CODES,
  subscribeOperationsData,
  supplementSampleProposals,
  updateEnrollmentStatusAndAudit,
  updateProposalActionAndAudit,
  updateRoadmapInteractionAndAudit,
  updateUserRoleAndAudit,
} from '../services/operationsService';
import { ProposalSlaDashboard, type QuickCreateProposalInput } from './ProposalSlaDashboard';
import {
  SlaAlertToaster,
  SlaNotificationBell,
  type BrowserPushPermissionState,
  type SlaToastItem,
  type SlaToastSeverity,
} from './SlaAlertToaster';
import { ZpdMasteryRadarPanel } from './ZpdMasteryRadarPanel';

type PortalTab =
  | 'roadmaps'
  | 'zpd_mastery'
  | 'enrollments'
  | 'proposals'
  | 'sla'
  | 'accountability'
  | 'audit'
  | 'users';

interface OperationsPortalProps {
  lang: Lang;
  courses: CmsCourse[];
  onToggleLang: (next: Lang) => void;
  onBackToHome: () => void;
}

const ROLE_LABELS_VI: Record<OpsRole, string> = {
  admin: 'Quản trị Web',
  teacher: 'Giáo viên',
  parent: 'Phụ huynh',
  student: 'Người học',
  applicant: 'Người đăng ký',
};

const ROLE_LABELS_EN: Record<OpsRole, string> = {
  admin: 'Web Admin',
  teacher: 'Teacher',
  parent: 'Parent',
  student: 'Student',
  applicant: 'Applicant',
};

const CATEGORY_LABELS: Record<ProposalCategory, { vi: string; en: string }> = {
  webapp: { vi: 'Cải tiến Webapp', en: 'Webapp Improvement' },
  pedagogy: { vi: 'Phương pháp & Bài giảng', en: 'Pedagogy & Curriculum' },
  schedule_tuition: { vi: 'Lịch học & Học phí', en: 'Schedule & Tuition' },
  care_ops: { vi: 'Vận hành & Chăm sóc', en: 'Operations & Care' },
};

const OWNER_ROLE_LABELS: Record<ProposalOwnerRole, { vi: string; en: string }> = {
  admin: { vi: 'Quản trị Web', en: 'Web Admin' },
  teacher: { vi: 'Giáo viên chuyên môn', en: 'Lead Teacher' },
  coordinator: { vi: 'Giáo vụ & Điều phối', en: 'Operations Coordinator' },
};

const ENROLLMENT_STATUS_LABELS: Record<EnrollmentStatus, { vi: string; en: string }> = {
  new: { vi: 'Mới tiếp nhận', en: 'New Lead' },
  confirmed: { vi: 'Đã xác nhận lịch', en: 'Confirmed' },
  assessing: { vi: 'Đang đánh giá 1-1', en: 'Assessing' },
  enrolled: { vi: 'Đã nhập học', en: 'Enrolled' },
};

const PROPOSAL_STATUS_LABELS: Record<KnowledgeProposalRecord['status'], { vi: string; en: string }> =
  {
    new: { vi: 'Mới gửi', en: 'New' },
    triaged: { vi: 'Đã phân luồng', en: 'Routed' },
    in_progress: { vi: 'Đang xử lý', en: 'In Progress' },
    resolved: { vi: 'Đã xử lý · Chờ nghiệm thu', en: 'Resolved · Pending Verify' },
    verified: { vi: 'Đã nghiệm thu', en: 'Verified Closed' },
  };

function formatShortDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function SlaBadge({
  slaDueAtIso,
  isClosed,
  lang,
}: {
  slaDueAtIso: string;
  isClosed: boolean;
  lang: Lang;
}) {
  const { status, hoursDelta } = evaluateSla(slaDueAtIso, isClosed);
  if (status === 'closed') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-mono tabular-nums whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>{lang === 'vi' ? 'Hoàn tất SLA' : 'SLA Closed'}</span>
      </span>
    );
  }
  if (status === 'overdue') {
    const overdueHrs = Math.max(0.5, Math.abs(hoursDelta)).toFixed(1);
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-red-200 bg-red-50 text-[#C8102E] text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap">
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>
          {lang === 'vi' ? `Quá hạn ${overdueHrs}h` : `Overdue ${overdueHrs}h`}
        </span>
      </span>
    );
  }
  if (status === 'approaching') {
    const leftHrs = Math.max(0.2, hoursDelta).toFixed(1);
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap">
        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>
          {lang === 'vi' ? `Sắp hạn ${leftHrs}h` : `Due in ${leftHrs}h`}
        </span>
      </span>
    );
  }
  const leftHrs = Math.round(hoursDelta);
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 text-[11px] font-mono tabular-nums whitespace-nowrap">
      <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{lang === 'vi' ? `Còn ${leftHrs}h` : `${leftHrs}h left`}</span>
    </span>
  );
}

export function OperationsPortal({
  lang,
  courses,
  onToggleLang,
  onBackToHome,
}: OperationsPortalProps) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Navigation & Role View Preview (Admin can inspect all 5 perspectives)
  const [activeTab, setActiveTab] = useState<PortalTab>('roadmaps');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewRole, setPreviewRole] = useState<OpsRole | null>(null);

  // Live Firestore Data
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
  const [roadmaps, setRoadmaps] = useState<LearningRoadmapRecord[]>([]);
  const [proposals, setProposals] = useState<KnowledgeProposalRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [usersList, setUsersList] = useState<UserProfileRecord[]>([]);

  // Module 01: Roadmap state
  const [selectedRoadmapId, setSelectedRoadmapId] = useState<string>('');
  const [checkinDraft, setCheckinDraft] = useState('');
  const [reviewingMilestoneId, setReviewingMilestoneId] = useState<string | null>(null);
  const [reviewFeedbackDraft, setReviewFeedbackDraft] = useState('');
  const [reviewScoreDraft, setReviewScoreDraft] = useState<number>(85);
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [newMsTitle, setNewMsTitle] = useState('');
  const [newMsObjective, setNewMsObjective] = useState('');
  const [newMsTask, setNewMsTask] = useState('');

  // Module 02: Admissions create form
  const [showNewEnrollment, setShowNewEnrollment] = useState(false);
  const [enrStudentName, setEnrStudentName] = useState('');
  const [enrGrade, setEnrGrade] = useState('Lớp 8');
  const [enrPackageId, setEnrPackageId] = useState(courses[1]?.id || 'secondary-mastery');
  const [enrPhone, setEnrPhone] = useState('');
  const [enrNote, setEnrNote] = useState('');

  // Module 03: Knowledge Hub & AI Triage
  const [propTitle, setPropTitle] = useState('');
  const [propDesc, setPropDesc] = useState('');
  const [propCategory, setPropCategory] = useState<ProposalCategory>('webapp');
  const [propPriority, setPropPriority] = useState<ProposalPriority>('P2');
  const [propOwnerRole, setPropOwnerRole] = useState<ProposalOwnerRole>('admin');
  const [propSlaHours, setPropSlaHours] = useState<number>(24);
  const [aiTriagePreview, setAiTriagePreview] = useState<ProposalTriageResult | null>(null);
  const [triaging, setTriaging] = useState(false);
  const [propFilterStatus, setPropFilterStatus] = useState<string>('all');
  const [propFilterCategory, setPropFilterCategory] = useState<string>('all');
  const [propFilterAssignee, setPropFilterAssignee] = useState<string>('all');
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [ratingDrafts, setRatingDrafts] = useState<Record<string, number>>({});

  // Module 04: AI Process Insights
  const [processInsights, setProcessInsights] = useState<ProcessAiInsight | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);

  // Module 05: Audit Log filters
  const [auditSearch, setAuditSearch] = useState('');
  const [auditCollectionFilter, setAuditCollectionFilter] = useState<string>('all');

  // Action busy indicator
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Live SLA Toast Notifications, Browser Push & Bell Tray
  const [slaClockMs, setSlaClockMs] = useState<number>(() => Date.now());
  const [slaToasts, setSlaToasts] = useState<SlaToastItem[]>([]);
  const [slaToastsEnabled, setSlaToastsEnabled] = useState<boolean>(true);
  const [slaTrayOpen, setSlaTrayOpen] = useState<boolean>(false);
  const [browserPushPermission, setBrowserPushPermission] = useState<BrowserPushPermissionState>(
    () => {
      if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
      return Notification.permission as BrowserPushPermissionState;
    }
  );
  const [browserPushEnabled, setBrowserPushEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('thks_ops_p1_push_enabled');
      return saved !== 'false';
    } catch {
      return true;
    }
  });
  const [focusTicketRequest, setFocusTicketRequest] = useState<{
    code: string;
    nonce: number;
  } | null>(null);
  const [focusMentorRequest, setFocusMentorRequest] = useState<{
    name: string;
    nonce: number;
  } | null>(null);
  const prevSlaBucketsRef = useRef<Map<string, 'on_track' | 'approaching' | 'overdue' | 'closed'>>(
    new Map()
  );
  const slaWatcherInitializedRef = useRef<boolean>(false);
  const seenToastKeysRef = useRef<Set<string>>(new Set());
  const knownProposalIdsRef = useRef<Set<string>>(new Set());
  const notifiedHighPriorityIdsRef = useRef<Set<string>>(new Set());

  // Auth Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const userProfile = await ensureUserProfile(user);
          setProfile(userProfile);
        } catch (err) {
          setBannerError(err instanceof Error ? err.message : 'Không thể khởi tạo hồ sơ tài khoản.');
        }
      } else {
        setProfile(null);
        setPreviewRole(null);
        setEnrollments([]);
        setRoadmaps([]);
        setProposals([]);
        setAuditLogs([]);
        setUsersList([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Firestore Real-time Subscription
  useEffect(() => {
    if (!firebaseUser || !profile) return;
    const unsub = subscribeOperationsData({
      user: firebaseUser,
      profile,
      onEnrollments: setEnrollments,
      onRoadmaps: setRoadmaps,
      onProposals: setProposals,
      onAuditLogs: setAuditLogs,
      onUsers: setUsersList,
      onError: (err) => setBannerError(err.message),
    });
    return () => unsub();
  }, [firebaseUser, profile]);

  // Keep selected roadmap synced
  useEffect(() => {
    if (roadmaps.length > 0 && !roadmaps.some((r) => r.id === selectedRoadmapId)) {
      setSelectedRoadmapId(roadmaps[0].id);
    }
  }, [roadmaps, selectedRoadmapId]);

  const isRealAdmin = Boolean(
    profile?.role === 'admin' || isBootstrappedAdminUser(firebaseUser)
  );
  const effectiveRole: OpsRole = (isRealAdmin && previewRole) || profile?.role || 'applicant';
  const roleLabelMap = lang === 'vi' ? ROLE_LABELS_VI : ROLE_LABELS_EN;

  const activeRoadmap = useMemo(
    () => roadmaps.find((r) => r.id === selectedRoadmapId) ?? roadmaps[0] ?? null,
    [roadmaps, selectedRoadmapId]
  );

  // SLA Alerts across all 3 operational entities
  const slaAlerts = useMemo(() => {
    const alerts: Array<{
      id: string;
      code: string;
      title: string;
      owner: string;
      sourceTab: PortalTab;
      severity: 'overdue' | 'approaching';
      hoursDelta: number;
      slaDueAtIso: string;
    }> = [];

    for (const enr of enrollments) {
      const ev = evaluateSla(enr.slaDueAtIso, enr.status === 'enrolled');
      if (ev.status === 'overdue' || ev.status === 'approaching') {
        alerts.push({
          id: enr.id,
          code: enr.ticketCode,
          title: `Hồ sơ tuyển sinh: ${enr.studentName} (${enr.grade})`,
          owner: enr.assignedTeacherName || 'Giáo vụ Tuyển sinh',
          sourceTab: 'enrollments',
          severity: ev.status,
          hoursDelta: ev.hoursDelta,
          slaDueAtIso: enr.slaDueAtIso,
        });
      }
    }

    for (const rm of roadmaps) {
      const isReviewed = rm.milestones.length > 0 && rm.milestones.every((m) => m.status === 'reviewed');
      const ev = evaluateSla(rm.slaDueAtIso, isReviewed);
      if (ev.status === 'overdue' || ev.status === 'approaching') {
        alerts.push({
          id: rm.id,
          code: `W${rm.currentWeek}`,
          title: `Chấm & phản hồi lộ trình: ${rm.studentName}`,
          owner: rm.teacherName,
          sourceTab: 'roadmaps',
          severity: ev.status,
          hoursDelta: ev.hoursDelta,
          slaDueAtIso: rm.slaDueAtIso,
        });
      }
    }

    for (const prop of proposals) {
      const isClosed = prop.status === 'resolved' || prop.status === 'verified';
      const ev = evaluateSla(prop.slaDueAtIso, isClosed);
      if (ev.status === 'overdue' || ev.status === 'approaching') {
        alerts.push({
          id: prop.id,
          code: prop.proposalCode,
          title: `[${prop.priority}] ${prop.title}`,
          owner: prop.assigneeName,
          sourceTab: 'proposals',
          severity: ev.status,
          hoursDelta: ev.hoursDelta,
          slaDueAtIso: prop.slaDueAtIso,
        });
      }
    }

    return alerts.sort((a, b) => a.hoursDelta - b.hoursDelta);
  }, [enrollments, roadmaps, proposals]);

  const overdueCount = useMemo(
    () => slaAlerts.filter((a) => a.severity === 'overdue').length,
    [slaAlerts]
  );

  // Live 15-second clock to detect SLA threshold crossings in real time
  useEffect(() => {
    const timer = window.setInterval(() => setSlaClockMs(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const liveProposalSlaAlerts = useMemo<SlaToastItem[]>(() => {
    const priorityTargetHours: Record<ProposalPriority, number> = { P1: 4, P2: 24, P3: 72 };
    const list: SlaToastItem[] = [];

    for (const prop of proposals) {
      const isClosed = prop.status === 'resolved' || prop.status === 'verified';
      if (isClosed) continue;

      const dueMs = Date.parse(prop.slaDueAtIso);
      const createdMs = Date.parse(prop.createdAtIso);
      const fallbackHours = priorityTargetHours[prop.priority] || 24;
      const totalWindowHours =
        !Number.isNaN(dueMs) && !Number.isNaN(createdMs) && dueMs > createdMs
          ? Math.max(0.1, (dueMs - createdMs) / 3600000)
          : fallbackHours;

      const hoursDelta = Number.isNaN(dueMs)
        ? evaluateSla(prop.slaDueAtIso, false).hoursDelta
        : (dueMs - slaClockMs) / 3600000;

      let severity: SlaToastSeverity | null = null;
      if (hoursDelta < 0) severity = 'overdue';
      else if (hoursDelta <= 6 || hoursDelta / totalWindowHours <= 0.25) severity = 'approaching';

      if (severity) {
        list.push({
          id: `sla-${prop.id}-${severity}`,
          proposalId: prop.id,
          proposalCode: prop.proposalCode,
          title: prop.title,
          assigneeName: prop.assigneeName,
          priority: prop.priority,
          severity,
          hoursDelta,
          isTransition: false,
          createdAtMs: slaClockMs,
        });
      }
    }

    return list.sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === 'overdue' ? -1 : 1;
      return a.hoursDelta - b.hoursDelta;
    });
  }, [proposals, slaClockMs]);

  const proposalSlaCounts = useMemo(() => {
    let overdue = 0;
    let approaching = 0;
    for (const alert of liveProposalSlaAlerts) {
      if (alert.severity === 'overdue') overdue += 1;
      else approaching += 1;
    }
    return { overdue, approaching, urgentTotal: overdue + approaching };
  }, [liveProposalSlaAlerts]);

  const handleDismissSlaToast = useCallback((toastId: string) => {
    setSlaToasts((prev) => prev.filter((t) => t.id !== toastId));
  }, []);

  const handleDismissAllSlaToasts = useCallback(() => {
    setSlaToasts([]);
  }, []);

  const handleInspectTicketFromToast = useCallback((proposalCode: string, toastId?: string) => {
    if (toastId) {
      setSlaToasts((prev) => prev.filter((t) => t.id !== toastId));
    }
    setSlaTrayOpen(false);
    setActiveTab('sla');
    setFocusTicketRequest({ code: proposalCode, nonce: Date.now() });
  }, []);

  const sendBrowserPushNotification = useCallback(
    (params: { title: string; body: string; tag: string; proposalCode: string }): boolean => {
      if (
        typeof window === 'undefined' ||
        !('Notification' in window) ||
        Notification.permission !== 'granted' ||
        !browserPushEnabled
      ) {
        return false;
      }
      try {
        const notification = new Notification(params.title, {
          body: params.body,
          tag: params.tag,
        });
        notification.onclick = () => {
          window.focus();
          handleInspectTicketFromToast(params.proposalCode);
          notification.close();
        };
        return true;
      } catch {
        return false;
      }
    },
    [browserPushEnabled, handleInspectTicketFromToast]
  );

  const handleToggleBrowserPush = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPushPermission('unsupported');
      return;
    }

    if (Notification.permission === 'granted') {
      setBrowserPushEnabled((prev) => {
        const next = !prev;
        try {
          window.localStorage.setItem('thks_ops_p1_push_enabled', String(next));
        } catch {
          // Ignore storage restrictions
        }
        return next;
      });
      return;
    }

    if (Notification.permission === 'denied') {
      setBrowserPushPermission('denied');
      return;
    }

    try {
      const permission = (await Notification.requestPermission()) as BrowserPushPermissionState;
      setBrowserPushPermission(permission);
      if (permission === 'granted') {
        setBrowserPushEnabled(true);
        try {
          window.localStorage.setItem('thks_ops_p1_push_enabled', 'true');
        } catch {
          // Ignore storage restrictions
        }
        try {
          new Notification(
            lang === 'vi'
              ? 'Đã bật thông báo Push cho Ticket Cao (P1)'
              : 'High-Priority (P1) Push Alerts Enabled',
            {
              body:
                lang === 'vi'
                  ? 'Quản lý Vận hành sẽ nhận thông báo tức thì mỗi khi có ticket SLA ưu tiên Cao (P1).'
                  : 'Operations Manager will receive immediate push alerts whenever a new High-Priority (P1) SLA ticket is created.',
              tag: 'thks-ops-push-enabled',
            }
          );
        } catch {
          // Ignore restricted iframe notification instantiation
        }
      }
    } catch {
      setBrowserPushPermission('unsupported');
    }
  }, [lang]);

  // Trigger real-time toasts on initial urgent load (up to 2), live SLA state transitions,
  // and incoming High-Priority (P1) tickets created by other stakeholders
  useEffect(() => {
    if (!profile) {
      prevSlaBucketsRef.current.clear();
      slaWatcherInitializedRef.current = false;
      seenToastKeysRef.current.clear();
      knownProposalIdsRef.current.clear();
      notifiedHighPriorityIdsRef.current.clear();
      setSlaToasts([]);
      return;
    }

    const priorityTargetHours: Record<ProposalPriority, number> = { P1: 4, P2: 24, P3: 72 };
    const nextBuckets = new Map<string, 'on_track' | 'approaching' | 'overdue' | 'closed'>();
    const closedIds = new Set<string>();
    const healthyIds = new Set<string>();
    const newlyTriggered: SlaToastItem[] = [];

    for (const prop of proposals) {
      const isClosed = prop.status === 'resolved' || prop.status === 'verified';
      const dueMs = Date.parse(prop.slaDueAtIso);
      const createdMs = Date.parse(prop.createdAtIso);
      const fallbackHours = priorityTargetHours[prop.priority] || 24;
      const totalWindowHours =
        !Number.isNaN(dueMs) && !Number.isNaN(createdMs) && dueMs > createdMs
          ? Math.max(0.1, (dueMs - createdMs) / 3600000)
          : fallbackHours;
      const hoursDelta = Number.isNaN(dueMs)
        ? evaluateSla(prop.slaDueAtIso, isClosed).hoursDelta
        : (dueMs - slaClockMs) / 3600000;

      // Real-time detection of brand-new High-Priority (P1) tickets arriving in Firestore
      if (
        slaWatcherInitializedRef.current &&
        !isClosed &&
        prop.priority === 'P1' &&
        !knownProposalIdsRef.current.has(prop.id) &&
        !notifiedHighPriorityIdsRef.current.has(prop.id)
      ) {
        notifiedHighPriorityIdsRef.current.add(prop.id);
        const isOpsManager = isRealAdmin || effectiveRole === 'admin';
        if (isOpsManager) {
          const pushed = sendBrowserPushNotification({
            title:
              lang === 'vi'
                ? `[KHẨN · P1] Ticket mới ${prop.proposalCode}`
                : `[URGENT · P1] New Ticket ${prop.proposalCode}`,
            body: `${prop.title} (${prop.submitterName}) · SLA 4h`,
            tag: `sla-p1-${prop.id}`,
            proposalCode: prop.proposalCode,
          });
          newlyTriggered.push({
            id: `p1-incoming-${prop.id}-${Date.now()}`,
            proposalId: prop.id,
            proposalCode: prop.proposalCode,
            title: prop.title,
            assigneeName: prop.assigneeName,
            priority: 'P1',
            severity: 'high_priority',
            hoursDelta: Math.max(0.1, hoursDelta),
            isTransition: true,
            createdAtMs: Date.now(),
            channelSummary: pushed
              ? lang === 'vi'
                ? 'Đã gửi Push trình duyệt & cảnh báo khẩn tới Quản lý Vận hành'
                : 'Browser Push & urgent in-portal alert delivered to Operations Manager'
              : lang === 'vi'
                ? 'Cảnh báo khẩn thời gian thực tới Quản lý Vận hành'
                : 'Real-time urgent alert delivered to Operations Manager',
          });
        }
      }

      let bucket: 'on_track' | 'approaching' | 'overdue' | 'closed';
      if (isClosed) bucket = 'closed';
      else if (hoursDelta < 0) bucket = 'overdue';
      else if (hoursDelta <= 6 || hoursDelta / totalWindowHours <= 0.25) bucket = 'approaching';
      else bucket = 'on_track';

      nextBuckets.set(prop.id, bucket);

      if (bucket === 'closed') {
        closedIds.add(prop.id);
        continue;
      }
      if (bucket === 'on_track') {
        healthyIds.add(prop.id);
        continue;
      }

      const prevBucket = prevSlaBucketsRef.current.get(prop.id);
      const toastKey = `${prop.id}:${bucket}`;

      if (slaWatcherInitializedRef.current) {
        const escalatedToOverdue = bucket === 'overdue' && prevBucket !== 'overdue';
        const enteredApproaching =
          bucket === 'approaching' && prevBucket !== 'approaching' && prevBucket !== 'overdue';

        if ((escalatedToOverdue || enteredApproaching) && !seenToastKeysRef.current.has(toastKey)) {
          seenToastKeysRef.current.add(toastKey);
          newlyTriggered.push({
            id: `${toastKey}-${Date.now()}`,
            proposalId: prop.id,
            proposalCode: prop.proposalCode,
            title: prop.title,
            assigneeName: prop.assigneeName,
            priority: prop.priority,
            severity: bucket,
            hoursDelta,
            isTransition: prevBucket !== undefined,
            createdAtMs: Date.now(),
          });
        }
      }
    }

    // First populated snapshot: record baseline IDs and surface up to 2 most urgent existing SLA alerts once
    if (!slaWatcherInitializedRef.current && proposals.length > 0) {
      slaWatcherInitializedRef.current = true;
      for (const prop of proposals) {
        knownProposalIdsRef.current.add(prop.id);
      }
      const initialUrgent = liveProposalSlaAlerts.slice(0, 2);
      for (const item of initialUrgent) {
        const toastKey = `${item.proposalId}:${item.severity}`;
        if (!seenToastKeysRef.current.has(toastKey)) {
          seenToastKeysRef.current.add(toastKey);
          newlyTriggered.push({
            ...item,
            id: `${toastKey}-init`,
            isTransition: false,
          });
        }
      }
    } else {
      for (const prop of proposals) {
        knownProposalIdsRef.current.add(prop.id);
      }
    }

    prevSlaBucketsRef.current = nextBuckets;

    setSlaToasts((prev) => {
      // Remove toasts for closed tickets, and remove non-P1 toasts for recovered tickets
      const activePrev = prev
        .filter((t) => {
          if (closedIds.has(t.proposalId)) return false;
          if (t.severity !== 'high_priority' && healthyIds.has(t.proposalId)) return false;
          return true;
        })
        .map((t) => {
          if (t.severity === 'high_priority') return t;
          const live = liveProposalSlaAlerts.find((a) => a.proposalId === t.proposalId);
          return live ? { ...t, hoursDelta: live.hoursDelta, severity: live.severity } : t;
        });

      if (!slaToastsEnabled || newlyTriggered.length === 0) {
        return activePrev;
      }

      const existingIds = new Set(activePrev.map((t) => `${t.proposalId}:${t.severity}`));
      const uniqueNew = newlyTriggered.filter(
        (t) => !existingIds.has(`${t.proposalId}:${t.severity}`)
      );
      if (uniqueNew.length === 0) return activePrev;

      return [...uniqueNew, ...activePrev].slice(0, 6);
    });
  }, [
    proposals,
    slaClockMs,
    profile,
    slaToastsEnabled,
    liveProposalSlaAlerts,
    isRealAdmin,
    effectiveRole,
    lang,
    sendBrowserPushNotification,
  ]);

  const handleResurfaceSlaToasts = useCallback(() => {
    setSlaToastsEnabled(true);
    setSlaTrayOpen(false);
    setSlaToasts(
      liveProposalSlaAlerts.slice(0, 3).map((item) => ({
        ...item,
        id: `${item.proposalId}:${item.severity}-${Date.now()}`,
        isTransition: false,
        createdAtMs: Date.now(),
      }))
    );
  }, [liveProposalSlaAlerts]);

  const scorecards = useMemo(
    () => computeAccountabilityScorecards(enrollments, roadmaps, proposals),
    [enrollments, roadmaps, proposals]
  );

  const proposalAssigneeOptions = useMemo(() => {
    const map = new Map<string, { name: string; count: number; isTeacher: boolean }>();
    for (const p of proposals) {
      const name = p.assigneeName.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (p.ownerRole === 'teacher') existing.isTeacher = true;
      } else {
        map.set(key, { name, count: 1, isTeacher: p.ownerRole === 'teacher' });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.isTeacher !== b.isTeacher) return a.isTeacher ? -1 : 1;
      return b.count - a.count;
    });
  }, [proposals]);

  const filteredProposals = useMemo(() => {
    return proposals.filter((p) => {
      if (propFilterStatus === 'overdue') {
        const ev = evaluateSla(p.slaDueAtIso, p.status === 'resolved' || p.status === 'verified');
        if (ev.status !== 'overdue') return false;
      } else if (propFilterStatus !== 'all' && p.status !== propFilterStatus) {
        return false;
      }
      if (propFilterCategory !== 'all' && p.category !== propFilterCategory) return false;
      if (
        propFilterAssignee !== 'all' &&
        p.assigneeName.trim().toLowerCase() !== propFilterAssignee.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }, [proposals, propFilterStatus, propFilterCategory, propFilterAssignee]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (auditCollectionFilter !== 'all' && log.targetCollection !== auditCollectionFilter) {
        return false;
      }
      if (!q) return true;
      return `${log.actorName} ${log.actionType} ${log.summary} ${log.previousState} ${log.nextState}`
        .toLowerCase()
        .includes(q);
    });
  }, [auditLogs, auditSearch, auditCollectionFilter]);

  function flashSuccess(msg: string) {
    setBannerError(null);
    setBannerSuccess(msg);
    window.setTimeout(() => setBannerSuccess(null), 4000);
  }

  async function handleGoogleLogin() {
    setAuthLoading(true);
    setBannerError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setBannerError(
        err instanceof Error
          ? err.message
          : 'Đăng nhập Google chưa hoàn tất. Vui lòng cho phép cửa sổ bật lên (popup) và thử lại.'
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSeedWorkspace() {
    if (!profile) return;
    setBusyAction('seed');
    setBannerError(null);
    try {
      await seedSampleOperationsData(profile);
      flashSuccess(
        lang === 'vi'
          ? 'Đã khởi tạo dữ liệu vận hành 5 vai trò (gồm 8 đề xuất SLA đủ trạng thái) vào Cloud Firestore.'
          : 'Sample 5-role operations dataset (including 8 full-status SLA proposals) initialized in Cloud Firestore.'
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể khởi tạo dữ liệu mẫu.');
    } finally {
      setBusyAction(null);
    }
  }

  const missingSampleProposalCount = useMemo(() => {
    const existing = new Set(proposals.map((p) => p.proposalCode.trim().toUpperCase()));
    return SLA_SAMPLE_PROPOSAL_CODES.filter((code) => !existing.has(code)).length;
  }, [proposals]);

  async function handleSupplementSampleProposals() {
    if (!profile) return;
    setBusyAction('supplement-sla');
    setBannerError(null);
    try {
      const added = await supplementSampleProposals(
        profile,
        proposals.map((p) => p.proposalCode)
      );
      if (added > 0) {
        flashSuccess(
          lang === 'vi'
            ? `Đã bổ sung ${added} đề xuất SLA đủ trạng thái (Chờ duyệt, Đang xử lý, Trong hạn, Sắp đến hạn, Quá hạn) vào Cloud Firestore.`
            : `Supplemented ${added} SLA proposals across all statuses in Cloud Firestore.`
        );
      } else {
        flashSuccess(
          lang === 'vi'
            ? 'Tất cả 8 đề xuất mẫu đủ trạng thái SLA đã có sẵn trong hệ thống.'
            : 'All 8 sample SLA proposals are already present.'
        );
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể bổ sung đề xuất mẫu SLA.');
    } finally {
      setBusyAction(null);
    }
  }

  async function triggerHighPriorityEscalation(params: {
    proposalId: string;
    proposalCode: string;
    slaDueAtIso: string;
    title: string;
    description: string;
    category: ProposalCategory;
    assigneeName: string;
  }): Promise<string> {
    if (!profile) return '';
    notifiedHighPriorityIdsRef.current.add(params.proposalId);
    knownProposalIdsRef.current.add(params.proposalId);

    const pushDelivered = sendBrowserPushNotification({
      title:
        lang === 'vi'
          ? `[KHẨN · P1] Ticket mới ${params.proposalCode}`
          : `[URGENT · P1] New Ticket ${params.proposalCode}`,
      body: `${params.title} · SLA 4h (${params.assigneeName})`,
      tag: `sla-p1-${params.proposalId}`,
      proposalCode: params.proposalCode,
    });

    const dispatchResult = await dispatchHighPriorityTicketAlert({
      actor: profile,
      submitterRole: effectiveRole,
      proposalId: params.proposalId,
      proposalCode: params.proposalCode,
      title: params.title,
      description: params.description,
      category: params.category,
      assigneeName: params.assigneeName,
      slaDueAtIso: params.slaDueAtIso,
      pushDelivered,
    });

    const channelSummary = dispatchResult.emailSent
      ? lang === 'vi'
        ? `Email đã gửi tới ${dispatchResult.recipientMasked}${pushDelivered ? ' · Đã bắn Push trình duyệt' : ''}`
        : `Email sent to ${dispatchResult.recipientMasked}${pushDelivered ? ' · Browser Push delivered' : ''}`
      : dispatchResult.provider === 'not_configured'
        ? lang === 'vi'
          ? `${pushDelivered ? 'Đã bắn Push trình duyệt · ' : ''}Email chờ cấu hình RESEND_API_KEY trong Secrets`
          : `${pushDelivered ? 'Browser Push delivered · ' : ''}Email awaiting RESEND_API_KEY in Secrets`
        : lang === 'vi'
          ? `${pushDelivered ? 'Đã bắn Push trình duyệt · ' : ''}Đã cảnh báo khẩn trong Cổng Vận Hành`
          : `${pushDelivered ? 'Browser Push delivered · ' : ''}Urgent in-portal alert triggered`;

    const dueMs = Date.parse(params.slaDueAtIso);
    const hoursLeft = Number.isNaN(dueMs) ? 4 : Math.max(0.1, (dueMs - Date.now()) / 3600000);

    if (slaToastsEnabled) {
      const urgentToast: SlaToastItem = {
        id: `p1-created-${params.proposalId}-${Date.now()}`,
        proposalId: params.proposalId,
        proposalCode: params.proposalCode,
        title: params.title,
        assigneeName: params.assigneeName,
        priority: 'P1',
        severity: 'high_priority',
        hoursDelta: hoursLeft,
        isTransition: true,
        createdAtMs: Date.now(),
        channelSummary,
      };
      setSlaToasts((prev) =>
        [
          urgentToast,
          ...prev.filter((t) => !(t.proposalId === params.proposalId && t.severity === 'high_priority')),
        ].slice(0, 6)
      );
    }

    return lang === 'vi'
      ? `Đã tạo ticket ưu tiên Cao (P1) ${params.proposalCode} và tự động báo Quản lý Vận hành (${channelSummary}).`
      : `Created High-Priority (P1) ticket ${params.proposalCode} and notified Operations Manager (${channelSummary}).`;
  }

  async function handleQuickCreateProposalFromSla(input: QuickCreateProposalInput) {
    if (!profile) return;
    setBusyAction('create-prop');
    setBannerError(null);
    try {
      const slaHoursMap: Record<ProposalPriority, number> = { P1: 4, P2: 24, P3: 72 };
      const defaultAssigneeName =
        input.ownerRole === 'admin'
          ? profile.displayName || 'Quản trị Web'
          : input.ownerRole === 'teacher'
            ? input.assigneeName?.trim() || 'ThS. Trần Minh Khôi'
            : 'Giáo vụ Tuyển sinh';
      const created = await createProposalAndAudit({
        actor: profile,
        submitterRole: effectiveRole,
        title: input.title,
        description: input.description,
        category: input.category,
        priority: input.priority,
        ownerRole: input.ownerRole,
        assigneeUid: profile.uid,
        assigneeName: defaultAssigneeName,
        slaHours: slaHoursMap[input.priority] ?? 24,
        aiRationale: `Tạo trực tiếp từ Bảng điều khiển SLA theo nhóm ${CATEGORY_LABELS[input.category].vi}.`,
      });

      if (input.priority === 'P1') {
        const alertMsg = await triggerHighPriorityEscalation({
          proposalId: created.id,
          proposalCode: created.proposalCode,
          slaDueAtIso: created.slaDueAtIso,
          title: input.title,
          description: input.description,
          category: input.category,
          assigneeName: defaultAssigneeName,
        });
        flashSuccess(alertMsg);
      } else {
        flashSuccess(
          lang === 'vi'
            ? 'Đã bổ sung đề xuất mới vào bảng SLA và ghi nhận nhật ký kiểm toán.'
            : 'Added new proposal to SLA dashboard and recorded audit log.'
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Không thể tạo đề xuất mới.';
      setBannerError(message);
      throw err;
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateEnrollment(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (enrStudentName.trim().length < 2) {
      setBannerError('Vui lòng nhập họ tên học sinh tối thiểu 2 ký tự.');
      return;
    }
    const course = courses.find((c) => c.id === enrPackageId) ?? courses[0];
    setBusyAction('create-enr');
    try {
      await createEnrollmentAndAudit({
        actor: profile,
        studentName: enrStudentName.trim(),
        grade: enrGrade,
        packageId: course?.id || 'secondary-mastery',
        packageTitle: course?.titleVi || 'Đại số Bản chất & Chứng minh Hình học',
        scheduleSlot: 'Tối 19:00 – 21:00 (Linh hoạt qua Zoom / Tại lớp)',
        phoneMasked: enrPhone.trim().length >= 4 ? enrPhone.trim() : '0912***678',
        note: enrNote.trim(),
      });
      setEnrStudentName('');
      setEnrPhone('');
      setEnrNote('');
      setShowNewEnrollment(false);
      flashSuccess('Đã tiếp nhận hồ sơ mới và ghi nhật ký kiểm toán.');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể tạo hồ sơ.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAdvanceEnrollment(enr: EnrollmentRecord, nextStatus: EnrollmentStatus) {
    if (!profile) return;
    setBusyAction(`enr-${enr.id}`);
    try {
      await updateEnrollmentStatusAndAudit({
        actor: profile,
        isAdmin: isRealAdmin,
        enrollment: enr,
        nextStatus,
        assignedTeacherUid: enr.assignedTeacherUid || profile.uid,
        assignedTeacherName: enr.assignedTeacherName || 'ThS. Trần Minh Khôi',
      });
      flashSuccess(`Đã chuyển hồ sơ ${enr.ticketCode} sang trạng thái "${ENROLLMENT_STATUS_LABELS[nextStatus].vi}".`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái hồ sơ.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConvertEnrollment(enr: EnrollmentRecord) {
    if (!profile) return;
    setBusyAction(`conv-${enr.id}`);
    try {
      const rmId = await convertEnrollmentToRoadmapAndAudit({
        actor: profile,
        enrollment: enr,
        teacherUid: enr.assignedTeacherUid || profile.uid,
        teacherName: enr.assignedTeacherName || 'ThS. Trần Minh Khôi',
        parentName: `Phụ huynh ${enr.studentName}`,
      });
      setSelectedRoadmapId(rmId);
      setActiveTab('roadmaps');
      flashSuccess(`Đã nhập học và khởi tạo lộ trình 2 chiều cho ${enr.studentName}.`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể chuyển đổi hồ sơ.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleStudentSubmitMilestone(rm: LearningRoadmapRecord, msId: string) {
    if (!profile) return;
    setBusyAction(`ms-${msId}`);
    try {
      const nextMilestones: RoadmapMilestone[] = rm.milestones.map((m) =>
        m.id === msId ? { ...m, status: 'submitted' } : m
      );
      await updateRoadmapInteractionAndAudit({
        actor: profile,
        effectiveRole,
        isAdmin: isRealAdmin,
        roadmap: rm,
        nextMilestones,
      });
      flashSuccess('Đã nộp bài mốc học tập và thông báo đến Giáo viên & Phụ huynh.');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể cập nhật mốc bài tập.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTeacherReviewMilestone(rm: LearningRoadmapRecord, msId: string) {
    if (!profile) return;
    setBusyAction(`rev-${msId}`);
    try {
      const nextMilestones: RoadmapMilestone[] = rm.milestones.map((m) =>
        m.id === msId
          ? {
              ...m,
              status: 'reviewed',
              teacherFeedback: reviewFeedbackDraft.trim() || 'Đã hoàn thành tốt mục tiêu tuần.',
              score: Math.max(0, Math.min(100, reviewScoreDraft)),
            }
          : m
      );
      const reviewedScores = nextMilestones.filter((m) => m.score > 0).map((m) => m.score);
      const avgScore =
        reviewedScores.length > 0
          ? Math.round(reviewedScores.reduce((a, b) => a + b, 0) / reviewedScores.length)
          : rm.masteryScore;
      await updateRoadmapInteractionAndAudit({
        actor: profile,
        effectiveRole,
        isAdmin: isRealAdmin,
        roadmap: rm,
        nextMilestones,
        nextMasteryScore: avgScore,
      });
      setReviewingMilestoneId(null);
      setReviewFeedbackDraft('');
      flashSuccess('Đã lưu nhận xét giáo viên & cập nhật điểm năng lực minh bạch.');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể lưu nhận xét.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAddMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !activeRoadmap) return;
    if (newMsTitle.trim().length < 3) return;
    setBusyAction('add-ms');
    try {
      const nextWeek =
        activeRoadmap.milestones.reduce((max, m) => Math.max(max, m.week), activeRoadmap.currentWeek) + 1;
      const nextMilestones: RoadmapMilestone[] = [
        ...activeRoadmap.milestones,
        {
          id: `ms-${Date.now()}`,
          week: Math.min(52, nextWeek),
          title: newMsTitle.trim(),
          objective: newMsObjective.trim() || 'Hiểu bản chất và tự lập luận độc lập.',
          assignmentTask: newMsTask.trim() || 'Hoàn thành 4 bài luyện tập trên Gia sư AI 24/7.',
          status: 'pending' as const,
          teacherFeedback: '',
          score: 0,
        },
      ].slice(0, 12);
      await updateRoadmapInteractionAndAudit({
        actor: profile,
        effectiveRole,
        isAdmin: isRealAdmin,
        roadmap: activeRoadmap,
        nextMilestones,
        nextCurrentWeek: Math.min(52, nextWeek),
      });
      setNewMsTitle('');
      setNewMsObjective('');
      setNewMsTask('');
      setShowAddMilestone(false);
      flashSuccess(`Đã bổ sung mục tiêu Tuần ${nextWeek} vào lộ trình của ${activeRoadmap.studentName}.`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể thêm mốc học tập.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePostRoadmapCheckin(acknowledgeAsParent: boolean) {
    if (!profile || !activeRoadmap) return;
    if (!acknowledgeAsParent && checkinDraft.trim().length < 2) return;
    setBusyAction(acknowledgeAsParent ? 'ack-parent' : 'post-checkin');
    try {
      await updateRoadmapInteractionAndAudit({
        actor: profile,
        effectiveRole,
        isAdmin: isRealAdmin,
        roadmap: activeRoadmap,
        newCheckinMessage: checkinDraft.trim() || (acknowledgeAsParent ? 'Phụ huynh đã xem và xác nhận tiến độ tuần này.' : ''),
        acknowledgeAsParent,
      });
      setCheckinDraft('');
      flashSuccess(
        acknowledgeAsParent
          ? 'Đã ghi nhận xác nhận đồng hành của Phụ huynh.'
          : 'Đã gửi trao đổi 2 chiều vào lộ trình học tập.'
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể gửi phản hồi.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAiTriage() {
    if (propTitle.trim().length < 4 || propDesc.trim().length < 6) {
      setBannerError('Vui lòng nhập tiêu đề (≥4 ký tự) và mô tả chi tiết (≥6 ký tự) trước khi chạy AI phân loại.');
      return;
    }
    setTriaging(true);
    setBannerError(null);
    try {
      const result = await requestAiProposalTriage({
        title: propTitle.trim(),
        description: propDesc.trim(),
        submitterRole: effectiveRole,
        preferredCategory: propCategory,
        lang,
      });
      setAiTriagePreview(result);
      setPropCategory(result.category);
      setPropPriority(result.priority);
      setPropOwnerRole(result.ownerRole);
      setPropSlaHours(result.slaHours);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể phân loại bằng AI lúc này.');
    } finally {
      setTriaging(false);
    }
  }

  async function handleSubmitProposal(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (propTitle.trim().length < 4 || propDesc.trim().length < 6) {
      setBannerError('Vui lòng điền đủ tiêu đề và nội dung đề xuất cải tiến.');
      return;
    }
    setBusyAction('create-prop');
    try {
      const trimmedTitle = propTitle.trim();
      const trimmedDesc = propDesc.trim();
      const submittedPriority = propPriority;
      const submittedCategory = propCategory;
      const defaultAssigneeName =
        propOwnerRole === 'admin'
          ? profile.displayName || 'Quản trị Web'
          : propOwnerRole === 'teacher'
            ? 'ThS. Trần Minh Khôi'
            : 'Giáo vụ Tuyển sinh';
      const created = await createProposalAndAudit({
        actor: profile,
        submitterRole: effectiveRole,
        title: trimmedTitle,
        description: trimmedDesc,
        category: submittedCategory,
        priority: submittedPriority,
        ownerRole: propOwnerRole,
        assigneeUid: profile.uid,
        assigneeName: defaultAssigneeName,
        slaHours: propSlaHours,
        aiRationale:
          aiTriagePreview?.aiRationale ||
          `Phân luồng trực tiếp theo chủ đề ${CATEGORY_LABELS[submittedCategory].vi}.`,
      });
      setPropTitle('');
      setPropDesc('');
      setAiTriagePreview(null);

      if (submittedPriority === 'P1') {
        const alertMsg = await triggerHighPriorityEscalation({
          proposalId: created.id,
          proposalCode: created.proposalCode,
          slaDueAtIso: created.slaDueAtIso,
          title: trimmedTitle,
          description: trimmedDesc,
          category: submittedCategory,
          assigneeName: defaultAssigneeName,
        });
        flashSuccess(alertMsg);
      } else {
        flashSuccess('Đã gửi đề xuất vào Kho Thông tin và tự động phân luồng đến người phụ trách.');
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể gửi đề xuất.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleProposalAction(
    prop: KnowledgeProposalRecord,
    mode: 'progress' | 'resolve' | 'verify' | 'comment',
    resolutionNoteOverride?: string,
    commentTextOverride?: string
  ): Promise<boolean> {
    if (!profile) return false;
    const effectiveCommentText = commentTextOverride ?? commentDrafts[prop.id];
    if (mode === 'comment' && !(effectiveCommentText || '').trim()) {
      return false;
    }
    setBusyAction(`prop-${prop.id}-${mode}`);
    try {
      await updateProposalActionAndAudit({
        actor: profile,
        effectiveRole,
        isAdmin: isRealAdmin,
        proposal: prop,
        mode,
        resolutionNote: resolutionNoteOverride ?? resolutionDrafts[prop.id],
        commentText: effectiveCommentText,
        satisfactionRating: ratingDrafts[prop.id] || 5,
      });
      if (mode === 'comment') {
        if (commentTextOverride === undefined) {
          setCommentDrafts((prev) => ({ ...prev, [prop.id]: '' }));
        }
        flashSuccess(
          lang === 'vi'
            ? `Đã gửi trao đổi trên ticket ${prop.proposalCode} và lưu vết kiểm toán.`
            : `Posted comment on ticket ${prop.proposalCode} and logged to audit trail.`
        );
      } else {
        flashSuccess(`Đã cập nhật đề xuất ${prop.proposalCode} và lưu vết kiểm toán.`);
      }
      return true;
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể cập nhật đề xuất.');
      return false;
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRunProcessInsights() {
    setLoadingInsights(true);
    setBannerError(null);
    try {
      const summaryLines = [
        `Tổng hồ sơ tuyển sinh: ${enrollments.length} (Đã nhập học: ${enrollments.filter((e) => e.status === 'enrolled').length})`,
        `Tổng lộ trình học tập 2 chiều: ${roadmaps.length} (Điểm năng lực TB: ${roadmaps.length ? Math.round(roadmaps.reduce((s, r) => s + r.masteryScore, 0) / roadmaps.length) : 0}/100)`,
        `Tổng đề xuất Kho Thông tin: ${proposals.length} (Đã nghiệm thu: ${proposals.filter((p) => p.status === 'verified').length}, Đang mở: ${proposals.filter((p) => p.status !== 'verified' && p.status !== 'resolved').length})`,
        `Cảnh báo quá hạn SLA hiện tại: ${overdueCount}`,
        ...scorecards.map(
          (sc) =>
            `- ${sc.personName} (${sc.roleLabel}): Phụ trách ${sc.assignedCount}, Đúng hạn ${sc.onTimeRate}%, Quá hạn ${sc.overdueCount}, Hài lòng ${sc.avgSatisfaction ?? 'Chưa có'}`
        ),
      ].join('\n');

      const result = await fetchProcessAiInsights({
        metricsSummary: summaryLines,
        proposalTitles: proposals.map((p) => `[${p.category}/${p.priority}] ${p.title}`),
        lang,
      });
      setProcessInsights(result);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể chạy phân tích AI quy trình.');
    } finally {
      setLoadingInsights(false);
    }
  }

  async function handleUpdateUserRole(target: UserProfileRecord, nextRole: OpsRole) {
    if (!profile) return;
    setBusyAction(`role-${target.uid}`);
    try {
      await updateUserRoleAndAudit({
        actor: profile,
        targetUser: target,
        nextRole,
        linkedStudentIds: target.linkedStudentIds,
      });
      flashSuccess(`Đã cập nhật vai trò của ${target.displayName} thành ${ROLE_LABELS_VI[nextRole]}.`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Không thể đổi vai trò tài khoản.');
    } finally {
      setBusyAction(null);
    }
  }

  // ============================================================================
  // RENDER: LOADING AUTH STATE
  // ============================================================================

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#0F2D52]" aria-hidden="true" />
          <span>{lang === 'vi' ? 'Đang kiểm tra phiên đăng nhập...' : 'Checking session...'}</span>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER: UNAUTHENTICATED GOOGLE SIGN-IN GATE
  // ============================================================================

  if (!firebaseUser || !profile) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex flex-col">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F2D52] hover:text-[#C8102E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'vi' ? 'Về Toán Học Khai Sáng' : 'Back to Homepage'}</span>
            </button>

            <div className="inline-flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <button
                type="button"
                onClick={() => onToggleLang('vi')}
                className={`px-2 py-1 rounded text-xs font-medium cursor-pointer ${
                  lang === 'vi' ? 'bg-[#0F2D52] text-white' : 'text-slate-600 hover:text-[#0F2D52]'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => onToggleLang('en')}
                className={`px-2 py-1 rounded text-xs font-medium cursor-pointer ${
                  lang === 'en' ? 'bg-[#0F2D52] text-white' : 'text-slate-600 hover:text-[#0F2D52]'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-7 sm:p-9 flex flex-col justify-between space-y-6">
              <div>
                <p className="font-mono text-xs text-[#C8102E] font-semibold">
                  {lang === 'vi'
                    ? 'CỔNG VẬN HÀNH & LUỒNG DỮ LIỆU 2 CHIỀU MINH BẠCH'
                    : '5-ROLE TRANSPARENT OPERATIONS PORTAL'}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F2D52] mt-2 leading-tight">
                  {lang === 'vi'
                    ? 'Kết nối 5 vai trò trên một nguồn dữ liệu thời gian thực'
                    : 'Connect all 5 roles on a single real-time operational ledger'}
                </h1>
                <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                  {lang === 'vi'
                    ? 'Người đăng ký, Quản trị Web, Giáo viên, Người học và Phụ huynh cùng theo dõi lộ trình học tập minh bạch, gửi đề xuất cải tiến qua AI phân luồng và kiểm toán trách nhiệm theo định mức SLA.'
                    : 'Applicants, Web Admins, Teachers, Students, and Parents collaborate on transparent roadmaps, AI-triaged improvement proposals, SLA alerts, and immutable audit logs.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-200 text-xs">
                {[
                  {
                    num: '01',
                    title: lang === 'vi' ? 'Lộ trình học 2 chiều' : '2-Way Learning Roadmaps',
                    desc:
                      lang === 'vi'
                        ? 'Giáo viên giao mốc · Học sinh nộp bài · Phụ huynh xác nhận'
                        : 'Teacher milestones · Student submissions · Parent sign-off',
                  },
                  {
                    num: '02',
                    title: lang === 'vi' ? 'Kho Đề xuất & AI Phân luồng' : 'AI Knowledge Routing Hub',
                    desc:
                      lang === 'vi'
                        ? 'Mọi vai trò gửi đề xuất, AI định mức P1–P3 và giao người xử lý'
                        : 'All 5 roles submit ideas; AI assigns P1–P3 SLA & owner',
                  },
                  {
                    num: '03',
                    title: lang === 'vi' ? 'Báo cáo Trách nhiệm & SLA' : 'Accountability & SLA Alerts',
                    desc:
                      lang === 'vi'
                        ? 'Đo tỷ lệ đúng hạn theo cá nhân & cảnh báo trễ hạn tự động'
                        : 'Per-person on-time SLA scorecards & overdue escalation',
                  },
                  {
                    num: '04',
                    title: lang === 'vi' ? 'Nhật ký Kiểm toán Bất biến' : 'Immutable Audit Trail',
                    desc:
                      lang === 'vi'
                        ? 'Ghi vết đầy đủ Ai · Vai trò · Trước → Sau trên Cloud Firestore'
                        : 'Append-only Who · Role · Before → After on Cloud Firestore',
                  },
                ].map((item) => (
                  <div key={item.num} className="p-3.5 bg-[#F8FAFC] border border-slate-200 rounded-lg">
                    <p className="font-mono text-[11px] font-semibold text-[#C8102E]">{item.num}.</p>
                    <p className="font-semibold text-[#0F2D52] mt-1">{item.title}</p>
                    <p className="text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#0F2D52] text-white border border-[#0F2D52] rounded-xl p-7 sm:p-9 flex flex-col justify-between space-y-6">
              <div>
                <div className="w-11 h-11 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-white" aria-hidden="true" />
                </div>
                <h2 className="text-xl font-bold mt-5">
                  {lang === 'vi' ? 'Đăng nhập vào Cổng Vận Hành' : 'Sign in to Operations Portal'}
                </h2>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  {lang === 'vi'
                    ? 'Sử dụng tài khoản Google đã xác thực để đảm bảo phân quyền chính xác và ghi nhận trách nhiệm trong nhật ký quy trình.'
                    : 'Use a verified Google account for role-scoped access control and immutable audit attribution.'}
                </p>
              </div>

              {bannerError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-950/70 border border-red-400/40 text-xs text-red-100 leading-relaxed"
                >
                  {bannerError}
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={authLoading}
                  className="w-full min-h-[48px] px-5 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-60 text-[#0F2D52] text-sm font-semibold transition-colors flex items-center justify-center gap-3 cursor-pointer"
                >
                  {authLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                  )}
                  <span>
                    {lang === 'vi' ? 'Đăng nhập bằng Google' : 'Sign in with Google'}
                  </span>
                </button>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {lang === 'vi'
                    ? 'Dữ liệu được bảo vệ bằng Cloud Firestore Security Rules theo từng vai trò.'
                    : 'Protected by role-based Cloud Firestore Security Rules.'}
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ============================================================================
  // RENDER: AUTHENTICATED 5-ROLE OPERATIONS WORKSPACE
  // ============================================================================

  const navItems: Array<{
    id: PortalTab;
    num: string;
    label: string;
    count?: number;
    alert?: boolean;
    icon: typeof GitBranch;
  }> = [
    {
      id: 'roadmaps',
      num: '01',
      label: lang === 'vi' ? 'Lộ trình 2 chiều' : '2-Way Roadmaps',
      count: roadmaps.length,
      icon: GitBranch,
    },
    {
      id: 'zpd_mastery',
      num: '01B',
      label: lang === 'vi' ? 'Hồ sơ ZPD & Phiếu AI' : 'ZPD Mastery & AI',
      icon: Target,
    },
    {
      id: 'enrollments',
      num: '02',
      label: lang === 'vi' ? 'Tiếp nhận & Nhập học' : 'Admissions Pipeline',
      count: enrollments.length,
      icon: ClipboardList,
    },
    {
      id: 'proposals',
      num: '03',
      label: lang === 'vi' ? 'Kho Đề xuất & AI' : 'Knowledge Hub & AI',
      count: proposals.length,
      icon: Inbox,
    },
    {
      id: 'sla',
      num: '04',
      label: lang === 'vi' ? 'Bảng điều khiển SLA' : 'SLA Dashboard',
      count:
        proposalSlaCounts.urgentTotal > 0 ? proposalSlaCounts.urgentTotal : proposals.length,
      alert: proposalSlaCounts.overdue > 0,
      icon: Clock,
    },
    {
      id: 'accountability',
      num: '05',
      label: lang === 'vi' ? 'Trách nhiệm & AI' : 'Accountability & AI',
      count: overdueCount > 0 ? overdueCount : undefined,
      alert: overdueCount > 0,
      icon: BarChart3,
    },
    {
      id: 'audit',
      num: '06',
      label: lang === 'vi' ? 'Nhật ký Kiểm toán' : 'Audit Trail',
      count: auditLogs.length,
      icon: ScrollText,
    },
    ...(isRealAdmin
      ? [
          {
            id: 'users' as PortalTab,
            num: '07',
            label: lang === 'vi' ? 'Phân quyền 5 vai trò' : 'Role Management',
            count: usersList.length,
            icon: Users,
          },
        ]
      : []),
  ];

  const isEmptyWorkspace =
    enrollments.length === 0 && roadmaps.length === 0 && proposals.length === 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex flex-col">
      {/* TOP WORKSPACE BAR */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle workspace menu"
              className="lg:hidden w-10 h-10 rounded-lg border border-slate-200 flex items-center justify-center text-[#0F2D52] cursor-pointer shrink-0"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F2D52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {lang === 'vi' ? 'Trang chủ' : 'Home'}
              </span>
            </button>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <p className="font-display text-sm sm:text-base font-bold text-[#0F2D52] truncate">
              {lang === 'vi' ? 'Cổng Vận Hành 5 Vai Trò' : '5-Role Operations Portal'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Admin 5-Role Perspective Switcher */}
            {isRealAdmin && (
              <div className="hidden md:flex items-center gap-1.5 border border-slate-200 rounded-lg px-2 py-1 bg-[#F8FAFC]">
                <span className="text-[11px] font-medium text-slate-500 px-1 whitespace-nowrap">
                  {lang === 'vi' ? 'Góc nhìn:' : 'View as:'}
                </span>
                <select
                  aria-label={lang === 'vi' ? 'Chọn góc nhìn vai trò' : 'Switch role perspective'}
                  value={effectiveRole}
                  onChange={(e) => setPreviewRole(e.target.value as OpsRole)}
                  className="bg-transparent text-xs font-semibold text-[#0F2D52] focus:outline-none cursor-pointer"
                >
                  {(['admin', 'teacher', 'parent', 'student', 'applicant'] as OpsRole[]).map((r) => (
                    <option key={r} value={r}>
                      {roleLabelMap[r]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <SlaNotificationBell
              lang={lang}
              alerts={liveProposalSlaAlerts}
              toastsEnabled={slaToastsEnabled}
              browserPushPermission={browserPushPermission}
              browserPushEnabled={browserPushEnabled}
              open={slaTrayOpen}
              onToggleOpen={() => setSlaTrayOpen((prev) => !prev)}
              onToggleToastsEnabled={() => {
                setSlaToastsEnabled((prev) => {
                  const next = !prev;
                  if (!next) setSlaToasts([]);
                  return next;
                });
              }}
              onToggleBrowserPush={() => void handleToggleBrowserPush()}
              onResurfaceToasts={handleResurfaceSlaToasts}
              onSelectTicket={(code) => handleInspectTicketFromToast(code)}
            />

            <div className="hidden sm:flex items-center gap-1.5 border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white">
              <UserCheck className="w-3.5 h-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-[#0F2D52] max-w-[140px] truncate">
                {profile.displayName}
              </span>
              <span className="font-mono text-[11px] text-slate-500 border-l border-slate-200 pl-1.5 whitespace-nowrap">
                {roleLabelMap[effectiveRole]}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onToggleLang(lang === 'vi' ? 'en' : 'vi')}
              className="h-9 px-2.5 rounded-lg border border-slate-200 hover:border-[#0F2D52] text-xs font-mono font-semibold text-[#0F2D52] cursor-pointer"
            >
              {lang.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={() => void signOutGoogle()}
              className="h-9 px-3 rounded-lg border border-slate-200 hover:border-[#C8102E] hover:text-[#C8102E] text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{lang === 'vi' ? 'Đăng xuất' : 'Sign out'}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex relative">
        {/* LEFT SIDEBAR (256px desktop, drawer mobile) */}
        <aside
          className={`${
            mobileNavOpen ? 'fixed inset-y-16 left-0 z-20 block shadow-lg' : 'hidden'
          } lg:block lg:static w-64 shrink-0 bg-white border-r border-slate-200 p-4 flex flex-col justify-between`}
        >
          <div className="space-y-1">
            <p className="px-3 pb-2 text-[11px] font-mono font-semibold text-slate-500">
              {lang === 'vi' ? 'PHÂN HỆ VẬN HÀNH' : 'OPERATIONS MODULES'}
            </p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full px-3 py-2.5 rounded-lg text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0F2D52] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-[#0F2D52]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      <span className="font-mono opacity-75 mr-1">{item.num}.</span>
                      {item.label}
                    </span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                        item.alert
                          ? 'bg-[#C8102E] text-white'
                          : isActive
                            ? 'bg-white/15 text-white'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}

            {isRealAdmin && (
              <div className="pt-4 mt-4 border-t border-slate-200 md:hidden">
                <label className="block px-3 text-[11px] font-medium text-slate-500 mb-1.5">
                  {lang === 'vi' ? 'Góc nhìn vai trò' : 'Role Perspective'}
                </label>
                <select
                  value={effectiveRole}
                  onChange={(e) => setPreviewRole(e.target.value as OpsRole)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
                >
                  {(['admin', 'teacher', 'parent', 'student', 'applicant'] as OpsRole[]).map((r) => (
                    <option key={r} value={r}>
                      {roleLabelMap[r]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="mt-8 pt-4 border-t border-slate-200 space-y-2.5">
            {isRealAdmin && (
              <button
                type="button"
                onClick={handleSeedWorkspace}
                disabled={busyAction === 'seed'}
                className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 hover:border-[#0F2D52] bg-[#F8FAFC] text-xs font-semibold text-[#0F2D52] flex items-center justify-center gap-2 cursor-pointer"
              >
                {busyAction === 'seed' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Database className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                )}
                <span>
                  {lang === 'vi' ? 'Khởi tạo dữ liệu mẫu' : 'Seed Sample Dataset'}
                </span>
              </button>
            )}
            <p className="text-[11px] text-slate-500 leading-relaxed px-1">
              {lang === 'vi'
                ? 'Mọi thao tác thay đổi trạng thái đều được ghi nhận tự động vào Nhật ký Kiểm toán.'
                : 'Every state mutation is atomically recorded to the immutable Audit Trail.'}
            </p>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl">
          {/* FEEDBACK BANNERS */}
          {bannerError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed">{bannerError}</span>
              </div>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="text-red-700 hover:text-red-950 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {bannerSuccess && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>{bannerSuccess}</span>
              </div>
              <button
                type="button"
                onClick={() => setBannerSuccess(null)}
                className="text-emerald-700 hover:text-emerald-950 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* EMPTY WORKSPACE ADMIN CALLOUT */}
          {isEmptyWorkspace && isRealAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-[#C8102E] font-semibold">
                  {lang === 'vi' ? 'KHỞI TẠO KHÔNG GIAN LÀM VIỆC' : 'WORKSPACE INITIALIZATION'}
                </p>
                <h2 className="text-base font-bold text-[#0F2D52] mt-1">
                  {lang === 'vi'
                    ? 'Cơ sở dữ liệu Firestore đã sẵn sàng nhưng chưa có bản ghi vận hành'
                    : 'Cloud Firestore is ready with zero operational records yet'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {lang === 'vi'
                    ? 'Nhấn nút bên cạnh để nạp nhanh 3 hồ sơ tuyển sinh, 2 lộ trình học 2 chiều và 4 đề xuất có phân luồng SLA thực tế.'
                    : 'Click to populate 3 admissions leads, 2 two-way learning roadmaps, and 4 SLA-tracked proposals.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeedWorkspace}
                disabled={busyAction === 'seed'}
                className="min-h-[44px] px-5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {busyAction === 'seed' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Database className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{lang === 'vi' ? 'Khởi tạo dữ liệu mẫu ngay' : 'Initialize Sample Data'}</span>
              </button>
            </div>
          )}

          {/* 4-COLUMN SWISS KPI STRIP */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">
                {lang === 'vi' ? 'Lộ trình 2 chiều' : 'Active Roadmaps'}
              </p>
              <p className="font-mono text-2xl font-bold text-[#0F2D52] mt-1 tabular-nums">
                {roadmaps.length}
              </p>
              <p className="font-mono text-[11px] text-slate-500 mt-1 tabular-nums">
                {lang === 'vi' ? 'Điểm năng lực TB: ' : 'Avg Mastery: '}
                {roadmaps.length > 0
                  ? `${Math.round(roadmaps.reduce((s, r) => s + r.masteryScore, 0) / roadmaps.length)}/100`
                  : '—'}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">
                {lang === 'vi' ? 'Hồ sơ tiếp nhận' : 'Admissions Pipeline'}
              </p>
              <p className="font-mono text-2xl font-bold text-[#0F2D52] mt-1 tabular-nums">
                {enrollments.length}
              </p>
              <p className="font-mono text-[11px] text-emerald-700 mt-1 tabular-nums">
                {enrollments.filter((e) => e.status === 'enrolled').length}{' '}
                {lang === 'vi' ? 'đã nhập học' : 'enrolled'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('sla')}
              className="bg-white border border-slate-200 hover:border-[#0F2D52] rounded-xl p-4 text-left transition-colors cursor-pointer"
            >
              <p className="text-xs text-slate-500 flex items-center justify-between gap-2">
                <span>{lang === 'vi' ? 'SLA Đề xuất cải tiến' : 'Proposal SLA Monitor'}</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              </p>
              <p className="font-mono text-2xl font-bold text-[#0F2D52] mt-1 tabular-nums">
                {proposals.length}
              </p>
              <p
                className={`font-mono text-[11px] mt-1 tabular-nums ${
                  proposalSlaCounts.overdue > 0
                    ? 'text-[#C8102E] font-semibold'
                    : proposalSlaCounts.approaching > 0
                      ? 'text-amber-700 font-semibold'
                      : 'text-emerald-700'
                }`}
              >
                {proposalSlaCounts.overdue > 0
                  ? lang === 'vi'
                    ? `${proposalSlaCounts.overdue} quá hạn · ${proposalSlaCounts.approaching} sắp hạn`
                    : `${proposalSlaCounts.overdue} overdue · ${proposalSlaCounts.approaching} due soon`
                  : proposalSlaCounts.approaching > 0
                    ? lang === 'vi'
                      ? `${proposalSlaCounts.approaching} đề xuất sắp đến hạn`
                      : `${proposalSlaCounts.approaching} approaching SLA`
                    : lang === 'vi'
                      ? '100% đúng hạn SLA'
                      : 'All proposals within SLA'}
              </p>
            </button>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">
                {lang === 'vi' ? 'Bản ghi kiểm toán' : 'Audit Log Entries'}
              </p>
              <p className="font-mono text-2xl font-bold text-[#0F2D52] mt-1 tabular-nums">
                {auditLogs.length}
              </p>
              <p className="font-mono text-[11px] text-slate-500 mt-1">
                {lang === 'vi' ? 'Bất biến · Chỉ ghi thêm' : 'Immutable · Append-only'}
              </p>
            </div>
          </div>

          {/* ================================================================= */}
          {/* MODULE 01: 2-WAY LEARNING ROADMAPS                                */}
          {/* ================================================================= */}
          {activeTab === 'roadmaps' && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <p className="font-mono text-xs text-[#C8102E] font-semibold">01 / ROADMAPS</p>
                  <h2 className="text-xl font-bold text-[#0F2D52]">
                    {lang === 'vi'
                      ? 'Lộ trình học tập minh bạch & Tương tác 2 chiều'
                      : 'Transparent 2-Way Learning Roadmaps'}
                  </h2>
                </div>
                <p className="text-xs text-slate-500">
                  {lang === 'vi'
                    ? 'Đồng bộ trực tiếp giữa Giáo viên · Người học · Phụ huynh'
                    : 'Real-time sync across Teacher · Student · Parent'}
                </p>
              </div>

              {roadmaps.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#0F2D52]">
                    {lang === 'vi'
                      ? 'Chưa có lộ trình học tập nào được liên kết với tài khoản này.'
                      : 'No learning roadmaps linked to this account yet.'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {lang === 'vi'
                      ? 'Chuyển sang mục 02. Tiếp nhận & Nhập học để chuyển đổi một hồ sơ đăng ký thành lộ trình chính thức.'
                      : 'Go to 02. Admissions Pipeline to convert an enrollment into a live roadmap.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Roadmap Selector Column */}
                  <div className="lg:col-span-4 space-y-2.5">
                    {roadmaps.map((rm) => {
                      const active = activeRoadmap?.id === rm.id;
                      const isDone =
                        rm.milestones.length > 0 &&
                        rm.milestones.every((m) => m.status === 'reviewed');
                      return (
                        <button
                          key={rm.id}
                          type="button"
                          onClick={() => setSelectedRoadmapId(rm.id)}
                          className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                              : 'bg-white text-[#0F2D52] border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold">{rm.studentName}</p>
                              <p
                                className={`text-xs mt-0.5 ${
                                  active ? 'text-slate-300' : 'text-slate-500'
                                }`}
                              >
                                {rm.grade} · {rm.teacherName}
                              </p>
                            </div>
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums ${
                                active ? 'text-[#FF6B81]' : 'text-[#C8102E]'
                              }`}
                            >
                              {rm.masteryScore}/100
                            </span>
                          </div>
                          <div className="mt-3 flex items-center justify-between text-[11px] font-mono tabular-nums">
                            <span className={active ? 'text-slate-300' : 'text-slate-500'}>
                              Tuần {rm.currentWeek} · {rm.completionRate}%
                            </span>
                            {!active && (
                              <SlaBadge slaDueAtIso={rm.slaDueAtIso} isClosed={isDone} lang={lang} />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Roadmap Workspace */}
                  {activeRoadmap && (
                    <div className="lg:col-span-8 space-y-5">
                      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200">
                          <div>
                            <p className="font-mono text-xs text-slate-500">
                              {activeRoadmap.grade} · {activeRoadmap.courseTitle}
                            </p>
                            <h3 className="text-lg font-bold text-[#0F2D52] mt-0.5">
                              {activeRoadmap.studentName}
                            </h3>
                            <p className="text-xs text-slate-600 mt-1">
                              GV: <span className="font-semibold text-[#0F2D52]">{activeRoadmap.teacherName}</span> · PH:{' '}
                              <span className="font-semibold text-[#0F2D52]">{activeRoadmap.parentName}</span>
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <SlaBadge
                              slaDueAtIso={activeRoadmap.slaDueAtIso}
                              isClosed={
                                activeRoadmap.milestones.length > 0 &&
                                activeRoadmap.milestones.every((m) => m.status === 'reviewed')
                              }
                              lang={lang}
                            />
                            {activeRoadmap.parentAckAtIso ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-mono">
                                <Check className="w-3 h-3" aria-hidden="true" />
                                <span>
                                  PH đã xác nhận {formatShortDateTime(activeRoadmap.parentAckAtIso)}
                                </span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-mono">
                                <span>Chờ phụ huynh xác nhận</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Progress Metrics */}
                        <div className="grid grid-cols-3 gap-3">
                          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                            <p className="text-[11px] text-slate-500">Tuần hiện tại</p>
                            <p className="font-mono text-lg font-bold text-[#0F2D52] tabular-nums">
                              Tuần {activeRoadmap.currentWeek}
                            </p>
                          </div>
                          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                            <p className="text-[11px] text-slate-500">Điểm tư duy</p>
                            <p className="font-mono text-lg font-bold text-[#C8102E] tabular-nums">
                              {activeRoadmap.masteryScore}/100
                            </p>
                          </div>
                          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                            <p className="text-[11px] text-slate-500">Hoàn thành mốc</p>
                            <p className="font-mono text-lg font-bold text-[#0F2D52] tabular-nums">
                              {activeRoadmap.completionRate}%
                            </p>
                          </div>
                        </div>

                        {/* Milestones List */}
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-bold text-[#0F2D52]">
                              {lang === 'vi' ? 'Các mốc năng lực theo tuần' : 'Weekly Mastery Milestones'}
                            </h4>
                            {(effectiveRole === 'teacher' || effectiveRole === 'admin') && (
                              <button
                                type="button"
                                onClick={() => setShowAddMilestone((v) => !v)}
                                className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Thêm mốc tuần</span>
                              </button>
                            )}
                          </div>

                          {showAddMilestone && (
                            <form
                              onSubmit={handleAddMilestone}
                              className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-3"
                            >
                              <input
                                type="text"
                                required
                                value={newMsTitle}
                                onChange={(e) => setNewMsTitle(e.target.value)}
                                placeholder="Tên chuyên đề tuần mới (VD: Chứng minh tứ giác nội tiếp)"
                                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                              />
                              <input
                                type="text"
                                value={newMsObjective}
                                onChange={(e) => setNewMsObjective(e.target.value)}
                                placeholder="Mục tiêu tư duy cần đạt"
                                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                              />
                              <input
                                type="text"
                                value={newMsTask}
                                onChange={(e) => setNewMsTask(e.target.value)}
                                placeholder="Bài tập giao cho học sinh"
                                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setShowAddMilestone(false)}
                                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs cursor-pointer"
                                >
                                  Hủy
                                </button>
                                <button
                                  type="submit"
                                  disabled={busyAction === 'add-ms'}
                                  className="px-4 py-1.5 rounded-lg bg-[#0F2D52] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Lưu mốc tuần
                                </button>
                              </div>
                            </form>
                          )}

                          {activeRoadmap.milestones.map((ms) => (
                            <div
                              key={ms.id}
                              className="p-4 rounded-lg border border-slate-200 bg-[#F8FAFC] space-y-2.5"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums">
                                    W{ms.week}
                                  </span>
                                  <h5 className="text-sm font-bold text-[#0F2D52]">{ms.title}</h5>
                                </div>
                                <div className="flex items-center gap-2">
                                  {ms.score > 0 && (
                                    <span className="font-mono text-xs font-semibold text-[#0F2D52] tabular-nums">
                                      {ms.score}/100
                                    </span>
                                  )}
                                  <span
                                    className={`px-2 py-0.5 rounded border text-[11px] font-mono ${
                                      ms.status === 'reviewed'
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                        : ms.status === 'submitted'
                                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                                          : 'border-slate-300 bg-white text-slate-600'
                                    }`}
                                  >
                                    {ms.status === 'reviewed'
                                      ? 'GV đã chấm'
                                      : ms.status === 'submitted'
                                        ? 'HS đã nộp'
                                        : 'Đang học'}
                                  </span>
                                </div>
                              </div>

                              <p className="text-xs text-slate-600">
                                <span className="font-semibold text-[#0F2D52]">Mục tiêu:</span> {ms.objective}
                              </p>
                              <p className="text-xs text-slate-600">
                                <span className="font-semibold text-[#0F2D52]">Bài tập:</span> {ms.assignmentTask}
                              </p>
                              {ms.teacherFeedback && (
                                <p className="text-xs text-[#0F2D52] bg-white border border-slate-200 rounded p-2.5">
                                  <span className="font-semibold">Nhận xét Giáo viên:</span> {ms.teacherFeedback}
                                </p>
                              )}

                              {/* Role-specific milestone actions */}
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                {(effectiveRole === 'student' || effectiveRole === 'admin') &&
                                  ms.status === 'pending' && (
                                    <button
                                      type="button"
                                      disabled={busyAction === `ms-${ms.id}`}
                                      onClick={() => handleStudentSubmitMilestone(activeRoadmap, ms.id)}
                                      className="px-3 py-1.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold cursor-pointer"
                                    >
                                      Học sinh đánh dấu đã nộp bài
                                    </button>
                                  )}

                                {(effectiveRole === 'teacher' || effectiveRole === 'admin') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReviewingMilestoneId(
                                        reviewingMilestoneId === ms.id ? null : ms.id
                                      );
                                      setReviewFeedbackDraft(ms.teacherFeedback);
                                      setReviewScoreDraft(ms.score || 85);
                                    }}
                                    className="px-3 py-1.5 rounded-lg border border-slate-300 hover:border-[#0F2D52] bg-white text-xs font-semibold text-[#0F2D52] cursor-pointer"
                                  >
                                    GV Chấm & Nhận xét
                                  </button>
                                )}
                              </div>

                              {reviewingMilestoneId === ms.id && (
                                <div className="p-3 rounded-lg bg-white border border-slate-300 space-y-2.5">
                                  <div className="flex items-center gap-3">
                                    <label className="text-xs font-semibold text-[#0F2D52] whitespace-nowrap">
                                      Điểm tư duy (0–100):
                                    </label>
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      value={reviewScoreDraft}
                                      onChange={(e) => setReviewScoreDraft(Number(e.target.value))}
                                      className="w-24 h-9 px-2.5 rounded border border-slate-300 font-mono text-xs"
                                    />
                                  </div>
                                  <textarea
                                    rows={2}
                                    value={reviewFeedbackDraft}
                                    onChange={(e) => setReviewFeedbackDraft(e.target.value)}
                                    placeholder="Nhận xét điểm sáng và lỗi tư duy cần khắc phục..."
                                    className="w-full p-2.5 rounded border border-slate-300 text-xs"
                                  />
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setReviewingMilestoneId(null)}
                                      className="px-3 py-1.5 rounded border border-slate-300 text-xs cursor-pointer"
                                    >
                                      Đóng
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyAction === `rev-${ms.id}`}
                                      onClick={() => handleTeacherReviewMilestone(activeRoadmap, ms.id)}
                                      className="px-4 py-1.5 rounded bg-[#C8102E] text-white text-xs font-semibold cursor-pointer"
                                    >
                                      Lưu đánh giá
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 2-Way Check-in & Parent Sign-off Panel */}
                      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
                          <h4 className="text-sm font-bold text-[#0F2D52] flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                            <span>Trao đổi 2 chiều (Giáo viên ↔ Học sinh ↔ Phụ huynh)</span>
                          </h4>
                          {(effectiveRole === 'parent' || effectiveRole === 'admin') && (
                            <button
                              type="button"
                              disabled={busyAction === 'ack-parent'}
                              onClick={() => handlePostRoadmapCheckin(true)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Phụ huynh xác nhận đã xem tuần này</span>
                            </button>
                          )}
                        </div>

                        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                          {activeRoadmap.checkins.map((chk) => (
                            <div
                              key={chk.id}
                              className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#0F2D52]">
                                  {chk.authorName}{' '}
                                  <span className="font-mono text-[11px] font-normal text-slate-500">
                                    · {roleLabelMap[chk.authorRole]}
                                  </span>
                                </span>
                                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                  {formatShortDateTime(chk.createdAtIso)}
                                </span>
                              </div>
                              <p className="text-slate-700 leading-relaxed">{chk.message}</p>
                            </div>
                          ))}
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={350}
                            value={checkinDraft}
                            onChange={(e) => setCheckinDraft(e.target.value)}
                            placeholder={`Gửi trao đổi với tư cách ${roleLabelMap[effectiveRole]}...`}
                            className="flex-1 h-10 px-3 rounded-lg border border-slate-300 text-xs focus:border-[#0F2D52] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={busyAction === 'post-checkin' || checkinDraft.trim().length < 2}
                            onClick={() => handlePostRoadmapCheckin(false)}
                            className="h-10 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Gửi</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* ================================================================= */}
          {/* MODULE 02: ADMISSIONS & ENROLLMENT PIPELINE                       */}
          {/* ================================================================= */}
          {activeTab === 'enrollments' && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#C8102E] font-semibold">02 / ADMISSIONS</p>
                  <h2 className="text-xl font-bold text-[#0F2D52]">
                    {lang === 'vi'
                      ? 'Tiếp nhận Đăng ký & Chuyển đổi Lộ trình'
                      : 'Admissions & Roadmap Conversion Pipeline'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewEnrollment((v) => !v)}
                  className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Tạo hồ sơ đăng ký mới' : 'New Enrollment Lead'}</span>
                </button>
              </div>

              {showNewEnrollment && (
                <form
                  onSubmit={handleCreateEnrollment}
                  className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                >
                  <div>
                    <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                      Họ tên Học sinh *
                    </label>
                    <input
                      type="text"
                      required
                      value={enrStudentName}
                      onChange={(e) => setEnrStudentName(e.target.value)}
                      placeholder="VD: Nguyễn Gia Huy"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F2D52] mb-1">Khối lớp</label>
                    <select
                      value={enrGrade}
                      onChange={(e) => setEnrGrade(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      {['Lớp 4', 'Lớp 5', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12'].map(
                        (g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                      Chương trình
                    </label>
                    <select
                      value={enrPackageId}
                      onChange={(e) => setEnrPackageId(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.index}. {c.titleVi}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                      SĐT / Zalo (che bớt số)
                    </label>
                    <input
                      type="text"
                      value={enrPhone}
                      onChange={(e) => setEnrPhone(e.target.value)}
                      placeholder="0912***678"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                      Ghi chú nhu cầu đánh giá
                    </label>
                    <input
                      type="text"
                      value={enrNote}
                      onChange={(e) => setEnrNote(e.target.value)}
                      placeholder="Điểm cần cải thiện hoặc mục tiêu thi..."
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNewEnrollment(false)}
                      className="h-10 px-4 rounded-lg border border-slate-300 text-xs cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={busyAction === 'create-enr'}
                      className="h-10 px-5 rounded-lg bg-[#0F2D52] text-white text-xs font-semibold cursor-pointer"
                    >
                      Lưu hồ sơ & Ghi Audit Log
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] font-semibold text-slate-600">
                        <th className="py-3 px-4">Mã hồ sơ</th>
                        <th className="py-3 px-4">Học sinh & Lớp</th>
                        <th className="py-3 px-4">Chương trình</th>
                        <th className="py-3 px-4">Phụ trách</th>
                        <th className="py-3 px-4">Trạng thái</th>
                        <th className="py-3 px-4">Định mức SLA</th>
                        <th className="py-3 px-4 text-right">Thao tác quy trình</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {enrollments.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500">
                            Chưa có hồ sơ đăng ký nào.
                          </td>
                        </tr>
                      ) : (
                        enrollments.map((enr) => (
                          <tr key={enr.id} className="hover:bg-[#F8FAFC]">
                            <td className="py-3.5 px-4 font-mono font-semibold text-[#C8102E] whitespace-nowrap">
                              {enr.ticketCode}
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-[#0F2D52]">{enr.studentName}</p>
                              <p className="text-[11px] text-slate-500">
                                {enr.grade} · {enr.phoneMasked}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 max-w-[220px]">
                              <p className="font-medium text-[#0F2D52] truncate">{enr.packageTitle}</p>
                              {enr.note && (
                                <p className="text-[11px] text-slate-500 truncate mt-0.5">{enr.note}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                              {enr.assignedTeacherName || 'Giáo vụ Tuyển sinh'}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded border border-slate-300 bg-white font-mono text-[11px] text-[#0F2D52]">
                                {ENROLLMENT_STATUS_LABELS[enr.status].vi}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <SlaBadge
                                slaDueAtIso={enr.slaDueAtIso}
                                isClosed={enr.status === 'enrolled'}
                                lang={lang}
                              />
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {enr.status === 'new' && (isRealAdmin || effectiveRole === 'teacher') && (
                                  <button
                                    type="button"
                                    disabled={busyAction === `enr-${enr.id}`}
                                    onClick={() => handleAdvanceEnrollment(enr, 'confirmed')}
                                    className="px-2.5 py-1 rounded border border-slate-300 hover:border-[#0F2D52] text-[11px] font-semibold cursor-pointer"
                                  >
                                    Xác nhận lịch
                                  </button>
                                )}
                                {enr.status === 'confirmed' && (isRealAdmin || effectiveRole === 'teacher') && (
                                  <button
                                    type="button"
                                    disabled={busyAction === `enr-${enr.id}`}
                                    onClick={() => handleAdvanceEnrollment(enr, 'assessing')}
                                    className="px-2.5 py-1 rounded border border-slate-300 hover:border-[#0F2D52] text-[11px] font-semibold cursor-pointer"
                                  >
                                    Đánh giá 1-1
                                  </button>
                                )}
                                {enr.status !== 'enrolled' && isRealAdmin && (
                                  <button
                                    type="button"
                                    disabled={busyAction === `conv-${enr.id}`}
                                    onClick={() => handleConvertEnrollment(enr)}
                                    className="px-2.5 py-1 rounded bg-[#0F2D52] hover:bg-[#163B6B] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <span>Nhập học → Lộ trình</span>
                                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                )}
                                {enr.status === 'enrolled' && enr.roadmapId && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedRoadmapId(enr.roadmapId);
                                      setActiveTab('roadmaps');
                                    }}
                                    className="px-2.5 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 text-[11px] font-semibold cursor-pointer"
                                  >
                                    Mở lộ trình
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* ================================================================= */}
          {/* MODULE 03: KNOWLEDGE HUB & AI PROPOSAL ROUTING                    */}
          {/* ================================================================= */}
          {activeTab === 'proposals' && (
            <section className="space-y-6">
              <div>
                <p className="font-mono text-xs text-[#C8102E] font-semibold">03 / KNOWLEDGE HUB</p>
                <h2 className="text-xl font-bold text-[#0F2D52]">
                  {lang === 'vi'
                    ? 'Kho Thông tin & Phân luồng Đề xuất Cải tiến (5 Vai Trò)'
                    : 'Central Knowledge Hub & AI Proposal Routing'}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  {lang === 'vi'
                    ? 'Mọi đối tượng đều có quyền gửi đề xuất cải tiến Webapp, phương pháp dạy học hoặc quy trình chăm sóc. AI tự động phân nhóm, gợi ý mức ưu tiên P1–P3 và định mức SLA.'
                    : 'Every stakeholder can submit webapp, pedagogy, or care-ops proposals. AI classifies, prioritizes (P1–P3), and routes them with SLA targets.'}
                </p>
              </div>

              {proposalSlaCounts.urgentTotal > 0 && (
                <div
                  role="alert"
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    proposalSlaCounts.overdue > 0
                      ? 'border-red-200 bg-red-50 text-[#991B1B]'
                      : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  <div className="flex items-start gap-2.5 text-xs">
                    {proposalSlaCounts.overdue > 0 ? (
                      <AlertTriangle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <p className="font-medium leading-relaxed">
                      {lang === 'vi'
                        ? `Cảnh báo SLA đề xuất: Hiện có ${proposalSlaCounts.overdue} đề xuất quá hạn và ${proposalSlaCounts.approaching} đề xuất sắp đến hạn xử lý.`
                        : `Proposal SLA Alert: ${proposalSlaCounts.overdue} overdue and ${proposalSlaCounts.approaching} approaching deadline.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('sla')}
                    className={`min-h-[36px] px-3.5 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto ${
                      proposalSlaCounts.overdue > 0
                        ? 'bg-[#C8102E] hover:bg-[#A30D25]'
                        : 'bg-amber-700 hover:bg-amber-800'
                    }`}
                  >
                    <span>{lang === 'vi' ? 'Mở bảng điều khiển SLA' : 'Open SLA Dashboard'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Submit Proposal Composer */}
              <form
                onSubmit={handleSubmitProposal}
                className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-[#0F2D52]">
                    Gửi đề xuất mới (Vai trò hiện tại: {roleLabelMap[effectiveRole]})
                  </h3>
                  <button
                    type="button"
                    disabled={triaging}
                    onClick={handleAiTriage}
                    className="min-h-[36px] px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    {triaging ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Cpu className="w-3.5 h-3.5 text-[#FF6B81]" aria-hidden="true" />
                    )}
                    <span>AI Phân loại & Gợi ý SLA</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-7 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                        Tiêu đề đề xuất *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={140}
                        value={propTitle}
                        onChange={(e) => setPropTitle(e.target.value)}
                        placeholder="VD: Bổ sung chế độ luyện đề bấm giờ 15 phút trên Gia sư AI 24/7"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs focus:border-[#0F2D52] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                        Mô tả vấn đề & Lợi ích kỳ vọng *
                      </label>
                      <textarea
                        rows={3}
                        required
                        maxLength={1000}
                        value={propDesc}
                        onChange={(e) => setPropDesc(e.target.value)}
                        placeholder="Nêu rõ tình huống gặp phải và đề xuất cải thiện cho webapp hoặc quy trình dạy học..."
                        className="w-full p-3 rounded-lg border border-slate-300 text-xs focus:border-[#0F2D52] focus:outline-none resize-none"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-5 bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 space-y-3">
                    <p className="font-mono text-[11px] font-semibold text-slate-600">
                      CẤU HÌNH PHÂN LUỒNG & ĐỊNH MỨC SLA
                    </p>
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">Nhóm chủ đề</label>
                        <select
                          value={propCategory}
                          onChange={(e) => setPropCategory(e.target.value as ProposalCategory)}
                          className="w-full h-9 px-2 rounded border border-slate-300 bg-white text-xs"
                        >
                          {(Object.keys(CATEGORY_LABELS) as ProposalCategory[]).map((cat) => (
                            <option key={cat} value={cat}>
                              {CATEGORY_LABELS[cat].vi}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">Độ ưu tiên</label>
                        <select
                          value={propPriority}
                          onChange={(e) => {
                            const p = e.target.value as ProposalPriority;
                            setPropPriority(p);
                            setPropSlaHours(p === 'P1' ? 4 : p === 'P2' ? 24 : 72);
                          }}
                          className="w-full h-9 px-2 rounded border border-slate-300 bg-white font-mono text-xs"
                        >
                          <option value="P1">P1 · Khẩn (4h)</option>
                          <option value="P2">P2 · Chuẩn (24h)</option>
                          <option value="P3">P3 · Cải tiến (72h)</option>
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Đơn vị tiếp nhận xử lý
                        </label>
                        <select
                          value={propOwnerRole}
                          onChange={(e) => setPropOwnerRole(e.target.value as ProposalOwnerRole)}
                          className="w-full h-9 px-2 rounded border border-slate-300 bg-white text-xs"
                        >
                          {(Object.keys(OWNER_ROLE_LABELS) as ProposalOwnerRole[]).map((role) => (
                            <option key={role} value={role}>
                              {OWNER_ROLE_LABELS[role].vi}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {aiTriagePreview && (
                      <div className="p-2.5 rounded bg-white border border-slate-200 text-[11px] space-y-1">
                        <p className="font-semibold text-[#0F2D52]">
                          AI đề xuất: {aiTriagePreview.priority} · SLA {aiTriagePreview.slaHours}h
                        </p>
                        <p className="text-slate-600 leading-relaxed">{aiTriagePreview.aiRationale}</p>
                        <p className="text-[#C8102E] font-medium">
                          Bước tiếp theo: {aiTriagePreview.recommendedNextStep}
                        </p>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={busyAction === 'create-prop'}
                      className="w-full min-h-[40px] rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Gửi vào Kho Thông tin & Phân luồng</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Proposal Filters */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={propFilterStatus}
                  onChange={(e) => setPropFilterStatus(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-medium"
                >
                  <option value="all">Tất cả trạng thái ({proposals.length})</option>
                  <option value="overdue">Chỉ hiển thị Quá hạn SLA</option>
                  <option value="triaged">Đã phân luồng</option>
                  <option value="in_progress">Đang xử lý</option>
                  <option value="resolved">Chờ nghiệm thu</option>
                  <option value="verified">Đã nghiệm thu</option>
                </select>
                <select
                  value={propFilterCategory}
                  onChange={(e) => setPropFilterCategory(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-medium"
                >
                  <option value="all">Tất cả chủ đề</option>
                  {(Object.keys(CATEGORY_LABELS) as ProposalCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat].vi}
                    </option>
                  ))}
                </select>
                <select
                  value={propFilterAssignee}
                  onChange={(e) => setPropFilterAssignee(e.target.value)}
                  aria-label="Lọc đề xuất theo giáo viên hoặc người phụ trách"
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-medium"
                >
                  <option value="all">Tất cả giáo viên / phụ trách</option>
                  {proposalAssigneeOptions.map((opt) => (
                    <option key={opt.name} value={opt.name}>
                      {opt.name} ({opt.count})
                    </option>
                  ))}
                </select>
              </div>

              {/* Proposals List */}
              <div className="space-y-4">
                {filteredProposals.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                    Không có đề xuất nào khớp bộ lọc hiện tại.
                  </div>
                ) : (
                  filteredProposals.map((prop) => {
                    const isClosed = prop.status === 'resolved' || prop.status === 'verified';
                    const canWorkOn =
                      isRealAdmin || prop.assigneeUid === profile.uid;
                    const canVerify =
                      prop.status === 'resolved' &&
                      (isRealAdmin || prop.submitterUid === profile.uid);

                    return (
                      <article
                        key={prop.id}
                        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                              <span className="font-bold text-[#C8102E]">{prop.proposalCode}</span>
                              <span className="px-1.5 py-0.5 rounded border border-slate-300 bg-[#F8FAFC] font-bold text-[#0F2D52]">
                                {prop.priority}
                              </span>
                              <span className="text-slate-500">
                                {CATEGORY_LABELS[prop.category].vi}
                              </span>
                              <span className="text-slate-300">·</span>
                              <span className="text-slate-600">
                                Gửi bởi {prop.submitterName} ({roleLabelMap[prop.submitterRole]})
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-[#0F2D52]">{prop.title}</h3>
                            <p className="text-xs text-slate-600 leading-relaxed">{prop.description}</p>
                          </div>

                          <div className="flex flex-wrap sm:flex-col items-end gap-1.5 shrink-0">
                            <SlaBadge
                              slaDueAtIso={prop.slaDueAtIso}
                              isClosed={isClosed}
                              lang={lang}
                            />
                            <span className="px-2 py-0.5 rounded border border-slate-200 bg-[#F8FAFC] text-[11px] font-mono text-[#0F2D52]">
                              {PROPOSAL_STATUS_LABELS[prop.status].vi}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs">
                          <div>
                            <p className="text-[11px] text-slate-500">Phân luồng trách nhiệm</p>
                            <p className="font-semibold text-[#0F2D52] mt-0.5">
                              {prop.assigneeName} ({OWNER_ROLE_LABELS[prop.ownerRole].vi})
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-500">Cơ sở phân loại AI</p>
                            <p className="text-slate-700 mt-0.5">{prop.aiRationale || '—'}</p>
                          </div>
                        </div>

                        {prop.resolutionNote && (
                          <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/60 text-xs">
                            <p className="font-semibold text-emerald-900">Kết quả xử lý:</p>
                            <p className="text-emerald-800 mt-0.5">{prop.resolutionNote}</p>
                            {prop.satisfactionRating > 0 && (
                              <p className="font-mono text-[11px] text-emerald-900 mt-1.5 inline-flex items-center gap-1">
                                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                                <span>Nghiệm thu hài lòng: {prop.satisfactionRating}/5 sao</span>
                              </p>
                            )}
                          </div>
                        )}

                        {/* Assignee Workflow Controls */}
                        {canWorkOn && prop.status !== 'verified' && prop.status !== 'resolved' && (
                          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200">
                            <input
                              type="text"
                              value={resolutionDrafts[prop.id] ?? prop.resolutionNote}
                              onChange={(e) =>
                                setResolutionDrafts((prev) => ({ ...prev, [prop.id]: e.target.value }))
                              }
                              placeholder="Nhập ghi chú xử lý / bằng chứng hoàn tất..."
                              className="flex-1 h-9 px-3 rounded-lg border border-slate-300 text-xs"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              {prop.status !== 'in_progress' && (
                                <button
                                  type="button"
                                  disabled={busyAction === `prop-${prop.id}-progress`}
                                  onClick={() => handleProposalAction(prop, 'progress')}
                                  className="h-9 px-3 rounded-lg border border-slate-300 hover:border-[#0F2D52] text-xs font-semibold cursor-pointer"
                                >
                                  Nhận xử lý
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyAction === `prop-${prop.id}-resolve`}
                                onClick={() => handleProposalAction(prop, 'resolve')}
                                className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold cursor-pointer"
                              >
                                Hoàn tất xử lý
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Closed-Loop Submitter Verification (1-5 Stars) */}
                        {canVerify && (
                          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-semibold text-amber-950">
                                Nghiệm thu kết quả:
                              </span>
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((score) => {
                                  const selected = (ratingDrafts[prop.id] || 5) >= score;
                                  return (
                                    <button
                                      key={score}
                                      type="button"
                                      onClick={() =>
                                        setRatingDrafts((prev) => ({ ...prev, [prop.id]: score }))
                                      }
                                      aria-label={`${score} sao`}
                                      className="p-1 cursor-pointer"
                                    >
                                      <Star
                                        className={`w-4 h-4 ${
                                          selected
                                            ? 'fill-amber-500 text-amber-500'
                                            : 'text-slate-300'
                                        }`}
                                      />
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busyAction === `prop-${prop.id}-verify`}
                              onClick={() => handleProposalAction(prop, 'verify')}
                              className="h-9 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                            >
                              Xác nhận nghiệm thu & Đóng vòng
                            </button>
                          </div>
                        )}

                        {/* 2-Way Comment Thread */}
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          {prop.comments.map((cmt) => (
                            <div key={cmt.id} className="text-xs text-slate-700 bg-[#F8FAFC] px-3 py-2 rounded border border-slate-200">
                              <span className="font-semibold text-[#0F2D52]">{cmt.authorName}</span>{' '}
                              <span className="font-mono text-[10px] text-slate-500">
                                ({roleLabelMap[cmt.authorRole]} · {formatShortDateTime(cmt.createdAtIso)}):
                              </span>{' '}
                              {cmt.text}
                            </div>
                          ))}
                          {prop.status !== 'verified' && (
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={commentDrafts[prop.id] || ''}
                                onChange={(e) =>
                                  setCommentDrafts((prev) => ({ ...prev, [prop.id]: e.target.value }))
                                }
                                placeholder="Bổ sung trao đổi 2 chiều cho đề xuất này..."
                                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 text-xs"
                              />
                              <button
                                type="button"
                                disabled={
                                  busyAction === `prop-${prop.id}-comment` ||
                                  !(commentDrafts[prop.id] || '').trim()
                                }
                                onClick={() => handleProposalAction(prop, 'comment')}
                                className="h-9 px-3 rounded-lg border border-slate-300 hover:border-[#0F2D52] disabled:opacity-40 text-xs font-semibold cursor-pointer"
                              >
                                Gửi trao đổi
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          )}

          {/* ================================================================= */}
          {/* MODULE 04: DEDICATED PROPOSAL SLA CONTROL DASHBOARD               */}
          {/* ================================================================= */}
          {activeTab === 'sla' && (
            <ProposalSlaDashboard
              lang={lang}
              proposals={proposals}
              enrollments={enrollments}
              roadmaps={roadmaps}
              teachers={usersList.filter((u) => u.role === 'teacher')}
              currentUserUid={profile.uid}
              currentUserName={profile.displayName}
              isAdmin={isRealAdmin}
              busyAction={busyAction}
              missingSampleCount={missingSampleProposalCount}
              focusTicketRequest={focusTicketRequest}
              focusMentorRequest={focusMentorRequest}
              onQuickAction={async (prop, mode, resolutionNote) => {
                await handleProposalAction(prop, mode, resolutionNote);
              }}
              onAddComment={(prop, commentText) =>
                handleProposalAction(prop, 'comment', undefined, commentText)
              }
              onQuickCreateProposal={handleQuickCreateProposalFromSla}
              onSupplementSampleProposals={
                isRealAdmin ? handleSupplementSampleProposals : undefined
              }
              onOpenProposalInHub={(prop) => {
                setPropFilterCategory(prop.category);
                setPropFilterStatus('all');
                setActiveTab('proposals');
              }}
              onGoCreateProposal={() => {
                setPropFilterCategory('all');
                setPropFilterStatus('all');
                setActiveTab('proposals');
              }}
              onSeedSample={isRealAdmin ? () => void handleSeedWorkspace() : undefined}
            />
          )}

          {/* ================================================================= */}
          {/* MODULE 05: ACCOUNTABILITY SCORECARD, SLA ALERTS & AI INSIGHTS     */}
          {/* ================================================================= */}
          {activeTab === 'accountability' && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {lang === 'vi'
                      ? 'Tổng hợp trách nhiệm theo vai trò & Phân tích AI'
                      : 'Role Accountability & AI Synthesis'}
                  </p>
                  <h2 className="text-xl font-bold text-[#0F2D52]">
                    {lang === 'vi'
                      ? 'Báo cáo Trách nhiệm Cá nhân & Cảnh báo Trễ hạn SLA'
                      : 'Individual Accountability Scorecard & SLA Alerts'}
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={loadingInsights}
                  onClick={handleRunProcessInsights}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start"
                >
                  {loadingInsights ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Cpu className="w-4 h-4 text-[#FF6B81]" aria-hidden="true" />
                  )}
                  <span>AI Phân tích Nâng cao Quy trình</span>
                </button>
              </div>

              {/* SLA Alerts Escalation Queue */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                    <span>Hàng đợi Cảnh báo SLA (Quá hạn & Sắp đến hạn ≤6h)</span>
                  </h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {slaAlerts.length} mục cần lưu ý
                  </span>
                </div>

                {slaAlerts.length === 0 ? (
                  <p className="text-xs text-emerald-700 py-2">
                    Tất cả đầu việc tuyển sinh, lộ trình và đề xuất đều đang nằm trong định mức SLA an toàn.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {slaAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#C8102E]">{alert.code}</span>
                            <span className="font-semibold text-[#0F2D52] truncate">{alert.title}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Người chịu trách nhiệm: <span className="font-semibold text-slate-700">{alert.owner}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <SlaBadge slaDueAtIso={alert.slaDueAtIso} isClosed={false} lang={lang} />
                          <button
                            type="button"
                            onClick={() => setActiveTab(alert.sourceTab)}
                            className="px-2.5 py-1 rounded border border-slate-300 hover:border-[#0F2D52] text-[11px] font-semibold cursor-pointer"
                          >
                            Mở xử lý
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Accountability Scorecard Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-[#0F2D52]">
                    Bảng Báo cáo Trách nhiệm theo Cá nhân & Vai trò
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] font-semibold text-slate-600">
                        <th className="py-3 px-4">Cá nhân phụ trách</th>
                        <th className="py-3 px-4">Vai trò</th>
                        <th className="py-3 px-4 text-right">Tổng phụ trách</th>
                        <th className="py-3 px-4 text-right">Đã hoàn tất</th>
                        <th className="py-3 px-4 text-right">Đúng hạn SLA</th>
                        <th className="py-3 px-4 text-right">Sắp hạn</th>
                        <th className="py-3 px-4 text-right">Quá hạn</th>
                        <th className="py-3 px-4 text-right">Hài lòng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                      {scorecards.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center font-sans text-slate-500">
                            Chưa có dữ liệu phân công để tổng hợp báo cáo trách nhiệm.
                          </td>
                        </tr>
                      ) : (
                        scorecards.map((row) => (
                          <tr key={row.key} className="hover:bg-[#F8FAFC]">
                            <td className="py-3 px-4 font-sans font-semibold text-[#0F2D52]">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab('sla');
                                  setFocusMentorRequest({ name: row.personName, nonce: Date.now() });
                                }}
                                title={`Mở bảng SLA lọc theo ${row.personName}`}
                                className="inline-flex items-center gap-1.5 text-left hover:text-[#C8102E] hover:underline cursor-pointer"
                              >
                                <span>{row.personName}</span>
                                <ArrowRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
                              </button>
                            </td>
                            <td className="py-3 px-4 font-sans text-slate-600">{row.roleLabel}</td>
                            <td className="py-3 px-4 text-right">{row.assignedCount}</td>
                            <td className="py-3 px-4 text-right">{row.completedCount}</td>
                            <td className="py-3 px-4 text-right">
                              <span
                                className={`font-semibold ${
                                  row.onTimeRate >= 85
                                    ? 'text-emerald-700'
                                    : row.onTimeRate >= 65
                                      ? 'text-amber-700'
                                      : 'text-[#C8102E]'
                                }`}
                              >
                                {row.onTimeRate}%
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right text-amber-700">
                              {row.approachingCount}
                            </td>
                            <td className="py-3 px-4 text-right font-semibold text-[#C8102E]">
                              {row.overdueCount}
                            </td>
                            <td className="py-3 px-4 text-right text-[#0F2D52]">
                              {row.avgSatisfaction !== null ? `${row.avgSatisfaction}/5 ★` : '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* AI Process Improvement Synthesis Output */}
              {processInsights && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="pb-3 border-b border-slate-200">
                    <p className="font-mono text-xs text-[#C8102E] font-semibold">
                      AI PROCESS IMPROVEMENT SYNTHESIS
                    </p>
                    <h3 className="text-base font-bold text-[#0F2D52] mt-1">
                      Báo cáo Đề xuất Nâng cao Quy trình & Chất lượng Dạy học
                    </h3>
                    <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                      {processInsights.executiveSummary}
                    </p>
                  </div>

                  {processInsights.bottlenecks.length > 0 && (
                    <div className="space-y-2.5">
                      <h4 className="text-xs font-bold text-[#0F2D52]">Điểm nghẽn quy trình phát hiện</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {processInsights.bottlenecks.map((bn, i) => (
                          <div key={i} className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#0F2D52]">{bn.area}</span>
                              <span
                                className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                                  bn.severity === 'high'
                                    ? 'border-red-200 bg-red-50 text-[#C8102E]'
                                    : bn.severity === 'medium'
                                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                                      : 'border-slate-200 bg-white text-slate-600'
                                }`}
                              >
                                {bn.severity.toUpperCase()}
                              </span>
                            </div>
                            <p className="text-slate-600">{bn.evidence}</p>
                            <p className="text-[#0F2D52] font-medium">Khuyến nghị: {bn.recommendedAction}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    <div className="p-4 rounded-lg border border-slate-200 bg-[#F8FAFC] space-y-2">
                      <h4 className="text-xs font-bold text-[#0F2D52]">Ưu tiên cải tiến Webapp</h4>
                      <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                        {processInsights.webappImprovements.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-4 rounded-lg border border-slate-200 bg-[#F8FAFC] space-y-2">
                      <h4 className="text-xs font-bold text-[#0F2D52]">Ưu tiên cải tiến Dạy học & Sư phạm</h4>
                      <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                        {processInsights.teachingImprovements.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ================================================================= */}
          {/* MODULE 05: IMMUTABLE PROCESS AUDIT LOG                            */}
          {/* ================================================================= */}
          {activeTab === 'audit' && (
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#C8102E] font-semibold">05 / AUDIT LOG</p>
                  <h2 className="text-xl font-bold text-[#0F2D52]">
                    {lang === 'vi'
                      ? 'Nhật ký Kiểm tra Quy trình Bất biến'
                      : 'Immutable Process Audit Trail'}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="text"
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder="Tìm theo tên, hành động..."
                      className="h-9 pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-xs w-52"
                    />
                  </div>
                  <select
                    value={auditCollectionFilter}
                    onChange={(e) => setAuditCollectionFilter(e.target.value)}
                    className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                  >
                    <option value="all">Tất cả phân hệ</option>
                    <option value="roadmaps">Lộ trình học tập</option>
                    <option value="enrollments">Hồ sơ tuyển sinh</option>
                    <option value="knowledge_proposals">Kho đề xuất</option>
                    <option value="users">Phân quyền tài khoản</option>
                  </select>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] font-semibold text-slate-600">
                        <th className="py-3 px-4">Thời gian</th>
                        <th className="py-3 px-4">Người thực hiện</th>
                        <th className="py-3 px-4">Hành động</th>
                        <th className="py-3 px-4">Tóm tắt kiểm tra</th>
                        <th className="py-3 px-4">Chuyển đổi trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredAuditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            Chưa có bản ghi nhật ký kiểm toán nào.
                          </td>
                        </tr>
                      ) : (
                        filteredAuditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[#F8FAFC]">
                            <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                              {formatShortDateTime(log.createdAtIso)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <p className="font-semibold text-[#0F2D52]">{log.actorName}</p>
                              <p className="font-mono text-[10px] text-slate-500">
                                {roleLabelMap[log.actorRole]}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-[#0F2D52] whitespace-nowrap">
                              {log.actionType}
                            </td>
                            <td className="py-3 px-4 text-slate-700 max-w-md">{log.summary}</td>
                            <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap">
                              <span className="text-slate-400">{log.previousState || '—'}</span>
                              <span className="mx-1.5 text-slate-400">→</span>
                              <span className="font-semibold text-[#0F2D52]">{log.nextState}</span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* ================================================================= */}
          {/* MODULE 06: ADMIN 5-ROLE USER MANAGEMENT                           */}
          {/* ================================================================= */}
          {activeTab === 'users' && isRealAdmin && (
            <section className="space-y-4">
              <div>
                <p className="font-mono text-xs text-[#C8102E] font-semibold">06 / ACCESS CONTROL</p>
                <h2 className="text-xl font-bold text-[#0F2D52]">
                  Quản lý & Phân quyền 5 Vai Trò
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Chỉ Quản trị Web mới có quyền nâng cấp vai trò (Giáo viên, Học sinh, Phụ huynh, Quản trị) nhằm chống leo thang đặc quyền.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] font-semibold text-slate-600">
                        <th className="py-3 px-4">Họ tên</th>
                        <th className="py-3 px-4">Email Google</th>
                        <th className="py-3 px-4">Vai trò hiện tại</th>
                        <th className="py-3 px-4 text-right">Phân quyền lại</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {usersList.map((u) => (
                        <tr key={u.uid} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 px-4 font-semibold text-[#0F2D52]">{u.displayName}</td>
                          <td className="py-3 px-4 font-mono text-slate-600">{u.email}</td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded border border-slate-300 bg-[#F8FAFC] font-mono text-[11px]">
                              {roleLabelMap[u.role]}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <select
                              aria-label={`Đổi vai trò ${u.displayName}`}
                              value={u.role}
                              disabled={busyAction === `role-${u.uid}`}
                              onChange={(e) => handleUpdateUserRole(u, e.target.value as OpsRole)}
                              className="h-8 px-2.5 rounded border border-slate-300 bg-white text-xs font-medium"
                            >
                              {(['applicant', 'student', 'parent', 'teacher', 'admin'] as OpsRole[]).map(
                                (r) => (
                                  <option key={r} value={r}>
                                    {roleLabelMap[r]}
                                  </option>
                                )
                              )}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'zpd_mastery' && (
            <ZpdMasteryRadarPanel
              lang={lang}
              defaultStudentName={profile.displayName}
              defaultStudentId={profile.uid}
              canEditAnyStudent={isRealAdmin || effectiveRole === 'teacher'}
            />
          )}
        </main>
      </div>

      {/* REAL-TIME SLA OVERDUE / APPROACHING TOAST NOTIFICATIONS */}
      <SlaAlertToaster
        lang={lang}
        toasts={slaToasts}
        onDismiss={handleDismissSlaToast}
        onDismissAll={handleDismissAllSlaToasts}
        onInspectTicket={(code, toastId) => handleInspectTicketFromToast(code, toastId)}
      />
    </div>
  );
}
