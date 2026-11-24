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
} from 'lucide-react';
import type { StudentZpdState } from '../data/zpdClassroomData';
import type {
  AcademySnapshot,
  ClassScheduleItem,
  StudentRosterItem,
  StudyGroupItem,
  StudyGroupMode,
  TeacherRosterItem,
} from '../types/academy';
import {
  deleteStudentFirestore,
  deleteTeacherFirestore,
  downloadScheduleIcs,
  fetchAcademySnapshot,
  isValidGmailAddress,
  normalizeEmail,
  saveAcademySnapshotToServer,
  triggerScheduleReminderCheck,
  upsertClassScheduleFirestore,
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

export function AdminAcademyManager({
  initialSection,
  hasFirestoreWriteAccess,
  onOpenZpdClassroom,
}: AdminAcademyManagerProps) {
  const [subTab, setSubTab] = useState<'teachers' | 'students' | 'groups' | 'schedules'>(
    initialSection === 'schedule' ? 'schedules' : 'teachers'
  );
  const [snapshot, setSnapshot] = useState<AcademySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Teacher form
  const [tName, setTName] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tSpec, setTSpec] = useState('Toán Tư Duy & ZPD Đa Cấp');
  const [tGrades, setTGrades] = useState('Lớp 6, Lớp 7, Lớp 8, Lớp 9');

  // Student form
  const [sName, setSName] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sOwnerType, setSOwnerType] = useState<'student' | 'parent_guardian'>('student');
  const [sGrade, setSGrade] = useState('Lớp 8');
  const [sParent, setSParent] = useState('');
  const [sZpd, setSZpd] = useState<StudentZpdState>('in_zpd');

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
    setSubTab(initialSection === 'schedule' ? 'schedules' : 'teachers');
  }, [initialSection]);

  useEffect(() => {
    let active = true;
    void fetchAcademySnapshot().then((data) => {
      if (!active) return;
      setSnapshot(data);
      if (data.teachers[0]) setGTeacherId(data.teachers[0].id);
      if (data.groups[0]) setSchGroupId(data.groups[0].id);
      setLoading(false);
    });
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
      setSnapshot(saved);
      if (hasFirestoreWriteAccess && firestoreAction) {
        await firestoreAction().catch(() => {
          // Keep REST save authoritative even if offline/rules reject mirror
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
      phoneMasked: '090****888',
      specialties: tSpec.trim() || 'Toán Tư Duy TKS',
      gradesTaught: tGrades
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      bio: 'Giáo viên chính thức Toán Học Khai Sáng.',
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

  const q = searchTerm.trim().toLowerCase();
  const filteredTeachers = useMemo(
    () =>
      (snapshot?.teachers || []).filter(
        (t) =>
          !q ||
          t.fullName.toLowerCase().includes(q) ||
          t.email.toLowerCase().includes(q) ||
          t.specialties.toLowerCase().includes(q)
      ),
    [snapshot, q]
  );
  const filteredStudents = useMemo(
    () =>
      (snapshot?.students || []).filter(
        (s) =>
          !q ||
          s.fullName.toLowerCase().includes(q) ||
          s.studentEmail.toLowerCase().includes(q) ||
          s.grade.toLowerCase().includes(q)
      ),
    [snapshot, q]
  );

  if (loading || !snapshot) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
        Đang tải dữ liệu Giáo viên · Học sinh · Nhóm học · Lịch học...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Sub-Navigation */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-semibold text-[#C8102E]">
              QUẢN TRỊ HỌC VỤ · DANH SÁCH GMAIL · NHÓM HỌC ZPD · LỊCH HỌC NHẮC 10 PHÚT
            </p>
            <h2 className="font-display text-lg font-bold text-[#0F2D52] mt-0.5">
              Điều phối Giáo viên, Học sinh & Lịch dạy trực tuyến TKS
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'teachers', label: `Giáo viên (${snapshot.teachers.length})`, icon: GraduationCap },
                { id: 'students', label: `Học sinh (${snapshot.students.length})`, icon: Users },
                { id: 'groups', label: `Nhóm học (${snapshot.groups.length})`, icon: Layers },
                { id: 'schedules', label: `Lịch học (${snapshot.schedules.length})`, icon: Calendar },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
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
      {/* SUBTAB 1: TEACHERS ROSTER                                         */}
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
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
              <p className="text-xs font-bold text-[#0F2D52]">
                Danh sách Giáo viên TKS ({filteredTeachers.length})
              </p>
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm tên, Gmail, chuyên môn..."
                  className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Giáo viên</th>
                    <th className="py-2.5 px-4 font-semibold">Tài khoản Gmail</th>
                    <th className="py-2.5 px-4 font-semibold">Chuyên môn & Khối dạy</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredTeachers.map((t) => (
                    <tr key={t.id} className="h-11 hover:bg-slate-50">
                      <td className="py-2 px-4 font-semibold text-[#0F2D52] whitespace-nowrap">
                        {t.fullName}
                      </td>
                      <td className="py-2 px-4 font-mono text-slate-600">{t.email}</td>
                      <td className="py-2 px-4 text-slate-600">
                        <span className="text-[#0F2D52]">{t.specialties}</span> ·{' '}
                        <span className="font-mono text-[11px]">{t.gradesTaught.join(', ')}</span>
                      </td>
                      <td className="py-2 px-4 text-right">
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
      {/* SUBTAB 2: STUDENTS ROSTER                                         */}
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
              <span className="font-semibold text-[#0F2D52]">Gmail vào lớp *</span>
              <input
                type="email"
                value={sEmail}
                onChange={(e) => setSEmail(e.target.value)}
                placeholder="hocsinh@gmail.com"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2D52]"
              />
            </label>
            <label className="md:col-span-2 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Loại Gmail</span>
              <select
                value={sOwnerType}
                onChange={(e) => setSOwnerType(e.target.value as 'student' | 'parent_guardian')}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              >
                <option value="student">Gmail Học sinh</option>
                <option value="parent_guardian">Gmail Phụ huynh bảo trợ</option>
              </select>
            </label>
            <label className="md:col-span-1 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Lớp</span>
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
              <span className="font-semibold text-[#0F2D52]">Phụ huynh</span>
              <input
                type="text"
                value={sParent}
                onChange={(e) => setSParent(e.target.value)}
                placeholder="Chị Lan Anh"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              />
            </label>
            <label className="md:col-span-1 space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">ZPD</span>
              <select
                value={sZpd}
                onChange={(e) => setSZpd(e.target.value as StudentZpdState)}
                className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              >
                <option value="independent">Độc lập</option>
                <option value="in_zpd">Trong ZPD</option>
                <option value="stuck">Cần hỗ trợ</option>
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
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
              <p className="text-xs font-bold text-[#0F2D52]">
                Danh sách Học sinh & Tài khoản Gmail ({filteredStudents.length})
              </p>
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm tên, lớp, Gmail..."
                  className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Học sinh</th>
                    <th className="py-2.5 px-4 font-semibold">Khối</th>
                    <th className="py-2.5 px-4 font-semibold">Gmail đăng nhập</th>
                    <th className="py-2.5 px-4 font-semibold">Phụ huynh</th>
                    <th className="py-2.5 px-4 font-semibold">Mức ZPD</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredStudents.map((s) => (
                    <tr key={s.id} className="h-11 hover:bg-slate-50">
                      <td className="py-2 px-4 font-semibold text-[#0F2D52] whitespace-nowrap">
                        {s.fullName}
                      </td>
                      <td className="py-2 px-4 font-mono whitespace-nowrap">{s.grade}</td>
                      <td className="py-2 px-4 font-mono text-slate-600">
                        {s.studentEmail}{' '}
                        {s.emailOwnerType === 'parent_guardian' && (
                          <span className="text-[10px] text-amber-800 font-sans font-semibold">
                            (PH bảo trợ)
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-4 text-slate-600">{s.parentName}</td>
                      <td className="py-2 px-4 font-semibold text-[#0F2D52]">
                        {ZPD_LABELS[s.zpdLevel]}
                      </td>
                      <td className="py-2 px-4 text-right">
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
      {/* SUBTAB 3: STUDY GROUPS (MULTI-GRADE ZPD / COHORT / 1-ON-1)        */}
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
      {/* SUBTAB 4: CLASS SCHEDULES & 10-MINUTE AUTO-REMINDER ENGINE        */}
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
                          title="Gửi email nhắc lịch ngay cho ca này"
                          className="h-7 px-2 rounded border border-slate-200 hover:border-[#0F2D52] text-[#0F2D52] cursor-pointer inline-flex items-center gap-1"
                        >
                          <Send className="w-3 h-3 text-[#C8102E]" />
                          <span>Nhắc ngay</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadScheduleIcs(s)}
                          title="Tải tệp .ics"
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
    </div>
  );
}
