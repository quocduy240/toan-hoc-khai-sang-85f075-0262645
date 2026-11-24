import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type DocumentData,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AuditLogRecord,
  EnrollmentRecord,
  EnrollmentStatus,
  KnowledgeProposalRecord,
  LearningRoadmapRecord,
  OpsRole,
  ProcessAiInsight,
  ProposalCategory,
  ProposalComment,
  ProposalOwnerRole,
  ProposalPriority,
  ProposalStatus,
  ProposalTriageResult,
  RoadmapCheckin,
  RoadmapMilestone,
  UserProfileRecord,
} from '../types/operations';

import type { CmsData } from '../types/app';

export const SUPER_ADMIN_EMAIL = 'duyvothucduong@gmail.com';
export const OFFICIAL_ADMIN_EMAIL = 'toankhaisang@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAIL = SUPER_ADMIN_EMAIL;
export const BOOTSTRAPPED_ADMIN_EMAILS = [SUPER_ADMIN_EMAIL, OFFICIAL_ADMIN_EMAIL] as const;

export function isSuperAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === SUPER_ADMIN_EMAIL
  );
}

export function isBootstrappedAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      BOOTSTRAPPED_ADMIN_EMAILS.includes(
        user.email.toLowerCase() as (typeof BOOTSTRAPPED_ADMIN_EMAILS)[number]
      )
  );
}

function clampString(value: string, minLen: number, maxLen: number, fallback: string): string {
  const trimmed = (value ?? '').trim();
  if (trimmed.length < minLen) {
    return fallback.slice(0, maxLen);
  }
  return trimmed.slice(0, maxLen);
}

function clampOptionalString(value: string, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function makeCode(prefix: string): string {
  const suffix = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  const stamp = String(Date.now()).slice(-4);
  return `${prefix}-${stamp}${suffix || 'X1'}`.slice(0, 32);
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length >= 8) {
    return value;
  }
  return new Date().toISOString();
}

export function addHoursIso(hours: number): string {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

export type SlaHealthStatus = 'closed' | 'on_track' | 'approaching' | 'overdue';

export interface SlaEvaluation {
  status: SlaHealthStatus;
  hoursDelta: number;
}

export function evaluateSla(slaDueAtIso: string, isClosed: boolean): SlaEvaluation {
  if (isClosed) {
    return { status: 'closed', hoursDelta: 0 };
  }
  const dueMs = Date.parse(slaDueAtIso);
  if (Number.isNaN(dueMs)) {
    return { status: 'on_track', hoursDelta: 24 };
  }
  const hoursDelta = (dueMs - Date.now()) / 3600000;
  if (hoursDelta < 0) {
    return { status: 'overdue', hoursDelta };
  }
  if (hoursDelta <= 6) {
    return { status: 'approaching', hoursDelta };
  }
  return { status: 'on_track', hoursDelta };
}

export interface AccountabilityRow {
  key: string;
  personName: string;
  roleLabel: string;
  ownerRole: 'admin' | 'teacher' | 'coordinator';
  assignedCount: number;
  completedCount: number;
  onTrackCount: number;
  approachingCount: number;
  overdueCount: number;
  onTimeRate: number;
  avgSatisfaction: number | null;
}

export function computeAccountabilityScorecards(
  enrollments: EnrollmentRecord[],
  roadmaps: LearningRoadmapRecord[],
  proposals: KnowledgeProposalRecord[]
): AccountabilityRow[] {
  const bucket = new Map<
    string,
    {
      personName: string;
      ownerRole: 'admin' | 'teacher' | 'coordinator';
      assignedCount: number;
      completedCount: number;
      onTrackCount: number;
      approachingCount: number;
      overdueCount: number;
      ratingSum: number;
      ratingCount: number;
    }
  >();

  function touch(personName: string, ownerRole: 'admin' | 'teacher' | 'coordinator') {
    const cleanName = personName.trim() || (ownerRole === 'admin' ? 'Quản trị Web' : ownerRole === 'teacher' ? 'Giáo viên Chuyên môn' : 'Giáo vụ Điều phối');
    const key = `${ownerRole}::${cleanName.toLowerCase()}`;
    let entry = bucket.get(key);
    if (!entry) {
      entry = {
        personName: cleanName,
        ownerRole,
        assignedCount: 0,
        completedCount: 0,
        onTrackCount: 0,
        approachingCount: 0,
        overdueCount: 0,
        ratingSum: 0,
        ratingCount: 0,
      };
      bucket.set(key, entry);
    }
    return entry;
  }

  for (const enr of enrollments) {
    const ownerRole: 'teacher' | 'coordinator' = enr.assignedTeacherName ? 'teacher' : 'coordinator';
    const entry = touch(enr.assignedTeacherName || 'Giáo vụ Tuyển sinh', ownerRole);
    entry.assignedCount += 1;
    const isClosed = enr.status === 'enrolled';
    if (isClosed) {
      entry.completedCount += 1;
      entry.onTrackCount += 1;
    } else {
      const sla = evaluateSla(enr.slaDueAtIso, false);
      if (sla.status === 'overdue') entry.overdueCount += 1;
      else if (sla.status === 'approaching') entry.approachingCount += 1;
      else entry.onTrackCount += 1;
    }
  }

  for (const rm of roadmaps) {
    const entry = touch(rm.teacherName, 'teacher');
    entry.assignedCount += 1;
    const isReviewed = rm.milestones.length > 0 && rm.milestones.every((m) => m.status === 'reviewed');
    const sla = evaluateSla(rm.slaDueAtIso, isReviewed);
    if (isReviewed) {
      entry.completedCount += 1;
      entry.onTrackCount += 1;
    } else if (sla.status === 'overdue') {
      entry.overdueCount += 1;
    } else if (sla.status === 'approaching') {
      entry.approachingCount += 1;
    } else {
      entry.onTrackCount += 1;
    }
  }

  for (const prop of proposals) {
    const entry = touch(prop.assigneeName, prop.ownerRole);
    entry.assignedCount += 1;
    const isClosed = prop.status === 'resolved' || prop.status === 'verified';
    if (isClosed) {
      entry.completedCount += 1;
      entry.onTrackCount += 1;
    } else {
      const sla = evaluateSla(prop.slaDueAtIso, false);
      if (sla.status === 'overdue') entry.overdueCount += 1;
      else if (sla.status === 'approaching') entry.approachingCount += 1;
      else entry.onTrackCount += 1;
    }
    if (prop.satisfactionRating >= 1 && prop.satisfactionRating <= 5) {
      entry.ratingSum += prop.satisfactionRating;
      entry.ratingCount += 1;
    }
  }

  const roleLabels: Record<'admin' | 'teacher' | 'coordinator', string> = {
    admin: 'Quản trị Web',
    teacher: 'Giáo viên',
    coordinator: 'Giáo vụ & Vận hành',
  };

  return Array.from(bucket.entries())
    .map(([key, item]) => {
      const nonOverdue = Math.max(0, item.assignedCount - item.overdueCount);
      const onTimeRate =
        item.assignedCount > 0 ? Math.round((nonOverdue / item.assignedCount) * 100) : 100;
      return {
        key,
        personName: item.personName,
        roleLabel: roleLabels[item.ownerRole],
        ownerRole: item.ownerRole,
        assignedCount: item.assignedCount,
        completedCount: item.completedCount,
        onTrackCount: item.onTrackCount,
        approachingCount: item.approachingCount,
        overdueCount: item.overdueCount,
        onTimeRate,
        avgSatisfaction:
          item.ratingCount > 0 ? Number((item.ratingSum / item.ratingCount).toFixed(1)) : null,
      };
    })
    .sort((a, b) => b.overdueCount - a.overdueCount || b.assignedCount - a.assignedCount);
}

// ============================================================================
// USER PROFILE & BOOTSTRAPPED ADMIN INITIALIZATION
// ============================================================================

function mapUserProfile(id: string, data: DocumentData): UserProfileRecord {
  return {
    uid: String(data.uid || id),
    displayName: String(data.displayName || 'Thành viên'),
    email: String(data.email || ''),
    role: (data.role as OpsRole) || 'applicant',
    linkedStudentIds: Array.isArray(data.linkedStudentIds)
      ? data.linkedStudentIds.map(String)
      : [],
    createdAtIso: timestampToIso(data.createdAt),
    updatedAtIso: timestampToIso(data.updatedAt),
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfileRecord> {
  const userRef = doc(db, 'users', user.uid);
  const isRootAdmin = isBootstrappedAdminUser(user);

  try {
    if (isRootAdmin) {
      const adminRef = doc(db, 'admins', user.uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid: user.uid,
          email: clampString(user.email || BOOTSTRAPPED_ADMIN_EMAIL, 5, 160, BOOTSTRAPPED_ADMIN_EMAIL),
          grantedBy: 'bootstrap',
          createdAt: serverTimestamp(),
        });
      }
    }

    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return mapUserProfile(snap.id, snap.data());
    }

    const defaultRole: OpsRole = isRootAdmin ? 'admin' : 'applicant';
    const displayName = clampString(
      user.displayName || user.email?.split('@')[0] || 'Thành viên mới',
      1,
      80,
      'Thành viên mới'
    );
    const email = clampString(user.email || 'user@example.com', 5, 160, 'user@example.com');

    await setDoc(userRef, {
      uid: user.uid,
      displayName,
      email,
      role: defaultRole,
      linkedStudentIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      displayName,
      email,
      role: defaultRole,
      linkedStudentIds: [],
      createdAtIso: new Date().toISOString(),
      updatedAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateUserRoleAndAudit(params: {
  actor: UserProfileRecord;
  targetUser: UserProfileRecord;
  nextRole: OpsRole;
  linkedStudentIds: string[];
}): Promise<void> {
  const { actor, targetUser, nextRole, linkedStudentIds } = params;
  const batch = writeBatch(db);
  const userRef = doc(db, 'users', targetUser.uid);
  const cleanLinks = linkedStudentIds
    .map((s) => s.trim())
    .filter((s) => /^[a-zA-Z0-9_-]{1,128}$/.test(s))
    .slice(0, 10);

  batch.update(userRef, {
    role: nextRole,
    linkedStudentIds: cleanLinks,
    updatedAt: serverTimestamp(),
  });

  const logId = makeDocId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    actorUid: actor.uid,
    actorName: clampString(actor.displayName, 1, 80, 'Quản trị'),
    actorRole: actor.role,
    actionType: 'USER_ROLE_UPDATED',
    targetCollection: 'users',
    targetId: targetUser.uid,
    summary: clampString(
      `Cập nhật vai trò tài khoản ${targetUser.displayName}: ${targetUser.role} → ${nextRole}`,
      3,
      260,
      'Cập nhật vai trò người dùng'
    ),
    previousState: targetUser.role,
    nextState: nextRole,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

// ============================================================================
// REAL-TIME ROLE-SAFE SUBSCRIPTIONS
// ============================================================================

function mapEnrollment(id: string, data: DocumentData): EnrollmentRecord {
  return {
    id,
    ticketCode: String(data.ticketCode || ''),
    applicantUid: String(data.applicantUid || ''),
    studentName: String(data.studentName || ''),
    grade: String(data.grade || ''),
    packageId: String(data.packageId || ''),
    packageTitle: String(data.packageTitle || ''),
    scheduleSlot: String(data.scheduleSlot || ''),
    phoneMasked: String(data.phoneMasked || ''),
    note: String(data.note || ''),
    status: (data.status as EnrollmentStatus) || 'new',
    assignedTeacherUid: String(data.assignedTeacherUid || ''),
    assignedTeacherName: String(data.assignedTeacherName || ''),
    slaDueAtIso: String(data.slaDueAtIso || addHoursIso(24)),
    roadmapId: String(data.roadmapId || ''),
    createdAtIso: timestampToIso(data.createdAt),
    updatedAtIso: timestampToIso(data.updatedAt),
  };
}

function mapRoadmap(id: string, data: DocumentData): LearningRoadmapRecord {
  return {
    id,
    studentUid: String(data.studentUid || ''),
    studentName: String(data.studentName || ''),
    parentUid: String(data.parentUid || ''),
    parentName: String(data.parentName || ''),
    teacherUid: String(data.teacherUid || ''),
    teacherName: String(data.teacherName || ''),
    grade: String(data.grade || ''),
    courseTitle: String(data.courseTitle || ''),
    enrollmentId: String(data.enrollmentId || ''),
    currentWeek: clampInt(Number(data.currentWeek || 1), 1, 52),
    masteryScore: clampInt(Number(data.masteryScore || 0), 0, 100),
    completionRate: clampInt(Number(data.completionRate || 0), 0, 100),
    milestones: Array.isArray(data.milestones) ? (data.milestones as RoadmapMilestone[]) : [],
    checkins: Array.isArray(data.checkins) ? (data.checkins as RoadmapCheckin[]) : [],
    parentAckAtIso: String(data.parentAckAtIso || ''),
    slaDueAtIso: String(data.slaDueAtIso || addHoursIso(24)),
    createdAtIso: timestampToIso(data.createdAt),
    updatedAtIso: timestampToIso(data.updatedAt),
  };
}

function mapProposal(id: string, data: DocumentData): KnowledgeProposalRecord {
  return {
    id,
    proposalCode: String(data.proposalCode || ''),
    submitterUid: String(data.submitterUid || ''),
    submitterName: String(data.submitterName || ''),
    submitterRole: (data.submitterRole as OpsRole) || 'applicant',
    category: (data.category as ProposalCategory) || 'webapp',
    title: String(data.title || ''),
    description: String(data.description || ''),
    priority: (data.priority as ProposalPriority) || 'P2',
    ownerRole: (data.ownerRole as ProposalOwnerRole) || 'admin',
    assigneeUid: String(data.assigneeUid || ''),
    assigneeName: String(data.assigneeName || ''),
    aiRationale: String(data.aiRationale || ''),
    slaDueAtIso: String(data.slaDueAtIso || addHoursIso(24)),
    status: (data.status as ProposalStatus) || 'triaged',
    resolutionNote: String(data.resolutionNote || ''),
    satisfactionRating: clampInt(Number(data.satisfactionRating || 0), 0, 5),
    comments: Array.isArray(data.comments) ? (data.comments as ProposalComment[]) : [],
    createdAtIso: timestampToIso(data.createdAt),
    updatedAtIso: timestampToIso(data.updatedAt),
  };
}

function mapAuditLog(id: string, data: DocumentData): AuditLogRecord {
  return {
    id,
    actorUid: String(data.actorUid || ''),
    actorName: String(data.actorName || ''),
    actorRole: (data.actorRole as OpsRole) || 'applicant',
    actionType: String(data.actionType || ''),
    targetCollection:
      (data.targetCollection as AuditLogRecord['targetCollection']) || 'knowledge_proposals',
    targetId: String(data.targetId || ''),
    summary: String(data.summary || ''),
    previousState: String(data.previousState || ''),
    nextState: String(data.nextState || ''),
    createdAtIso: timestampToIso(data.createdAt),
  };
}

function sortByCreatedDesc<T extends { createdAtIso: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
}

export function subscribeOperationsData(params: {
  user: User;
  profile: UserProfileRecord;
  onEnrollments: (items: EnrollmentRecord[]) => void;
  onRoadmaps: (items: LearningRoadmapRecord[]) => void;
  onProposals: (items: KnowledgeProposalRecord[]) => void;
  onAuditLogs: (items: AuditLogRecord[]) => void;
  onUsers: (items: UserProfileRecord[]) => void;
  onError: (err: Error) => void;
}): Unsubscribe {
  const { user, profile, onEnrollments, onRoadmaps, onProposals, onAuditLogs, onUsers, onError } =
    params;
  const unsubs: Unsubscribe[] = [];
  const fullAccess = isBootstrappedAdminUser(user);

  const reportError = (err: unknown, path: string) => {
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch (wrapped) {
      onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  // 1. Enrollments
  if (fullAccess) {
    unsubs.push(
      onSnapshot(
        collection(db, 'enrollments'),
        (snap) => {
          onEnrollments(sortByCreatedDesc(snap.docs.map((d) => mapEnrollment(d.id, d.data()))));
        },
        (err) => reportError(err, 'enrollments')
      )
    );
  } else {
    const byApplicant = new Map<string, EnrollmentRecord>();
    const byTeacher = new Map<string, EnrollmentRecord>();
    const emit = () => {
      const merged = new Map<string, EnrollmentRecord>([...byApplicant, ...byTeacher]);
      onEnrollments(sortByCreatedDesc(Array.from(merged.values())));
    };
    const attach = (
      field: 'applicantUid' | 'assignedTeacherUid',
      store: Map<string, EnrollmentRecord>
    ) => {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'enrollments'), where(field, '==', user.uid)),
          (snap: QuerySnapshot) => {
            store.clear();
            snap.docs.forEach((d) => store.set(d.id, mapEnrollment(d.id, d.data())));
            emit();
          },
          (err) => reportError(err, 'enrollments')
        )
      );
    };
    attach('applicantUid', byApplicant);
    attach('assignedTeacherUid', byTeacher);
  }

  // 2. Roadmaps
  if (fullAccess) {
    unsubs.push(
      onSnapshot(
        collection(db, 'roadmaps'),
        (snap) => {
          onRoadmaps(sortByCreatedDesc(snap.docs.map((d) => mapRoadmap(d.id, d.data()))));
        },
        (err) => reportError(err, 'roadmaps')
      )
    );
  } else {
    const maps = [
      new Map<string, LearningRoadmapRecord>(),
      new Map<string, LearningRoadmapRecord>(),
      new Map<string, LearningRoadmapRecord>(),
    ];
    const fields: Array<'studentUid' | 'parentUid' | 'teacherUid'> = [
      'studentUid',
      'parentUid',
      'teacherUid',
    ];
    const emit = () => {
      const merged = new Map<string, LearningRoadmapRecord>();
      maps.forEach((m) => m.forEach((v, k) => merged.set(k, v)));
      onRoadmaps(sortByCreatedDesc(Array.from(merged.values())));
    };
    fields.forEach((field, idx) => {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'roadmaps'), where(field, '==', user.uid)),
          (snap: QuerySnapshot) => {
            maps[idx].clear();
            snap.docs.forEach((d) => maps[idx].set(d.id, mapRoadmap(d.id, d.data())));
            emit();
          },
          (err) => reportError(err, 'roadmaps')
        )
      );
    });
  }

  // 3. Knowledge Proposals
  if (fullAccess) {
    unsubs.push(
      onSnapshot(
        collection(db, 'knowledge_proposals'),
        (snap) => {
          onProposals(sortByCreatedDesc(snap.docs.map((d) => mapProposal(d.id, d.data()))));
        },
        (err) => reportError(err, 'knowledge_proposals')
      )
    );
  } else {
    const bySubmitter = new Map<string, KnowledgeProposalRecord>();
    const byAssignee = new Map<string, KnowledgeProposalRecord>();
    const emit = () => {
      const merged = new Map<string, KnowledgeProposalRecord>([...bySubmitter, ...byAssignee]);
      onProposals(sortByCreatedDesc(Array.from(merged.values())));
    };
    unsubs.push(
      onSnapshot(
        query(collection(db, 'knowledge_proposals'), where('submitterUid', '==', user.uid)),
        (snap) => {
          bySubmitter.clear();
          snap.docs.forEach((d) => bySubmitter.set(d.id, mapProposal(d.id, d.data())));
          emit();
        },
        (err) => reportError(err, 'knowledge_proposals')
      )
    );
    unsubs.push(
      onSnapshot(
        query(collection(db, 'knowledge_proposals'), where('assigneeUid', '==', user.uid)),
        (snap) => {
          byAssignee.clear();
          snap.docs.forEach((d) => byAssignee.set(d.id, mapProposal(d.id, d.data())));
          emit();
        },
        (err) => reportError(err, 'knowledge_proposals')
      )
    );
  }

  // 4. Audit Logs
  if (fullAccess) {
    unsubs.push(
      onSnapshot(
        collection(db, 'audit_logs'),
        (snap) => {
          onAuditLogs(sortByCreatedDesc(snap.docs.map((d) => mapAuditLog(d.id, d.data()))));
        },
        (err) => reportError(err, 'audit_logs')
      )
    );
  } else {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'audit_logs'), where('actorUid', '==', user.uid)),
        (snap) => {
          onAuditLogs(sortByCreatedDesc(snap.docs.map((d) => mapAuditLog(d.id, d.data()))));
        },
        (err) => reportError(err, 'audit_logs')
      )
    );
  }

  // 5. Users (Bootstrapped Admin only)
  if (fullAccess) {
    unsubs.push(
      onSnapshot(
        collection(db, 'users'),
        (snap) => {
          onUsers(snap.docs.map((d) => mapUserProfile(d.id, d.data())));
        },
        (err) => reportError(err, 'users')
      )
    );
  } else {
    onUsers([profile]);
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

// ============================================================================
// ATOMIC MUTATIONS + IMMUTABLE AUDIT LOGS
// ============================================================================

export async function createEnrollmentAndAudit(params: {
  actor: UserProfileRecord;
  studentName: string;
  grade: string;
  packageId: string;
  packageTitle: string;
  scheduleSlot: string;
  phoneMasked: string;
  note: string;
  ticketCode?: string;
}): Promise<string> {
  const { actor } = params;
  const enrollmentId = makeDocId('enr');
  const rawCode = (params.ticketCode || makeCode('THKS'))
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32);
  const ticketCode = rawCode.length >= 4 ? rawCode : makeCode('THKS');

  const batch = writeBatch(db);
  batch.set(doc(db, 'enrollments', enrollmentId), {
    ticketCode,
    applicantUid: actor.uid,
    studentName: clampString(params.studentName, 2, 80, 'Học sinh mới'),
    grade: clampString(params.grade, 2, 40, 'Lớp 8'),
    packageId: clampString(params.packageId, 2, 60, 'secondary-mastery'),
    packageTitle: clampString(params.packageTitle, 2, 120, 'Đại số Bản chất & Chứng minh Hình học'),
    scheduleSlot: clampString(params.scheduleSlot, 2, 100, 'Tối 19:00 – 21:00'),
    phoneMasked: clampString(params.phoneMasked, 4, 32, '0900***000'),
    note: clampOptionalString(params.note, 400),
    status: 'new',
    assignedTeacherUid: '',
    assignedTeacherName: '',
    slaDueAtIso: addHoursIso(4),
    roadmapId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const logId = makeDocId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    actorUid: actor.uid,
    actorName: clampString(actor.displayName, 1, 80, 'Người đăng ký'),
    actorRole: actor.role,
    actionType: 'ENROLLMENT_CREATED',
    targetCollection: 'enrollments',
    targetId: enrollmentId,
    summary: clampString(
      `Tiếp nhận hồ sơ ${ticketCode} cho học sinh ${params.studentName} (${params.grade})`,
      3,
      260,
      'Tạo hồ sơ đăng ký đánh giá'
    ),
    previousState: 'none',
    nextState: 'new',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return enrollmentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `enrollments/${enrollmentId}`);
  }
}

export async function updateEnrollmentStatusAndAudit(params: {
  actor: UserProfileRecord;
  isAdmin: boolean;
  enrollment: EnrollmentRecord;
  nextStatus: EnrollmentStatus;
  assignedTeacherUid?: string;
  assignedTeacherName?: string;
  note?: string;
}): Promise<void> {
  const { actor, isAdmin, enrollment, nextStatus } = params;
  const batch = writeBatch(db);
  const enrRef = doc(db, 'enrollments', enrollment.id);

  if (isAdmin) {
    const teacherUid = clampOptionalString(
      params.assignedTeacherUid ?? enrollment.assignedTeacherUid,
      128
    );
    const teacherName = clampOptionalString(
      params.assignedTeacherName ?? enrollment.assignedTeacherName,
      80
    );
    batch.update(enrRef, {
      status: nextStatus,
      assignedTeacherUid: teacherUid,
      assignedTeacherName: teacherName,
      note: clampOptionalString(params.note ?? enrollment.note, 400),
      slaDueAtIso: nextStatus === 'enrolled' ? enrollment.slaDueAtIso : addHoursIso(24),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(enrRef, {
      status: nextStatus === 'assessing' ? 'assessing' : 'confirmed',
      note: clampOptionalString(params.note ?? enrollment.note, 400),
      updatedAt: serverTimestamp(),
    });
  }

  const logId = makeDocId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    actorUid: actor.uid,
    actorName: clampString(actor.displayName, 1, 80, 'Điều phối'),
    actorRole: actor.role,
    actionType: 'ENROLLMENT_STATUS_UPDATED',
    targetCollection: 'enrollments',
    targetId: enrollment.id,
    summary: clampString(
      `Hồ sơ ${enrollment.ticketCode} (${enrollment.studentName}): chuyển trạng thái ${enrollment.status} → ${nextStatus}`,
      3,
      260,
      'Cập nhật trạng thái hồ sơ'
    ),
    previousState: enrollment.status,
    nextState: nextStatus,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enrollments/${enrollment.id}`);
  }
}

export async function convertEnrollmentToRoadmapAndAudit(params: {
  actor: UserProfileRecord;
  enrollment: EnrollmentRecord;
  teacherUid: string;
  teacherName: string;
  parentName: string;
}): Promise<string> {
  const { actor, enrollment, teacherUid, teacherName, parentName } = params;
  const roadmapId = makeDocId('rm');
  const batch = writeBatch(db);

  const initialMilestones: RoadmapMilestone[] = [
    {
      id: 'ms-w1',
      week: 1,
      title: 'Đánh giá nền tảng & Sơ đồ hóa giả thiết',
      objective: 'Tự đọc đề và vẽ sơ đồ phân tích điều kiện bài toán trước khi tính toán.',
      assignmentTask: 'Hoàn thành 5 bài tập nhận diện giả thiết trên Gia sư AI 24/7.',
      status: 'pending',
      teacherFeedback: 'Đã khởi tạo từ buổi đánh giá đầu vào 1-1.',
      score: 0,
    },
    {
      id: 'ms-w2',
      week: 2,
      title: 'Kỹ thuật lập luận 2 chiều & Tự kiểm tra bước giải',
      objective: 'Giảm 50% lỗi bỏ sót điều kiện xác định và sai dấu khi biến đổi.',
      assignmentTask: 'Nộp 3 bài tự luận có giải thích lý do từng bước chuyển đổi.',
      status: 'pending',
      teacherFeedback: '',
      score: 0,
    },
  ];

  const initialCheckins: RoadmapCheckin[] = [
    {
      id: makeDocId('chk'),
      authorUid: actor.uid,
      authorName: clampString(actor.displayName, 1, 80, 'Quản trị'),
      authorRole: actor.role,
      message: `Kích hoạt lộ trình học tập minh bạch từ hồ sơ ${enrollment.ticketCode}. Giáo viên ${teacherName} phụ trách theo dõi hàng tuần.`,
      createdAtIso: new Date().toISOString(),
    },
  ];

  batch.set(doc(db, 'roadmaps', roadmapId), {
    studentUid: enrollment.applicantUid,
    studentName: clampString(enrollment.studentName, 2, 80, 'Học sinh'),
    parentUid: enrollment.applicantUid,
    parentName: clampString(parentName, 2, 80, `Phụ huynh ${enrollment.studentName}`),
    teacherUid: clampString(teacherUid, 1, 128, actor.uid),
    teacherName: clampString(teacherName, 2, 80, 'ThS. Trần Minh Khôi'),
    grade: clampString(enrollment.grade, 2, 40, 'Lớp 8'),
    courseTitle: clampString(enrollment.packageTitle, 2, 120, 'Đại số Bản chất & Chứng minh Hình học'),
    enrollmentId: enrollment.id,
    currentWeek: 1,
    masteryScore: 68,
    completionRate: 15,
    milestones: initialMilestones,
    checkins: initialCheckins,
    parentAckAtIso: '',
    slaDueAtIso: addHoursIso(48),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'enrollments', enrollment.id), {
    status: 'enrolled',
    assignedTeacherUid: clampString(teacherUid, 1, 128, actor.uid),
    assignedTeacherName: clampString(teacherName, 2, 80, 'ThS. Trần Minh Khôi'),
    roadmapId,
    updatedAt: serverTimestamp(),
  });

  const logId = makeDocId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    actorUid: actor.uid,
    actorName: clampString(actor.displayName, 1, 80, 'Quản trị'),
    actorRole: actor.role,
    actionType: 'ENROLLMENT_CONVERTED_TO_ROADMAP',
    targetCollection: 'roadmaps',
    targetId: roadmapId,
    summary: clampString(
      `Chuyển đổi hồ sơ ${enrollment.ticketCode} thành lộ trình học tập 2 chiều cho ${enrollment.studentName}`,
      3,
      260,
      'Tạo lộ trình học tập từ hồ sơ đăng ký'
    ),
    previousState: enrollment.status,
    nextState: 'enrolled',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return roadmapId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `roadmaps/${roadmapId}`);
  }
}

export async function updateRoadmapInteractionAndAudit(params: {
  actor: UserProfileRecord;
  effectiveRole: OpsRole;
  isAdmin: boolean;
  roadmap: LearningRoadmapRecord;
  nextMilestones?: RoadmapMilestone[];
  newCheckinMessage?: string;
  acknowledgeAsParent?: boolean;
  nextMasteryScore?: number;
  nextCurrentWeek?: number;
}): Promise<void> {
  const { actor, effectiveRole, isAdmin, roadmap } = params;
  const batch = writeBatch(db);
  const rmRef = doc(db, 'roadmaps', roadmap.id);

  const milestones = (params.nextMilestones ?? roadmap.milestones).slice(0, 12);
  const completedCount = milestones.filter((m) => m.status !== 'pending').length;
  const computedCompletion =
    milestones.length > 0 ? Math.round((completedCount / milestones.length) * 100) : roadmap.completionRate;

  const checkins = [...roadmap.checkins];
  if (params.newCheckinMessage && params.newCheckinMessage.trim().length > 0) {
    checkins.push({
      id: makeDocId('chk'),
      authorUid: actor.uid,
      authorName: clampString(actor.displayName, 1, 80, 'Thành viên'),
      authorRole: effectiveRole,
      message: clampString(params.newCheckinMessage, 1, 400, 'Đã cập nhật trao đổi'),
      createdAtIso: new Date().toISOString(),
    });
  }
  const boundedCheckins = checkins.slice(-25);

  let actionType = 'ROADMAP_UPDATED';
  let summary = `Cập nhật lộ trình học sinh ${roadmap.studentName}`;
  let previousState = `Tuần ${roadmap.currentWeek} · ${roadmap.completionRate}%`;
  let nextState = `Tuần ${params.nextCurrentWeek ?? roadmap.currentWeek} · ${computedCompletion}%`;

  if (params.acknowledgeAsParent) {
    const ackIso = new Date().toISOString();
    batch.update(rmRef, {
      checkins: boundedCheckins,
      parentAckAtIso: ackIso,
      updatedAt: serverTimestamp(),
    });
    actionType = 'PARENT_ACKNOWLEDGED_ROADMAP';
    summary = `Phụ huynh xác nhận đã xem tiến độ tuần ${roadmap.currentWeek} của ${roadmap.studentName}`;
    previousState = roadmap.parentAckAtIso ? 'acknowledged' : 'pending_ack';
    nextState = 'acknowledged';
  } else if (!isAdmin && effectiveRole === 'parent') {
    batch.update(rmRef, {
      checkins: boundedCheckins,
      parentAckAtIso: roadmap.parentAckAtIso,
      updatedAt: serverTimestamp(),
    });
    actionType = 'PARENT_FEEDBACK_POSTED';
    summary = `Phụ huynh gửi phản hồi 2 chiều trên lộ trình của ${roadmap.studentName}`;
  } else if (!isAdmin && effectiveRole === 'student') {
    batch.update(rmRef, {
      completionRate: clampInt(computedCompletion, 0, 100),
      milestones,
      checkins: boundedCheckins,
      updatedAt: serverTimestamp(),
    });
    actionType = 'STUDENT_UPDATED_MILESTONE';
    summary = `Học sinh ${roadmap.studentName} cập nhật tiến độ bài tập (${computedCompletion}%)`;
  } else {
    const masteryScore = clampInt(params.nextMasteryScore ?? roadmap.masteryScore, 0, 100);
    const currentWeek = clampInt(params.nextCurrentWeek ?? roadmap.currentWeek, 1, 52);
    batch.update(rmRef, {
      currentWeek,
      masteryScore,
      completionRate: clampInt(computedCompletion, 0, 100),
      milestones,
      checkins: boundedCheckins,
      slaDueAtIso: addHoursIso(72),
      updatedAt: serverTimestamp(),
    });
    actionType = 'TEACHER_REVIEWED_ROADMAP';
    summary = `Giáo viên cập nhật đánh giá năng lực (${masteryScore}/100) cho ${roadmap.studentName}`;
    nextState = `Tuần ${currentWeek} · Điểm ${masteryScore}`;
  }

  const logId = makeDocId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    actorUid: actor.uid,
    actorName: clampString(actor.displayName, 1, 80, 'Thành viên'),
    actorRole: effectiveRole,
    actionType,
    targetCollection: 'roadmaps',
    targetId: roadmap.id,
    summary: clampString(summary, 3, 260, 'Cập nhật lộ trình học tập'),
    previousState: clampOptionalString(previousState, 80),
    nextState: clampString(nextState, 1, 80, 'updated'),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `roadmaps/${roadmap.id}`);
  }
}

// ============================================================================
// KNOWLEDGE HUB & AI ROUTING
// ============================================================================

export async function requestAiProposalTriage(params: {
  title: string;
  description: string;
  submitterRole: OpsRole;
  preferredCategory?: ProposalCategory;
  lang: 'vi' | 'en';
}): Promise<ProposalTriageResult> {
  const res = await fetch('/api/ops/triage-proposal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as Partial<ProposalTriageResult> & { error?: string };
  if (!res.ok || !data.category || !data.priority || !data.ownerRole) {
    throw new Error(
      data.error ||
        'Dịch vụ AI phân loại đang tạm gián đoạn. Bạn vẫn có thể chọn phân nhóm thủ công để gửi đề xuất.'
    );
  }
  return {
    category: data.category,
    priority: data.priority,
    ownerRole: data.ownerRole,
    slaHours: Number(data.slaHours) || (data.priority === 'P1' ? 4 : data.priority === 'P2' ? 24 : 72),
    aiRationale: String(data.aiRationale || ''),
    recommendedNextStep: String(data.recommendedNextStep || ''),
  };
}

export interface CreatedProposalResult {
  id: string;
  proposalCode: string;
  slaDueAtIso: string;
}

export interface HighPriorityAlertDispatchResult {
  emailSent: boolean;
  provider:
    | 'resend'
    | 'not_configured'
    | 'resend_error'
    | 'deduplicated'
    | 'rate_limited'
    | 'network_error'
    | 'validation_error';
  recipientMasked: string;
  notice: string;
}

export async function createProposalAndAudit(params: {
  actor: UserProfileRecord;
  submitterRole: OpsRole;
  title: string;
  description: string;
  category: ProposalCategory;
  priority: ProposalPriority;
  ownerRole: ProposalOwnerRole;
  assigneeUid: string;
  assigneeName: string;
  slaHours: number;
  aiRationale: string;
}): Promise<CreatedProposalResult> {
  const { actor } = params;
  const proposalId = makeDocId('kb');
  const proposalCode = makeCode('KB');
  const slaDueAtIso = addHoursIso(Math.max(2, Math.min(168, params.slaHours || 24)));
  const batch = writeBatch(db);

  batch.set(doc(db, 'knowledge_proposals', proposalId), {
    proposalCode,
    submitterUid: actor.uid,
    submitterName: clampString(actor.displayName, 1, 80, 'Thành viên'),
    submitterRole: params.submitterRole,
    category: params.category,
    title: clampString(params.title, 4, 140, 'Đề xuất cải tiến vận hành'),
    description: clampString(params.description, 6, 1000, 'Nội dung đề xuất cải tiến hệ thống.'),
    priority: params.priority,
    ownerRole: params.ownerRole,
    assigneeUid: clampString(params.assigneeUid, 1, 128, actor.uid),
    assigneeName: clampString(params.assigneeName, 2, 80, 'Quản trị Web'),
    aiRationale: clampOptionalString(params.aiRationale, 400),
    slaDueAtIso,
    status: 'triaged',
    resolutionNote: '',
    satisfactionRating: 0,
    comments: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const logId = makeDocId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    actorUid: actor.uid,
    actorName: clampString(actor.displayName, 1, 80, 'Thành viên'),
    actorRole: params.submitterRole,
    actionType: 'PROPOSAL_SUBMITTED_AND_ROUTED',
    targetCollection: 'knowledge_proposals',
    targetId: proposalId,
    summary: clampString(
      `Gửi đề xuất ${proposalCode} (${params.priority} · ${params.category}) → phân luồng cho ${params.assigneeName}`,
      3,
      260,
      'Gửi đề xuất vào Kho Thông tin'
    ),
    previousState: 'none',
    nextState: `triaged:${params.priority}`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { id: proposalId, proposalCode, slaDueAtIso };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `knowledge_proposals/${proposalId}`);
  }
}

export async function dispatchHighPriorityTicketAlert(params: {
  actor: UserProfileRecord;
  submitterRole: OpsRole;
  proposalId: string;
  proposalCode: string;
  title: string;
  description: string;
  category: ProposalCategory;
  assigneeName: string;
  slaDueAtIso: string;
  pushDelivered: boolean;
}): Promise<HighPriorityAlertDispatchResult> {
  let result: HighPriorityAlertDispatchResult = {
    emailSent: false,
    provider: 'network_error',
    recipientMasked: 'du***@gmail.com',
    notice: 'Không thể kết nối máy chủ gửi email. Cảnh báo trong ứng dụng vẫn đã được kích hoạt.',
  };

  try {
    const res = await fetch('/api/ops/notify-high-priority', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        proposalCode: params.proposalCode,
        priority: 'P1',
        title: params.title,
        description: params.description,
        category: params.category,
        submitterName: params.actor.displayName,
        submitterRole: params.submitterRole,
        assigneeName: params.assigneeName,
        slaDueAtIso: params.slaDueAtIso,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as Partial<HighPriorityAlertDispatchResult> & {
      error?: string;
    };
    result = {
      emailSent: Boolean(data.emailSent),
      provider: (data.provider as HighPriorityAlertDispatchResult['provider']) || 'not_configured',
      recipientMasked: String(data.recipientMasked || 'du***@gmail.com'),
      notice: String(data.notice || data.error || result.notice),
    };
  } catch {
    // Keep graceful fallback result when offline/transient network error
  }

  // Record immutable audit trail for high-priority alert dispatch
  const channels: string[] = [];
  if (result.emailSent) channels.push(`Email→${result.recipientMasked}`);
  if (params.pushDelivered) channels.push('Push trình duyệt');
  channels.push('Toast Cổng Vận Hành');

  const emailNote = result.emailSent
    ? `Email đã gửi tới ${result.recipientMasked}`
    : result.provider === 'not_configured'
      ? 'Email chờ cấu hình RESEND_API_KEY'
      : 'Email chưa gửi được';

  const summary = clampString(
    `Cảnh báo khẩn ticket P1 ${params.proposalCode}: ${emailNote} · ${
      params.pushDelivered ? 'Đã bắn Push trình duyệt' : 'Đã hiển thị cảnh báo khẩn trong cổng'
    }`,
    3,
    260,
    'Đã kích hoạt cảnh báo ticket ưu tiên Cao (P1)'
  );

  const nextState = clampString(
    result.emailSent
      ? params.pushDelivered
        ? 'alert:email+push'
        : 'alert:email+inapp'
      : params.pushDelivered
        ? 'alert:push+inapp'
        : 'alert:inapp',
    1,
    80,
    'alert:inapp'
  );

  try {
    const logId = makeDocId('log');
    await setDoc(doc(db, 'audit_logs', logId), {
      actorUid: params.actor.uid,
      actorName: clampString(params.actor.displayName, 1, 80, 'Thành viên'),
      actorRole: params.submitterRole,
      actionType: 'HIGH_PRIORITY_ALERT_DISPATCHED',
      targetCollection: 'knowledge_proposals',
      targetId: clampString(params.proposalId, 1, 128, params.proposalCode),
      summary: clampString(`${summary} [${channels.join(' · ')}]`, 3, 260, summary),
      previousState: 'triaged:P1',
      nextState,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('High-priority alert audit log skipped:', err);
  }

  return result;
}

export async function updateProposalActionAndAudit(params: {
  actor: UserProfileRecord;
  effectiveRole: OpsRole;
  isAdmin: boolean;
  proposal: KnowledgeProposalRecord;
  mode: 'progress' | 'resolve' | 'verify' | 'comment';
  resolutionNote?: string;
  commentText?: string;
  satisfactionRating?: number;
}): Promise<void> {
  const { actor, effectiveRole, proposal, mode } = params;
  const batch = writeBatch(db);
  const propRef = doc(db, 'knowledge_proposals', proposal.id);

  const comments = [...proposal.comments];
  if (params.commentText && params.commentText.trim().length > 0) {
    comments.push({
      id: makeDocId('cmt'),
      authorUid: actor.uid,
      authorName: clampString(actor.displayName, 1, 80, 'Thành viên'),
      authorRole: effectiveRole,
      text: clampString(params.commentText, 1, 400, 'Đã phản hồi'),
      createdAtIso: new Date().toISOString(),
    });
  }
  const boundedComments = comments.slice(-20);

  let nextStatus: ProposalStatus = proposal.status;
  let actionType = 'PROPOSAL_COMMENTED';
  let summary = `Trao đổi 2 chiều trên đề xuất ${proposal.proposalCode}`;

  if (mode === 'progress') {
    nextStatus = 'in_progress';
    actionType = 'PROPOSAL_IN_PROGRESS';
    summary = `${actor.displayName} bắt đầu xử lý đề xuất ${proposal.proposalCode}`;
    batch.update(propRef, {
      status: 'in_progress',
      resolutionNote: clampOptionalString(params.resolutionNote ?? proposal.resolutionNote, 600),
      comments: boundedComments,
      updatedAt: serverTimestamp(),
    });
  } else if (mode === 'resolve') {
    nextStatus = 'resolved';
    actionType = 'PROPOSAL_RESOLVED';
    const note = clampString(
      params.resolutionNote || 'Đã hoàn tất xử lý và cập nhật quy trình.',
      3,
      600,
      'Đã hoàn tất xử lý.'
    );
    summary = `Hoàn tất xử lý đề xuất ${proposal.proposalCode}: ${note.slice(0, 120)}`;
    batch.update(propRef, {
      status: 'resolved',
      resolutionNote: note,
      comments: boundedComments,
      updatedAt: serverTimestamp(),
    });
  } else if (mode === 'verify') {
    nextStatus = 'verified';
    actionType = 'PROPOSAL_VERIFIED_CLOSED_LOOP';
    const rating = clampInt(params.satisfactionRating ?? 5, 1, 5);
    summary = `Người gửi nghiệm thu đề xuất ${proposal.proposalCode} với mức hài lòng ${rating}/5 sao`;
    batch.update(propRef, {
      status: 'verified',
      satisfactionRating: rating,
      comments: boundedComments,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(propRef, {
      comments: boundedComments,
      updatedAt: serverTimestamp(),
    });
  }

  const logId = makeDocId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    actorUid: actor.uid,
    actorName: clampString(actor.displayName, 1, 80, 'Thành viên'),
    actorRole: effectiveRole,
    actionType,
    targetCollection: 'knowledge_proposals',
    targetId: proposal.id,
    summary: clampString(summary, 3, 260, 'Cập nhật đề xuất'),
    previousState: proposal.status,
    nextState: nextStatus,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `knowledge_proposals/${proposal.id}`);
  }
}

export async function fetchProcessAiInsights(params: {
  metricsSummary: string;
  proposalTitles: string[];
  lang: 'vi' | 'en';
}): Promise<ProcessAiInsight> {
  const res = await fetch('/api/ops/process-insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as Partial<ProcessAiInsight> & { error?: string };
  if (!res.ok || !data.executiveSummary) {
    throw new Error(
      data.error || 'Chưa thể tổng hợp phân tích AI quy trình lúc này. Vui lòng thử lại sau.'
    );
  }
  return {
    executiveSummary: String(data.executiveSummary),
    bottlenecks: Array.isArray(data.bottlenecks) ? data.bottlenecks : [],
    webappImprovements: Array.isArray(data.webappImprovements) ? data.webappImprovements : [],
    teachingImprovements: Array.isArray(data.teachingImprovements) ? data.teachingImprovements : [],
  };
}

export const SLA_SAMPLE_PROPOSAL_CODES = [
  'KB-901A',
  'KB-902B',
  'KB-903C',
  'KB-904D',
  'KB-905E',
  'KB-906F',
  'KB-907G',
  'KB-908H',
] as const;

function buildSampleProposalsSeed(actor: UserProfileRecord) {
  const adminName = clampString(actor.displayName, 2, 80, 'Quản trị Web');
  return [
    {
      id: makeDocId('kb'),
      proposalCode: 'KB-901A',
      submitterRole: 'parent' as OpsRole,
      submitterName: 'Chị Đặng Thu Hà (PH Thảo Vy)',
      category: 'webapp' as ProposalCategory,
      title: 'Bổ sung nút tải nhanh lịch học tuần kế tiếp ngay trên giao diện di động',
      description:
        'Khi xem báo cáo tiến độ của con trên điện thoại, phụ huynh muốn có nút lưu nhanh lịch buổi học tiếp theo và bài tập cần nhắc con mà không cần chụp màn hình.',
      priority: 'P1' as ProposalPriority,
      ownerRole: 'admin' as ProposalOwnerRole,
      assigneeName: adminName,
      aiRationale:
        'Tác động trực tiếp trải nghiệm phụ huynh trên mobile và tỷ lệ theo dõi bài tập đúng hạn.',
      slaDueAtIso: addHoursIso(-1.5), // Overdue P1 in_progress
      status: 'in_progress' as ProposalStatus,
      resolutionNote: 'Đang thiết kế khối tóm tắt lịch tuần đồng bộ với lộ trình 2 chiều.',
      satisfactionRating: 0,
    },
    {
      id: makeDocId('kb'),
      proposalCode: 'KB-902B',
      submitterRole: 'teacher' as OpsRole,
      submitterName: 'ThS. Trần Minh Khôi (Giáo viên)',
      category: 'pedagogy' as ProposalCategory,
      title: 'Thêm bộ 5 bài tập phân tích ngược Hình học lớp 8 có gợi ý bậc 1 nhẹ hơn',
      description:
        'Nhiều học sinh mới chuyển từ học thuộc sang tư duy chứng minh còn bỡ ngỡ ở câu gợi mở đầu tiên. Đề xuất tách gợi ý bậc 1 thành câu hỏi nhận diện dữ kiện.',
      priority: 'P2' as ProposalPriority,
      ownerRole: 'teacher' as ProposalOwnerRole,
      assigneeName: 'ThS. Trần Minh Khôi',
      aiRationale:
        'Cải tiến trực tiếp hiệu quả sư phạm Socratic và giảm tỷ lệ học sinh bỏ dở bài tập.',
      slaDueAtIso: addHoursIso(18),
      status: 'resolved' as ProposalStatus, // Completed (awaiting verification)
      resolutionNote: 'Đã biên soạn 5 bài mẫu và cập nhật kịch bản gợi mở bậc 1 trên kho bài giảng.',
      satisfactionRating: 0,
    },
    {
      id: makeDocId('kb'),
      proposalCode: 'KB-903C',
      submitterRole: 'student' as OpsRole,
      submitterName: 'Lê Hoàng Gia Bảo (Học sinh)',
      category: 'pedagogy' as ProposalCategory,
      title: 'Đề xuất bổ sung chế độ bấm giờ 15 phút cho bài luyện tốc độ Đạo hàm',
      description:
        'Khi tự luyện câu vận dụng cao buổi tối, em muốn có bộ đếm giờ 15 phút để rèn tâm lý phòng thi THPT Quốc gia.',
      priority: 'P2' as ProposalPriority,
      ownerRole: 'admin' as ProposalOwnerRole,
      assigneeName: adminName,
      aiRationale: 'Nâng cao hiệu quả tự học 24/7 cho khối lớp 11–12 luyện thi.',
      slaDueAtIso: addHoursIso(4.5), // Approaching SLA, Pending Review (triaged)
      status: 'triaged' as ProposalStatus,
      resolutionNote: '',
      satisfactionRating: 0,
    },
    {
      id: makeDocId('kb'),
      proposalCode: 'KB-904D',
      submitterRole: 'applicant' as OpsRole,
      submitterName: 'Anh Nguyễn Văn Nam (Người đăng ký)',
      category: 'care_ops' as ProposalCategory,
      title: 'Gửi sẵn tài liệu chuẩn bị trước 24h cho buổi đánh giá năng lực 1-1',
      description:
        'Phụ huynh đăng ký mới thường chưa biết cần chuẩn bị vở, bút hay máy tính bảng khi đánh giá Zoom. Gửi checklist ngắn trước 24h sẽ giúp buổi học suôn sẻ hơn.',
      priority: 'P3' as ProposalPriority,
      ownerRole: 'coordinator' as ProposalOwnerRole,
      assigneeName: 'Giáo vụ Tuyển sinh',
      aiRationale: 'Tối ưu quy trình tiếp nhận đầu vào và giảm tỷ lệ trễ giờ buổi đánh giá 1-1.',
      slaDueAtIso: addHoursIso(48),
      status: 'verified' as ProposalStatus, // Completed & verified 5/5
      resolutionNote: 'Đã bổ sung tin nhắn checklist tự động gửi qua Zalo OA trước 24h.',
      satisfactionRating: 5,
    },
    {
      id: makeDocId('kb'),
      proposalCode: 'KB-905E',
      submitterRole: 'parent' as OpsRole,
      submitterName: 'Anh Lê Quốc Hùng (PH Gia Bảo)',
      category: 'schedule_tuition' as ProposalCategory,
      title: 'Tự động gửi thông báo xác nhận đổi lịch học bù và bảng đối soát học phí tháng',
      description:
        'Khi học sinh xin đổi buổi học sang cuối tuần, phụ huynh muốn nhận xác nhận lịch mới kèm số buổi còn lại trong kỳ ngay trên Cổng Vận Hành.',
      priority: 'P2' as ProposalPriority,
      ownerRole: 'coordinator' as ProposalOwnerRole,
      assigneeName: 'Giáo vụ Tuyển sinh',
      aiRationale: 'Tăng tính minh bạch lịch học bù và đối soát học phí hai chiều cho phụ huynh.',
      slaDueAtIso: addHoursIso(16), // On track, Pending Review (new)
      status: 'new' as ProposalStatus,
      resolutionNote: '',
      satisfactionRating: 0,
    },
    {
      id: makeDocId('kb'),
      proposalCode: 'KB-906F',
      submitterRole: 'student' as OpsRole,
      submitterName: 'Phạm Thảo Vy (Học sinh)',
      category: 'webapp' as ProposalCategory,
      title: 'Lưu sổ tay các lỗi sai thường gặp theo từng chuyên đề Hình học lớp 7',
      description:
        'Em muốn có mục tổng hợp lại các lỗi chứng minh tam giác bằng nhau mà cô đã sửa trong tháng để xem lại nhanh trước bài kiểm tra giữa kỳ.',
      priority: 'P3' as ProposalPriority,
      ownerRole: 'admin' as ProposalOwnerRole,
      assigneeName: adminName,
      aiRationale: 'Cá nhân hóa ôn tập lỗ hổng kiến thức giúp học sinh tránh lặp lại lỗi trình bày.',
      slaDueAtIso: addHoursIso(46), // On track, In Progress
      status: 'in_progress' as ProposalStatus,
      resolutionNote: 'Đang tổng hợp mẫu thẻ ghi nhớ lỗi sai gắn trực tiếp vào từng cột mốc tuần.',
      satisfactionRating: 0,
    },
    {
      id: makeDocId('kb'),
      proposalCode: 'KB-907G',
      submitterRole: 'teacher' as OpsRole,
      submitterName: 'Cô Phạm Bảo Ngọc (Giáo viên)',
      category: 'pedagogy' as ProposalCategory,
      title: 'Bổ sung minh họa 3 bước dựng đường phụ tam giác cân cho nhóm lớp 7 tăng cường',
      description:
        'Trong buổi học tối nay, học sinh nhóm nền tảng cần hình vẽ tách từng bước để tự nhận ra trục đối xứng trước khi viết lời giải đầy đủ.',
      priority: 'P1' as ProposalPriority,
      ownerRole: 'teacher' as ProposalOwnerRole,
      assigneeName: 'Cô Phạm Bảo Ngọc',
      aiRationale: 'Cần cập nhật gấp trước ca học kế tiếp để đảm bảo hiệu quả giảng dạy lớp 7.',
      slaDueAtIso: addHoursIso(-0.8), // Overdue P1, Pending Review (triaged)
      status: 'triaged' as ProposalStatus,
      resolutionNote: '',
      satisfactionRating: 0,
    },
    {
      id: makeDocId('kb'),
      proposalCode: 'KB-908H',
      submitterRole: 'applicant' as OpsRole,
      submitterName: 'Chị Nguyễn Thu Trang (PH Trần Khánh Linh)',
      category: 'care_ops' as ProposalCategory,
      title: 'Xuất phiếu nhận xét năng lực đầu vào bản PDF sau buổi đánh giá 1-1',
      description:
        'Sau buổi đánh giá mục tiêu thi chuyên Toán lớp 10 của Khánh Linh, gia đình muốn tải bản tổng hợp điểm mạnh và lộ trình dự kiến để lưu trữ.',
      priority: 'P2' as ProposalPriority,
      ownerRole: 'coordinator' as ProposalOwnerRole,
      assigneeName: 'Giáo vụ Tuyển sinh',
      aiRationale: 'Nâng cao chất lượng tư vấn chuyên sâu và tỷ lệ chuyển đổi nhập học lớp 9.',
      slaDueAtIso: addHoursIso(3.2), // Approaching SLA, In Progress
      status: 'in_progress' as ProposalStatus,
      resolutionNote: 'Đang hoàn thiện biểu mẫu nhận xét năng lực 1-1 chuẩn hóa cho khối lớp 9.',
      satisfactionRating: 0,
    },
  ];
}

export async function supplementSampleProposals(
  actor: UserProfileRecord,
  existingProposalCodes: string[]
): Promise<number> {
  const existingSet = new Set(existingProposalCodes.map((c) => c.trim().toUpperCase()));
  const missing = buildSampleProposalsSeed(actor).filter(
    (item) => !existingSet.has(item.proposalCode.toUpperCase())
  );

  if (missing.length === 0) return 0;

  const batch = writeBatch(db);
  for (const p of missing) {
    batch.set(doc(db, 'knowledge_proposals', p.id), {
      proposalCode: p.proposalCode,
      submitterUid: actor.uid,
      submitterName: p.submitterName,
      submitterRole: p.submitterRole,
      category: p.category,
      title: p.title,
      description: p.description,
      priority: p.priority,
      ownerRole: p.ownerRole,
      assigneeUid: actor.uid,
      assigneeName: p.assigneeName,
      aiRationale: p.aiRationale,
      slaDueAtIso: p.slaDueAtIso,
      status: p.status,
      resolutionNote: p.resolutionNote,
      satisfactionRating: p.satisfactionRating,
      comments: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const logId = makeDocId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    actorUid: actor.uid,
    actorName: clampString(actor.displayName, 1, 80, 'Quản trị Web'),
    actorRole: 'admin',
    actionType: 'SLA_PROPOSALS_SUPPLEMENTED',
    targetCollection: 'knowledge_proposals',
    targetId: missing[0].id,
    summary: clampString(
      `Bổ sung ${missing.length} đề xuất SLA đủ trạng thái (${missing.map((m) => m.proposalCode).join(', ')}).`,
      3,
      260,
      'Bổ sung đề xuất SLA mẫu'
    ),
    previousState: `${existingProposalCodes.length}_proposals`,
    nextState: `${existingProposalCodes.length + missing.length}_proposals`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return missing.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'knowledge_proposals/supplement');
  }
}

// ============================================================================
// ADMIN 1-CLICK SAMPLE OPERATIONS DATA SEEDER (REAL FIRESTORE DOCUMENTS)
// ============================================================================

export async function seedSampleOperationsData(actor: UserProfileRecord): Promise<void> {
  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();

  const enr1Id = makeDocId('enr');
  const enr2Id = makeDocId('enr');
  const enr3Id = makeDocId('enr');
  const rm1Id = makeDocId('rm');
  const rm2Id = makeDocId('rm');

  // 3 realistic admissions records spanning overdue, approaching SLA, and enrolled
  batch.set(doc(db, 'enrollments', enr1Id), {
    ticketCode: 'THKS-2645A',
    applicantUid: actor.uid,
    studentName: 'Nguyễn Minh Quân',
    grade: 'Lớp 8',
    packageId: 'secondary-mastery',
    packageTitle: 'Đại số Bản chất & Chứng minh Hình học',
    scheduleSlot: 'Tối 19:00 – 21:00 (Linh hoạt qua Zoom / Tại lớp)',
    phoneMasked: '0912***678',
    note: 'Con hay lúng túng phần vẽ đường phụ hình bình hành, mong muốn đánh giá trong tuần này.',
    status: 'new',
    assignedTeacherUid: actor.uid,
    assignedTeacherName: 'Cô Phạm Bảo Ngọc',
    slaDueAtIso: addHoursIso(-2.5), // Overdue SLA for alert testing
    roadmapId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'enrollments', enr2Id), {
    ticketCode: 'THKS-2645B',
    applicantUid: actor.uid,
    studentName: 'Trần Khánh Linh',
    grade: 'Lớp 9',
    packageId: 'secondary-mastery',
    packageTitle: 'Đại số Bản chất & Chứng minh Hình học',
    scheduleSlot: 'Sáng 08:30 – 11:00 (Thứ 7 / CN)',
    phoneMasked: '0983***219',
    note: 'Mục tiêu thi chuyên Toán lớp 10, cần đo lường năng lực lập luận hệ phương trình.',
    status: 'assessing',
    assignedTeacherUid: actor.uid,
    assignedTeacherName: 'ThS. Trần Minh Khôi',
    slaDueAtIso: addHoursIso(3.5), // Approaching SLA warning
    roadmapId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'enrollments', enr3Id), {
    ticketCode: 'THKS-2645C',
    applicantUid: actor.uid,
    studentName: 'Lê Hoàng Gia Bảo',
    grade: 'Lớp 11',
    packageId: 'highschool-calculus',
    packageTitle: 'Tư duy Giải tích & Luyện thi THPT Quốc gia',
    scheduleSlot: 'Chiều 15:00 – 17:30 (Trong tuần)',
    phoneMasked: '0904***881',
    note: 'Đã hoàn tất đánh giá 1-1 và nhập học chính thức.',
    status: 'enrolled',
    assignedTeacherUid: actor.uid,
    assignedTeacherName: 'ThS. Trần Minh Khôi',
    slaDueAtIso: addHoursIso(24),
    roadmapId: rm1Id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2 live 2-way learning roadmaps
  batch.set(doc(db, 'roadmaps', rm1Id), {
    studentUid: actor.uid,
    studentName: 'Lê Hoàng Gia Bảo',
    parentUid: actor.uid,
    parentName: 'Anh Lê Quốc Hùng (PH Gia Bảo)',
    teacherUid: actor.uid,
    teacherName: 'ThS. Trần Minh Khôi',
    grade: 'Lớp 11',
    courseTitle: 'Tư duy Giải tích & Luyện thi THPT Quốc gia',
    enrollmentId: enr3Id,
    currentWeek: 6,
    masteryScore: 86,
    completionRate: 75,
    milestones: [
      {
        id: 'ms-1',
        week: 5,
        title: 'Bản chất Đạo hàm & Tiếp tuyến đồ thị',
        objective: 'Giải thích ý nghĩa hình học của hệ số góc tiếp tuyến thay vì thuộc công thức.',
        assignmentTask: 'Hoàn thành 4 bài phân tích cực trị đồ thị hàm bậc 3.',
        status: 'reviewed',
        teacherFeedback: 'Gia Bảo lập luận chặt chẽ, đã tự phát hiện lỗi dấu đạo hàm cấp 1.',
        score: 90,
      },
      {
        id: 'ms-2',
        week: 6,
        title: 'Ứng dụng Đạo hàm xét tính đơn điệu có tham số m',
        objective: 'Cô lập tham số m và kiểm tra điều kiện dấu bằng tại hữu hạn điểm.',
        assignmentTask: 'Nộp 5 câu vận dụng cao trên Gia sư AI 24/7 trước Thứ 6.',
        status: 'submitted',
        teacherFeedback: 'Chờ giáo viên chấm chi tiết phần biện luận biên.',
        score: 82,
      },
    ],
    checkins: [
      {
        id: 'chk-seed-1',
        authorUid: actor.uid,
        authorName: 'ThS. Trần Minh Khôi',
        authorRole: 'teacher',
        message:
          'Tuần này Gia Bảo tiến bộ rõ rệt ở bước vẽ bảng biến thiên. Đã giao thêm 2 bài cô lập tham số m.',
        createdAtIso: nowIso,
      },
      {
        id: 'chk-seed-2',
        authorUid: actor.uid,
        authorName: 'Anh Lê Quốc Hùng (PH Gia Bảo)',
        authorRole: 'parent',
        message:
          'Cảm ơn thầy Khôi, gia đình đã xem báo cáo tuần và nhắc con ôn kỹ phần biện luận điều kiện biên.',
        createdAtIso: nowIso,
      },
    ],
    parentAckAtIso: nowIso,
    slaDueAtIso: addHoursIso(30),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'roadmaps', rm2Id), {
    studentUid: actor.uid,
    studentName: 'Phạm Thảo Vy',
    parentUid: actor.uid,
    parentName: 'Chị Đặng Thu Hà (PH Thảo Vy)',
    teacherUid: actor.uid,
    teacherName: 'Cô Phạm Bảo Ngọc',
    grade: 'Lớp 7',
    courseTitle: 'Đại số Bản chất & Chứng minh Hình học',
    enrollmentId: '',
    currentWeek: 4,
    masteryScore: 78,
    completionRate: 50,
    milestones: [
      {
        id: 'ms-3',
        week: 3,
        title: 'Chứng minh hai tam giác bằng nhau theo sơ đồ ngược',
        objective: 'Viết sơ đồ phân tích từ kết luận ngược về giả thiết trước khi trình bày.',
        assignmentTask: 'Hoàn thành 3 bài vẽ hình và lập dàn ý chứng minh.',
        status: 'reviewed',
        teacherFeedback: 'Trình bày sạch đẹp, cần ghi rõ căn cứ góc đối đỉnh.',
        score: 80,
      },
      {
        id: 'ms-4',
        week: 4,
        title: 'Tính chất tam giác cân & đường trung trực',
        objective: 'Nhận diện trục đối xứng để chọn đường phụ hợp lý.',
        assignmentTask: 'Làm 4 bài tập tương tác trong Phòng Thực hành Hình học.',
        status: 'pending',
        teacherFeedback: '',
        score: 0,
      },
    ],
    checkins: [
      {
        id: 'chk-seed-3',
        authorUid: actor.uid,
        authorName: 'Phạm Thảo Vy',
        authorRole: 'student',
        message:
          'Cô ơi bài số 3 phần đường trung trực con hơi phân vân nên kẻ đường cao hay trung tuyến ạ?',
        createdAtIso: nowIso,
      },
    ],
    parentAckAtIso: '',
    slaDueAtIso: addHoursIso(4),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 8 routed Knowledge Proposals spanning all categories, priorities, SLA buckets & statuses
  const proposalsSeed = buildSampleProposalsSeed(actor);

  for (const p of proposalsSeed) {
    batch.set(doc(db, 'knowledge_proposals', p.id), {
      proposalCode: p.proposalCode,
      submitterUid: actor.uid,
      submitterName: p.submitterName,
      submitterRole: p.submitterRole,
      category: p.category,
      title: p.title,
      description: p.description,
      priority: p.priority,
      ownerRole: p.ownerRole,
      assigneeUid: actor.uid,
      assigneeName: p.assigneeName,
      aiRationale: p.aiRationale,
      slaDueAtIso: p.slaDueAtIso,
      status: p.status,
      resolutionNote: p.resolutionNote,
      satisfactionRating: p.satisfactionRating,
      comments: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Initial immutable audit log entries
  const seedLogId = makeDocId('log');
  batch.set(doc(db, 'audit_logs', seedLogId), {
    actorUid: actor.uid,
    actorName: clampString(actor.displayName, 1, 80, 'Quản trị Web'),
    actorRole: 'admin',
    actionType: 'OPERATIONS_WORKSPACE_INITIALIZED',
    targetCollection: 'knowledge_proposals',
    targetId: proposalsSeed[0].id,
    summary:
      'Khởi tạo bộ dữ liệu vận hành mẫu gồm 3 hồ sơ tuyển sinh, 2 lộ trình học tập 2 chiều và 8 đề xuất SLA đầy đủ trạng thái.',
    previousState: 'empty',
    nextState: 'seeded_active',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'operations/seed');
  }
}

export function subscribeSiteCms(
  onUpdate: (cms: CmsData | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const cmsRef = doc(db, 'site_cms', 'main');
  return onSnapshot(
    cmsRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      const mapped: CmsData = {
        brandName: typeof d.brandName === 'string' ? d.brandName : 'Toán Học Khai Sáng',
        brandShortName: typeof d.brandShortName === 'string' ? d.brandShortName : 'TKS',
        domain: typeof d.domain === 'string' ? d.domain : 'toankhaisang.app',
        sloganVi: typeof d.sloganVi === 'string' ? d.sloganVi : 'Trao Trí Thức - Gửi Yêu Thương',
        sloganEn:
          typeof d.sloganEn === 'string'
            ? d.sloganEn
            : 'Trao Trí Thức - Gửi Yêu Thương · Sharing Knowledge, Sending Love',
        philosophyVi:
          typeof d.philosophyVi === 'string'
            ? d.philosophyVi
            : 'Khai sáng cho trẻ - Hạnh phúc của thầy.',
        philosophyEn:
          typeof d.philosophyEn === 'string'
            ? d.philosophyEn
            : 'Enlightening the child — The joy of the teacher.',
        announcementVi: String(d.announcementVi ?? ''),
        announcementEn: String(d.announcementEn ?? ''),
        heroHeadlineVi: String(d.heroHeadlineVi ?? ''),
        heroHeadlineEn: String(d.heroHeadlineEn ?? ''),
        heroSubheadVi: String(d.heroSubheadVi ?? ''),
        heroSubheadEn: String(d.heroSubheadEn ?? ''),
        courses: Array.isArray(d.courses) ? (d.courses as CmsData['courses']) : [],
        faculty: Array.isArray(d.faculty) ? (d.faculty as CmsData['faculty']) : undefined,
        faqs: Array.isArray(d.faqs) ? (d.faqs as CmsData['faqs']) : [],
        articles: Array.isArray(d.articles) ? (d.articles as CmsData['articles']) : [],
        seo: (d.seo as CmsData['seo']) || {
          metaTitle: 'Toán Học Khai Sáng (TKS) — Trao Trí Thức - Gửi Yêu Thương',
          metaDescription: '',
          keywords: [],
          schemaType: 'EducationalOrganization',
          schemaSummary: '',
          lastOptimizedAt: new Date().toISOString(),
        },
        promotion: (d.promotion as CmsData['promotion']) || {
          active: true,
          headlineVi: '',
          headlineEn: '',
          detailVi: '',
          detailEn: '',
          validUntil: '',
        },
        updatedAt: timestampToIso(d.updatedAt),
      };
      onUpdate(mapped);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveSiteCmsAndAudit(params: {
  actor: UserProfileRecord;
  cms: CmsData;
  summary: string;
}): Promise<void> {
  const { actor, cms, summary } = params;
  const batch = writeBatch(db);
  const cmsRef = doc(db, 'site_cms', 'main');

  batch.set(cmsRef, {
    brandName: clampString(cms.brandName || 'Toán Học Khai Sáng', 2, 100, 'Toán Học Khai Sáng'),
    brandShortName: clampString(cms.brandShortName || 'TKS', 2, 20, 'TKS'),
    domain: clampString(cms.domain || 'toankhaisang.app', 4, 100, 'toankhaisang.app'),
    sloganVi: clampString(
      cms.sloganVi || 'Trao Trí Thức - Gửi Yêu Thương',
      2,
      160,
      'Trao Trí Thức - Gửi Yêu Thương'
    ),
    sloganEn: clampString(
      cms.sloganEn || 'Trao Trí Thức - Gửi Yêu Thương · Sharing Knowledge, Sending Love',
      2,
      160,
      'Trao Trí Thức - Gửi Yêu Thương'
    ),
    philosophyVi: clampString(
      cms.philosophyVi || 'Khai sáng cho trẻ - Hạnh phúc của thầy.',
      2,
      200,
      'Khai sáng cho trẻ - Hạnh phúc của thầy.'
    ),
    philosophyEn: clampString(
      cms.philosophyEn || 'Enlightening the child — The joy of the teacher.',
      2,
      200,
      'Enlightening the child — The joy of the teacher.'
    ),
    announcementVi: clampString(
      cms.announcementVi,
      2,
      240,
      'toankhaisang.app · Trao Trí Thức - Gửi Yêu Thương'
    ),
    announcementEn: clampString(
      cms.announcementEn,
      2,
      240,
      'toankhaisang.app · Sharing Knowledge, Sending Love'
    ),
    heroHeadlineVi: clampString(
      cms.heroHeadlineVi,
      4,
      180,
      'Khai sáng trí tuệ qua từng bước giải Toán'
    ),
    heroHeadlineEn: clampString(
      cms.heroHeadlineEn,
      4,
      180,
      'Awaken clear thinking through every mathematical proof'
    ),
    heroSubheadVi: clampString(
      cms.heroSubheadVi,
      8,
      600,
      'Triết lý Khai sáng cho trẻ - Hạnh phúc của thầy.'
    ),
    heroSubheadEn: clampString(
      cms.heroSubheadEn,
      8,
      600,
      'Enlightening the child — The joy of the teacher.'
    ),
    courses: (cms.courses || []).slice(0, 12),
    faculty: (cms.faculty || []).slice(0, 12),
    faqs: (cms.faqs || []).slice(0, 25),
    articles: (cms.articles || []).slice(0, 20),
    seo: cms.seo || {},
    promotion: cms.promotion || {},
    updatedByUid: actor.uid,
    updatedByName: clampString(actor.displayName, 1, 80, 'Quản trị TKS'),
    updatedAt: serverTimestamp(),
  });

  const logId = makeDocId('log');
  batch.set(doc(db, 'audit_logs', logId), {
    actorUid: actor.uid,
    actorName: clampString(actor.displayName, 1, 80, 'Quản trị TKS'),
    actorRole: 'admin',
    actionType: 'SITE_CMS_UPDATED',
    targetCollection: 'site_cms',
    targetId: 'main',
    summary: clampString(summary, 3, 260, 'Cập nhật nội dung website chính thức TKS Phase 2'),
    previousState: 'published',
    nextState: 'published_updated',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'site_cms/main');
  }
}

export function subscribeUsers(
  actorUid: string,
  fullAccess: boolean,
  onUsers: (users: UserProfileRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const ref = fullAccess
    ? collection(db, 'users')
    : query(collection(db, 'users'), where('uid', '==', actorUid));
  return onSnapshot(
    ref,
    (snap) => {
      onUsers(snap.docs.map((d) => mapUserProfile(d.id, d.data())));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeAuditLogs(
  actorUid: string,
  fullAccess: boolean,
  onLogs: (logs: AuditLogRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const ref = fullAccess
    ? collection(db, 'audit_logs')
    : query(collection(db, 'audit_logs'), where('actorUid', '==', actorUid));
  return onSnapshot(
    ref,
    (snap) => {
      onLogs(sortByCreatedDesc(snap.docs.map((d) => mapAuditLog(d.id, d.data()))));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

