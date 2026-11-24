import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db } from '../firebase';
import {
  createInitialAcademySnapshot,
  type AcademySnapshot,
  type ClassScheduleItem,
  type StudentRosterItem,
  type StudyGroupItem,
  type TeacherRosterItem,
} from '../types/academy';
import { isBootstrappedAdminUser, isSuperAdminUser } from './operationsService';

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidGmailAddress(raw: string): boolean {
  const email = normalizeEmail(raw);
  return /^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com|[a-z0-9.-]+\.[a-z]{2,})$/.test(email);
}

export function isStrictGmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return /^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/.test(email);
}

export type ResolvedAcademyRole = 'admin' | 'teacher' | 'student' | 'guest';

export interface ResolvedIdentity {
  role: ResolvedAcademyRole;
  email: string;
  displayName: string;
  teacherRecord?: TeacherRosterItem;
  studentRecord?: StudentRosterItem;
}

export function resolveUserAcademyIdentity(
  user: User | null,
  snapshot: AcademySnapshot
): ResolvedIdentity {
  if (!user || !user.email) {
    return {
      role: 'guest',
      email: '',
      displayName: 'Khách chưa đăng nhập Gmail',
    };
  }
  const email = normalizeEmail(user.email);
  const teacherRecord = snapshot.teachers.find((t) => normalizeEmail(t.email) === email);
  const studentRecord = snapshot.students.find((s) => normalizeEmail(s.studentEmail) === email);

  if (isSuperAdminUser(user) || isBootstrappedAdminUser(user)) {
    return {
      role: 'admin',
      email,
      displayName: user.displayName || teacherRecord?.fullName || 'Quản trị TKS',
      teacherRecord,
      studentRecord,
    };
  }
  if (teacherRecord) {
    return {
      role: 'teacher',
      email,
      displayName: teacherRecord.fullName,
      teacherRecord,
    };
  }
  if (studentRecord) {
    return {
      role: 'student',
      email,
      displayName: studentRecord.fullName,
      studentRecord,
    };
  }
  return {
    role: 'student',
    email,
    displayName: user.displayName || email.split('@')[0],
  };
}

// ============================================================================
// SERVER REST API + OPTIONAL CLOUD FIRESTORE MIRROR
// ============================================================================

export async function fetchAcademySnapshot(): Promise<AcademySnapshot> {
  try {
    const res = await fetch('/api/academy');
    if (!res.ok) throw new Error('HTTP error');
    const data = (await res.json()) as AcademySnapshot;
    if (data && Array.isArray(data.teachers) && Array.isArray(data.schedules)) {
      return data;
    }
  } catch {
    // Fall back gracefully to initial seed
  }
  return createInitialAcademySnapshot();
}

export async function saveAcademySnapshotToServer(
  snapshot: AcademySnapshot
): Promise<AcademySnapshot> {
  const res = await fetch('/api/academy', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(snapshot),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Không thể lưu dữ liệu học vụ lên máy chủ.');
  }
  return (await res.json()) as AcademySnapshot;
}

export async function triggerScheduleReminderCheck(
  scheduleId?: string
): Promise<{
  checkedCount: number;
  triggeredCount: number;
  emailResults: Array<{ scheduleId: string; sent: boolean; notice: string }>;
}> {
  const res = await fetch('/api/academy/reminders/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scheduleId }),
  });
  if (!res.ok) {
    throw new Error('Không thể kích hoạt kiểm tra nhắc lịch trên máy chủ.');
  }
  return (await res.json()) as {
    checkedCount: number;
    triggeredCount: number;
    emailResults: Array<{ scheduleId: string; sent: boolean; notice: string }>;
  };
}

// Firestore persistence helpers (when authenticated as verified Admin or self-registering student)
function safeDocId(raw: string, prefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length >= 2 ? cleaned : `${prefix}-${Date.now()}`;
}

export async function upsertTeacherFirestore(teacher: TeacherRosterItem): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const id = safeDocId(teacher.id, 'tch');
  await setDoc(doc(db, 'teachers_roster', id), {
    fullName: teacher.fullName.trim().slice(0, 80),
    email: normalizeEmail(teacher.email).slice(0, 160),
    phoneMasked: (teacher.phoneMasked || '').slice(0, 32),
    specialties: teacher.specialties.trim().slice(0, 160) || 'Toán Tư Duy TKS',
    gradesTaught: teacher.gradesTaught.slice(0, 10),
    bio: (teacher.bio || '').slice(0, 320),
    status: teacher.status === 'paused' ? 'paused' : 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTeacherFirestore(teacherId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  await deleteDoc(doc(db, 'teachers_roster', safeDocId(teacherId, 'tch')));
}

export async function upsertStudentFirestore(student: StudentRosterItem): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const id = safeDocId(student.id, 'st');
  await setDoc(doc(db, 'students_roster', id), {
    fullName: student.fullName.trim().slice(0, 80),
    studentEmail: normalizeEmail(student.studentEmail).slice(0, 160),
    emailOwnerType:
      student.emailOwnerType === 'parent_guardian' ? 'parent_guardian' : 'student',
    grade: student.grade.trim().slice(0, 32) || 'Lớp 8',
    parentName: (student.parentName || '').slice(0, 80),
    phoneMasked: (student.phoneMasked || '').slice(0, 32),
    zpdLevel: student.zpdLevel,
    groupIds: student.groupIds.slice(0, 10),
    status: student.status,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteStudentFirestore(studentId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  await deleteDoc(doc(db, 'students_roster', safeDocId(studentId, 'st')));
}

export async function upsertStudyGroupFirestore(group: StudyGroupItem): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const id = safeDocId(group.id, 'grp');
  await setDoc(doc(db, 'study_groups', id), {
    name: group.name.trim().slice(0, 120),
    mode: group.mode,
    grades: group.grades.slice(0, 10),
    teacherId: safeDocId(group.teacherId, 'tch'),
    teacherName: group.teacherName.trim().slice(0, 80),
    teacherEmail: normalizeEmail(group.teacherEmail).slice(0, 160),
    studentIds: group.studentIds.slice(0, 30),
    studentEmails: group.studentEmails.map(normalizeEmail).slice(0, 30),
    roomId: safeDocId(group.roomId, 'tks-zpd'),
    weeklyPattern: group.weeklyPattern.trim().slice(0, 120),
    status: group.status === 'archived' ? 'archived' : 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function upsertClassScheduleFirestore(schedule: ClassScheduleItem): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const id = safeDocId(schedule.id, 'sch');
  await setDoc(doc(db, 'class_schedules', id), {
    groupId: safeDocId(schedule.groupId, 'grp'),
    groupName: schedule.groupName.trim().slice(0, 120),
    title: schedule.title.trim().slice(0, 160),
    roomId: safeDocId(schedule.roomId, 'tks-zpd'),
    teacherName: schedule.teacherName.trim().slice(0, 80),
    teacherEmail: normalizeEmail(schedule.teacherEmail).slice(0, 160),
    participantEmails: schedule.participantEmails.map(normalizeEmail).slice(0, 35),
    startAtIso: schedule.startAtIso.slice(0, 40),
    endAtIso: schedule.endAtIso.slice(0, 40),
    status: schedule.status,
    reminder10mSent: Boolean(schedule.reminder10mSent),
    notes: (schedule.notes || '').slice(0, 300),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export function subscribeUserSchedulesFirestore(
  user: User,
  onData: (items: ClassScheduleItem[]) => void
): () => void {
  if (!user.emailVerified || !user.email) return () => {};
  const email = normalizeEmail(user.email);
  const q = isBootstrappedAdminUser(user)
    ? query(collection(db, 'class_schedules'))
    : query(
        collection(db, 'class_schedules'),
        where('participantEmails', 'array-contains', email)
      );

  return onSnapshot(
    q,
    (snap) => {
      const list: ClassScheduleItem[] = snap.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          groupId: String(v.groupId || ''),
          groupName: String(v.groupName || ''),
          title: String(v.title || ''),
          roomId: String(v.roomId || 'tks-zpd-room-1'),
          teacherName: String(v.teacherName || ''),
          teacherEmail: String(v.teacherEmail || ''),
          participantEmails: Array.isArray(v.participantEmails)
            ? (v.participantEmails as string[])
            : [],
          startAtIso: String(v.startAtIso || new Date().toISOString()),
          endAtIso: String(v.endAtIso || new Date().toISOString()),
          status: (v.status as ClassScheduleItem['status']) || 'scheduled',
          reminder10mSent: Boolean(v.reminder10mSent),
          notes: String(v.notes || ''),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      });
      if (list.length > 0) onData(list);
    },
    () => {
      // Fall back quietly to REST snapshot
    }
  );
}

// ============================================================================
// GOOGLE CALENDAR LINK, .ICS GENERATOR (VALARM -10M) & AUDIO/BROWSER ALERTS
// ============================================================================

function formatCalendarUtc(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '20261124T120000Z';
  return d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

export function buildGoogleCalendarUrl(schedule: ClassScheduleItem): string {
  const dates = `${formatCalendarUtc(schedule.startAtIso)}/${formatCalendarUtc(schedule.endAtIso)}`;
  const details = [
    `Phòng học trực tuyến ZPD — Toán Học Khai Sáng (toankhaisang.app)`,
    `Nhóm học: ${schedule.groupName}`,
    `Giáo viên phụ trách: ${schedule.teacherName} (${schedule.teacherEmail})`,
    `Mã phòng ZPD: ${schedule.roomId}`,
    schedule.notes ? `Ghi chú: ${schedule.notes}` : '',
    `Nhắc nhở: Vào lớp sớm 10 phút bằng tài khoản Gmail đã đăng ký.`,
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `[TKS] ${schedule.title}`,
    dates,
    details,
    location: `https://toankhaisang.app/#zpd`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadScheduleIcs(schedule: ClassScheduleItem): void {
  const dtStart = formatCalendarUtc(schedule.startAtIso);
  const dtEnd = formatCalendarUtc(schedule.endAtIso);
  const dtStamp = formatCalendarUtc(new Date().toISOString());
  const escapeIcs = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Toan Hoc Khai Sang//ZPD Classroom Schedule//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${schedule.id}@toankhaisang.app`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcs(`[TKS] ${schedule.title}`)}`,
    `LOCATION:${escapeIcs(`https://toankhaisang.app/#zpd (Phòng ${schedule.roomId})`)}`,
    `DESCRIPTION:${escapeIcs(`Nhóm: ${schedule.groupName} | GV: ${schedule.teacherName} | Mã phòng: ${schedule.roomId}. ${schedule.notes}`)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(`Còn 10 phút tới giờ học Toán Khai Sáng: ${schedule.title}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lich-hoc-tks-${schedule.roomId}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Play a warm, gentle two-tone chime via Web Audio API (no external audio file dependency).
 */
export function playGentleReminderChime(kind: 'schedule' | 'question' = 'schedule'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = kind === 'schedule' ? [523.25, 659.25, 783.99] : [659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.14);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.38);
    });
  } catch {
    // Ignore autoplay restriction before user interaction
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      tag: `tks-alert-${Date.now()}`,
    });
  } catch {
    // Ignore in restricted iframe
  }
}
