import { useEffect, useMemo, useState } from 'react';
import {
  Users,
  GraduationCap,
  Layers,
  Calendar,
  Plus,
  Trash2,
  Search,
  Send,
  Download,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Clock,
  Sparkles,
  Edit3,
  HeartHandshake,
  ShieldCheck,
  FileSpreadsheet,
  X,
  Save,
  Gift,
} from 'lucide-react';
import type { ReferralAttributionRecord } from '../types/handbookAndUpgrades';
import { fetchReferralStats } from '../services/handbookAndUpgradesService';
import type { StudentZpdState } from '../data/zpdClassroomData';
import type {
  AcademySnapshot,
  ClassScheduleItem,
  ParentRelationship,
  ParentRosterItem,
  StudentRosterItem,
  StudyGroupItem,
  StudyGroupMode,
  TeacherRosterItem,
} from '../types/academy';
import {
  deleteParentFirestore,
  deleteStudentFirestore,
  deleteTeacherFirestore,
  downloadScheduleIcs,
  fetchAcademySnapshot,
  isValidGmailAddress,
  normalizeEmail,
  saveAcademySnapshotToServer,
  triggerScheduleReminderCheck,
  upsertClassScheduleFirestore,
  upsertParentFirestore,
  upsertStudentFirestore,
  upsertStudyGroupFirestore,
  upsertTeacherFirestore,
} from '../services/academyService';

interface AdminAcademyManagerProps {
  initialSection: 'roster' | 'schedule';
  hasFirestoreWriteAccess: boolean;
  onOpenZpdClassroom?: (roomId?: string) => void;
}

const GRADES = ['Lớp 4', 'Lớp 5', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12'];

const GROUP_MODE_LABELS: Record<StudyGroupMode, string> = {
  multi_grade_zpd: 'Ca ZPD Đa Cấp (4 bảng)',
  grade_cohort: 'Nhóm Đồng Cấp Lớp',
  coaching_1on1: 'Kèm 1-1 Chuyên sâu',
};

const ZPD_LABELS: Record<StudentZpdState, string> = {
  independent: 'Độc lập',
  in_zpd: 'Trong ZPD',
  stuck: 'Cần hỗ trợ',
};

const TUITION_LABELS: Record<NonNullable<StudentRosterItem['tuitionStatus']>, string> = {
  paid: 'Đã đóng học phí',
  due_soon: 'Sắp đến kỳ',
  trial: 'Đang học thử',
  scholarship: 'Học bổng TKS',
};

const PARENT_REL_LABELS: Record<ParentRelationship, string> = {
  father: 'Cha',
  mother: 'Mẹ',
  guardian: 'Người giám hộ',
};

function downloadCsvFile(filename: string, headers: string[], rows: string[][]): void {
  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csvBody =
    '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
  const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AdminAcademyManager({
  initialSection,
  hasFirestoreWriteAccess,
  onOpenZpdClassroom,
}: AdminAcademyManagerProps) {
  const [subTab, setSubTab] = useState<'teachers' | 'students' | 'parents' | 'groups' | 'schedules'>(
    initialSection === 'schedule' ? 'schedules' : 'students'
  );
  const [snapshot, setSnapshot] = useState<AcademySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [gradeFilter, setGradeFilter] = useState<string>('all');
  const [tuitionFilter, setTuitionFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [referralStats, setReferralStats] = useState<{
    totalVisits: number;
    byCode: Record<string, { count: number; referrerName: string; lastSeen: string }>;
    recent: ReferralAttributionRecord[];
  }>({ totalVisits: 0, byCode: {}, recent: [] });

  // Teacher add form
  const [tName, setTName] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tPhone, setTPhone] = useState('090****888');
  const [tSpec, setTSpec] = useState('Toán Tư Duy & ZPD Đa Cấp');
  const [tGrades, setTGrades] = useState('Lớp 6, Lớp 7, Lớp 8, Lớp 9');
  const [editingTeacher, setEditingTeacher] = useState<TeacherRosterItem | null>(null);

  // Student add form
  const [sName, setSName] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sOwnerType, setSOwnerType] = useState<'student' | 'parent_guardian'>('student');
  const [sGrade, setSGrade] = useState('Lớp 8');
  const [sParent, setSParent] = useState('');
  const [sSchool, setSSchool] = useState('');
  const [sTuition, setSTuition] = useState<NonNullable<StudentRosterItem['tuitionStatus']>>('paid');
  const [sZpd, setSZpd] = useState<StudentZpdState>('in_zpd');
  const [editingStudent, setEditingStudent] = useState<StudentRosterItem | null>(null);

  // Parent CRM add form
  const [pName, setPName] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pPhone, setPPhone] = useState('090****123');
  const [pRel, setPRel] = useState<ParentRelationship>('mother');
  const [pZalo, setPZalo] = useState('');
  const [pLinkedStudentIds, setPLinkedStudentIds] = useState<string[]>([]);
  const [pNotes, setPNotes] = useState('');
  const [editingParent, setEditingParent] = useState<ParentRosterItem | null>(null);

  // Study Group form
  const [gName, setGName] = useState('');
  const [gMode, setGMode] = useState<StudyGroupMode>('multi_grade_zpd');
  const [gTeacherId, setGTeacherId] = useState('');
  const [gRoomId, setGRoomId] = useState('tks-zpd-room-2');
  const [gPattern, setGPattern] = useState('Thứ 2 & Thứ 6 · 19:30 – 21:00');
  const [gSelectedStudentIds, setGSelectedStudentIds] = useState<string[]>([]);

  // Schedule form
  const [schGroupId, setSchGroupId] = useState('');
  const [schTitle, setSchTitle] = useState('');
  const [schStartLocal, setSchStartLocal] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [schDurationMin, setSchDurationMin] = useState(90);
  const [schNotes, setSchNotes] = useState('');

  useEffect(() => {
    setSubTab(initialSection === 'schedule' ? 'schedules' : 'students');
  }, [initialSection]);

  useEffect(() => {
    let active = true;
    void fetchAcademySnapshot().then((data) => {
      if (!active) return;
      setSnapshot({
        ...data,
        parents: Array.isArray(data.parents) ? data.parents : [],
      });
      if (data.teachers[0]) setGTeacherId(data.teachers[0].id);
      if (data.groups[0]) setSchGroupId(data.groups[0].id);
      setLoading(false);
    });
    void fetchReferralStats()
      .then((res) => {
        if (active && res) setReferralStats(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function persistSnapshot(
    next: AcademySnapshot,
    successText: string,
    firestoreAction?: () => Promise<void>
  ) {
    setSaving(true);
    setBanner(null);
    try {
      const saved = await saveAcademySnapshotToServer({
        ...next,
        updatedAt: new Date().toISOString(),
      });
      setSnapshot({
        ...saved,
        parents: Array.isArray(saved.parents) ? saved.parents : next.parents || [],
      });
      if (hasFirestoreWriteAccess && firestoreAction) {
        await firestoreAction().catch(() => {
          // REST save remains authoritative even if offline
        });
      }
      setBanner({ type: 'ok', text: successText });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể lưu dữ liệu học vụ.',
      });
    } finally {
      setSaving(false);
    }
  }

  // -------------------- TEACHERS CRUD --------------------
  async function handleAddTeacher(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot) return;
    const email = normalizeEmail(tEmail);
    if (tName.trim().length < 2 || !isValidGmailAddress(email)) {
      setBanner({ type: 'err', text: 'Vui lòng nhập họ tên và địa chỉ Gmail hợp lệ của giáo viên.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const item: TeacherRosterItem = {
      id: `tch-${Date.now()}`,
      fullName: tName.trim(),
      email,
      phoneMasked: tPhone.trim() || '090****888',
      specialties: tSpec.trim() || 'Toán Tư Duy TKS',
      gradesTaught: tGrades
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      bio: 'Giáo viên chính thức Toán Học Khai Sáng.',
      zaloContact: tPhone.trim(),
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next: AcademySnapshot = {
      ...snapshot,
      teachers: [item, ...snapshot.teachers],
    };
    await persistSnapshot(next, `Đã thêm giáo viên ${item.fullName} (${item.email}).`, () =>
      upsertTeacherFirestore(item)
    );
    setTName('');
    setTEmail('');
  }

  async function handleSaveTeacherEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot || !editingTeacher) return;
    const updated: TeacherRosterItem = {
      ...editingTeacher,
      email: normalizeEmail(editingTeacher.email),
      updatedAt: new Date().toISOString(),
    };
    const next: AcademySnapshot = {
      ...snapshot,
      teachers: snapshot.teachers.map((t) => (t.id === updated.id ? updated : t)),
    };
    await persistSnapshot(next, `Đã cập nhật hồ sơ giáo viên ${updated.fullName}.`, () =>
      upsertTeacherFirestore(updated)
    );
    setEditingTeacher(null);
  }

  async function handleDeleteTeacher(id: string) {
    if (!snapshot) return;
    const next: AcademySnapshot = {
      ...snapshot,
      teachers: snapshot.teachers.filter((t) => t.id !== id),
    };
    await persistSnapshot(next, 'Đã xóa giáo viên khỏi danh sách.', () =>
      deleteTeacherFirestore(id)
    );
  }

  // -------------------- STUDENTS CRUD --------------------
  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot) return;
    const email = normalizeEmail(sEmail);
    if (sName.trim().length < 2 || !isValidGmailAddress(email)) {
      setBanner({
        type: 'err',
        text: 'Vui lòng nhập họ tên học sinh và địa chỉ Gmail (của con hoặc phụ huynh bảo trợ).',
      });
      return;
    }
    const nowIso = new Date().toISOString();
    const item: StudentRosterItem = {
      id: `st-${Date.now()}`,
      fullName: sName.trim(),
      studentEmail: email,
      emailOwnerType: sOwnerType,
      grade: sGrade,
      parentName: sParent.trim() || 'Phụ huynh TKS',
      phoneMasked: '091****666',
      zpdLevel: sZpd,
      groupIds: [],
      status: 'active',
      schoolName: sSchool.trim(),
      tuitionStatus: sTuition,
      deviceLockEnabled: true,
      customTags: [],
      notes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next: AcademySnapshot = {
      ...snapshot,
      students: [item, ...snapshot.students],
    };
    await persistSnapshot(next, `Đã thêm học sinh ${item.fullName} (${item.studentEmail}).`, () =>
      upsertStudentFirestore(item)
    );
    setSName('');
    setSEmail('');
    setSParent('');
    setSSchool('');
  }

  async function handleSaveStudentEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot || !editingStudent) return;
    const updated: StudentRosterItem = {
      ...editingStudent,
      studentEmail: normalizeEmail(editingStudent.studentEmail),
      parent1Email: editingStudent.parent1Email ? normalizeEmail(editingStudent.parent1Email) : '',
      parent2Email: editingStudent.parent2Email ? normalizeEmail(editingStudent.parent2Email) : '',
      updatedAt: new Date().toISOString(),
    };
    const next: AcademySnapshot = {
      ...snapshot,
      students: snapshot.students.map((s) => (s.id === updated.id ? updated : s)),
    };
    await persistSnapshot(next, `Đã cập nhật chi tiết hồ sơ học sinh ${updated.fullName}.`, () =>
      upsertStudentFirestore(updated)
    );
    setEditingStudent(null);
  }

  async function handleDeleteStudent(id: string) {
    if (!snapshot) return;
    const next: AcademySnapshot = {
      ...snapshot,
      students: snapshot.students.filter((s) => s.id !== id),
    };
    await persistSnapshot(next, 'Đã xóa học sinh khỏi danh sách.', () =>
      deleteStudentFirestore(id)
    );
  }

  // -------------------- PARENTS CRM CRUD --------------------
  async function handleAddParent(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot) return;
    const email = normalizeEmail(pEmail);
    if (pName.trim().length < 2 || !isValidGmailAddress(email)) {
      setBanner({
        type: 'err',
        text: 'Vui lòng nhập họ tên Phụ huynh và Gmail dự thính hợp lệ.',
      });
      return;
    }
    const linkedStudents = snapshot.students.filter((s) => pLinkedStudentIds.includes(s.id));
    const nowIso = new Date().toISOString();
    const item: ParentRosterItem = {
      id: `par-${Date.now()}`,
      fullName: pName.trim(),
      email,
      phoneMasked: pPhone.trim() || '090****123',
      relationship: pRel,
      linkedStudentIds: linkedStudents.map((s) => s.id),
      linkedStudentEmails: linkedStudents.map((s) => s.studentEmail),
      observerAllowed: true,
      zaloContact: pZalo.trim() || pPhone.trim(),
      notes: pNotes.trim(),
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next: AcademySnapshot = {
      ...snapshot,
      parents: [item, ...(snapshot.parents || [])],
    };
    await persistSnapshot(
      next,
      `Đã thêm Phụ huynh ${item.fullName} (${PARENT_REL_LABELS[item.relationship]}) vào CRM.`,
      () => upsertParentFirestore(item)
    );
    setPName('');
    setPEmail('');
    setPZalo('');
    setPNotes('');
    setPLinkedStudentIds([]);
  }

  async function handleSaveParentEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot || !editingParent) return;
    const linkedStudents = snapshot.students.filter((s) =>
      editingParent.linkedStudentIds.includes(s.id)
    );
    const updated: ParentRosterItem = {
      ...editingParent,
      email: normalizeEmail(editingParent.email),
      linkedStudentEmails: linkedStudents.map((s) => s.studentEmail),
      updatedAt: new Date().toISOString(),
    };
    const next: AcademySnapshot = {
      ...snapshot,
      parents: (snapshot.parents || []).map((p) => (p.id === updated.id ? updated : p)),
    };
    await persistSnapshot(next, `Đã cập nhật hồ sơ Phụ huynh ${updated.fullName}.`, () =>
      upsertParentFirestore(updated)
    );
    setEditingParent(null);
  }

  async function handleDeleteParent(id: string) {
    if (!snapshot) return;
    const next: AcademySnapshot = {
      ...snapshot,
      parents: (snapshot.parents || []).filter((p) => p.id !== id),
    };
    await persistSnapshot(next, 'Đã xóa Phụ huynh khỏi danh sách.', () =>
      deleteParentFirestore(id)
    );
  }

  // -------------------- GROUPS & SCHEDULES --------------------
  async function handleAddGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot) return;
    const teacher = snapshot.teachers.find((t) => t.id === gTeacherId) || snapshot.teachers[0];
    if (!teacher || gName.trim().length < 3) {
      setBanner({ type: 'err', text: 'Vui lòng nhập tên nhóm học và chọn giáo viên phụ trách.' });
      return;
    }
    const pickedStudents = snapshot.students.filter((s) => gSelectedStudentIds.includes(s.id));
    const grades = Array.from(new Set(pickedStudents.map((s) => s.grade)));
    const nowIso = new Date().toISOString();
    const item: StudyGroupItem = {
      id: `grp-${Date.now()}`,
      name: gName.trim(),
      mode: gMode,
      grades: grades.length > 0 ? grades : ['Lớp 8'],
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      teacherEmail: teacher.email,
      studentIds: pickedStudents.map((s) => s.id),
      studentEmails: pickedStudents.map((s) => s.studentEmail),
      roomId: gRoomId.trim().replace(/[^a-zA-Z0-9_-]/g, '') || `tks-room-${Date.now()}`,
      weeklyPattern: gPattern.trim() || 'Thứ 3 & Thứ 5 · 19:30 – 21:00',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next: AcademySnapshot = {
      ...snapshot,
      groups: [item, ...snapshot.groups],
    };
    await persistSnapshot(next, `Đã tạo nhóm học "${item.name}" (Phòng ${item.roomId}).`, () =>
      upsertStudyGroupFirestore(item)
    );
    setGName('');
    setGSelectedStudentIds([]);
  }

  async function handleAddSchedule(e: React.FormEvent, quickStartIn8Min = false) {
    e.preventDefault();
    if (!snapshot) return;
    const grp = snapshot.groups.find((g) => g.id === schGroupId) || snapshot.groups[0];
    if (!grp) {
      setBanner({ type: 'err', text: 'Cần ít nhất 1 nhóm học trước khi lên lịch.' });
      return;
    }
    const startMs = quickStartIn8Min
      ? Date.now() + 8 * 60 * 1000
      : new Date(schStartLocal).getTime();
    if (Number.isNaN(startMs)) {
      setBanner({ type: 'err', text: 'Thời gian bắt đầu không hợp lệ.' });
      return;
    }
    const endMs = startMs + Math.max(30, schDurationMin) * 60 * 1000;
    const nowIso = new Date().toISOString();
    const participants = Array.from(
      new Set([grp.teacherEmail, ...grp.studentEmails].map(normalizeEmail))
    );
    const item: ClassScheduleItem = {
      id: `sch-${Date.now()}`,
      groupId: grp.id,
      groupName: grp.name,
      title:
        schTitle.trim() ||
        (quickStartIn8Min
          ? `Buổi học ZPD Live (Test nhắc 10p) — ${grp.name}`
          : `Buổi học trực tuyến — ${grp.name}`),
      roomId: grp.roomId,
      teacherName: grp.teacherName,
      teacherEmail: grp.teacherEmail,
      participantEmails: participants,
      startAtIso: new Date(startMs).toISOString(),
      endAtIso: new Date(endMs).toISOString(),
      status: 'scheduled',
      reminder10mSent: false,
      notes:
        schNotes.trim() ||
        'Hệ thống tự động nhắc trước 10 phút qua chuông ứng dụng và Email.',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next: AcademySnapshot = {
      ...snapshot,
      schedules: [item, ...snapshot.schedules],
    };
    await persistSnapshot(
      next,
      quickStartIn8Min
        ? `Đã tạo buổi học bắt đầu sau 8 phút (${item.roomId}) — Nhắc lịch 10 phút đã kích hoạt ngay!`
        : `Đã tạo lịch học "${item.title}".`,
      () => upsertClassScheduleFirestore(item)
    );
    setSchTitle('');
    setSchNotes('');
  }

  async function handleRunReminderNow(scheduleId?: string) {
    setSaving(true);
    setBanner(null);
    try {
      const res = await triggerScheduleReminderCheck(scheduleId);
      const msg =
        res.emailResults.length > 0
          ? res.emailResults.map((r) => r.notice).join(' | ')
          : `Đã quét ${res.checkedCount} lịch học. Không có buổi mới cần gửi nhắc.`;
      const refreshed = await fetchAcademySnapshot();
      setSnapshot(refreshed);
      setBanner({ type: 'ok', text: msg });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lỗi gửi email nhắc lịch.',
      });
    } finally {
      setSaving(false);
    }
  }

  // -------------------- FILTERED LISTS --------------------
  const q = searchTerm.trim().toLowerCase();
  const parentsList = snapshot?.parents || [];

  const filteredTeachers = useMemo(
    () =>
      (snapshot?.teachers || []).filter(
        (t) =>
          (statusFilter === 'all' || t.status === statusFilter) &&
          (!q ||
            t.fullName.toLowerCase().includes(q) ||
            t.email.toLowerCase().includes(q) ||
            t.specialties.toLowerCase().includes(q))
      ),
    [snapshot, q, statusFilter]
  );

  const filteredStudents = useMemo(
    () =>
      (snapshot?.students || []).filter(
        (s) =>
          (gradeFilter === 'all' || s.grade === gradeFilter) &&
          (tuitionFilter === 'all' || (s.tuitionStatus || 'paid') === tuitionFilter) &&
          (statusFilter === 'all' || s.status === statusFilter) &&
          (!q ||
            s.fullName.toLowerCase().includes(q) ||
            s.studentEmail.toLowerCase().includes(q) ||
            s.grade.toLowerCase().includes(q) ||
            (s.schoolName || '').toLowerCase().includes(q) ||
            s.parentName.toLowerCase().includes(q) ||
            (s.customTags || []).some((tg) => tg.toLowerCase().includes(q)))
      ),
    [snapshot, q, gradeFilter, tuitionFilter, statusFilter]
  );

  const filteredParents = useMemo(
    () =>
      parentsList.filter(
        (p) =>
          (statusFilter === 'all' || p.status === statusFilter) &&
          (!q ||
            p.fullName.toLowerCase().includes(q) ||
            p.email.toLowerCase().includes(q) ||
            p.zaloContact.toLowerCase().includes(q) ||
            p.notes.toLowerCase().includes(q))
      ),
    [parentsList, q, statusFilter]
  );

  if (loading || !snapshot) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
        Đang tải dữ liệu Giáo viên · Học sinh · Phụ huynh · Nhóm học · Lịch học...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & 5-Tab Sub-Navigation */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-semibold text-[#C8102E]">
              CRM HỌC VỤ TOÀN DIỆN · GIÁO VIÊN · HỌC SINH · PHỤ HUYNH (CHA & MẸ) · NHÓM ZPD
            </p>
            <h2 className="font-display text-lg font-bold text-[#0F2D52] mt-0.5">
              Quản trị Danh sách Chi tiết, Linh hoạt & Xuất dữ liệu CSV
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'students', label: `Học sinh (${snapshot.students.length})`, icon: Users },
                { id: 'parents', label: `Phụ huynh (${parentsList.length})`, icon: HeartHandshake },
                { id: 'teachers', label: `Giáo viên (${snapshot.teachers.length})`, icon: GraduationCap },
                { id: 'groups', label: `Nhóm học (${snapshot.groups.length})`, icon: Layers },
                { id: 'schedules', label: `Lịch học (${snapshot.schedules.length})`, icon: Calendar },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSubTab(tab.id);
                    setSearchTerm('');
                    setStatusFilter('all');
                  }}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    subTab === tab.id
                      ? 'bg-[#0F2D52] text-white'
                      : 'bg-[#F8FAFC] border border-slate-200 text-[#0F2D52] hover:border-[#0F2D52]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {banner && (
          <div
            className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
              banner.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-[#C8102E]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              {banner.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{banner.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="underline text-[11px] cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* SUBTAB 1: STUDENTS ROSTER (FULL CRM + EDIT MODAL + CSV EXPORT)    */}
      {/* ================================================================= */}
      {subTab === 'students' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAddStudent(e)}
            className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs items-end"
          >
            <label className="md:col-span-2 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Họ tên HS *</span>
              <input
                type="text"
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                placeholder="Nguyễn Minh Khang"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              />
            </label>
            <label className="md:col-span-3 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Gmail vào lớp (Khóa 1/1) *</span>
              <input
                type="email"
                value={sEmail}
                onChange={(e) => setSEmail(e.target.value)}
                placeholder="hocsinh@gmail.com"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2D52]"
              />
            </label>
            <label className="md:col-span-1 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Khối</span>
              <select
                value={sGrade}
                onChange={(e) => setSGrade(e.target.value)}
                className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              >
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label className="md:col-span-2 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Trường học</span>
              <input
                type="text"
                value={sSchool}
                onChange={(e) => setSSchool(e.target.value)}
                placeholder="THCS Nguyễn Du"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              />
            </label>
            <label className="md:col-span-2 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Phụ huynh đại diện</span>
              <input
                type="text"
                value={sParent}
                onChange={(e) => setSParent(e.target.value)}
                placeholder="Chị Lan Anh"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              />
            </label>
            <label className="md:col-span-1 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Học phí</span>
              <select
                value={sTuition}
                onChange={(e) =>
                  setSTuition(e.target.value as NonNullable<StudentRosterItem['tuitionStatus']>)
                }
                className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              >
                <option value="paid">Đã đóng</option>
                <option value="due_soon">Sắp hạn</option>
                <option value="trial">Học thử</option>
                <option value="scholarship">Học bổng</option>
              </select>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="md:col-span-1 h-9 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm</span>
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              <p className="text-xs font-bold text-[#0F2D52]">
                Hồ sơ Học sinh chi tiết ({filteredStudents.length}/{snapshot.students.length})
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  className="h-8 px-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="all">Tất cả khối</option>
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <select
                  value={tuitionFilter}
                  onChange={(e) => setTuitionFilter(e.target.value)}
                  className="h-8 px-2 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="all">Mọi học phí</option>
                  <option value="paid">Đã đóng</option>
                  <option value="due_soon">Sắp đến kỳ</option>
                  <option value="trial">Học thử</option>
                  <option value="scholarship">Học bổng</option>
                </select>
                <div className="relative w-52">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm tên, Gmail, trường, nhãn..."
                    className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsvFile(
                      'danh-sach-hoc-sinh-tks.csv',
                      [
                        'Họ tên',
                        'Khối',
                        'Trường',
                        'Gmail vào lớp',
                        'Học phí',
                        'Mức ZPD',
                        'Phụ huynh 1 (Cha/Mẹ)',
                        'Email PH 1',
                        'Phụ huynh 2 (Cha/Mẹ)',
                        'Email PH 2',
                        'Ghi chú',
                      ],
                      filteredStudents.map((s) => [
                        s.fullName,
                        s.grade,
                        s.schoolName || '',
                        s.studentEmail,
                        TUITION_LABELS[s.tuitionStatus || 'paid'],
                        ZPD_LABELS[s.zpdLevel],
                        s.parent1Name || s.parentName,
                        s.parent1Email || '',
                        s.parent2Name || '',
                        s.parent2Email || '',
                        s.notes || '',
                      ])
                    )
                  }
                  className="h-8 px-2.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Xuất CSV</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Học sinh & Trường</th>
                    <th className="py-2.5 px-4 font-semibold">Gmail (Bảo vệ 1/1)</th>
                    <th className="py-2.5 px-4 font-semibold">Phụ huynh liên kết (Tối đa 2 suất)</th>
                    <th className="py-2.5 px-4 font-semibold">Học phí & ZPD</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 align-top">
                      <td className="py-2.5 px-4">
                        <p className="font-bold text-[#0F2D52]">
                          {s.fullName} <span className="font-mono font-normal text-slate-500">({s.grade})</span>
                        </p>
                        {s.schoolName && <p className="text-[11px] text-slate-500">{s.schoolName}</p>}
                        {s.customTags && s.customTags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {s.customTags.map((tg) => (
                              <span
                                key={tg}
                                className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-700"
                              >
                                {tg}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-mono text-slate-700">{s.studentEmail}</p>
                        <p className="text-[11px] text-emerald-700 inline-flex items-center gap-1 mt-0.5">
                          <ShieldCheck className="w-3 h-3" />
                          <span>
                            {s.deviceLockEnabled !== false ? 'Chống chia sẻ TK (1/1)' : 'Mở linh hoạt'}
                          </span>
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 space-y-0.5">
                        <p>
                          <strong className="text-slate-800">{s.parent1Name || s.parentName}</strong>
                          {s.parent1Email && (
                            <span className="block font-mono text-[11px] text-slate-500">
                              {s.parent1Email}
                            </span>
                          )}
                        </p>
                        {s.parent2Name && (
                          <p className="pt-0.5 border-t border-slate-100">
                            <strong className="text-slate-800">{s.parent2Name}</strong>
                            {s.parent2Email && (
                              <span className="block font-mono text-[11px] text-slate-500">
                                {s.parent2Email}
                              </span>
                            )}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            (s.tuitionStatus || 'paid') === 'due_soon'
                              ? 'bg-amber-100 text-amber-900'
                              : (s.tuitionStatus || 'paid') === 'scholarship'
                              ? 'bg-indigo-100 text-indigo-900'
                              : 'bg-emerald-100 text-emerald-900'
                          }`}
                        >
                          {TUITION_LABELS[s.tuitionStatus || 'paid']}
                        </span>
                        <p className="text-[11px] font-semibold text-[#0F2D52] mt-1">
                          ZPD: {ZPD_LABELS[s.zpdLevel]}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => setEditingStudent({ ...s })}
                          className="h-7 px-2 rounded border border-slate-300 hover:border-[#0F2D52] text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                          title="Chỉnh sửa hồ sơ chi tiết"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Sửa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteStudent(s.id)}
                          className="h-7 px-2 rounded border border-slate-200 hover:border-red-300 text-slate-500 hover:text-[#C8102E] cursor-pointer"
                          title="Xóa học sinh"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUBTAB 2: DEDICATED PARENTS CRM (CHA & MẸ · MAX 2 OBSERVERS)      */}
      {/* ================================================================= */}
      {subTab === 'parents' && (
        <div className="space-y-4">
          {/* Parent Referral Attribution Summary Strip */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-[#C8102E]" />
                <span>Thống kê Lan tỏa Phụ huynh (Mã giới thiệu ?ref=tks-...)</span>
              </p>
              <p className="text-[11px] text-slate-600">
                Theo dõi tự động lượt phụ huynh & học sinh lan tỏa Thẻ Vinh Danh Cuối Tuần và Tài liệu TKS trên Facebook/Zalo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-xs">
                <span className="text-slate-500">Mã đang hoạt động: </span>
                <strong className="font-mono text-[#0F2D52] tabular-nums">
                  {Object.keys(referralStats.byCode).length}
                </strong>
              </div>
              <div className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-xs">
                <span className="text-slate-500">Tổng lượt truy cập mời: </span>
                <strong className="font-mono text-[#C8102E] tabular-nums">
                  {referralStats.totalVisits}
                </strong>
              </div>
              {Object.entries(referralStats.byCode)
                .slice(0, 2)
                .map(([code, info]) => (
                  <span
                    key={code}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0F2D52] text-white text-[11px] font-mono"
                  >
                    {code}: {info.count} lượt
                  </span>
                ))}
            </div>
          </div>

          <form
            onSubmit={(e) => void handleAddParent(e)}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <label className="md:col-span-3 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Họ tên Phụ huynh *</span>
                <input
                  type="text"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="VD: Anh Nguyễn Văn Hùng"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white"
                />
              </label>
              <label className="md:col-span-3 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Gmail Dự thính *</span>
                <input
                  type="email"
                  value={pEmail}
                  onChange={(e) => setPEmail(e.target.value)}
                  placeholder="cha.hocsinh@gmail.com"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
                />
              </label>
              <label className="md:col-span-2 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Vai trò gia đình</span>
                <select
                  value={pRel}
                  onChange={(e) => setPRel(e.target.value as ParentRelationship)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="father">Cha (Suất dự thính Cha/Mẹ)</option>
                  <option value="mother">Mẹ (Suất dự thính Cha/Mẹ)</option>
                  <option value="guardian">Người giám hộ</option>
                </select>
              </label>
              <label className="md:col-span-2 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">SĐT / Zalo liên hệ</span>
                <input
                  type="text"
                  value={pZalo}
                  onChange={(e) => {
                    setPZalo(e.target.value);
                    setPPhone(e.target.value);
                  }}
                  placeholder="090****889"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white"
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="md:col-span-2 h-9 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm Phụ huynh</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="font-semibold text-[#0F2D52] block">
                Liên kết với Con đang học tại TKS (1 Phụ huynh có thể theo dõi nhiều con · Mỗi con tối đa 2 suất Cha & Mẹ dự thính cùng lúc):
              </span>
              <div className="flex flex-wrap gap-2">
                {snapshot.students.map((st) => {
                  const picked = pLinkedStudentIds.includes(st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() =>
                        setPLinkedStudentIds((prev) =>
                          prev.includes(st.id) ? prev.filter((x) => x !== st.id) : [...prev, st.id]
                        )
                      }
                      className={`px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer ${
                        picked
                          ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                          : 'bg-[#F8FAFC] text-[#0F2D52] border-slate-300'
                      }`}
                    >
                      {st.fullName} ({st.grade})
                    </button>
                  );
                })}
              </div>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
              <p className="text-xs font-bold text-[#0F2D52]">
                Danh bạ Phụ huynh CRM & Quyền Dự thính ({filteredParents.length})
              </p>
              <div className="flex items-center gap-2">
                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm tên, Gmail, Zalo..."
                    className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsvFile(
                      'danh-sach-phu-huynh-tks.csv',
                      ['Họ tên', 'Vai trò', 'Gmail dự thính', 'Zalo/SĐT', 'Quyền dự thính', 'Con liên kết', 'Ghi chú'],
                      filteredParents.map((p) => [
                        p.fullName,
                        PARENT_REL_LABELS[p.relationship],
                        p.email,
                        p.zaloContact || p.phoneMasked,
                        p.observerAllowed ? 'Được phép (Max 2/con)' : 'Tạm khóa',
                        p.linkedStudentIds
                          .map((id) => snapshot.students.find((s) => s.id === id)?.fullName || id)
                          .join('; '),
                        p.notes,
                      ])
                    )
                  }
                  className="h-8 px-2.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Xuất CSV</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Phụ huynh</th>
                    <th className="py-2.5 px-4 font-semibold">Gmail & Zalo</th>
                    <th className="py-2.5 px-4 font-semibold">Con đang theo học</th>
                    <th className="py-2.5 px-4 font-semibold">Quyền dự thính</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredParents.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50 align-top">
                      <td className="py-2.5 px-4">
                        <p className="font-bold text-[#0F2D52]">{p.fullName}</p>
                        <p className="text-[11px] font-semibold text-blue-700">
                          {PARENT_REL_LABELS[p.relationship]}
                        </p>
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-mono text-slate-700">{p.email}</p>
                        <p className="text-[11px] text-slate-500">{p.zaloContact || p.phoneMasked}</p>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex flex-wrap gap-1">
                          {p.linkedStudentIds.map((stId) => {
                            const st = snapshot.students.find((x) => x.id === stId);
                            return (
                              <span
                                key={stId}
                                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0F2D52] font-semibold text-[11px]"
                              >
                                {st ? `${st.fullName} (${st.grade})` : stId}
                              </span>
                            );
                          })}
                        </div>
                        {p.notes && <p className="text-[11px] text-slate-500 mt-1">{p.notes}</p>}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            p.observerAllowed
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {p.observerAllowed ? 'Dự thính OK (2 suất/con)' : 'Tạm khóa dự thính'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => setEditingParent({ ...p })}
                          className="h-7 px-2 rounded border border-slate-300 hover:border-[#0F2D52] text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Sửa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteParent(p.id)}
                          className="h-7 px-2 rounded border border-slate-200 hover:border-red-300 text-slate-500 hover:text-[#C8102E] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUBTAB 3: TEACHERS ROSTER (EDIT + STATUS + CSV EXPORT)            */}
      {/* ================================================================= */}
      {subTab === 'teachers' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAddTeacher(e)}
            className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs items-end"
          >
            <label className="md:col-span-3 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Họ tên Giáo viên *</span>
              <input
                type="text"
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="VD: Thầy Phạm Minh Tuấn"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              />
            </label>
            <label className="md:col-span-3 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Gmail đăng nhập lớp *</span>
              <input
                type="email"
                value={tEmail}
                onChange={(e) => setTEmail(e.target.value)}
                placeholder="giaovien@gmail.com"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2D52]"
              />
            </label>
            <label className="md:col-span-3 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Chuyên môn</span>
              <input
                type="text"
                value={tSpec}
                onChange={(e) => setTSpec(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              />
            </label>
            <label className="md:col-span-2 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Khối phụ trách</span>
              <input
                type="text"
                value={tGrades}
                onChange={(e) => setTGrades(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              />
            </label>
            <button
              type="submit"
              disabled={saving}
              className="md:col-span-1 h-9 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>Thêm</span>
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-bold text-[#0F2D52]">
                Danh sách Giáo viên TKS ({filteredTeachers.length})
              </p>
              <div className="flex items-center gap-2">
                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm tên, Gmail, chuyên môn..."
                    className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsvFile(
                      'danh-sach-giao-vien-tks.csv',
                      ['Họ tên', 'Gmail', 'Điện thoại', 'Chuyên môn', 'Khối phụ trách', 'Trạng thái'],
                      filteredTeachers.map((t) => [
                        t.fullName,
                        t.email,
                        t.phoneMasked,
                        t.specialties,
                        t.gradesTaught.join('; '),
                        t.status === 'active' ? 'Đang dạy' : 'Tạm nghỉ',
                      ])
                    )
                  }
                  className="h-8 px-2.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Xuất CSV</span>
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Giáo viên</th>
                    <th className="py-2.5 px-4 font-semibold">Tài khoản Gmail & Liên hệ</th>
                    <th className="py-2.5 px-4 font-semibold">Chuyên môn & Khối dạy</th>
                    <th className="py-2.5 px-4 font-semibold">Trạng thái</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredTeachers.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-semibold text-[#0F2D52] whitespace-nowrap">
                        {t.fullName}
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-mono text-slate-700">{t.email}</p>
                        <p className="text-[11px] text-slate-500">{t.phoneMasked}</p>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        <span className="text-[#0F2D52] font-medium">{t.specialties}</span> ·{' '}
                        <span className="font-mono text-[11px]">{t.gradesTaught.join(', ')}</span>
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            t.status === 'active'
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {t.status === 'active' ? 'Đang phụ trách' : 'Tạm nghỉ'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => setEditingTeacher({ ...t })}
                          className="h-7 px-2 rounded border border-slate-300 hover:border-[#0F2D52] text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Sửa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTeacher(t.id)}
                          className="h-7 px-2 rounded border border-slate-200 hover:border-red-300 text-slate-500 hover:text-[#C8102E] cursor-pointer"
                          title="Xóa giáo viên"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUBTAB 4: STUDY GROUPS                                            */}
      {/* ================================================================= */}
      {subTab === 'groups' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAddGroup(e)}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <label className="md:col-span-4 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Tên Nhóm học *</span>
                <input
                  type="text"
                  value={gName}
                  onChange={(e) => setGName(e.target.value)}
                  placeholder="VD: Ca ZPD Đa Cấp Tối Thứ 2–6"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                />
              </label>
              <label className="md:col-span-2 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Mô hình nhóm</span>
                <select
                  value={gMode}
                  onChange={(e) => setGMode(e.target.value as StudyGroupMode)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                >
                  <option value="multi_grade_zpd">Ca ZPD Đa Cấp</option>
                  <option value="grade_cohort">Nhóm Đồng Cấp</option>
                  <option value="coaching_1on1">Kèm 1-1</option>
                </select>
              </label>
              <label className="md:col-span-2 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Giáo viên phụ trách</span>
                <select
                  value={gTeacherId}
                  onChange={(e) => setGTeacherId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                >
                  {snapshot.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="md:col-span-2 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Mã phòng ZPD</span>
                <input
                  type="text"
                  value={gRoomId}
                  onChange={(e) => setGRoomId(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2D52]"
                />
              </label>
              <label className="md:col-span-2 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Lịch cố định</span>
                <input
                  type="text"
                  value={gPattern}
                  onChange={(e) => setGPattern(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="font-semibold text-[#0F2D52] block">
                Chọn Học sinh vào nhóm ({gSelectedStudentIds.length} HS):
              </span>
              <div className="flex flex-wrap gap-2">
                {snapshot.students.map((s) => {
                  const picked = gSelectedStudentIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setGSelectedStudentIds((prev) =>
                          prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                        )
                      }
                      className={`px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer ${
                        picked
                          ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                          : 'bg-[#F8FAFC] text-[#0F2D52] border-slate-300'
                      }`}
                    >
                      {s.fullName} ({s.grade})
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tạo Nhóm học mới</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {snapshot.groups.map((g) => (
              <article
                key={g.id}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] font-semibold text-[#C8102E]">
                      {GROUP_MODE_LABELS[g.mode]} · Phòng: {g.roomId}
                    </p>
                    <h3 className="font-display text-sm font-bold text-[#0F2D52] mt-0.5">
                      {g.name}
                    </h3>
                  </div>
                  {onOpenZpdClassroom && (
                    <button
                      type="button"
                      onClick={() => onOpenZpdClassroom(g.roomId)}
                      className="h-7 px-2.5 rounded border border-slate-300 hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <span>Mở phòng</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <p className="text-slate-600">
                  GV phụ trách: <strong className="text-[#0F2D52]">{g.teacherName}</strong> (
                  <span className="font-mono">{g.teacherEmail}</span>)
                </p>
                <p className="text-slate-600">
                  Lịch tuần: <strong className="text-[#0F2D52]">{g.weeklyPattern}</strong> · Khối:{' '}
                  {g.grades.join(', ')}
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  {g.studentEmails.length} Gmail học sinh đã gán
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* SUBTAB 5: CLASS SCHEDULES & 10-MINUTE AUTO-REMINDER ENGINE        */}
      {/* ================================================================= */}
      {subTab === 'schedules' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleAddSchedule(e, false)}
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <p className="font-bold text-[#0F2D52]">Lên lịch buổi học trực tuyến mới</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => void handleAddSchedule(e, true)}
                  className="h-8 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tạo buổi học sau 8 phút (Test nhắc 10p)</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleRunReminderNow()}
                  className="h-8 px-3 rounded-lg border border-slate-300 bg-[#F8FAFC] hover:border-[#0F2D52] text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                  <span>Quét & Gửi Email nhắc ngay</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <label className="md:col-span-3 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Chọn Nhóm học *</span>
                <select
                  value={schGroupId}
                  onChange={(e) => setSchGroupId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                >
                  {snapshot.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.roomId})
                    </option>
                  ))}
                </select>
              </label>
              <label className="md:col-span-4 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Tiêu đề buổi học</span>
                <input
                  type="text"
                  value={schTitle}
                  onChange={(e) => setSchTitle(e.target.value)}
                  placeholder="VD: Ôn hàm số bậc nhất & tiếp tuyến Parabol"
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                />
              </label>
              <label className="md:col-span-3 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Giờ bắt đầu</span>
                <input
                  type="datetime-local"
                  value={schStartLocal}
                  onChange={(e) => setSchStartLocal(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2D52]"
                />
              </label>
              <label className="md:col-span-2 space-y-1 block">
                <span className="font-semibold text-[#0F2D52]">Thời lượng (phút)</span>
                <input
                  type="number"
                  min={30}
                  max={180}
                  value={schDurationMin}
                  onChange={(e) => setSchDurationMin(Number(e.target.value) || 90)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2D52]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={schNotes}
                onChange={(e) => setSchNotes(e.target.value)}
                placeholder="Ghi chú dặn dò giáo viên & học sinh (tùy chọn)..."
                className="flex-1 min-w-[240px] h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              />
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Lưu Lịch học</span>
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Buổi học & Nhóm</th>
                    <th className="py-2.5 px-4 font-semibold">Thời gian</th>
                    <th className="py-2.5 px-4 font-semibold">Phòng & GV</th>
                    <th className="py-2.5 px-4 font-semibold">Nhắc 10p</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {snapshot.schedules.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4">
                        <p className="font-semibold text-[#0F2D52]">{s.title}</p>
                        <p className="text-[11px] text-slate-500">{s.groupName}</p>
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap text-[#0F2D52]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#C8102E]" />
                          {new Date(s.startAtIso).toLocaleString('vi-VN', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-mono text-[#0F2D52]">{s.roomId}</p>
                        <p className="text-[11px] text-slate-500">{s.teacherName}</p>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {s.reminder10mSent ? (
                          <span className="text-emerald-800 font-semibold">Đã gửi Email</span>
                        ) : (
                          <span className="text-amber-800 font-semibold">Chờ T-10p</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => void handleRunReminderNow(s.id)}
                          className="h-7 px-2 rounded border border-slate-200 hover:border-[#0F2D52] text-[#0F2D52] cursor-pointer inline-flex items-center gap-1"
                        >
                          <Send className="w-3 h-3 text-[#C8102E]" />
                          <span>Nhắc ngay</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadScheduleIcs(s)}
                          className="h-7 px-2 rounded border border-slate-200 hover:border-[#0F2D52] text-[#0F2D52] cursor-pointer"
                        >
                          <Download className="w-3 h-3 inline" />
                        </button>
                        {onOpenZpdClassroom && (
                          <button
                            type="button"
                            onClick={() => onOpenZpdClassroom(s.roomId)}
                            className="h-7 px-2.5 rounded bg-[#0F2D52] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Vào phòng
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: EDIT STUDENT DETAILS ==================== */}
      {editingStudent && (
        <div className="fixed inset-0 z-[95] bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveStudentEdit(e)}
            className="w-full max-w-2xl bg-white rounded-xl border border-slate-300 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-[#0F2D52] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Chỉnh sửa Hồ sơ Học sinh · {editingStudent.fullName}</h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="px-3 py-1 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Đóng</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs max-h-[75vh] overflow-y-auto">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Họ tên Học sinh</span>
                <input
                  type="text"
                  value={editingStudent.fullName}
                  onChange={(e) => setEditingStudent({ ...editingStudent, fullName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Gmail vào lớp</span>
                <input
                  type="email"
                  value={editingStudent.studentEmail}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, studentEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Khối lớp</span>
                <select
                  value={editingStudent.grade}
                  onChange={(e) => setEditingStudent({ ...editingStudent, grade: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Trường đang học</span>
                <input
                  type="text"
                  value={editingStudent.schoolName || ''}
                  onChange={(e) => setEditingStudent({ ...editingStudent, schoolName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Tình trạng Học phí</span>
                <select
                  value={editingStudent.tuitionStatus || 'paid'}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      tuitionStatus: e.target.value as StudentRosterItem['tuitionStatus'],
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="paid">Đã đóng học phí</option>
                  <option value="due_soon">Sắp đến kỳ đóng</option>
                  <option value="trial">Đang học thử</option>
                  <option value="scholarship">Học bổng TKS</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Mức độ ZPD hiện tại</span>
                <select
                  value={editingStudent.zpdLevel}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      zpdLevel: e.target.value as StudentZpdState,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="independent">Độc lập</option>
                  <option value="in_zpd">Trong vùng ZPD</option>
                  <option value="stuck">Cần thầy gỡ nút</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Phụ huynh 1 (Cha/Mẹ)</span>
                <input
                  type="text"
                  value={editingStudent.parent1Name || editingStudent.parentName}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, parent1Name: e.target.value, parentName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Gmail Phụ huynh 1 (Suất dự thính 1)</span>
                <input
                  type="email"
                  value={editingStudent.parent1Email || ''}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, parent1Email: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Phụ huynh 2 (Cha/Mẹ)</span>
                <input
                  type="text"
                  value={editingStudent.parent2Name || ''}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, parent2Name: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Gmail Phụ huynh 2 (Suất dự thính 2)</span>
                <input
                  type="email"
                  value={editingStudent.parent2Email || ''}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, parent2Email: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-bold text-slate-700">Nhãn tùy biến (phân cách dấu phẩy)</span>
                <input
                  type="text"
                  value={(editingStudent.customTags || []).join(', ')}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      customTags: e.target.value
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-bold text-slate-700">Ghi chú chuyên môn & chăm sóc</span>
                <textarea
                  rows={2}
                  value={editingStudent.notes || ''}
                  onChange={(e) => setEditingStudent({ ...editingStudent, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="sm:col-span-2 flex items-center gap-2 font-semibold text-emerald-800">
                <input
                  type="checkbox"
                  checked={editingStudent.deviceLockEnabled !== false}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, deviceLockEnabled: e.target.checked })
                  }
                />
                <span>Bật khóa chống chia sẻ tài khoản (tối đa 1 thiết bị / 1 vị trí trong buổi học)</span>
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#0F2D52] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Lưu Hồ sơ Học sinh</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: EDIT PARENT DETAILS ==================== */}
      {editingParent && (
        <div className="fixed inset-0 z-[95] bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveParentEdit(e)}
            className="w-full max-w-xl bg-white rounded-xl border border-slate-300 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-[#0F2D52] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Chỉnh sửa Hồ sơ Phụ huynh · {editingParent.fullName}</h3>
              <button
                type="button"
                onClick={() => setEditingParent(null)}
                className="px-3 py-1 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Đóng</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Họ tên Phụ huynh</span>
                <input
                  type="text"
                  value={editingParent.fullName}
                  onChange={(e) => setEditingParent({ ...editingParent, fullName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Gmail dự thính</span>
                <input
                  type="email"
                  value={editingParent.email}
                  onChange={(e) => setEditingParent({ ...editingParent, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Quan hệ</span>
                <select
                  value={editingParent.relationship}
                  onChange={(e) =>
                    setEditingParent({
                      ...editingParent,
                      relationship: e.target.value as ParentRelationship,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="father">Cha</option>
                  <option value="mother">Mẹ</option>
                  <option value="guardian">Người giám hộ</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Zalo / Điện thoại</span>
                <input
                  type="text"
                  value={editingParent.zaloContact}
                  onChange={(e) =>
                    setEditingParent({ ...editingParent, zaloContact: e.target.value, phoneMasked: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <div className="sm:col-span-2 space-y-1.5">
                <span className="font-bold text-slate-700 block">Con đang liên kết:</span>
                <div className="flex flex-wrap gap-1.5">
                  {snapshot.students.map((st) => {
                    const checked = editingParent.linkedStudentIds.includes(st.id);
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() =>
                          setEditingParent({
                            ...editingParent,
                            linkedStudentIds: checked
                              ? editingParent.linkedStudentIds.filter((id) => id !== st.id)
                              : [...editingParent.linkedStudentIds, st.id],
                          })
                        }
                        className={`px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer ${
                          checked
                            ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                            : 'bg-slate-50 text-slate-700 border-slate-300'
                        }`}
                      >
                        {st.fullName} ({st.grade})
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="sm:col-span-2 space-y-1">
                <span className="font-bold text-slate-700">Ghi chú</span>
                <textarea
                  rows={2}
                  value={editingParent.notes}
                  onChange={(e) => setEditingParent({ ...editingParent, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="sm:col-span-2 flex items-center gap-2 font-semibold text-emerald-800">
                <input
                  type="checkbox"
                  checked={editingParent.observerAllowed}
                  onChange={(e) =>
                    setEditingParent({ ...editingParent, observerAllowed: e.target.checked })
                  }
                />
                <span>Cho phép dự thính lớp học trực tuyến (tối đa 2 suất Cha & Mẹ / mỗi học sinh)</span>
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingParent(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#0F2D52] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Lưu Phụ huynh</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: EDIT TEACHER DETAILS ==================== */}
      {editingTeacher && (
        <div className="fixed inset-0 z-[95] bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSaveTeacherEdit(e)}
            className="w-full max-w-xl bg-white rounded-xl border border-slate-300 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-[#0F2D52] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Chỉnh sửa Hồ sơ Giáo viên · {editingTeacher.fullName}</h3>
              <button
                type="button"
                onClick={() => setEditingTeacher(null)}
                className="px-3 py-1 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Đóng</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Họ tên Giáo viên</span>
                <input
                  type="text"
                  value={editingTeacher.fullName}
                  onChange={(e) => setEditingTeacher({ ...editingTeacher, fullName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Gmail đăng nhập</span>
                <input
                  type="email"
                  value={editingTeacher.email}
                  onChange={(e) => setEditingTeacher({ ...editingTeacher, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">SĐT / Zalo</span>
                <input
                  type="text"
                  value={editingTeacher.phoneMasked}
                  onChange={(e) =>
                    setEditingTeacher({ ...editingTeacher, phoneMasked: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-700">Trạng thái</span>
                <select
                  value={editingTeacher.status}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      status: e.target.value === 'paused' ? 'paused' : 'active',
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="active">Đang phụ trách</option>
                  <option value="paused">Tạm nghỉ</option>
                </select>
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="font-bold text-slate-700">Chuyên môn giảng dạy</span>
                <input
                  type="text"
                  value={editingTeacher.specialties}
                  onChange={(e) =>
                    setEditingTeacher({ ...editingTeacher, specialties: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="font-bold text-slate-700">Khối phụ trách (phân cách dấu phẩy)</span>
                <input
                  type="text"
                  value={editingTeacher.gradesTaught.join(', ')}
                  onChange={(e) =>
                    setEditingTeacher({
                      ...editingTeacher,
                      gradesTaught: e.target.value
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTeacher(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-[#0F2D52] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Lưu Giáo viên</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
