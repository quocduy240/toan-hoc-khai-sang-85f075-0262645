import { Fragment, useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  Search,
  ArrowRight,
  ShieldAlert,
  Play,
  Check,
  Inbox,
  Database,
  Loader2,
  FileSpreadsheet,
  FileText,
  X,
  ChevronDown,
  ChevronUp,
  ListFilter,
  Plus,
  Flag,
  FileJson,
  UserCheck,
  MessageSquare,
  Send,
  Lock,
  CornerDownRight,
} from 'lucide-react';
import type { Lang } from '../types/app';
import type {
  EnrollmentRecord,
  KnowledgeProposalRecord,
  LearningRoadmapRecord,
  OpsRole,
  ProposalCategory,
  ProposalOwnerRole,
  ProposalPriority,
  ProposalStatus,
  UserProfileRecord,
} from '../types/operations';
import { evaluateSla } from '../services/operationsService';
import {
  downloadSlaReportCsv,
  downloadSlaReportJson,
  downloadSlaReportPdf,
  type SlaExportPayload,
} from '../utils/slaReportExport';
import { SlaWeeklyTrendChart } from './SlaWeeklyTrendChart';
import { SlaMentorWorkloadChart } from './SlaMentorWorkloadChart';

type SlaFilterBucket = 'all' | 'overdue' | 'approaching' | 'on_track' | 'closed';
type SlaSearchScope = 'all' | 'ticket' | 'student';
type SlaTicketStatusFilter =
  | 'all'
  | 'pending_approval'
  | 'in_progress'
  | 'completed'
  | 'overdue'
  | 'approaching';

function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export interface QuickCreateProposalInput {
  title: string;
  description: string;
  category: ProposalCategory;
  priority: ProposalPriority;
  ownerRole: ProposalOwnerRole;
  assigneeName?: string;
}

interface ProposalSlaDashboardProps {
  lang: Lang;
  proposals: KnowledgeProposalRecord[];
  enrollments: EnrollmentRecord[];
  roadmaps: LearningRoadmapRecord[];
  teachers?: UserProfileRecord[];
  currentUserUid: string;
  currentUserName: string;
  isAdmin: boolean;
  busyAction: string | null;
  missingSampleCount?: number;
  focusTicketRequest?: { code: string; nonce: number } | null;
  focusMentorRequest?: { name: string; nonce: number } | null;
  onQuickAction: (
    proposal: KnowledgeProposalRecord,
    mode: 'progress' | 'resolve',
    resolutionNote?: string
  ) => Promise<void>;
  onAddComment?: (
    proposal: KnowledgeProposalRecord,
    commentText: string
  ) => Promise<boolean | void>;
  onQuickCreateProposal?: (input: QuickCreateProposalInput) => Promise<void>;
  onSupplementSampleProposals?: () => Promise<void>;
  onOpenProposalInHub: (proposal: KnowledgeProposalRecord) => void;
  onGoCreateProposal: () => void;
  onSeedSample?: () => void;
}

const COMMENT_ROLE_LABEL: Record<OpsRole, { vi: string; en: string }> = {
  admin: { vi: 'Quản lý Vận hành', en: 'Ops Manager' },
  teacher: { vi: 'Mentor / Giáo viên', en: 'Mentor' },
  parent: { vi: 'Phụ huynh', en: 'Parent' },
  student: { vi: 'Người học', en: 'Student' },
  applicant: { vi: 'Người đăng ký', en: 'Applicant' },
};

const ROADBLOCK_QUICK_TAGS: Array<{ vi: string; en: string }> = [
  { vi: '[Vướng mắc kỹ thuật] ', en: '[Tech Blocker] ' },
  { vi: '[Chờ phản hồi phụ huynh] ', en: '[Waiting on Parent] ' },
  { vi: '[Cần hỗ trợ chuyên môn] ', en: '[Needs Mentor Sync] ' },
  { vi: '[Đề xuất điều phối SLA] ', en: '[SLA Coordination] ' },
];

const PRIORITY_SLA_HOURS: Record<ProposalPriority, number> = {
  P1: 4,
  P2: 24,
  P3: 72,
};

const PRIORITY_LABEL_TEXT: Record<
  ProposalPriority,
  { vi: string; en: string; descVi: string; descEn: string }
> = {
  P1: { vi: 'Cao', en: 'High', descVi: 'Khẩn cấp', descEn: 'Critical' },
  P2: { vi: 'Trung bình', en: 'Medium', descVi: 'Quan trọng', descEn: 'Standard' },
  P3: { vi: 'Thấp', en: 'Low', descVi: 'Cải tiến', descEn: 'Improvement' },
};

const CATEGORY_TEXT: Record<ProposalCategory, { vi: string; en: string }> = {
  webapp: { vi: 'Cải tiến Webapp', en: 'Webapp' },
  pedagogy: { vi: 'Phương pháp & Bài giảng', en: 'Pedagogy' },
  schedule_tuition: { vi: 'Lịch học & Học phí', en: 'Schedule & Tuition' },
  care_ops: { vi: 'Vận hành & Chăm sóc', en: 'Care Ops' },
};

const OWNER_ROLE_TEXT: Record<ProposalOwnerRole, { vi: string; en: string }> = {
  admin: { vi: 'Quản trị Web', en: 'Web Admin' },
  teacher: { vi: 'Giáo viên', en: 'Teacher' },
  coordinator: { vi: 'Giáo vụ', en: 'Coordinator' },
};

const STAGE_INDEX: Record<ProposalStatus, number> = {
  new: 0,
  triaged: 1,
  in_progress: 2,
  resolved: 3,
  verified: 4,
};

function formatDeadlineShort(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDurationCompact(hoursAbs: number, lang: Lang): string {
  if (hoursAbs < 1) {
    const mins = Math.max(1, Math.round(hoursAbs * 60));
    return lang === 'vi' ? `${mins} phút` : `${mins}m`;
  }
  if (hoursAbs < 24) {
    return `${hoursAbs.toFixed(1)}h`;
  }
  const days = Math.floor(hoursAbs / 24);
  const remHours = Math.round(hoursAbs % 24);
  if (lang === 'vi') {
    return remHours > 0 ? `${days} ngày ${remHours}h` : `${days} ngày`;
  }
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

function formatWindowHours(hours: number, lang: Lang): string {
  if (hours < 1) {
    const mins = Math.max(1, Math.round(hours * 60));
    return lang === 'vi' ? `${mins}p` : `${mins}m`;
  }
  if (Math.abs(hours - Math.round(hours)) < 0.05) {
    return `${Math.round(hours)}h`;
  }
  return `${hours.toFixed(1)}h`;
}

interface EnrichedProposalSla {
  proposal: KnowledgeProposalRecord;
  bucket: 'overdue' | 'approaching' | 'on_track' | 'closed';
  hoursDelta: number;
  elapsedPercent: number;
  barFillPercent: number;
  elapsedHours: number;
  totalWindowHours: number;
  slaTargetHours: number;
  isClosed: boolean;
  closedOnTime: boolean;
  turnaroundPercent: number | null;
}

export function ProposalSlaDashboard({
  lang,
  proposals,
  enrollments,
  roadmaps,
  teachers = [],
  currentUserUid,
  currentUserName,
  isAdmin,
  busyAction,
  missingSampleCount = 0,
  focusTicketRequest,
  focusMentorRequest,
  onQuickAction,
  onAddComment,
  onQuickCreateProposal,
  onSupplementSampleProposals,
  onOpenProposalInHub,
  onGoCreateProposal,
  onSeedSample,
}: ProposalSlaDashboardProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [bucketFilter, setBucketFilter] = useState<SlaFilterBucket>('all');
  const [statusFilter, setStatusFilter] = useState<SlaTicketStatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | ProposalPriority>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SlaSearchScope>('all');
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveNote, setResolveNote] = useState('');
  const [expandedCommentIds, setExpandedCommentIds] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentErrors, setCommentErrors] = useState<Record<string, string | null>>({});
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDesc, setQuickDesc] = useState('');
  const [quickCategory, setQuickCategory] = useState<ProposalCategory>('webapp');
  const [quickPriority, setQuickPriority] = useState<ProposalPriority>('P2');
  const [quickOwnerRole, setQuickOwnerRole] = useState<ProposalOwnerRole>('admin');
  const [quickMentorName, setQuickMentorName] = useState<string>('ThS. Trần Minh Khôi');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<
    'idle' | 'csv' | 'pdf' | 'json' | 'done-csv' | 'done-pdf' | 'done-json' | 'error'
  >('idle');

  // Refresh live SLA countdown every 30 seconds
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Deep-link focus when clicking an SLA toast notification
  useEffect(() => {
    if (!focusTicketRequest?.code) return;
    setBucketFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setAssigneeFilter('all');
    setSearchScope('ticket');
    setSearchQuery(focusTicketRequest.code);
  }, [focusTicketRequest]);

  // Deep-link focus when jumping from Accountability Scorecard for a specific mentor
  useEffect(() => {
    if (!focusMentorRequest?.name) return;
    const key = normalizeSearchText(focusMentorRequest.name);
    if (!key) return;
    setBucketFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setSearchScope('all');
    setSearchQuery('');
    setAssigneeFilter(key);
  }, [focusMentorRequest]);

  const enriched = useMemo<EnrichedProposalSla[]>(() => {
    return proposals
      .map((proposal) => {
        const isClosed = proposal.status === 'resolved' || proposal.status === 'verified';
        const targetHours = PRIORITY_SLA_HOURS[proposal.priority] || 24;
        const dueMs = Date.parse(proposal.slaDueAtIso);
        const createdMs = Date.parse(proposal.createdAtIso);
        const updatedMs = Date.parse(proposal.updatedAtIso);

        const baseEval = evaluateSla(proposal.slaDueAtIso, isClosed);
        const hoursDelta = Number.isNaN(dueMs)
          ? baseEval.hoursDelta
          : (dueMs - nowMs) / 3600000;

        const hasValidWindow =
          !Number.isNaN(dueMs) && !Number.isNaN(createdMs) && dueMs > createdMs;
        const totalWindowMs = hasValidWindow ? dueMs - createdMs : targetHours * 3600000;
        const totalWindowHours = Math.max(0.1, totalWindowMs / 3600000);

        let bucket: EnrichedProposalSla['bucket'];
        if (isClosed) {
          bucket = 'closed';
        } else if (hoursDelta < 0) {
          bucket = 'overdue';
        } else if (hoursDelta <= 6 || hoursDelta / totalWindowHours <= 0.25) {
          bucket = 'approaching';
        } else {
          bucket = 'on_track';
        }

        let elapsedHours = 0;
        let elapsedPercent = 100;
        let barFillPercent = 100;
        let closedOnTime = true;
        let turnaroundPercent: number | null = null;

        if (!isClosed) {
          elapsedHours = Math.max(0, totalWindowHours - hoursDelta);
          elapsedPercent = Math.max(0, Math.round((elapsedHours / totalWindowHours) * 100));
          barFillPercent = Math.min(100, elapsedPercent);
        } else {
          closedOnTime =
            Number.isNaN(dueMs) || Number.isNaN(updatedMs) ? true : updatedMs <= dueMs;
          if (!Number.isNaN(updatedMs) && !Number.isNaN(createdMs) && updatedMs > createdMs) {
            const actualHours = (updatedMs - createdMs) / 3600000;
            elapsedHours = actualHours;
            if (actualHours >= 0.02) {
              turnaroundPercent = Math.max(1, Math.round((actualHours / totalWindowHours) * 100));
            }
          }
          elapsedPercent = 100;
          barFillPercent = 100;
        }

        return {
          proposal,
          bucket,
          hoursDelta,
          elapsedPercent,
          barFillPercent,
          elapsedHours,
          totalWindowHours,
          slaTargetHours: targetHours,
          isClosed,
          closedOnTime,
          turnaroundPercent,
        };
      })
      .sort((a, b) => {
        const rank: Record<EnrichedProposalSla['bucket'], number> = {
          overdue: 0,
          approaching: 1,
          on_track: 2,
          closed: 3,
        };
        if (rank[a.bucket] !== rank[b.bucket]) return rank[a.bucket] - rank[b.bucket];
        return a.hoursDelta - b.hoursDelta;
      });
  }, [proposals, nowMs]);

  // Build Mentor / Assignee directory across ALL proposals so dropdown stays complete when switching mentors
  const mentorDirectory = useMemo(() => {
    interface MentorEntry {
      key: string;
      name: string;
      ownerRole: ProposalOwnerRole;
      isTeacher: boolean;
      total: number;
      overdue: number;
      approaching: number;
      active: number;
      closed: number;
      closedOnTime: number;
      complianceRate: number;
      avgTurnaroundHours: number | null;
      _turnaroundSum: number;
      _turnaroundCount: number;
    }

    const map = new Map<string, MentorEntry>();
    const ensure = (nameRaw: string, ownerRole: ProposalOwnerRole, forceTeacher = false) => {
      const name = nameRaw.trim();
      if (!name) return null;
      const key = normalizeSearchText(name);
      if (!key) return null;
      const existing = map.get(key);
      if (existing) {
        if (forceTeacher || ownerRole === 'teacher') {
          existing.isTeacher = true;
          existing.ownerRole = 'teacher';
        }
        return existing;
      }
      const created: MentorEntry = {
        key,
        name,
        ownerRole,
        isTeacher: forceTeacher || ownerRole === 'teacher',
        total: 0,
        overdue: 0,
        approaching: 0,
        active: 0,
        closed: 0,
        closedOnTime: 0,
        complianceRate: 100,
        avgTurnaroundHours: null,
        _turnaroundSum: 0,
        _turnaroundCount: 0,
      };
      map.set(key, created);
      return created;
    };

    for (const rm of roadmaps) {
      if (rm.teacherName) ensure(rm.teacherName, 'teacher', true);
    }
    for (const u of teachers) {
      if (u.displayName) ensure(u.displayName, 'teacher', true);
    }

    for (const item of enriched) {
      const p = item.proposal;
      const entry = ensure(p.assigneeName || OWNER_ROLE_TEXT[p.ownerRole].vi, p.ownerRole);
      if (!entry) continue;
      entry.total += 1;
      if (item.bucket === 'overdue') {
        entry.overdue += 1;
        entry.active += 1;
      } else if (item.bucket === 'approaching') {
        entry.approaching += 1;
        entry.active += 1;
      } else if (item.bucket === 'on_track') {
        entry.active += 1;
      } else {
        entry.closed += 1;
        if (item.closedOnTime) entry.closedOnTime += 1;
        if (item.elapsedHours >= 0.02) {
          entry._turnaroundSum += item.elapsedHours;
          entry._turnaroundCount += 1;
        }
      }
    }

    const allEntries = Array.from(map.values()).map((entry) => ({
      ...entry,
      complianceRate:
        entry.total > 0 ? Math.round(((entry.total - entry.overdue) / entry.total) * 100) : 100,
      avgTurnaroundHours:
        entry._turnaroundCount > 0 ? entry._turnaroundSum / entry._turnaroundCount : null,
    }));

    const sortFn = (a: (typeof allEntries)[number], b: (typeof allEntries)[number]) => {
      if (b.total !== a.total) return b.total - a.total;
      return a.name.localeCompare(b.name, 'vi');
    };

    const teacherEntries = allEntries.filter((e) => e.isTeacher).sort(sortFn);
    const otherEntries = allEntries.filter((e) => !e.isTeacher).sort(sortFn);
    const teacherKeys = new Set(teacherEntries.map((e) => e.key));
    const teacherTicketTotal = enriched.filter(
      (item) =>
        item.proposal.ownerRole === 'teacher' ||
        teacherKeys.has(normalizeSearchText(item.proposal.assigneeName))
    ).length;

    return {
      all: allEntries,
      teachers: teacherEntries,
      others: otherEntries,
      teacherKeys,
      teacherTicketTotal,
      byKey: new Map(allEntries.map((e) => [e.key, e])),
    };
  }, [enriched, roadmaps, teachers]);

  // Scope entire dashboard metrics (KPIs, Tier Breakdown, 7-Day Chart, and Table) to the selected mentor
  const mentorScopedEnriched = useMemo(() => {
    if (assigneeFilter === 'all') return enriched;
    return enriched.filter((item) => {
      const assigneeKey = normalizeSearchText(item.proposal.assigneeName);
      if (assigneeFilter === '__teachers_only__') {
        return (
          item.proposal.ownerRole === 'teacher' || mentorDirectory.teacherKeys.has(assigneeKey)
        );
      }
      return assigneeKey === assigneeFilter;
    });
  }, [enriched, assigneeFilter, mentorDirectory.teacherKeys]);

  const counts = useMemo(() => {
    let overdue = 0;
    let approaching = 0;
    let onTrack = 0;
    let closed = 0;
    for (const item of mentorScopedEnriched) {
      if (item.bucket === 'overdue') overdue += 1;
      else if (item.bucket === 'approaching') approaching += 1;
      else if (item.bucket === 'on_track') onTrack += 1;
      else closed += 1;
    }
    const total = mentorScopedEnriched.length;
    const complianceRate = total > 0 ? Math.round(((total - overdue) / total) * 100) : 100;
    return { total, overdue, approaching, onTrack, closed, complianceRate };
  }, [mentorScopedEnriched]);

  const statusCounts = useMemo(() => {
    let pendingApproval = 0;
    let inProgress = 0;
    let completed = 0;
    for (const item of mentorScopedEnriched) {
      const s = item.proposal.status;
      if (s === 'new' || s === 'triaged') pendingApproval += 1;
      else if (s === 'in_progress') inProgress += 1;
      else if (s === 'resolved' || s === 'verified') completed += 1;
    }
    return { pendingApproval, inProgress, completed };
  }, [mentorScopedEnriched]);

  function handleStatusDropdownChange(next: SlaTicketStatusFilter) {
    setStatusFilter(next);
    if (next === 'overdue' && bucketFilter !== 'all' && bucketFilter !== 'overdue') {
      setBucketFilter('all');
    } else if (next === 'approaching' && bucketFilter !== 'all' && bucketFilter !== 'approaching') {
      setBucketFilter('all');
    } else if (next === 'completed' && bucketFilter !== 'all' && bucketFilter !== 'closed') {
      setBucketFilter('all');
    } else if (
      (next === 'in_progress' || next === 'pending_approval') &&
      bucketFilter === 'closed'
    ) {
      setBucketFilter('all');
    }
  }

  function handleBucketChange(next: SlaFilterBucket) {
    setBucketFilter(next);
    if (next === 'closed' && statusFilter !== 'all' && statusFilter !== 'completed') {
      setStatusFilter('all');
    } else if (
      next === 'overdue' &&
      (statusFilter === 'completed' || statusFilter === 'approaching')
    ) {
      setStatusFilter('all');
    } else if (
      next === 'approaching' &&
      (statusFilter === 'completed' || statusFilter === 'overdue')
    ) {
      setStatusFilter('all');
    } else if (
      next === 'on_track' &&
      (statusFilter === 'completed' || statusFilter === 'overdue' || statusFilter === 'approaching')
    ) {
      setStatusFilter('all');
    }
  }

  const tierStats = useMemo(() => {
    const tiers: ProposalPriority[] = ['P1', 'P2', 'P3'];
    return tiers.map((tier) => {
      const items = mentorScopedEnriched.filter((e) => e.proposal.priority === tier);
      const overdue = items.filter((e) => e.bucket === 'overdue').length;
      const approaching = items.filter((e) => e.bucket === 'approaching').length;
      const closed = items.filter((e) => e.bucket === 'closed').length;
      const compliance =
        items.length > 0 ? Math.round(((items.length - overdue) / items.length) * 100) : 100;
      return {
        tier,
        slaHours: PRIORITY_SLA_HOURS[tier],
        total: items.length,
        overdue,
        approaching,
        closed,
        compliance,
      };
    });
  }, [mentorScopedEnriched]);

  const urgentSpotlight = useMemo(
    () =>
      mentorScopedEnriched.find((e) => e.bucket === 'overdue' || e.bucket === 'approaching') ??
      null,
    [mentorScopedEnriched]
  );

  // Cross-index student names & enrollment ticket codes by submitter UID / parent name for richer SLA lookup
  const linkedIdentityIndex = useMemo(() => {
    const map = new Map<string, { studentNames: string[]; ticketCodes: string[] }>();
    const addEntry = (key: string, studentName?: string, ticketCode?: string) => {
      if (!key) return;
      const existing = map.get(key) ?? { studentNames: [], ticketCodes: [] };
      if (studentName && !existing.studentNames.includes(studentName)) {
        existing.studentNames.push(studentName);
      }
      if (ticketCode && !existing.ticketCodes.includes(ticketCode)) {
        existing.ticketCodes.push(ticketCode);
      }
      map.set(key, existing);
    };

    for (const enr of enrollments) {
      addEntry(enr.applicantUid, enr.studentName, enr.ticketCode);
      addEntry(normalizeSearchText(enr.studentName), enr.studentName, enr.ticketCode);
    }
    for (const rm of roadmaps) {
      const parentPrefix = normalizeSearchText(rm.parentName.split('(')[0] || rm.parentName);
      addEntry(rm.studentUid, rm.studentName);
      addEntry(rm.parentUid, rm.studentName);
      addEntry(parentPrefix, rm.studentName);
      addEntry(normalizeSearchText(rm.studentName), rm.studentName);
    }
    return map;
  }, [enrollments, roadmaps]);

  const selectedMentorSummary = useMemo(() => {
    if (assigneeFilter === 'all') return null;
    if (assigneeFilter === '__teachers_only__') {
      const items = mentorScopedEnriched;
      const total = items.length;
      const overdue = items.filter((i) => i.bucket === 'overdue').length;
      const approaching = items.filter((i) => i.bucket === 'approaching').length;
      const closedItems = items.filter((i) => i.bucket === 'closed');
      const active = total - closedItems.length;
      const validTurnarounds = closedItems.map((i) => i.elapsedHours).filter((h) => h >= 0.02);
      const avgTurnaroundHours =
        validTurnarounds.length > 0
          ? validTurnarounds.reduce((a, b) => a + b, 0) / validTurnarounds.length
          : null;
      return {
        name: lang === 'vi' ? 'Tất cả Giáo viên / Mentor' : 'All Teachers / Mentors',
        roleLabel:
          lang === 'vi'
            ? `${mentorDirectory.teachers.length} mentor chuyên môn`
            : `${mentorDirectory.teachers.length} subject mentors`,
        total,
        overdue,
        approaching,
        active,
        closed: closedItems.length,
        complianceRate: total > 0 ? Math.round(((total - overdue) / total) * 100) : 100,
        avgTurnaroundHours,
      };
    }

    const entry = mentorDirectory.byKey.get(assigneeFilter);
    if (!entry) return null;
    return {
      name: entry.name,
      roleLabel: entry.isTeacher
        ? lang === 'vi'
          ? 'Giáo viên / Mentor phụ trách'
          : 'Assigned Teacher / Mentor'
        : OWNER_ROLE_TEXT[entry.ownerRole][lang],
      total: entry.total,
      overdue: entry.overdue,
      approaching: entry.approaching,
      active: entry.active,
      closed: entry.closed,
      complianceRate: entry.complianceRate,
      avgTurnaroundHours: entry.avgTurnaroundHours,
    };
  }, [assigneeFilter, mentorScopedEnriched, mentorDirectory, lang]);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return mentorScopedEnriched.filter((item) => {
      if (bucketFilter !== 'all' && item.bucket !== bucketFilter) return false;
      if (priorityFilter !== 'all' && item.proposal.priority !== priorityFilter) return false;
      if (statusFilter !== 'all') {
        const s = item.proposal.status;
        if (statusFilter === 'pending_approval' && s !== 'new' && s !== 'triaged') return false;
        if (statusFilter === 'in_progress' && s !== 'in_progress') return false;
        if (statusFilter === 'completed' && s !== 'resolved' && s !== 'verified') return false;
        if (statusFilter === 'overdue' && item.bucket !== 'overdue') return false;
        if (statusFilter === 'approaching' && item.bucket !== 'approaching') return false;
      }
      if (!q) return true;

      const p = item.proposal;
      const submitterBase = normalizeSearchText(p.submitterName.split('(')[0] || p.submitterName);
      const linkedByName = linkedIdentityIndex.get(submitterBase);
      const linkedByUid =
        p.submitterRole === 'student' || p.submitterRole === 'parent' || p.submitterRole === 'applicant'
          ? linkedIdentityIndex.get(p.submitterUid)
          : undefined;

      const ticketHaystack = normalizeSearchText(
        [
          p.proposalCode,
          ...(linkedByName?.ticketCodes ?? []),
          ...(linkedByUid?.ticketCodes ?? []),
        ].join(' ')
      );

      const studentHaystack = normalizeSearchText(
        [
          p.submitterName,
          ...(linkedByName?.studentNames ?? []),
          ...(linkedByUid?.studentNames ?? []),
          p.title,
          p.description,
        ].join(' ')
      );

      if (searchScope === 'ticket') {
        return ticketHaystack.includes(q);
      }
      if (searchScope === 'student') {
        return studentHaystack.includes(q);
      }

      const fullHaystack = normalizeSearchText(
        `${ticketHaystack} ${studentHaystack} ${p.assigneeName} ${p.category}`
      );
      return fullHaystack.includes(q);
    });
  }, [
    mentorScopedEnriched,
    bucketFilter,
    statusFilter,
    priorityFilter,
    searchQuery,
    searchScope,
    linkedIdentityIndex,
  ]);

  async function handleConfirmResolve(prop: KnowledgeProposalRecord) {
    await onQuickAction(
      prop,
      'resolve',
      resolveNote.trim() ||
        (lang === 'vi'
          ? 'Đã hoàn tất xử lý đề xuất theo định mức SLA.'
          : 'Resolved proposal within SLA workflow.')
    );
    setResolvingId(null);
    setResolveNote('');
  }

  function toggleCommentThread(proposalId: string) {
    setExpandedCommentIds((prev) => ({
      ...prev,
      [proposalId]: !prev[proposalId],
    }));
    setCommentErrors((prev) => ({ ...prev, [proposalId]: null }));
  }

  function insertRoadblockTag(proposalId: string, tag: string) {
    setCommentDrafts((prev) => {
      const current = prev[proposalId] || '';
      if (current.startsWith(tag)) return prev;
      const next = `${tag}${current}`.slice(0, 400);
      return { ...prev, [proposalId]: next };
    });
    setCommentErrors((prev) => ({ ...prev, [proposalId]: null }));
  }

  async function handleSubmitTicketComment(
    prop: KnowledgeProposalRecord,
    e?: React.FormEvent
  ) {
    if (e) e.preventDefault();
    if (!onAddComment) return;
    const trimmed = (commentDrafts[prop.id] || '').trim();
    if (!trimmed) {
      setCommentErrors((prev) => ({
        ...prev,
        [prop.id]:
          lang === 'vi'
            ? 'Vui lòng nhập nội dung trao đổi trước khi gửi.'
            : 'Please enter a comment before posting.',
      }));
      return;
    }
    if (trimmed.length > 400) {
      setCommentErrors((prev) => ({
        ...prev,
        [prop.id]:
          lang === 'vi'
            ? 'Nội dung trao đổi tối đa 400 ký tự.'
            : 'Comments must be 400 characters or fewer.',
      }));
      return;
    }
    setCommentErrors((prev) => ({ ...prev, [prop.id]: null }));
    const ok = await onAddComment(prop, trimmed);
    if (ok !== false) {
      setCommentDrafts((prev) => ({ ...prev, [prop.id]: '' }));
    }
  }

  async function handleQuickCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onQuickCreateProposal) {
      onGoCreateProposal();
      return;
    }
    if (quickTitle.trim().length < 4 || quickDesc.trim().length < 6) {
      setQuickError(
        lang === 'vi'
          ? 'Vui lòng nhập tiêu đề (≥ 4 ký tự) và mô tả đề xuất (≥ 6 ký tự).'
          : 'Please enter a title (≥ 4 chars) and description (≥ 6 chars).'
      );
      return;
    }
    setQuickError(null);
    try {
      await onQuickCreateProposal({
        title: quickTitle.trim(),
        description: quickDesc.trim(),
        category: quickCategory,
        priority: quickPriority,
        ownerRole: quickOwnerRole,
        assigneeName: quickOwnerRole === 'teacher' ? quickMentorName : undefined,
      });
      setQuickTitle('');
      setQuickDesc('');
      setShowQuickCreate(false);
    } catch (err) {
      setQuickError(
        err instanceof Error
          ? err.message
          : lang === 'vi'
            ? 'Không thể tạo đề xuất lúc này.'
            : 'Unable to create proposal.'
      );
    }
  }

  function buildExportPayload(): SlaExportPayload {
    const bucketNames: Record<SlaFilterBucket, { vi: string; en: string }> = {
      all: { vi: 'Tất cả trạng thái', en: 'All Statuses' },
      overdue: { vi: 'Chỉ đề xuất quá hạn', en: 'Overdue Only' },
      approaching: { vi: 'Sắp đến hạn (<=6h)', en: 'Approaching (<=6h)' },
      on_track: { vi: 'Đang xử lý trong hạn', en: 'On Track' },
      closed: { vi: 'Đã hoàn tất', en: 'Closed' },
    };
    const statusNames: Record<SlaTicketStatusFilter, { vi: string; en: string }> = {
      all: { vi: 'Tất cả trạng thái', en: 'All Statuses' },
      pending_approval: { vi: 'Chờ duyệt', en: 'Pending Review' },
      in_progress: { vi: 'Đang xử lý', en: 'In Progress' },
      completed: { vi: 'Hoàn thành', en: 'Completed' },
      overdue: { vi: 'Quá hạn SLA', en: 'Overdue SLA' },
      approaching: { vi: 'Sắp đến hạn', en: 'Approaching Deadline' },
    };
    const parts = [bucketNames[bucketFilter][lang]];
    if (statusFilter !== 'all') {
      parts.push(statusNames[statusFilter][lang]);
    }
    if (priorityFilter !== 'all') {
      parts.push(
        lang === 'vi'
          ? `Ưu tiên ${PRIORITY_LABEL_TEXT[priorityFilter].vi} (${priorityFilter})`
          : `${PRIORITY_LABEL_TEXT[priorityFilter].en} Priority (${priorityFilter})`
      );
    }
    if (selectedMentorSummary) {
      parts.push(
        lang === 'vi'
          ? `Phụ trách: ${selectedMentorSummary.name}`
          : `Assignee: ${selectedMentorSummary.name}`
      );
    }
    if (searchQuery.trim()) {
      parts.push(`"${searchQuery.trim()}"`);
    }
    return {
      lang,
      exportedBy: currentUserName || (lang === 'vi' ? 'Quản lý vận hành' : 'Operations Manager'),
      filterSummary: parts.join(' · '),
      summary: counts,
      tierStats,
      rows: filtered.map((item) => ({
        proposal: item.proposal,
        bucket: item.bucket,
        hoursDelta: item.hoursDelta,
        elapsedPercent: item.elapsedPercent,
        slaTargetHours: item.slaTargetHours,
      })),
    };
  }

  function handleExportCsv() {
    if (filtered.length === 0) return;
    setExportStatus('csv');
    try {
      downloadSlaReportCsv(buildExportPayload());
      setExportStatus('done-csv');
      window.setTimeout(() => setExportStatus('idle'), 3500);
    } catch {
      setExportStatus('error');
      window.setTimeout(() => setExportStatus('idle'), 4000);
    }
  }

  async function handleExportPdf() {
    if (filtered.length === 0 || exportStatus === 'pdf') return;
    setExportStatus('pdf');
    try {
      await downloadSlaReportPdf(buildExportPayload());
      setExportStatus('done-pdf');
      window.setTimeout(() => setExportStatus('idle'), 3500);
    } catch {
      setExportStatus('error');
      window.setTimeout(() => setExportStatus('idle'), 4000);
    }
  }

  function handleExportJson() {
    if (enriched.length === 0) return;
    setExportStatus('json');
    try {
      const payload = buildExportPayload();
      downloadSlaReportJson({
        lang,
        exportedBy: payload.exportedBy,
        activeFilterSummary: payload.filterSummary,
        matchedProposalCodes: filtered.map((item) => item.proposal.proposalCode),
        summary: counts,
        tierStats,
        allRows: enriched.map((item) => ({
          proposal: item.proposal,
          bucket: item.bucket,
          hoursDelta: item.hoursDelta,
          elapsedPercent: item.elapsedPercent,
          slaTargetHours: item.slaTargetHours,
          elapsedHours: item.elapsedHours,
          totalWindowHours: item.totalWindowHours,
          isClosed: item.isClosed,
          closedOnTime: item.closedOnTime,
          turnaroundPercent: item.turnaroundPercent,
        })),
      });
      setExportStatus('done-json');
      window.setTimeout(() => setExportStatus('idle'), 3500);
    } catch {
      setExportStatus('error');
      window.setTimeout(() => setExportStatus('idle'), 4000);
    }
  }

  return (
    <section className="space-y-6" aria-labelledby="sla-dashboard-heading">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {lang === 'vi'
              ? 'Giám sát tiến độ xử lý & Cảnh báo trễ hạn thời gian thực'
              : 'Real-Time Proposal SLA Progress & Escalation Monitor'}
          </p>
          <h2 id="sla-dashboard-heading" className="text-xl font-bold text-[#0B192C] mt-0.5">
            {lang === 'vi'
              ? '04. Bảng điều khiển SLA xử lý đề xuất'
              : '04. Proposal SLA Control Dashboard'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin && missingSampleCount > 0 && onSupplementSampleProposals && (
            <button
              type="button"
              disabled={busyAction === 'supplement-sla'}
              onClick={() => void onSupplementSampleProposals()}
              className="min-h-[40px] px-3.5 rounded-lg border border-slate-300 bg-white hover:border-[#0B192C] disabled:opacity-50 text-[#0B192C] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {busyAction === 'supplement-sla' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C8102E]" aria-hidden="true" />
              ) : (
                <Database className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
              )}
              <span>
                {lang === 'vi'
                  ? `Bổ sung đề xuất mẫu (+${missingSampleCount})`
                  : `Add Sample Tickets (+${missingSampleCount})`}
              </span>
            </button>
          )}

          {proposals.length > 0 && (
            <>
              <button
                type="button"
                disabled={filtered.length === 0 || exportStatus === 'csv'}
                onClick={handleExportCsv}
                className="min-h-[40px] px-3.5 rounded-lg border border-slate-300 bg-white hover:border-[#0B192C] disabled:opacity-50 text-[#0B192C] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>
                  {exportStatus === 'done-csv'
                    ? lang === 'vi'
                      ? 'Đã tải CSV'
                      : 'CSV Downloaded'
                    : lang === 'vi'
                      ? 'Xuất CSV'
                      : 'Export CSV'}
                </span>
              </button>

              <button
                type="button"
                disabled={filtered.length === 0 || exportStatus === 'pdf'}
                onClick={() => void handleExportPdf()}
                className="min-h-[40px] px-3.5 rounded-lg border border-slate-300 bg-white hover:border-[#0B192C] disabled:opacity-50 text-[#0B192C] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {exportStatus === 'pdf' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C8102E]" aria-hidden="true" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                )}
                <span>
                  {exportStatus === 'pdf'
                    ? lang === 'vi'
                      ? 'Đang tạo PDF...'
                      : 'Generating PDF...'
                    : exportStatus === 'done-pdf'
                      ? lang === 'vi'
                        ? 'Đã tải PDF'
                        : 'PDF Downloaded'
                      : lang === 'vi'
                        ? 'Xuất PDF'
                        : 'Export PDF'}
                </span>
              </button>

              <button
                type="button"
                disabled={enriched.length === 0 || exportStatus === 'json'}
                onClick={handleExportJson}
                title={
                  lang === 'vi'
                    ? `Xuất toàn bộ ${enriched.length} ticket SLA sang tệp JSON lưu trữ & phân tích`
                    : `Export all ${enriched.length} SLA tickets as structured JSON archive`
                }
                className="min-h-[40px] px-3.5 rounded-lg border border-slate-300 bg-white hover:border-[#0B192C] disabled:opacity-50 text-[#0B192C] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-[#0B192C]" aria-hidden="true" />
                <span>
                  {exportStatus === 'done-json'
                    ? lang === 'vi'
                      ? 'Đã tải JSON'
                      : 'JSON Downloaded'
                    : lang === 'vi'
                      ? 'Xuất JSON'
                      : 'Export JSON'}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() =>
              onQuickCreateProposal ? setShowQuickCreate((prev) => !prev) : onGoCreateProposal()
            }
            className="min-h-[40px] px-4 rounded-lg bg-[#0B192C] hover:bg-[#132844] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showQuickCreate ? (
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {showQuickCreate
                ? lang === 'vi'
                  ? 'Đóng biểu mẫu'
                  : 'Close Form'
                : lang === 'vi'
                  ? 'Thêm đề xuất SLA'
                  : 'Add SLA Ticket'}
            </span>
          </button>
        </div>
      </div>

      {/* INLINE QUICK-ADD SLA PROPOSAL FORM */}
      {showQuickCreate && onQuickCreateProposal && (
        <form
          onSubmit={(e) => void handleQuickCreateSubmit(e)}
          className="bg-white border border-slate-300 rounded-xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0B192C]">
                {lang === 'vi'
                  ? 'Tạo nhanh đề xuất mới gắn định mức SLA'
                  : 'Quick-Create SLA-Tracked Proposal'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'vi'
                  ? 'Tự động lưu vào Cloud Firestore, gán mốc hạn SLA theo mức ưu tiên và ghi nhật ký kiểm toán.'
                  : 'Saves directly to Cloud Firestore with automatic SLA deadline and audit log entry.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onGoCreateProposal}
              className="text-xs font-semibold text-[#C8102E] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
            >
              {lang === 'vi' ? 'Mở Kho đề xuất (có AI phân loại) →' : 'Open Full AI Triage Hub →'}
            </button>
          </div>

          {quickError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#991B1B]">
              {quickError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-3 space-y-1">
              <label
                htmlFor="sla-quick-title"
                className="block text-xs font-semibold text-[#0B192C]"
              >
                {lang === 'vi' ? 'Tiêu đề đề xuất' : 'Proposal Title'}
              </label>
              <input
                id="sla-quick-title"
                type="text"
                required
                minLength={4}
                maxLength={140}
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder={
                  lang === 'vi'
                    ? 'VD: Bổ sung nhắc lịch buổi học bù qua Zalo trước 2 giờ...'
                    : 'e.g., Add automated 2-hour reminder before makeup classes...'
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="sla-quick-category"
                className="block text-xs font-semibold text-[#0B192C]"
              >
                {lang === 'vi' ? 'Nhóm chủ đề' : 'Category'}
              </label>
              <select
                id="sla-quick-category"
                value={quickCategory}
                onChange={(e) => {
                  const nextCat = e.target.value as ProposalCategory;
                  setQuickCategory(nextCat);
                  if (nextCat === 'webapp') setQuickOwnerRole('admin');
                  else if (nextCat === 'pedagogy') setQuickOwnerRole('teacher');
                  else setQuickOwnerRole('coordinator');
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              >
                <option value="webapp">{CATEGORY_TEXT.webapp[lang]}</option>
                <option value="pedagogy">{CATEGORY_TEXT.pedagogy[lang]}</option>
                <option value="schedule_tuition">{CATEGORY_TEXT.schedule_tuition[lang]}</option>
                <option value="care_ops">{CATEGORY_TEXT.care_ops[lang]}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="sla-quick-priority"
                className="block text-xs font-semibold text-[#0B192C]"
              >
                {lang === 'vi' ? 'Mức ưu tiên & Hạn SLA' : 'Priority & SLA Target'}
              </label>
              <select
                id="sla-quick-priority"
                value={quickPriority}
                onChange={(e) => setQuickPriority(e.target.value as ProposalPriority)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              >
                <option value="P1">
                  {lang === 'vi'
                    ? 'Cao · P1 — Khẩn cấp (SLA 4 giờ)'
                    : 'High · P1 — Critical (4h SLA)'}
                </option>
                <option value="P2">
                  {lang === 'vi'
                    ? 'Trung bình · P2 — Quan trọng (SLA 24 giờ)'
                    : 'Medium · P2 — Standard (24h SLA)'}
                </option>
                <option value="P3">
                  {lang === 'vi'
                    ? 'Thấp · P3 — Cải tiến (SLA 72 giờ)'
                    : 'Low · P3 — Improvement (72h SLA)'}
                </option>
              </select>
              {quickPriority === 'P1' && (
                <p className="text-[11px] text-[#C8102E] font-medium flex items-center gap-1 pt-0.5">
                  <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'vi'
                      ? 'Sẽ tự động gửi Email & Push khẩn tới Quản lý Vận hành ngay khi tạo.'
                      : 'Automatically dispatches urgent Email & Push to the Operations Manager on submit.'}
                  </span>
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label
                htmlFor="sla-quick-owner"
                className="block text-xs font-semibold text-[#0B192C]"
              >
                {lang === 'vi' ? 'Bộ phận phụ trách' : 'Assigned Team'}
              </label>
              <select
                id="sla-quick-owner"
                value={quickOwnerRole}
                onChange={(e) => setQuickOwnerRole(e.target.value as ProposalOwnerRole)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              >
                <option value="admin">{OWNER_ROLE_TEXT.admin[lang]}</option>
                <option value="teacher">{OWNER_ROLE_TEXT.teacher[lang]}</option>
                <option value="coordinator">{OWNER_ROLE_TEXT.coordinator[lang]}</option>
              </select>
            </div>

            {quickOwnerRole === 'teacher' && (
              <div className="md:col-span-3 space-y-1">
                <label
                  htmlFor="sla-quick-mentor"
                  className="block text-xs font-semibold text-[#0B192C]"
                >
                  {lang === 'vi' ? 'Chọn Giáo viên / Mentor phụ trách' : 'Assign Specific Teacher / Mentor'}
                </label>
                <select
                  id="sla-quick-mentor"
                  value={quickMentorName}
                  onChange={(e) => setQuickMentorName(e.target.value)}
                  className="w-full sm:w-80 h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
                >
                  {(mentorDirectory.teachers.length > 0
                    ? mentorDirectory.teachers.map((m) => m.name)
                    : ['ThS. Trần Minh Khôi', 'Cô Phạm Bảo Ngọc']
                  ).map((mentorName) => (
                    <option key={mentorName} value={mentorName}>
                      {mentorName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="md:col-span-3 space-y-1">
              <label
                htmlFor="sla-quick-desc"
                className="block text-xs font-semibold text-[#0B192C]"
              >
                {lang === 'vi' ? 'Nội dung chi tiết & Kỳ vọng cải tiến' : 'Details & Expected Outcome'}
              </label>
              <textarea
                id="sla-quick-desc"
                required
                minLength={6}
                maxLength={1000}
                rows={2}
                value={quickDesc}
                onChange={(e) => setQuickDesc(e.target.value)}
                placeholder={
                  lang === 'vi'
                    ? 'Mô tả rõ vướng mắc hiện tại, học sinh/lớp liên quan và kết quả mong muốn...'
                    : 'Describe the issue, related student/class, and expected resolution...'
                }
                className="w-full p-3 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#0B192C] focus:border-[#0B192C] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowQuickCreate(false);
                setQuickError(null);
              }}
              className="min-h-[38px] px-3.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-600 hover:text-[#0B192C] cursor-pointer"
            >
              {lang === 'vi' ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busyAction === 'create-prop'}
              className="min-h-[38px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {busyAction === 'create-prop' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Inbox className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {lang === 'vi' ? 'Lưu đề xuất & Bắt đầu đếm SLA' : 'Save Ticket & Start SLA'}
              </span>
            </button>
          </div>
        </form>
      )}

      {(exportStatus === 'done-csv' ||
        exportStatus === 'done-pdf' ||
        exportStatus === 'done-json' ||
        exportStatus === 'error') && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-2.5 text-xs flex items-center gap-2 ${
            exportStatus === 'error'
              ? 'border-red-200 bg-red-50 text-[#991B1B]'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {exportStatus === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          )}
          <span>
            {exportStatus === 'error'
              ? lang === 'vi'
                ? 'Không thể xuất báo cáo SLA lúc này. Vui lòng thử lại.'
                : 'Unable to export SLA report right now. Please try again.'
              : exportStatus === 'done-csv'
                ? lang === 'vi'
                  ? `Đã xuất báo cáo SLA định dạng CSV gồm ${filtered.length} đề xuất (chuẩn UTF-8 cho Excel & Google Sheets).`
                  : `Exported SLA CSV report covering ${filtered.length} proposal(s).`
                : exportStatus === 'done-json'
                  ? lang === 'vi'
                    ? `Đã xuất toàn bộ ${enriched.length} ticket trong bảng điều khiển SLA sang định dạng JSON chuẩn hóa để lưu trữ hệ thống và phân tích nâng cao.`
                    : `Exported all ${enriched.length} SLA dashboard tickets as a structured JSON archive for system archival and analytics.`
                  : lang === 'vi'
                    ? `Đã xuất báo cáo SLA định dạng PDF khổ A4 gồm ${filtered.length} đề xuất để lưu trữ và báo cáo định kỳ.`
                    : `Exported A4 PDF SLA report covering ${filtered.length} proposal(s).`}
          </span>
        </div>
      )}

      {/* Empty Global State */}
      {proposals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <div className="w-11 h-11 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-center mx-auto text-[#0B192C]">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base font-bold text-[#0B192C]">
              {lang === 'vi'
                ? 'Chưa có đề xuất nào để theo dõi SLA'
                : 'No proposals to monitor yet'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'vi'
                ? 'Khi bất kỳ vai trò nào gửi đề xuất vào Kho Thông tin, hệ thống sẽ tự động gán mốc SLA (4h / 24h / 72h) và hiển thị cảnh báo quá hạn tại đây.'
                : 'Once any role submits a proposal to the Knowledge Hub, SLA deadlines (4h / 24h / 72h) and visual alerts appear here automatically.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onGoCreateProposal}
              className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold cursor-pointer"
            >
              {lang === 'vi' ? 'Tạo đề xuất đầu tiên' : 'Create First Proposal'}
            </button>
            {isAdmin && onSeedSample && (
              <button
                type="button"
                disabled={busyAction === 'seed'}
                onClick={onSeedSample}
                className="min-h-[40px] px-4 rounded-lg border border-slate-300 hover:border-[#0B192C] text-xs font-semibold text-[#0B192C] inline-flex items-center gap-2 cursor-pointer"
              >
                {busyAction === 'seed' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Database className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                )}
                <span>{lang === 'vi' ? 'Nạp dữ liệu mẫu' : 'Seed Sample Data'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* TOP MENTOR / ASSIGNED TEACHER PERFORMANCE FILTER BAR */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#0B192C] text-white flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="sla-top-mentor-dropdown"
                    className="block text-xs sm:text-sm font-bold text-[#0B192C]"
                  >
                    {lang === 'vi'
                      ? 'Theo dõi hiệu suất theo Giáo viên / Mentor phụ trách'
                      : 'Monitor SLA Performance by Assigned Teacher / Mentor'}
                  </label>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {selectedMentorSummary
                      ? lang === 'vi'
                        ? `Đang lọc toàn bộ KPI, biểu đồ tuần và danh sách ticket cho: ${selectedMentorSummary.name}`
                        : `Scoping KPIs, weekly trend chart, and ticket list to: ${selectedMentorSummary.name}`
                      : lang === 'vi'
                        ? 'Chọn một giáo viên/mentor từ dropdown để xem tỷ lệ đúng hạn SLA, biểu đồ tuần và danh sách ticket phụ trách cá nhân.'
                        : 'Select a mentor from the dropdown to inspect individual SLA compliance, weekly trend, and assigned tickets.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                <div className="relative w-full sm:w-72">
                  <UserCheck
                    className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                      assigneeFilter !== 'all' ? 'text-[#C8102E]' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <select
                    id="sla-top-mentor-dropdown"
                    value={assigneeFilter}
                    onChange={(e) => setAssigneeFilter(e.target.value)}
                    aria-label={
                      lang === 'vi'
                        ? 'Chọn giáo viên phụ trách để theo dõi hiệu suất SLA'
                        : 'Select assigned teacher to monitor SLA performance'
                    }
                    className={`w-full h-10 pl-9 pr-8 rounded-lg border bg-white text-xs sm:text-sm font-semibold appearance-none cursor-pointer focus:border-[#0B192C] focus:outline-none ${
                      assigneeFilter !== 'all'
                        ? 'border-[#C8102E] text-[#0B192C]'
                        : 'border-slate-300 text-[#0B192C]'
                    }`}
                  >
                    <option value="all">
                      {lang === 'vi'
                        ? `Tất cả giáo viên / phụ trách (${enriched.length} ticket)`
                        : `All Mentors / Assignees (${enriched.length} tickets)`}
                    </option>
                    {mentorDirectory.teachers.length > 0 && (
                      <option value="__teachers_only__">
                        {lang === 'vi'
                          ? `Chỉ nhóm Giáo viên / Mentor (${mentorDirectory.teacherTicketTotal} ticket)`
                          : `Teachers / Mentors Only (${mentorDirectory.teacherTicketTotal} tickets)`}
                      </option>
                    )}
                    {mentorDirectory.teachers.length > 0 && (
                      <optgroup
                        label={
                          lang === 'vi'
                            ? 'Giáo viên / Mentor chuyên môn'
                            : 'Subject Teachers & Mentors'
                        }
                      >
                        {mentorDirectory.teachers.map((mentor) => (
                          <option key={mentor.key} value={mentor.key}>
                            {`${mentor.name} (${mentor.total} ticket · ${mentor.complianceRate}% SLA)`}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {mentorDirectory.others.length > 0 && (
                      <optgroup
                        label={
                          lang === 'vi'
                            ? 'Quản trị & Điều phối khác'
                            : 'Admin & Operations Coordinators'
                        }
                      >
                        {mentorDirectory.others.map((person) => (
                          <option key={person.key} value={person.key}>
                            {`${person.name} (${person.total} ticket · ${person.complianceRate}% SLA)`}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                  <ChevronDown
                    className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>

                {assigneeFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setAssigneeFilter('all')}
                    className="h-10 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0B192C] text-xs font-semibold text-[#0B192C] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Xem tất cả' : 'Show All'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quick Mentor Comparison Strip */}
            {mentorDirectory.teachers.length > 0 && (
              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {mentorDirectory.teachers.map((mentor) => {
                  const isActive = assigneeFilter === mentor.key;
                  return (
                    <button
                      key={mentor.key}
                      type="button"
                      onClick={() => setAssigneeFilter(isActive ? 'all' : mentor.key)}
                      className={`text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#C8102E] bg-red-50/40'
                          : 'border-slate-200 bg-[#F8FAFC] hover:border-[#0B192C]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0B192C] truncate">
                          {mentor.name}
                        </span>
                        <span
                          className={`font-mono text-[11px] font-bold tabular-nums shrink-0 ${
                            mentor.complianceRate >= 90
                              ? 'text-emerald-700'
                              : mentor.complianceRate >= 70
                                ? 'text-amber-700'
                                : 'text-[#C8102E]'
                          }`}
                        >
                          {mentor.complianceRate}% SLA
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-600 tabular-nums">
                        <span>
                          {mentor.total} {lang === 'vi' ? 'ticket' : 'tickets'} · {mentor.closed}{' '}
                          {lang === 'vi' ? 'xong' : 'done'}
                        </span>
                        <span
                          className={
                            mentor.overdue > 0 ? 'text-[#C8102E] font-semibold' : 'text-slate-500'
                          }
                        >
                          {mentor.overdue > 0
                            ? lang === 'vi'
                              ? `${mentor.overdue} quá hạn`
                              : `${mentor.overdue} overdue`
                            : lang === 'vi'
                              ? '0 quá hạn'
                              : '0 overdue'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* VISUAL SLA ESCALATION ALERT BANNER */}
          {counts.overdue > 0 ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <ShieldAlert className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-bold text-[#991B1B]">
                    {lang === 'vi'
                      ? `Cảnh báo nghiêm trọng: Có ${counts.overdue} đề xuất đã quá hạn SLA${
                          counts.approaching > 0 ? ` và ${counts.approaching} đề xuất sắp đến hạn` : ''
                        }`
                      : `Escalation Alert: ${counts.overdue} overdue proposal(s)${
                          counts.approaching > 0 ? ` and ${counts.approaching} approaching deadline` : ''
                        }`}
                  </p>
                  {urgentSpotlight && (
                    <p className="text-xs text-red-900 leading-relaxed">
                      <span className="font-mono font-semibold">{urgentSpotlight.proposal.proposalCode}</span>
                      {' · '}
                      <span className="font-semibold">{urgentSpotlight.proposal.title}</span>
                      {' — '}
                      <span>
                        {lang === 'vi' ? 'Phụ trách: ' : 'Owner: '}
                        {urgentSpotlight.proposal.assigneeName}
                      </span>
                      {' · '}
                      <span className="font-mono font-semibold tabular-nums">
                        {lang === 'vi'
                          ? `Trễ ${formatDurationCompact(Math.abs(urgentSpotlight.hoursDelta), lang)}`
                          : `Overdue ${formatDurationCompact(Math.abs(urgentSpotlight.hoursDelta), lang)}`}
                      </span>
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleBucketChange('overdue')}
                  className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'vi' ? `Lọc ${counts.overdue} đề xuất quá hạn` : `Filter ${counts.overdue} Overdue`}
                </button>
                {urgentSpotlight && (
                  <button
                    type="button"
                    onClick={() => onOpenProposalInHub(urgentSpotlight.proposal)}
                    className="min-h-[40px] px-3.5 rounded-lg border border-red-300 bg-white hover:bg-red-100/50 text-[#991B1B] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {lang === 'vi' ? 'Xử lý ngay' : 'Open Now'}
                  </button>
                )}
              </div>
            </div>
          ) : counts.approaching > 0 ? (
            <div
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-amber-950">
                    {lang === 'vi'
                      ? `Cảnh báo sớm: ${counts.approaching} đề xuất sắp đến hạn SLA (còn ≤ 6 giờ)`
                      : `Early Warning: ${counts.approaching} proposal(s) approaching SLA deadline (≤ 6h left)`}
                  </p>
                  {urgentSpotlight && (
                    <p className="text-xs text-amber-900 mt-0.5">
                      <span className="font-mono font-semibold">{urgentSpotlight.proposal.proposalCode}</span>
                      {' · '}
                      {urgentSpotlight.proposal.title}
                      {' · '}
                      <span className="font-mono tabular-nums">
                        {lang === 'vi'
                          ? `Còn ${formatDurationCompact(urgentSpotlight.hoursDelta, lang)}`
                          : `${formatDurationCompact(urgentSpotlight.hoursDelta, lang)} left`}
                      </span>
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleBucketChange('approaching')}
                className="min-h-[40px] px-4 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
              >
                {lang === 'vi' ? 'Xem đề xuất sắp hạn' : 'View Approaching'}
              </button>
            </div>
          ) : (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-3 text-xs text-emerald-900"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
              <p className="font-medium">
                {lang === 'vi'
                  ? 'Trạng thái SLA ổn định: Không có đề xuất nào quá hạn hoặc sắp đến hạn khẩn cấp.'
                  : 'SLA Health Nominal: Zero overdue or urgently approaching proposals.'}
              </p>
            </div>
          )}

          {/* 4-COLUMN SLA HEALTH SUMMARY + SEGMENTED DISTRIBUTION BAR */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200">
              <button
                type="button"
                onClick={() => handleBucketChange('all')}
                className={`p-4 text-left transition-colors cursor-pointer ${
                  bucketFilter === 'all' ? 'bg-[#F8FAFC]' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <p className="text-xs text-slate-500">
                  {lang === 'vi' ? 'Tỷ lệ tuân thủ SLA' : 'SLA Compliance Rate'}
                </p>
                <p
                  className={`font-mono text-2xl font-bold mt-1 tabular-nums ${
                    counts.complianceRate >= 85
                      ? 'text-emerald-700'
                      : counts.complianceRate >= 65
                        ? 'text-amber-700'
                        : 'text-[#C8102E]'
                  }`}
                >
                  {counts.complianceRate}%
                </p>
                <p className="font-mono text-[11px] text-slate-500 mt-1 tabular-nums">
                  {counts.total - counts.overdue}/{counts.total}{' '}
                  {lang === 'vi' ? 'đề xuất đạt chuẩn' : 'within target'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleBucketChange(bucketFilter === 'overdue' ? 'all' : 'overdue')}
                className={`p-4 text-left transition-colors cursor-pointer ${
                  bucketFilter === 'overdue' ? 'bg-red-50/70' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Quá hạn SLA' : 'Overdue SLA'}</span>
                </p>
                <p className="font-mono text-2xl font-bold text-[#C8102E] mt-1 tabular-nums">
                  {counts.overdue}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {lang === 'vi' ? 'Cần can thiệp ngay' : 'Immediate action needed'}
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleBucketChange(bucketFilter === 'approaching' ? 'all' : 'approaching')
                }
                className={`p-4 text-left transition-colors cursor-pointer ${
                  bucketFilter === 'approaching' ? 'bg-amber-50/70' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Sắp đến hạn (≤ 6h)' : 'Approaching (≤ 6h)'}</span>
                </p>
                <p className="font-mono text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                  {counts.approaching}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {lang === 'vi' ? 'Ưu tiên xử lý sớm' : 'Prioritize turnaround'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleBucketChange(bucketFilter === 'closed' ? 'all' : 'closed')}
                className={`p-4 text-left transition-colors cursor-pointer ${
                  bucketFilter === 'closed' ? 'bg-emerald-50/70' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Đã hoàn tất' : 'Resolved / Verified'}</span>
                </p>
                <p className="font-mono text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {counts.closed}
                </p>
                <p className="font-mono text-[11px] text-slate-500 mt-1 tabular-nums">
                  {counts.onTrack} {lang === 'vi' ? 'đang xử lý đúng hạn' : 'in progress on track'}
                </p>
              </button>
            </div>

            {/* Segmented Proportion Bar */}
            <div className="px-4 py-3 border-t border-slate-200 bg-[#F8FAFC] space-y-2">
              <div className="h-2.5 w-full rounded bg-slate-200 overflow-hidden flex">
                {counts.overdue > 0 && (
                  <div
                    style={{ width: `${(counts.overdue / counts.total) * 100}%` }}
                    className="bg-[#C8102E] h-full"
                    title={`Quá hạn: ${counts.overdue}`}
                  />
                )}
                {counts.approaching > 0 && (
                  <div
                    style={{ width: `${(counts.approaching / counts.total) * 100}%` }}
                    className="bg-amber-500 h-full"
                    title={`Sắp đến hạn: ${counts.approaching}`}
                  />
                )}
                {counts.onTrack > 0 && (
                  <div
                    style={{ width: `${(counts.onTrack / counts.total) * 100}%` }}
                    className="bg-[#0B192C] h-full"
                    title={`Trong hạn: ${counts.onTrack}`}
                  />
                )}
                {counts.closed > 0 && (
                  <div
                    style={{ width: `${(counts.closed / counts.total) * 100}%` }}
                    className="bg-emerald-600 h-full"
                    title={`Đã hoàn tất: ${counts.closed}`}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-600 tabular-nums">
                <span className="text-[#C8102E] font-semibold">
                  {lang === 'vi' ? 'Quá hạn' : 'Overdue'}: {counts.overdue}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-800 font-semibold">
                  {lang === 'vi' ? 'Sắp hạn' : 'Approaching'}: {counts.approaching}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#0B192C]">
                  {lang === 'vi' ? 'Trong hạn' : 'On Track'}: {counts.onTrack}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-800">
                  {lang === 'vi' ? 'Hoàn tất' : 'Closed'}: {counts.closed}
                </span>
              </div>
            </div>
          </div>

          {/* SLA TIER BREAKDOWN (P1 4H · P2 24H · P3 72H) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tierStats.map((tier) => (
              <button
                key={tier.tier}
                type="button"
                onClick={() =>
                  setPriorityFilter(priorityFilter === tier.tier ? 'all' : tier.tier)
                }
                className={`text-left bg-white border rounded-xl p-4 space-y-2.5 transition-colors cursor-pointer ${
                  priorityFilter === tier.tier
                    ? 'border-[#0B192C] bg-[#F8FAFC]'
                    : 'border-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`font-mono text-sm font-bold ${
                        tier.tier === 'P1'
                          ? 'text-[#C8102E]'
                          : tier.tier === 'P2'
                            ? 'text-amber-800'
                            : 'text-[#0B192C]'
                      }`}
                    >
                      {PRIORITY_LABEL_TEXT[tier.tier][lang]} ({tier.tier})
                    </span>
                    <span className="text-xs text-slate-500">
                      {lang === 'vi'
                        ? PRIORITY_LABEL_TEXT[tier.tier].descVi
                        : PRIORITY_LABEL_TEXT[tier.tier].descEn}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {priorityFilter === tier.tier
                      ? lang === 'vi'
                        ? `Đang lọc · ${tier.slaHours}h`
                        : `Active · ${tier.slaHours}h`
                      : `SLA ${tier.slaHours}h`}
                  </span>
                </div>

                <div className="h-1.5 w-full rounded bg-slate-100 overflow-hidden">
                  <div
                    style={{ width: `${tier.compliance}%` }}
                    className={`h-full ${
                      tier.overdue > 0
                        ? 'bg-[#C8102E]'
                        : tier.approaching > 0
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                    }`}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 tabular-nums">
                  <span>
                    {tier.total} {lang === 'vi' ? 'đề xuất' : 'items'} · {tier.closed}{' '}
                    {lang === 'vi' ? 'xong' : 'done'}
                  </span>
                  <span
                    className={
                      tier.overdue > 0
                        ? 'text-[#C8102E] font-semibold'
                        : tier.approaching > 0
                          ? 'text-amber-700 font-semibold'
                          : 'text-emerald-700'
                    }
                  >
                    {tier.overdue > 0
                      ? lang === 'vi'
                        ? `${tier.overdue} quá hạn`
                        : `${tier.overdue} overdue`
                      : tier.approaching > 0
                        ? lang === 'vi'
                          ? `${tier.approaching} sắp hạn`
                          : `${tier.approaching} due soon`
                        : `${tier.compliance}% SLA`}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* VISUAL SLA ANALYTICS CHARTS (RECHARTS: 7-DAY TREND + MENTOR WORKLOAD DISTRIBUTION) */}
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-6">
            <SlaWeeklyTrendChart
              lang={lang}
              items={mentorScopedEnriched.map((item) => ({
                id: item.proposal.id,
                bucket: item.bucket,
                status: item.proposal.status,
                createdAtIso: item.proposal.createdAtIso,
                updatedAtIso: item.proposal.updatedAtIso,
              }))}
              activeBucket={bucketFilter}
              onSelectBucket={handleBucketChange}
            />

            <SlaMentorWorkloadChart
              lang={lang}
              mentors={mentorDirectory.all.map((m) => ({
                key: m.key,
                name: m.name,
                ownerRole: m.ownerRole,
                isTeacher: m.isTeacher,
                total: m.total,
                overdue: m.overdue,
                approaching: m.approaching,
                onTrack: Math.max(0, m.active - m.overdue - m.approaching),
                closed: m.closed,
                complianceRate: m.complianceRate,
              }))}
              activeAssigneeKey={assigneeFilter}
              onSelectMentor={(mentorKey) => setAssigneeFilter(mentorKey)}
            />
          </div>

          {/* INTERACTIVE SEARCH & FILTER BAR */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Dedicated SLA Search Bar (Ticket Code & Student Name) */}
            <div className="p-4 border-b border-slate-200 bg-[#F8FAFC] space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <label htmlFor="sla-ticket-student-search" className="sr-only">
                    {lang === 'vi'
                      ? 'Tìm nhanh đề xuất theo mã ticket hoặc tên học sinh'
                      : 'Search proposals by ticket code or student name'}
                  </label>
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="sla-ticket-student-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      searchScope === 'ticket'
                        ? lang === 'vi'
                          ? 'Nhập mã ticket (VD: KB-901A, THKS-2645A)...'
                          : 'Enter ticket code (e.g., KB-901A, THKS-2645A)...'
                        : searchScope === 'student'
                          ? lang === 'vi'
                            ? 'Nhập tên học sinh hoặc phụ huynh (hỗ trợ gõ không dấu)...'
                            : 'Enter student or parent name...'
                          : lang === 'vi'
                            ? 'Tìm nhanh theo mã ticket (KB-901A), tên học sinh, tiêu đề hoặc người xử lý...'
                            : 'Search by ticket code (KB-901A), student name, title, or assignee...'
                    }
                    className="w-full h-11 pl-10 pr-9 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm text-[#0B192C] placeholder:text-slate-400 focus:border-[#0B192C] focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={lang === 'vi' ? 'Xóa từ khóa tìm kiếm' : 'Clear search query'}
                      className="w-7 h-7 rounded-md hover:bg-slate-100 text-slate-500 hover:text-[#0B192C] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Status, Priority & Mentor/Assignee Filter Dropdowns */}
                <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center gap-2.5 shrink-0">
                  <div className="relative w-full lg:w-48 shrink-0">
                    <label htmlFor="sla-ticket-status-dropdown" className="sr-only">
                      {lang === 'vi'
                        ? 'Lọc danh sách ticket theo trạng thái'
                        : 'Filter tickets by status'}
                    </label>
                    <ListFilter
                      className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                        statusFilter === 'overdue'
                          ? 'text-[#C8102E]'
                          : statusFilter === 'approaching'
                            ? 'text-amber-700'
                            : statusFilter === 'completed'
                              ? 'text-emerald-700'
                              : statusFilter !== 'all'
                                ? 'text-[#0B192C]'
                                : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <select
                      id="sla-ticket-status-dropdown"
                      value={statusFilter}
                      onChange={(e) =>
                        handleStatusDropdownChange(e.target.value as SlaTicketStatusFilter)
                      }
                      aria-label={
                        lang === 'vi' ? 'Lọc ticket theo trạng thái' : 'Filter tickets by status'
                      }
                      className={`w-full h-11 pl-9 pr-8 rounded-lg border bg-white text-xs sm:text-sm font-semibold appearance-none cursor-pointer focus:border-[#0B192C] focus:outline-none ${
                        statusFilter === 'overdue'
                          ? 'border-red-300 text-[#991B1B]'
                          : statusFilter === 'approaching'
                            ? 'border-amber-300 text-amber-900'
                            : statusFilter === 'completed'
                              ? 'border-emerald-300 text-emerald-800'
                              : statusFilter !== 'all'
                                ? 'border-[#0B192C] text-[#0B192C]'
                                : 'border-slate-300 text-[#0B192C]'
                      }`}
                    >
                      <option value="all">
                        {lang === 'vi'
                          ? `Trạng thái: Tất cả (${counts.total})`
                          : `Status: All (${counts.total})`}
                      </option>
                      <option value="pending_approval">
                        {lang === 'vi'
                          ? `Chờ duyệt (${statusCounts.pendingApproval})`
                          : `Pending Review (${statusCounts.pendingApproval})`}
                      </option>
                      <option value="in_progress">
                        {lang === 'vi'
                          ? `Đang xử lý (${statusCounts.inProgress})`
                          : `In Progress (${statusCounts.inProgress})`}
                      </option>
                      <option value="completed">
                        {lang === 'vi'
                          ? `Hoàn thành (${statusCounts.completed})`
                          : `Completed (${statusCounts.completed})`}
                      </option>
                      <option value="overdue">
                        {lang === 'vi'
                          ? `Quá hạn (${counts.overdue})`
                          : `Overdue (${counts.overdue})`}
                      </option>
                      <option value="approaching">
                        {lang === 'vi'
                          ? `Sắp đến hạn (${counts.approaching})`
                          : `Approaching (${counts.approaching})`}
                      </option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Priority Filter Dropdown (Cao / Trung bình / Thấp) */}
                  <div className="relative w-full lg:w-44 shrink-0">
                    <label htmlFor="sla-ticket-priority-dropdown" className="sr-only">
                      {lang === 'vi'
                        ? 'Lọc danh sách ticket theo mức độ ưu tiên'
                        : 'Filter tickets by priority level'}
                    </label>
                    <Flag
                      className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                        priorityFilter === 'P1'
                          ? 'text-[#C8102E]'
                          : priorityFilter === 'P2'
                            ? 'text-amber-700'
                            : priorityFilter === 'P3'
                              ? 'text-[#0B192C]'
                              : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <select
                      id="sla-ticket-priority-dropdown"
                      value={priorityFilter}
                      onChange={(e) =>
                        setPriorityFilter(e.target.value as 'all' | ProposalPriority)
                      }
                      aria-label={
                        lang === 'vi'
                          ? 'Lọc ticket theo mức độ ưu tiên'
                          : 'Filter tickets by priority'
                      }
                      className={`w-full h-11 pl-9 pr-8 rounded-lg border bg-white text-xs sm:text-sm font-semibold appearance-none cursor-pointer focus:border-[#0B192C] focus:outline-none ${
                        priorityFilter === 'P1'
                          ? 'border-red-300 text-[#991B1B]'
                          : priorityFilter === 'P2'
                            ? 'border-amber-300 text-amber-900'
                            : priorityFilter === 'P3'
                              ? 'border-[#0B192C] text-[#0B192C]'
                              : 'border-slate-300 text-[#0B192C]'
                      }`}
                    >
                      <option value="all">
                        {lang === 'vi'
                          ? `Ưu tiên: Tất cả (${counts.total})`
                          : `Priority: All (${counts.total})`}
                      </option>
                      {tierStats.map((tier) => (
                        <option key={tier.tier} value={tier.tier}>
                          {lang === 'vi'
                            ? `${PRIORITY_LABEL_TEXT[tier.tier].vi} · ${tier.tier} (${tier.total})`
                            : `${PRIORITY_LABEL_TEXT[tier.tier].en} · ${tier.tier} (${tier.total})`}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Assigned Teacher / Mentor Filter Dropdown */}
                  <div className="relative w-full lg:w-56 shrink-0">
                    <label htmlFor="sla-ticket-mentor-dropdown" className="sr-only">
                      {lang === 'vi'
                        ? 'Lọc danh sách ticket theo giáo viên / mentor phụ trách'
                        : 'Filter tickets by assigned teacher / mentor'}
                    </label>
                    <UserCheck
                      className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                        assigneeFilter !== 'all' ? 'text-[#C8102E]' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <select
                      id="sla-ticket-mentor-dropdown"
                      value={assigneeFilter}
                      onChange={(e) => setAssigneeFilter(e.target.value)}
                      aria-label={
                        lang === 'vi'
                          ? 'Lọc ticket theo giáo viên phụ trách'
                          : 'Filter tickets by assigned mentor'
                      }
                      className={`w-full h-11 pl-9 pr-8 rounded-lg border bg-white text-xs sm:text-sm font-semibold appearance-none cursor-pointer focus:border-[#0B192C] focus:outline-none ${
                        assigneeFilter !== 'all'
                          ? 'border-[#0B192C] text-[#0B192C]'
                          : 'border-slate-300 text-[#0B192C]'
                      }`}
                    >
                      <option value="all">
                        {lang === 'vi'
                          ? `Giáo viên: Tất cả (${enriched.length})`
                          : `Mentor: All (${enriched.length})`}
                      </option>
                      {mentorDirectory.teachers.length > 0 && (
                        <option value="__teachers_only__">
                          {lang === 'vi'
                            ? `Chỉ nhóm Giáo viên / Mentor (${mentorDirectory.teacherTicketTotal})`
                            : `Teachers / Mentors Only (${mentorDirectory.teacherTicketTotal})`}
                        </option>
                      )}
                      {mentorDirectory.teachers.length > 0 && (
                        <optgroup
                          label={
                            lang === 'vi'
                              ? 'Giáo viên / Mentor chuyên môn'
                              : 'Subject Teachers & Mentors'
                          }
                        >
                          {mentorDirectory.teachers.map((mentor) => (
                            <option key={mentor.key} value={mentor.key}>
                              {lang === 'vi'
                                ? `${mentor.name} (${mentor.total} · ${mentor.complianceRate}% SLA)`
                                : `${mentor.name} (${mentor.total} · ${mentor.complianceRate}% SLA)`}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {mentorDirectory.others.length > 0 && (
                        <optgroup
                          label={
                            lang === 'vi'
                              ? 'Quản trị & Điều phối khác'
                              : 'Admin & Operations Coordinators'
                          }
                        >
                          {mentorDirectory.others.map((person) => (
                            <option key={person.key} value={person.key}>
                              {`${person.name} (${person.total} · ${person.complianceRate}% SLA)`}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>

              {/* Selected Mentor Individual Performance Strip */}
              {selectedMentorSummary && (
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#0B192C] text-white flex items-center justify-center shrink-0">
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#0B192C] truncate">
                        {selectedMentorSummary.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {selectedMentorSummary.roleLabel}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 lg:gap-4 text-xs font-mono tabular-nums">
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5">
                      <p className="text-[10px] font-sans text-slate-500">
                        {lang === 'vi' ? 'Tổng ticket' : 'Assigned'}
                      </p>
                      <p className="text-sm font-bold text-[#0B192C]">
                        {selectedMentorSummary.total}
                      </p>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5">
                      <p className="text-[10px] font-sans text-slate-500">
                        {lang === 'vi' ? 'Đúng hạn SLA' : 'SLA On-Time'}
                      </p>
                      <p
                        className={`text-sm font-bold ${
                          selectedMentorSummary.complianceRate >= 90
                            ? 'text-emerald-700'
                            : selectedMentorSummary.complianceRate >= 70
                              ? 'text-amber-700'
                              : 'text-[#C8102E]'
                        }`}
                      >
                        {selectedMentorSummary.complianceRate}%
                      </p>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5">
                      <p className="text-[10px] font-sans text-slate-500">
                        {lang === 'vi' ? 'Đang mở' : 'Open'}
                      </p>
                      <p className="text-sm font-bold text-[#0B192C]">
                        {selectedMentorSummary.active}
                      </p>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5">
                      <p className="text-[10px] font-sans text-slate-500">
                        {lang === 'vi' ? 'Quá hạn' : 'Overdue'}
                      </p>
                      <p
                        className={`text-sm font-bold ${
                          selectedMentorSummary.overdue > 0 ? 'text-[#C8102E]' : 'text-emerald-700'
                        }`}
                      >
                        {selectedMentorSummary.overdue}
                      </p>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 col-span-2 sm:col-span-1">
                      <p className="text-[10px] font-sans text-slate-500">
                        {lang === 'vi' ? 'Hoàn tất / TB' : 'Closed / Avg'}
                      </p>
                      <p className="text-sm font-bold text-emerald-700">
                        {selectedMentorSummary.closed}
                        {selectedMentorSummary.avgTurnaroundHours !== null && (
                          <span className="text-[11px] font-normal text-slate-500 ml-1">
                            · {formatDurationCompact(selectedMentorSummary.avgTurnaroundHours, lang)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setAssigneeFilter('all')}
                    className="h-8 px-2.5 rounded-lg border border-slate-200 hover:border-[#0B192C] text-[11px] font-semibold text-slate-600 hover:text-[#0B192C] inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Bỏ lọc mentor' : 'Clear Mentor'}</span>
                  </button>
                </div>
              )}

              {/* Status Segmented Tabs + Search Scope + Result Count */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
                <div
                  className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
                  role="tablist"
                  aria-label={lang === 'vi' ? 'Lọc theo trạng thái SLA' : 'Filter by SLA status'}
                >
                  {(
                    [
                      { id: 'all', labelVi: `Tất cả (${counts.total})`, labelEn: `All (${counts.total})` },
                      {
                        id: 'overdue',
                        labelVi: `Quá hạn (${counts.overdue})`,
                        labelEn: `Overdue (${counts.overdue})`,
                      },
                      {
                        id: 'approaching',
                        labelVi: `Sắp hạn (${counts.approaching})`,
                        labelEn: `Approaching (${counts.approaching})`,
                      },
                      {
                        id: 'on_track',
                        labelVi: `Trong hạn (${counts.onTrack})`,
                        labelEn: `On Track (${counts.onTrack})`,
                      },
                      {
                        id: 'closed',
                        labelVi: `Hoàn tất (${counts.closed})`,
                        labelEn: `Closed (${counts.closed})`,
                      },
                    ] as Array<{ id: SlaFilterBucket; labelVi: string; labelEn: string }>
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={bucketFilter === tab.id}
                      onClick={() => handleBucketChange(tab.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        bucketFilter === tab.id
                          ? 'bg-white text-[#0B192C] shadow-xs'
                          : 'text-slate-600 hover:text-[#0B192C]'
                      }`}
                    >
                      {lang === 'vi' ? tab.labelVi : tab.labelEn}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-xs shrink-0">
                  {/* Search Scope Selector */}
                  <div
                    className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg shrink-0"
                    role="group"
                    aria-label={lang === 'vi' ? 'Phạm vi tìm kiếm' : 'Search scope'}
                  >
                    {(
                      [
                        { id: 'all', vi: 'Tất cả', en: 'All' },
                        { id: 'ticket', vi: 'Mã ticket', en: 'Ticket Code' },
                        { id: 'student', vi: 'Tên học sinh', en: 'Student Name' },
                      ] as Array<{ id: SlaSearchScope; vi: string; en: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSearchScope(opt.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          searchScope === opt.id
                            ? 'bg-[#0B192C] text-white'
                            : 'text-slate-600 hover:text-[#0B192C]'
                        }`}
                      >
                        {lang === 'vi' ? opt.vi : opt.en}
                      </button>
                    ))}
                  </div>

                  <span className="font-mono text-slate-600 tabular-nums whitespace-nowrap">
                    {lang === 'vi'
                      ? `Hiển thị ${filtered.length}/${counts.total} đề xuất`
                      : `Showing ${filtered.length}/${counts.total} proposals`}
                  </span>
                  {(bucketFilter !== 'all' ||
                    statusFilter !== 'all' ||
                    priorityFilter !== 'all' ||
                    assigneeFilter !== 'all' ||
                    searchScope !== 'all' ||
                    searchQuery.trim()) && (
                    <button
                      type="button"
                      onClick={() => {
                        setBucketFilter('all');
                        setStatusFilter('all');
                        setPriorityFilter('all');
                        setAssigneeFilter('all');
                        setSearchScope('all');
                        setSearchQuery('');
                      }}
                      className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0B192C] text-xs font-semibold text-[#0B192C] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {lang === 'vi' ? 'Xóa bộ lọc' : 'Reset Filters'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* PROPOSAL SLA PROGRESS TABLE */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] font-semibold text-slate-600">
                    <th className="py-3 px-4">
                      {lang === 'vi' ? 'Đề xuất & Phân luồng' : 'Proposal & Routing'}
                    </th>
                    <th className="py-3 px-4">
                      {lang === 'vi' ? 'Tiến trình xử lý' : 'Workflow Stage'}
                    </th>
                    <th className="py-3 px-4 w-64">
                      {lang === 'vi' ? 'Tiến độ thời gian SLA' : 'SLA Time Progress'}
                    </th>
                    <th className="py-3 px-4 text-right">
                      {lang === 'vi' ? 'Hạn SLA' : 'Deadline'}
                    </th>
                    <th className="py-3 px-4 text-right">
                      {lang === 'vi' ? 'Thao tác nhanh' : 'Quick Action'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-4 text-center text-slate-500">
                        {lang === 'vi'
                          ? 'Không có đề xuất nào khớp điều kiện lọc SLA hiện tại.'
                          : 'No proposals match the current SLA filters.'}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((item) => {
                      const p = item.proposal;
                      const stageIdx = STAGE_INDEX[p.status] ?? 1;
                      const canAct = isAdmin || p.assigneeUid === currentUserUid;
                      const isThreadOpen = Boolean(expandedCommentIds[p.id]);
                      const commentCount = p.comments.length;
                      const latestComment =
                        commentCount > 0 ? p.comments[commentCount - 1] : null;
                      const canComment =
                        Boolean(onAddComment) &&
                        (isAdmin ||
                          ((p.assigneeUid === currentUserUid ||
                            p.submitterUid === currentUserUid) &&
                            p.status !== 'verified' &&
                            (p.submitterUid === currentUserUid || p.status !== 'new')));
                      const commentDraft = commentDrafts[p.id] || '';
                      const commentError = commentErrors[p.id] || null;
                      const isPostingComment = busyAction === `prop-${p.id}-comment`;
                      const rowBg =
                        item.bucket === 'overdue'
                          ? 'bg-red-50/40 hover:bg-red-50/70'
                          : item.bucket === 'approaching'
                            ? 'bg-amber-50/40 hover:bg-amber-50/70'
                            : 'hover:bg-[#F8FAFC]';

                      const barColor =
                        item.bucket === 'overdue'
                          ? 'bg-[#C8102E]'
                          : item.bucket === 'approaching'
                            ? 'bg-amber-500'
                            : item.bucket === 'closed'
                              ? item.closedOnTime
                                ? 'bg-emerald-600'
                                : 'bg-amber-600'
                              : 'bg-emerald-600';

                      return (
                        <Fragment key={p.id}>
                          <tr className={rowBg}>
                            {/* Proposal & Routing Metadata (Zero Static Pills) */}
                            <td className="py-3.5 px-4 align-top max-w-sm">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-slate-500">
                                <span className="font-bold text-[#C8102E]">{p.proposalCode}</span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-semibold ${
                                    p.priority === 'P1'
                                      ? 'text-[#C8102E]'
                                      : p.priority === 'P2'
                                        ? 'text-amber-800'
                                        : 'text-slate-700'
                                  }`}
                                >
                                  {PRIORITY_LABEL_TEXT[p.priority][lang]} · {p.priority} (
                                  {item.slaTargetHours}h)
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-sans">
                                  {lang === 'vi'
                                    ? CATEGORY_TEXT[p.category].vi
                                    : CATEGORY_TEXT[p.category].en}
                                </span>
                              </div>
                              <p className="font-semibold text-[#0B192C] mt-1 leading-snug">
                                {p.title}
                              </p>
                              <p className="text-[11px] text-slate-500 mt-1">
                                <button
                                  type="button"
                                  onClick={() => setAssigneeFilter(normalizeSearchText(p.assigneeName))}
                                  title={
                                    lang === 'vi'
                                      ? `Lọc các ticket do ${p.assigneeName} phụ trách`
                                      : `Filter tickets assigned to ${p.assigneeName}`
                                  }
                                  className="font-medium text-slate-700 hover:text-[#C8102E] hover:underline cursor-pointer"
                                >
                                  {p.assigneeName}
                                </button>{' '}
                                ({OWNER_ROLE_TEXT[p.ownerRole][lang]}) ·{' '}
                                {lang === 'vi' ? 'Từ: ' : 'By: '}
                                {p.submitterName}
                              </p>

                              {latestComment && (
                                <button
                                  type="button"
                                  onClick={() => toggleCommentThread(p.id)}
                                  className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-600 hover:text-[#0B192C] text-left cursor-pointer max-w-full"
                                >
                                  <CornerDownRight
                                    className="w-3 h-3 text-slate-400 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">
                                    <span className="font-semibold text-[#0B192C]">
                                      {latestComment.authorName}:
                                    </span>{' '}
                                    {latestComment.text}
                                  </span>
                                </button>
                              )}

                              {/* Inline Quick Resolve Input when triggered */}
                              {resolvingId === p.id && (
                              <div className="mt-2.5 flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={resolveNote}
                                  onChange={(e) => setResolveNote(e.target.value)}
                                  placeholder={
                                    lang === 'vi'
                                      ? 'Nhập kết quả xử lý...'
                                      : 'Enter resolution summary...'
                                  }
                                  className="flex-1 h-8 px-2.5 rounded border border-slate-300 bg-white text-xs"
                                />
                                <button
                                  type="button"
                                  disabled={busyAction === `prop-${p.id}-resolve`}
                                  onClick={() => void handleConfirmResolve(p)}
                                  className="h-8 px-2.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  {lang === 'vi' ? 'Lưu' : 'Save'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setResolvingId(null)}
                                  className="h-8 px-2 rounded border border-slate-300 bg-white text-[11px] text-slate-600 cursor-pointer"
                                >
                                  {lang === 'vi' ? 'Hủy' : 'Cancel'}
                                </button>
                              </div>
                            )}
                          </td>

                          {/* 4-Step Workflow Progress */}
                          <td className="py-3.5 px-4 align-top whitespace-nowrap">
                            <p className="font-medium text-[#0B192C]">
                              {p.status === 'verified'
                                ? lang === 'vi'
                                  ? 'Đã nghiệm thu (4/4)'
                                  : 'Verified (4/4)'
                                : p.status === 'resolved'
                                  ? lang === 'vi'
                                    ? 'Đã xử lý · Chờ đánh giá (3/4)'
                                    : 'Resolved (3/4)'
                                  : p.status === 'in_progress'
                                    ? lang === 'vi'
                                      ? 'Đang xử lý (2/4)'
                                      : 'In Progress (2/4)'
                                    : lang === 'vi'
                                      ? 'Đã phân luồng (1/4)'
                                      : 'Routed (1/4)'}
                            </p>
                            <div className="mt-2 flex items-center gap-1" aria-hidden="true">
                              {[1, 2, 3, 4].map((step) => (
                                <span
                                  key={step}
                                  className={`h-1.5 w-6 rounded-xs ${
                                    stageIdx >= step ? 'bg-[#0B192C]' : 'bg-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                          </td>

                          {/* Visual SLA Deadline Time Progress Bar + Explicit Semantic Readout */}
                          <td className="py-3.5 px-4 align-top">
                            <div className="space-y-1.5 min-w-[225px]">
                              <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                                <span
                                  className={`inline-flex items-center gap-1 font-semibold ${
                                    item.bucket === 'overdue'
                                      ? 'text-[#C8102E]'
                                      : item.bucket === 'approaching'
                                        ? 'text-amber-800'
                                        : item.bucket === 'closed'
                                          ? item.closedOnTime
                                            ? 'text-emerald-700'
                                            : 'text-amber-800'
                                          : 'text-emerald-700'
                                  }`}
                                >
                                  {item.bucket === 'overdue' ? (
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  ) : item.bucket === 'closed' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  )}
                                  <span>
                                    {item.bucket === 'closed'
                                      ? item.closedOnTime
                                        ? lang === 'vi'
                                          ? 'Hoàn tất · Đạt SLA'
                                          : 'Closed · Met SLA'
                                        : lang === 'vi'
                                          ? 'Hoàn tất trễ hạn'
                                          : 'Closed Late'
                                      : item.bucket === 'overdue'
                                        ? lang === 'vi'
                                          ? `Quá hạn ${formatDurationCompact(Math.abs(item.hoursDelta), lang)}`
                                          : `Overdue ${formatDurationCompact(Math.abs(item.hoursDelta), lang)}`
                                        : lang === 'vi'
                                          ? `Còn ${formatDurationCompact(item.hoursDelta, lang)}`
                                          : `${formatDurationCompact(item.hoursDelta, lang)} left`}
                                  </span>
                                </span>
                                <span
                                  className={`font-bold ${
                                    item.bucket === 'overdue'
                                      ? 'text-[#C8102E]'
                                      : item.bucket === 'approaching'
                                        ? 'text-amber-800'
                                        : 'text-emerald-700'
                                  }`}
                                >
                                  {item.elapsedPercent}%
                                </span>
                              </div>

                              {/* Accessible Progress Track with 75% SLA Warning Threshold Marker */}
                              <div
                                role="progressbar"
                                aria-valuenow={item.barFillPercent}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label={
                                  lang === 'vi'
                                    ? `Tiến độ thời gian SLA của ${p.proposalCode}: ${item.elapsedPercent}%`
                                    : `SLA time progress for ${p.proposalCode}: ${item.elapsedPercent}%`
                                }
                                title={
                                  lang === 'vi'
                                    ? `Đã dùng ${item.elapsedPercent}% khung thời gian SLA (${formatWindowHours(item.totalWindowHours, lang)})`
                                    : `${item.elapsedPercent}% of SLA deadline window (${formatWindowHours(item.totalWindowHours, lang)}) elapsed`
                                }
                                className="relative h-2.5 w-full rounded bg-slate-200 overflow-hidden"
                              >
                                <div
                                  style={{ width: `${item.barFillPercent}%` }}
                                  className={`h-full transition-[width] duration-300 ${barColor}`}
                                />
                                {!item.isClosed && (
                                  <span
                                    aria-hidden="true"
                                    className={`absolute top-0 bottom-0 left-[75%] w-[1.5px] ${
                                      item.barFillPercent >= 75 ? 'bg-white/80' : 'bg-slate-400/75'
                                    }`}
                                  />
                                )}
                              </div>

                              {/* Elapsed vs. Deadline Window Breakdown */}
                              <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500 tabular-nums">
                                {item.isClosed ? (
                                  <>
                                    <span>
                                      {item.turnaroundPercent !== null
                                        ? lang === 'vi'
                                          ? `Xử lý ${formatDurationCompact(item.elapsedHours, lang)} / ${formatWindowHours(item.totalWindowHours, lang)}`
                                          : `Done in ${formatDurationCompact(item.elapsedHours, lang)} / ${formatWindowHours(item.totalWindowHours, lang)}`
                                        : lang === 'vi'
                                          ? `Định mức ${formatWindowHours(item.totalWindowHours, lang)}`
                                          : `${formatWindowHours(item.totalWindowHours, lang)} SLA target`}
                                    </span>
                                    <span className="text-slate-600">
                                      {item.turnaroundPercent !== null
                                        ? lang === 'vi'
                                          ? `${item.turnaroundPercent}% quỹ SLA`
                                          : `${item.turnaroundPercent}% of budget`
                                        : lang === 'vi'
                                          ? 'Đã đóng'
                                          : 'Closed'}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span>
                                      {lang === 'vi'
                                        ? `Đã qua ${formatDurationCompact(item.elapsedHours, lang)} / ${formatWindowHours(item.totalWindowHours, lang)}`
                                        : `Elapsed ${formatDurationCompact(item.elapsedHours, lang)} / ${formatWindowHours(item.totalWindowHours, lang)}`}
                                    </span>
                                    <span
                                      className={
                                        item.bucket === 'overdue'
                                          ? 'text-[#C8102E] font-semibold'
                                          : item.bucket === 'approaching'
                                            ? 'text-amber-800 font-semibold'
                                            : 'text-slate-600'
                                      }
                                    >
                                      {item.elapsedPercent > 100
                                        ? lang === 'vi'
                                          ? `Vượt +${item.elapsedPercent - 100}%`
                                          : `+${item.elapsedPercent - 100}% over`
                                        : lang === 'vi'
                                          ? `Còn ${Math.max(0, 100 - item.elapsedPercent)}%`
                                          : `${Math.max(0, 100 - item.elapsedPercent)}% left`}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Exact Deadline Timestamp */}
                          <td className="py-3.5 px-4 align-top text-right font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                            {formatDeadlineShort(p.slaDueAtIso, lang)}
                          </td>

                          {/* Direct Quick Actions */}
                          <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {canAct &&
                                (p.status === 'new' || p.status === 'triaged') && (
                                  <button
                                    type="button"
                                    disabled={busyAction === `prop-${p.id}-progress`}
                                    onClick={() => void onQuickAction(p, 'progress')}
                                    className="h-8 px-2.5 rounded-lg bg-[#0B192C] hover:bg-[#132844] text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Play className="w-3 h-3" aria-hidden="true" />
                                    <span>{lang === 'vi' ? 'Nhận xử lý' : 'Start'}</span>
                                  </button>
                                )}

                              {canAct && p.status === 'in_progress' && resolvingId !== p.id && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResolvingId(p.id);
                                    setResolveNote(p.resolutionNote || '');
                                  }}
                                  className="h-8 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                  <span>{lang === 'vi' ? 'Hoàn tất' : 'Resolve'}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                aria-expanded={isThreadOpen}
                                aria-controls={`sla-comments-${p.id}`}
                                onClick={() => toggleCommentThread(p.id)}
                                title={
                                  lang === 'vi'
                                    ? 'Mở luồng trao đổi vướng mắc cho ticket này'
                                    : 'Toggle roadblock comment thread for this ticket'
                                }
                                className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                  isThreadOpen
                                    ? 'bg-[#0B192C] border-[#0B192C] text-white'
                                    : commentCount > 0
                                      ? 'bg-white border-slate-300 text-[#0B192C] hover:border-[#0B192C]'
                                      : 'bg-white border-slate-200 text-slate-600 hover:border-[#0B192C] hover:text-[#0B192C]'
                                }`}
                              >
                                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{lang === 'vi' ? 'Trao đổi' : 'Comments'}</span>
                                <span
                                  className={`font-mono text-[10px] tabular-nums px-1 py-0.5 rounded ${
                                    isThreadOpen
                                      ? 'bg-white/15 text-white'
                                      : commentCount > 0
                                        ? 'bg-slate-100 text-[#0B192C]'
                                        : 'bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  {commentCount}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onOpenProposalInHub(p)}
                                className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#0B192C] text-[#0B192C] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <span>{lang === 'vi' ? 'Chi tiết' : 'Details'}</span>
                                <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Inline Expandable Roadblock Comment Thread */}
                        {isThreadOpen && (
                          <tr id={`sla-comments-${p.id}`} className="bg-[#F8FAFC]">
                            <td colSpan={5} className="px-4 py-4">
                              <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                                {/* Thread Header */}
                                <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <MessageSquare
                                      className="w-3.5 h-3.5 text-[#0B192C]"
                                      aria-hidden="true"
                                    />
                                    <span className="font-semibold text-[#0B192C]">
                                      {lang === 'vi'
                                        ? 'Luồng trao đổi xử lý vướng mắc'
                                        : 'Roadblock Collaboration Thread'}
                                    </span>
                                    <span className="font-mono text-[11px] font-bold text-[#C8102E]">
                                      {p.proposalCode}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                                      ({commentCount}/20)
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => toggleCommentThread(p.id)}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#0B192C] cursor-pointer"
                                  >
                                    <span>{lang === 'vi' ? 'Thu gọn' : 'Collapse'}</span>
                                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>

                                {/* Ticket Context Strip */}
                                <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 text-xs text-slate-600 space-y-1">
                                  <p className="leading-relaxed">
                                    <span className="font-semibold text-slate-700">
                                      {lang === 'vi' ? 'Mô tả đề xuất: ' : 'Ticket summary: '}
                                    </span>
                                    {p.description}
                                  </p>
                                  {p.resolutionNote && (
                                    <p className="text-emerald-800 leading-relaxed">
                                      <span className="font-semibold">
                                        {lang === 'vi' ? 'Ghi chú hoàn tất: ' : 'Resolution note: '}
                                      </span>
                                      {p.resolutionNote}
                                    </p>
                                  )}
                                </div>

                                {/* Chronological Comments Feed */}
                                <div className="px-4 py-3 space-y-2.5 max-h-72 overflow-y-auto">
                                  {commentCount === 0 ? (
                                    <div className="py-4 text-center text-xs text-slate-500">
                                      {lang === 'vi'
                                        ? 'Chưa có trao đổi nào trên ticket này. Mentor và Quản lý có thể ghi nhận vướng mắc hoặc bàn giao xử lý ngay bên dưới.'
                                        : 'No comments yet. Mentors and managers can log roadblocks, blockers, or handoff notes below.'}
                                    </div>
                                  ) : (
                                    p.comments.map((cmt) => {
                                      const isSelf = cmt.authorUid === currentUserUid;
                                      const roleStyle =
                                        cmt.authorRole === 'admin'
                                          ? 'bg-[#0B192C] text-white'
                                          : cmt.authorRole === 'teacher'
                                            ? 'bg-red-50 text-[#C8102E] border border-red-200'
                                            : 'bg-slate-100 text-slate-700 border border-slate-200';
                                      return (
                                        <div
                                          key={cmt.id}
                                          className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                                            isSelf
                                              ? 'border-slate-300 bg-[#F8FAFC]'
                                              : 'border-slate-200 bg-white'
                                          }`}
                                        >
                                          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              <span className="font-semibold text-[#0B192C]">
                                                {cmt.authorName}
                                              </span>
                                              {isSelf && (
                                                <span className="text-[10px] font-medium text-slate-500">
                                                  ({lang === 'vi' ? 'Bạn' : 'You'})
                                                </span>
                                              )}
                                              <span
                                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none ${roleStyle}`}
                                              >
                                                {COMMENT_ROLE_LABEL[cmt.authorRole]?.[lang] ||
                                                  cmt.authorRole}
                                              </span>
                                            </div>
                                            <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                                              {formatDeadlineShort(cmt.createdAtIso, lang)}
                                            </span>
                                          </div>
                                          <p className="text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                                            {cmt.text}
                                          </p>
                                        </div>
                                      );
                                    })
                                  )}
                                </div>

                                {/* Comment Composer */}
                                <div className="px-4 py-3 bg-[#F8FAFC] border-t border-slate-200">
                                  {canComment ? (
                                    <form
                                      onSubmit={(e) => void handleSubmitTicketComment(p, e)}
                                      className="space-y-2"
                                    >
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 mr-1">
                                          {lang === 'vi' ? 'Gắn nhãn nhanh:' : 'Quick tags:'}
                                        </span>
                                        {ROADBLOCK_QUICK_TAGS.map((tag) => {
                                          const label = tag[lang];
                                          return (
                                            <button
                                              key={label}
                                              type="button"
                                              onClick={() => insertRoadblockTag(p.id, label)}
                                              className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:border-[#0B192C] text-[11px] font-medium text-slate-700 cursor-pointer transition-colors"
                                            >
                                              {label.trim()}
                                            </button>
                                          );
                                        })}
                                      </div>

                                      <textarea
                                        rows={2}
                                        maxLength={400}
                                        value={commentDraft}
                                        onChange={(e) => {
                                          setCommentDrafts((prev) => ({
                                            ...prev,
                                            [p.id]: e.target.value,
                                          }));
                                          if (commentError) {
                                            setCommentErrors((prev) => ({
                                              ...prev,
                                              [p.id]: null,
                                            }));
                                          }
                                        }}
                                        onKeyDown={(e) => {
                                          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                                            e.preventDefault();
                                            void handleSubmitTicketComment(p);
                                          }
                                        }}
                                        placeholder={
                                          lang === 'vi'
                                            ? `Ghi nhận vướng mắc, yêu cầu hỗ trợ hoặc cập nhật tiến độ cho ${p.proposalCode}...`
                                            : `Log roadblocks, ask for support, or share progress on ${p.proposalCode}...`
                                        }
                                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B192C] resize-y"
                                      />

                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="text-[11px] text-slate-500">
                                          {commentError ? (
                                            <span className="text-[#C8102E] font-medium">
                                              {commentError}
                                            </span>
                                          ) : commentCount >= 20 ? (
                                            <span className="text-amber-800">
                                              {lang === 'vi'
                                                ? 'Đạt giới hạn 20 trao đổi gần nhất — bình luận mới sẽ thay thế mục cũ nhất.'
                                                : 'At 20-comment thread window — new replies rotate out the oldest entry.'}
                                            </span>
                                          ) : (
                                            <span>
                                              {lang === 'vi'
                                                ? 'Nhấn Ctrl/⌘ + Enter để gửi nhanh · Tự động lưu vết kiểm toán.'
                                                : 'Press Ctrl/⌘ + Enter to send · Automatically logged to audit trail.'}
                                            </span>
                                          )}
                                        </div>

                                        <div className="flex items-center gap-2.5">
                                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                                            {commentDraft.length}/400
                                          </span>
                                          <button
                                            type="submit"
                                            disabled={isPostingComment || !commentDraft.trim()}
                                            className="h-8 px-3.5 rounded-lg bg-[#0B192C] hover:bg-[#132844] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                          >
                                            {isPostingComment ? (
                                              <Loader2
                                                className="w-3.5 h-3.5 animate-spin"
                                                aria-hidden="true"
                                              />
                                            ) : (
                                              <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                            )}
                                            <span>
                                              {lang === 'vi' ? 'Gửi trao đổi' : 'Post Comment'}
                                            </span>
                                          </button>
                                        </div>
                                      </div>
                                    </form>
                                  ) : (
                                    <div className="flex items-center gap-2 text-xs text-slate-500">
                                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                      <span>
                                        {p.status === 'verified'
                                          ? lang === 'vi'
                                            ? 'Ticket đã được nghiệm thu và đóng vòng — luồng trao đổi ở chế độ chỉ đọc.'
                                            : 'This ticket is verified and closed — comment thread is read-only.'
                                          : lang === 'vi'
                                            ? 'Chỉ Quản lý Vận hành, Mentor phụ trách hoặc người gửi đề xuất mới có quyền bình luận.'
                                            : 'Only Operations Managers, the assigned mentor, or the ticket submitter can post comments.'}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
