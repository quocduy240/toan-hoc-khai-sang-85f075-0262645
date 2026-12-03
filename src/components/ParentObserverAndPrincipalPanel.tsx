import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  Heart,
  Download,
  CheckCircle2,
  ClipboardList,
  UserPlus,
  Send,
  ShieldCheck,
  ExternalLink,
  Mail,
  Sparkles,
  Image as ImageIcon,
  MessageSquare,
  Bell,
  Pencil,
  Save,
  Share2,
  Youtube,
  BookOpen,
  GitBranch,
  Video,
  CalendarClock,
  Radio,
  Search,
  AlertTriangle,
  Users,
  RefreshCw,
} from 'lucide-react';
import type { ZpdBoardConfig, ZpdClassroomStudent, StudentZpdState } from '../data/zpdClassroomData';
import type {
  ClassEnrollmentRequest,
  ClassroomRole,
  MediaQuestionItem,
  ParentNotificationPreference,
  PrincipalClassRadarItem,
  PrincipalObservationRecord,
  SessionMultimediaDigest,
  StudentSessionReport,
} from '../types/zpdWhiteboard';
import { isValidGmailAddress, normalizeEmail } from '../services/academyService';
import { MathFormula } from './MathFormula';
import type { SocialSharePayload } from './SocialShareKitModal';

interface ParentObserverAndPrincipalPanelProps {
  roleView: ClassroomRole;
  boards: ZpdBoardConfig[];
  students: ZpdClassroomStudent[];
  activeStudent: ZpdClassroomStudent;
  questions: MediaQuestionItem[];
  classRequests: ClassEnrollmentRequest[];
  parentReports: Record<string, StudentSessionReport>;
  onSelectStudentId: (id: string) => void;
  onSubmitEnrollment: (
    req: Omit<ClassEnrollmentRequest, 'id' | 'status' | 'principalNote' | 'createdAt'>
  ) => void;
  onApproveEnrollment: (params: {
    requestId: string;
    assignedBoardId: 'board-1' | 'board-2' | 'board-3' | 'board-4';
    principalNote: string;
    addToLiveRoom: boolean;
  }) => void;
  onUpdateParentReport: (params: {
    studentId: string;
    teacherWarmNote: string;
    nextPracticeSuggestion: string;
    boardSnapshotUrl?: string;
    boardSnapshotTitle?: string;
  }) => void;
  onOpenShareKit?: (payload: SocialSharePayload) => void;
  onEnterClassroomAsPrincipal?: (
    roomId: string,
    mode: 'silent' | 'active',
    classItem: PrincipalClassRadarItem
  ) => void;
}

const ZPD_LABEL_VI: Record<StudentZpdState, string> = {
  independent: 'Trạm Thử thách (Tự chủ)',
  in_zpd: 'Trạm Chinh phục (Vùng ZPD)',
  stuck: 'Trạm Khởi động (Đường băng — Thầy đang đồng hành)',
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function maskPhone(phone: string): string {
  const clean = phone.replace(/\s+/g, '');
  if (clean.length < 7) return clean;
  return `${clean.slice(0, 3)}***${clean.slice(-3)}`;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

function downloadStudentReportHtml(
  report: StudentSessionReport,
  studentQuestions: MediaQuestionItem[],
  teacherName: string
) {
  const snapshotHtml = report.boardSnapshotUrl
    ? `<div style="margin-top:20px;border:1px solid #cbd5e1;border-radius:10px;padding:14px;background:#f8fafc;">
         <p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#0F2D52;">Ảnh chụp bảng giảng giải đính kèm: ${escapeHtml(
           report.boardSnapshotTitle || 'Bảng ZPD'
         )}</p>
         <img src="${report.boardSnapshotUrl}" alt="Ảnh chụp bảng giảng giải Toán Học Khai Sáng" style="width:100%;max-height:420px;object-fit:contain;border:1px solid #e2e8f0;border-radius:8px;background:#fff;" />
       </div>`
    : '';

  const qHtml =
    studentQuestions.length > 0
      ? `<div style="margin-top:20px;">
           <h3 style="font-size:15px;color:#0F2D52;margin-bottom:8px;">Nhật ký câu hỏi & tháo gỡ nút thắt trong buổi học (${studentQuestions.length})</h3>
           ${studentQuestions
             .map(
               (q) => `<div style="border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin-bottom:8px;background:#fff;">
                 <p style="margin:0;font-size:13px;color:#0F2D52;"><strong>Câu hỏi của con:</strong> ${escapeHtml(
                   q.text
                 )}</p>
                 ${
                   q.teacherFeedback
                     ? `<p style="margin:6px 0 0;font-size:13px;color:#065f46;"><strong>Lời nhắn của Thầy/Cô:</strong> ${escapeHtml(
                         q.teacherFeedback
                       )}</p>`
                     : ''
                 }
               </div>`
             )
             .join('')}
         </div>`
      : '';

  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>Báo cáo Học tập TKS — ${escapeHtml(report.studentName)}</title>
</head>
<body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f8fafc;color:#0F2D52;padding:32px;">
  <div style="max-width:780px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:14px;padding:28px;">
    <div style="border-bottom:2px solid #0F2D52;padding-bottom:14px;display:flex;justify-content:space-between;align-items:flex-end;">
      <div>
        <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.06em;color:#C8102E;">TOÁN HỌC KHAI SÁNG (TKS · TOANKHAISANG.APP)</p>
        <h1 style="margin:4px 0 0;font-size:22px;color:#0F2D52;">Phiếu Báo Cáo Tình Hình Học Tập ZPD</h1>
      </div>
      <p style="margin:0;font-size:12px;color:#475569;">Trao Trí Thức - Gửi Yêu Thương</p>
    </div>

    <table style="width:100%;border-collapse:collapse;margin-top:18px;font-size:13px;">
      <tr>
        <td style="padding:8px 0;color:#475569;">Học sinh:</td>
        <td style="padding:8px 0;font-weight:700;">${escapeHtml(report.studentName)} (${escapeHtml(report.grade)})</td>
        <td style="padding:8px 0;color:#475569;">Giáo viên phụ trách:</td>
        <td style="padding:8px 0;font-weight:700;">${escapeHtml(teacherName)}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#475569;">Vùng ZPD đầu buổi:</td>
        <td style="padding:8px 0;">${escapeHtml(ZPD_LABEL_VI[report.initialZpd])}</td>
        <td style="padding:8px 0;color:#475569;">Vùng ZPD hiện tại:</td>
        <td style="padding:8px 0;font-weight:700;color:#065f46;">${escapeHtml(ZPD_LABEL_VI[report.currentZpd])}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#475569;">Câu hỏi đã đặt / đã tháo gỡ:</td>
        <td style="padding:8px 0;font-weight:700;">${report.questionsAsked} / ${report.questionsResolved}</td>
        <td style="padding:8px 0;color:#475569;">Nấc Trợ lực đã dùng:</td>
        <td style="padding:8px 0;">${report.scaffoldUsed}/3 nấc</td>
      </tr>
    </table>

    <div style="margin-top:18px;padding:16px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#C8102E;">LỜI NHẮN TẬN TÂM TỪ THẦY/CÔ</p>
      <p style="margin:0;font-size:14px;line-height:1.65;color:#0F2D52;">${escapeHtml(report.teacherWarmNote)}</p>
    </div>

    <div style="margin-top:14px;padding:16px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#0F2D52;">GỢI Ý LUYỆN TẬP NHẸ NHÀNG TẠI NHÀ</p>
      <p style="margin:0;font-size:14px;line-height:1.65;color:#1e293b;">${escapeHtml(
        report.nextPracticeSuggestion
      )}</p>
    </div>

    ${snapshotHtml}
    ${qHtml}

    <p style="margin-top:24px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">
      Triết lý Toán Khai Sáng: “Khai sáng cho trẻ - Hạnh phúc của thầy.” · Xuất lúc ${new Date().toLocaleString(
        'vi-VN'
      )}
    </p>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bao-cao-tks-${report.studentId}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ParentObserverAndPrincipalPanel({
  roleView,
  boards,
  students,
  activeStudent,
  questions,
  classRequests,
  parentReports,
  onSelectStudentId,
  onSubmitEnrollment,
  onApproveEnrollment,
  onUpdateParentReport,
  onOpenShareKit,
  onEnterClassroomAsPrincipal,
}: ParentObserverAndPrincipalPanelProps) {
  // Teacher report editor draft
  const [editingStudentId, setEditingStudentId] = useState<string>(activeStudent.id);
  const activeReport: StudentSessionReport = useMemo(() => {
    const targetId = roleView === 'teacher' ? editingStudentId : activeStudent.id;
    const stu = students.find((s) => s.id === targetId) || activeStudent;
    return (
      parentReports[stu.id] || {
        studentId: stu.id,
        studentName: stu.name,
        grade: stu.grade,
        initialZpd: stu.zpdState,
        currentZpd: stu.zpdState,
        questionsAsked: 0,
        questionsResolved: 0,
        scaffoldUsed: stu.scaffoldLevel,
        computeEnginePassed: stu.zpdState === 'independent',
        teacherWarmNote: `Con ${stu.name} đang học tập rất tích cực cùng Thầy/Cô tại phòng học ZPD.`,
        nextPracticeSuggestion: 'Ôn lại 10 phút đồ thị trực quan trên Bàn học ZPD.',
        updatedAt: new Date().toISOString(),
      }
    );
  }, [roleView, editingStudentId, activeStudent, students, parentReports]);

  const [warmNoteDraft, setWarmNoteDraft] = useState(activeReport.teacherWarmNote);
  const [practiceDraft, setPracticeDraft] = useState(activeReport.nextPracticeSuggestion);
  const [reportSavedMsg, setReportSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setWarmNoteDraft(activeReport.teacherWarmNote);
    setPracticeDraft(activeReport.nextPracticeSuggestion);
  }, [activeReport.studentId, activeReport.teacherWarmNote, activeReport.nextPracticeSuggestion]);

  // =========================================================================
  // PARENT SMART ZALO & EMAIL REGISTRATION STATE (Auto-hide when saved + Edit)
  // =========================================================================
  const [notifPref, setNotifPref] = useState<ParentNotificationPreference | null>(null);
  const [isEditingNotif, setIsEditingNotif] = useState(false);
  const [zaloDraft, setZaloDraft] = useState('');
  const [emailDraft, setEmailDraft] = useState('');
  const [recvReport, setRecvReport] = useState(true);
  const [recvTranscript, setRecvTranscript] = useState(true);
  const [recvUrgent, setRecvUrgent] = useState(true);
  const [freqDraft, setFreqDraft] = useState<'every_session' | 'weekly_digest'>('every_session');
  const [notifSaving, setNotifSaving] = useState(false);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);

  // Parent 3-Format Session Digest State
  const [digest, setDigest] = useState<SessionMultimediaDigest | null>(null);
  const [digestTab, setDigestTab] = useState<'multimedia' | 'concepts' | 'mindmap'>('multimedia');
  const [digestLoading, setDigestLoading] = useState(false);
  const [digestWarning, setDigestWarning] = useState<string | null>(null);
  const mindmapSvgRef = useRef<SVGSVGElement | null>(null);

  // Fetch Parent Notification Preferences whenever activeStudent changes in Parent View
  useEffect(() => {
    if (roleView !== 'parent') return;
    let mounted = true;
    setNotifError(null);
    setNotifFeedback(null);

    void fetch(`/api/parent/notifications?studentId=${encodeURIComponent(activeStudent.id)}`)
      .then((r) => r.json())
      .then((data: { preference?: ParentNotificationPreference }) => {
        if (!mounted || !data.preference) return;
        const p = data.preference;
        setNotifPref(p);
        setZaloDraft(p.zaloPhone || '');
        setEmailDraft(p.email || '');
        setRecvReport(p.receiveSessionReport !== false);
        setRecvTranscript(p.receiveTranscript !== false);
        setRecvUrgent(p.receiveUrgentZpdAlert !== false);
        setFreqDraft(p.frequency === 'weekly_digest' ? 'weekly_digest' : 'every_session');
        setIsEditingNotif(!p.isRegistered);
      })
      .catch(() => {
        if (mounted) setIsEditingNotif(true);
      });

    return () => {
      mounted = false;
    };
  }, [roleView, activeStudent.id]);

  // Generate 3-Format Session Digest helper
  const handleGenerateSessionDigest = async () => {
    setDigestLoading(true);
    setDigestWarning(null);
    try {
      const resp = await fetch('/api/parent/session-digest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: activeReport.studentName,
          grade: activeReport.grade,
          teacherName: 'ThS. Nguyễn Minh Khôi',
          topicTitle: 'Độ dốc, Hàm số bậc nhất & Cầu nối Đạo hàm ZPD',
          teacherWarmNote: activeReport.teacherWarmNote,
          nextPracticeSuggestion: activeReport.nextPracticeSuggestion,
          currentZpd: activeReport.currentZpd,
          questionsResolved: activeReport.questionsResolved,
        }),
      });
      const data = (await resp.json()) as {
        digest?: SessionMultimediaDigest;
        aiWarning?: string;
        error?: string;
      };
      if (!resp.ok || !data.digest) {
        throw new Error(data.error || 'Không thể tạo báo cáo 3 định dạng.');
      }
      setDigest(data.digest);
      if (data.aiWarning) setDigestWarning(data.aiWarning);
    } catch (err) {
      setDigestWarning(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ tạo báo cáo.');
    } finally {
      setDigestLoading(false);
    }
  };

  // Auto-load initial 3-format report when opening parent view or switching child
  useEffect(() => {
    if (roleView !== 'parent') return;
    void handleGenerateSessionDigest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleView, activeStudent.id]);

  const handleSaveParentNotifications = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotifError(null);
    setNotifFeedback(null);
    setNotifSaving(true);
    try {
      const resp = await fetch('/api/parent/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: activeStudent.id,
          studentName: activeStudent.name,
          zaloPhone: zaloDraft.trim(),
          email: emailDraft.trim(),
          receiveSessionReport: recvReport,
          receiveTranscript: recvTranscript,
          receiveUrgentZpdAlert: recvUrgent,
          frequency: freqDraft,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        preference?: ParentNotificationPreference;
        error?: string;
      };
      if (!resp.ok || !data.preference) {
        throw new Error(data.error || 'Không thể lưu đăng ký nhận thông báo.');
      }
      setNotifPref(data.preference);
      setIsEditingNotif(false);
      setNotifFeedback('Đã lưu kênh nhận Học bạ, Bảng điểm & Báo cáo buổi học qua Zalo / Email!');
    } catch (err) {
      setNotifError(err instanceof Error ? err.message : 'Lỗi lưu thông tin.');
    } finally {
      setNotifSaving(false);
    }
  };

  const handleDownloadMindmapPng = () => {
    const svgEl = mindmapSvgRef.current;
    if (!svgEl) return;
    const svgData = new XMLSerializer().serializeToString(svgEl);
    const img = new Image();
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 460;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `mindmap-buoi-hoc-${activeStudent.id}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  // =========================================================================
  // PRINCIPAL OPERATIONS CENTER: LIVE / UPCOMING / SCHEDULED RADAR STATE
  // =========================================================================
  const [principalTab, setPrincipalTab] = useState<'radar' | 'enrollments'>('radar');
  const [radarTimeframe, setRadarTimeframe] = useState<'live' | 'upcoming' | 'scheduled'>('live');
  const [radarClasses, setRadarClasses] = useState<PrincipalClassRadarItem[]>([]);
  const [radarObservations, setRadarObservations] = useState<PrincipalObservationRecord[]>([]);
  const [radarLoading, setRadarLoading] = useState(false);
  const [radarSearch, setRadarSearch] = useState('');
  const [radarTeacherFilter, setRadarTeacherFilter] = useState('all');
  const [radarOnlyNewStudents, setRadarOnlyNewStudents] = useState(false);
  const [radarOnlyZpdAlerts, setRadarOnlyZpdAlerts] = useState(false);
  const [radarSort, setRadarSort] = useState<
    'priority_new' | 'priority_stuck' | 'time_asc' | 'teacher' | 'room_code'
  >('priority_new');

  const fetchPrincipalRadar = async () => {
    setRadarLoading(true);
    try {
      const [radarResp, obsResp] = await Promise.all([
        fetch('/api/principal/classes-radar'),
        fetch('/api/principal/observations'),
      ]);
      const radarData = (await radarResp.json()) as { classes?: PrincipalClassRadarItem[] };
      const obsData = (await obsResp.json()) as { observations?: PrincipalObservationRecord[] };
      if (Array.isArray(radarData.classes)) setRadarClasses(radarData.classes);
      if (Array.isArray(obsData.observations)) setRadarObservations(obsData.observations);
    } catch {
      // Keep last known state
    } finally {
      setRadarLoading(false);
    }
  };

  useEffect(() => {
    if (roleView !== 'principal') return;
    void fetchPrincipalRadar();
  }, [roleView]);

  const teacherOptions = useMemo(() => {
    const names = Array.from(new Set(radarClasses.map((c) => c.teacherName)));
    return names.sort((a, b) => a.localeCompare(b, 'vi'));
  }, [radarClasses]);

  const filteredRadarClasses = useMemo(() => {
    const q = radarSearch.trim().toLowerCase();
    const list = radarClasses.filter((item) => {
      if (item.timeframe !== radarTimeframe) return false;
      if (radarTeacherFilter !== 'all' && item.teacherName !== radarTeacherFilter) return false;
      if (radarOnlyNewStudents && item.newStudents.length === 0) return false;
      if (radarOnlyZpdAlerts && item.stuckCount === 0) return false;
      if (q) {
        const hay =
          `${item.classCode} ${item.roomId} ${item.className} ${item.teacherName} ${item.subjectTopic} ${item.gradeRange}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (radarSort === 'priority_new') {
        const diff = b.newStudents.length - a.newStudents.length;
        return diff !== 0 ? diff : b.stuckCount - a.stuckCount;
      }
      if (radarSort === 'priority_stuck') {
        const diff = b.stuckCount - a.stuckCount;
        return diff !== 0 ? diff : b.pendingQuestionsCount - a.pendingQuestionsCount;
      }
      if (radarSort === 'teacher') {
        return a.teacherName.localeCompare(b.teacherName, 'vi');
      }
      if (radarSort === 'room_code') {
        return a.classCode.localeCompare(b.classCode);
      }
      return a.startTimestampMs - b.startTimestampMs;
    });
  }, [
    radarClasses,
    radarTimeframe,
    radarTeacherFilter,
    radarOnlyNewStudents,
    radarOnlyZpdAlerts,
    radarSearch,
    radarSort,
  ]);

  // Student / Principal enrollment form state
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqGrade, setReqGrade] = useState('Lớp 8');
  const [reqTeacher, setReqTeacher] = useState('ThS. Nguyễn Minh Khôi');
  const [reqSlot, setReqSlot] = useState('Tối Thứ 3 & Thứ 5 (19:30 – 21:00)');
  const [reqTopic, setReqTopic] = useState('');
  const [reqBoard, setReqBoard] = useState<'board-1' | 'board-2' | 'board-3' | 'board-4'>('board-2');
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqSuccess, setReqSuccess] = useState<string | null>(null);

  // Principal per-request note / board override
  const [principalNotes, setPrincipalNotes] = useState<Record<string, string>>({});
  const [principalBoards, setPrincipalBoards] = useState<
    Record<string, 'board-1' | 'board-2' | 'board-3' | 'board-4'>
  >({});

  const studentQuestions = useMemo(
    () => questions.filter((q) => q.studentId === activeReport.studentId),
    [questions, activeReport.studentId]
  );

  function handleEnrollmentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setReqError(null);
    setReqSuccess(null);

    if (reqName.trim().length < 2) {
      setReqError('Vui lòng nhập họ tên học sinh.');
      return;
    }
    const cleanEmail = normalizeEmail(reqEmail);
    if (!isValidGmailAddress(cleanEmail)) {
      setReqError(
        'Bắt buộc có địa chỉ Gmail hợp lệ (của học sinh hoặc của phụ huynh bảo trợ) để cấp tài khoản vào phòng học.'
      );
      return;
    }
    if (reqTopic.trim().length < 5) {
      setReqError('Vui lòng mô tả ngắn phần kiến thức con cần củng cố hoặc mục tiêu học.');
      return;
    }

    onSubmitEnrollment({
      studentName: reqName.trim(),
      studentEmail: cleanEmail,
      grade: reqGrade,
      preferredTeacher: reqTeacher,
      topicStuck: reqTopic.trim(),
      requestedSlot: reqSlot,
      assignedBoardId: reqBoard,
    });

    setReqName('');
    setReqEmail('');
    setReqTopic('');
    setReqSuccess(
      'Đã gửi đơn đăng ký lớp & đề xuất giáo viên tới Hiệu trưởng / Điều hành lớp học!'
    );
  }

  // =========================================================================
  // VIEW 1: PARENT SILENT OBSERVER, SMART ZALO/EMAIL & 3-FORMAT REPORT + 4-CHANNEL SHARE
  // =========================================================================
  if (roleView === 'parent') {
    const launchParentShareKit = () => {
      if (!onOpenShareKit) return;
      onOpenShareKit({
        kind: 'achievement',
        title: `Tiến bộ Tư duy ZPD · ${activeReport.studentName} (${activeReport.grade})`,
        subtitle: digest?.multimediaSummary || activeReport.teacherWarmNote,
        highlightStat: `Vùng ZPD: ${ZPD_LABEL_VI[activeReport.currentZpd]} · Đã tháo gỡ ${activeReport.questionsResolved} nút thắt`,
        studentOrAuthorName: activeReport.studentName,
        gradeLabel: `${activeReport.grade} · GV ${digest?.teacherName || 'ThS. Nguyễn Minh Khôi'}`,
        refCode: `tks-ph-${activeReport.studentId}`,
        youtubeUrl: digest?.youtubeUrl,
        youtubeTitle: digest?.youtubeTitle,
        mindmapNodes: digest?.mindmapNodes,
        platformCaptions: digest?.socialCaptions,
        praiseBadges: [
          'Học Toán Từ Bản Chất',
          'Đồng Hành ZPD',
          digest?.youtubeUrl ? 'Kèm Video YouTube Trung Tâm' : 'Lược Đồ Mindmap Tư Duy',
        ],
      });
    };

    return (
      <section className="space-y-5">
        {/* Top Banner */}
        <div className="bg-[#0F2D52] text-white rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-semibold text-amber-300 inline-flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CHẾ ĐỘ PHỤ HUYNH DỰ THÍNH IM LẶNG · TỐI ĐA 2 SUẤT CHA – MẸ</span>
            </p>
            <h2 className="font-display text-lg font-bold text-white">
              Theo dõi tiến bộ ZPD của con · Nhận Học bạ Zalo/Email & Chia sẻ Buổi học
            </h2>
            <p className="text-xs text-slate-200 leading-relaxed max-w-2xl">
              Ba mẹ quan sát trực tiếp buổi học mà không làm ảnh hưởng tâm lý tự tin của con. Sau buổi học,
              nhận trọn bộ báo cáo 3 định dạng kèm Video YouTube chính thống của Trung tâm để lưu giữ hoặc lan tỏa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Chọn học sinh để phụ huynh theo dõi"
              value={activeStudent.id}
              onChange={(e) => onSelectStudentId(e.target.value)}
              className="h-9 px-3 rounded-lg bg-white text-[#0F2D52] text-xs font-semibold"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  Con {s.name} ({s.grade})
                </option>
              ))}
            </select>

            {onOpenShareKit && (
              <button
                type="button"
                onClick={launchParentShareKit}
                className="h-9 px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0F2D52] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Chia sẻ buổi học (FB·Zalo·TikTok·IG)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                downloadStudentReportHtml(activeReport, studentQuestions, 'ThS. Nguyễn Minh Khôi')
              }
              className="h-9 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tải Phiếu HTML</span>
            </button>
          </div>
        </div>

        {/* SMART ZALO & EMAIL REGISTRATION CARD (Auto-hidden when registered + Edit button right next to it) */}
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          {notifPref?.isRegistered && !isEditingNotif ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F2D52]">
                    Đã đăng ký nhận Thông báo, Học bạ & Bảng điểm định kỳ cho con {activeStudent.name}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                    {notifPref.zaloPhone && (
                      <span>
                        Zalo: <strong className="text-[#0F2D52]">{maskPhone(notifPref.zaloPhone)}</strong>
                      </span>
                    )}
                    {notifPref.email && (
                      <span>
                        Email: <strong className="text-[#0F2D52]">{maskEmail(notifPref.email)}</strong>
                      </span>
                    )}
                    <span className="font-sans text-[11px] text-emerald-800">
                      · Tần suất:{' '}
                      {notifPref.frequency === 'weekly_digest' ? 'Tổng hợp cuối tuần' : 'Sau mỗi buổi học'}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsEditingNotif(true);
                  setNotifFeedback(null);
                }}
                className="h-8 px-3 rounded-lg border border-slate-300 bg-[#F8FAFC] hover:border-[#0F2D52] text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Chỉnh sửa (Edit)</span>
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSaveParentNotifications(e)} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                    <span>Đăng ký nhận Thông báo · Học bạ · Bảng điểm 2 chiều qua Zalo & Email</span>
                  </h3>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Sau khi bấm Lưu, thông tin liên hệ của gia đình sẽ tự động thu gọn bảo mật và có nút Edit bên cạnh khi cần cập nhật.
                  </p>
                </div>
                {notifPref?.isRegistered && (
                  <button
                    type="button"
                    onClick={() => setIsEditingNotif(false)}
                    className="text-xs font-semibold text-slate-600 hover:text-[#0F2D52] underline cursor-pointer"
                  >
                    Thu gọn lại
                  </button>
                )}
              </div>

              {notifError && (
                <p className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-[#C8102E]">
                  {notifError}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1 block">
                  <span className="font-semibold text-[#0F2D52]">Số điện thoại Zalo Phụ huynh</span>
                  <input
                    type="tel"
                    value={zaloDraft}
                    onChange={(e) => setZaloDraft(e.target.value)}
                    placeholder="VD: 0908123456"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2D52]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="font-semibold text-[#0F2D52]">Email nhận Học bạ & Bảng điểm</span>
                  <input
                    type="email"
                    value={emailDraft}
                    onChange={(e) => setEmailDraft(e.target.value)}
                    placeholder="phuhuynh@gmail.com"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2D52]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="font-semibold text-[#0F2D52]">Tần suất nhận báo cáo</span>
                  <select
                    value={freqDraft}
                    onChange={(e) =>
                      setFreqDraft(e.target.value as 'every_session' | 'weekly_digest')
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                  >
                    <option value="every_session">Ngay sau mỗi buổi học</option>
                    <option value="weekly_digest">Tổng hợp định kỳ cuối tuần</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recvReport}
                      onChange={(e) => setRecvReport(e.target.checked)}
                    />
                    <span>Báo cáo tình hình buổi học</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recvTranscript}
                      onChange={(e) => setRecvTranscript(e.target.checked)}
                    />
                    <span>Học bạ & Bảng điểm định kỳ</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recvUrgent}
                      onChange={(e) => setRecvUrgent(e.target.checked)}
                    />
                    <span>Thông báo nhanh khi con cần hỗ trợ ZPD</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={notifSaving}
                  className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{notifSaving ? 'Đang lưu...' : 'Lưu đăng ký (Save)'}</span>
                </button>
              </div>
            </form>
          )}
          {notifFeedback && (
            <p className="text-xs font-semibold text-emerald-800 mt-2">{notifFeedback}</p>
          )}
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] text-slate-500">Vùng ZPD đầu buổi</p>
            <p className="text-sm font-bold text-[#0F2D52] mt-1">
              {ZPD_LABEL_VI[activeReport.initialZpd]}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] text-slate-500">Vùng ZPD hiện tại</p>
            <p className="text-sm font-bold text-emerald-800 mt-1">
              {ZPD_LABEL_VI[activeReport.currentZpd]}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] text-slate-500">Câu hỏi đã đặt / tháo gỡ</p>
            <p className="font-mono text-lg font-bold text-[#0F2D52] tabular-nums mt-0.5">
              {activeReport.questionsAsked} / {activeReport.questionsResolved}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] text-slate-500">Nấc Trợ lực nhận thức</p>
            <p className="font-mono text-lg font-bold text-[#C8102E] tabular-nums mt-0.5">
              {activeReport.scaffoldUsed} / 3
            </p>
          </div>
        </div>

        {/* 3-FORMAT POST-SESSION MULTIMEDIA REPORT + YOUTUBE EMBED + MINDMAP */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F2D52] inline-flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Báo Cáo Buổi Học 3 Định Dạng · Đa phương tiện · Kiến thức chính · Mindmap</span>
              </h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Tự động tích hợp Link Video bài giảng trên kênh YouTube chính thống của Trung tâm khi đã xuất bản.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleGenerateSessionDigest()}
                disabled={digestLoading}
                className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${digestLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{digestLoading ? 'Đang tổng hợp...' : 'Cập nhật báo cáo AI'}</span>
              </button>

              {onOpenShareKit && (
                <button
                  type="button"
                  onClick={launchParentShareKit}
                  className="h-8 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Đóng gói chia sẻ MXH</span>
                </button>
              )}
            </div>
          </div>

          {/* 3-Format Tabs */}
          <div className="px-5 pt-3 border-b border-slate-200 flex flex-wrap items-center gap-2 bg-white">
            {(
              [
                ['multimedia', '1. Tóm tắt Đa phương tiện & YouTube', Video],
                ['concepts', '2. Kiến thức cốt lõi (Công thức)', BookOpen],
                ['mindmap', '3. Lược đồ Mindmap tiến trình', GitBranch],
              ] as const
            ).map(([tabKey, label, Icon]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setDigestTab(tabKey)}
                className={`pb-2.5 px-3 text-xs font-bold border-b-2 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  digestTab === tabKey
                    ? 'border-[#C8102E] text-[#0F2D52]'
                    : 'border-transparent text-slate-500 hover:text-[#0F2D52]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="p-5 space-y-4">
            {digestWarning && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {digestWarning}
              </p>
            )}

            {digestTab === 'multimedia' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 space-y-3">
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                    <p className="text-xs font-bold text-[#0F2D52]">
                      Tóm tắt hành trình buổi học: {digest?.topicTitle || 'Chuyên đề Toán học Khai Sáng'}
                    </p>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {digest?.multimediaSummary || activeReport.teacherWarmNote}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                    <p className="text-xs font-bold text-emerald-900">
                      Gợi ý 2 phút đồng hành ấm áp của Ba Mẹ tối nay:
                    </p>
                    <p className="text-xs text-emerald-950 leading-relaxed">
                      {digest?.parentEncouragementTip || activeReport.nextPracticeSuggestion}
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-3">
                  <div className="p-4 rounded-xl bg-red-50/60 border border-red-200 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#C8102E]">
                      <Youtube className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Video Bài Giảng Chính Thống (Kênh YouTube TKS)</span>
                    </div>
                    {digest?.youtubeUrl ? (
                      <>
                        <p className="text-xs font-semibold text-[#0F2D52]">
                          {digest.youtubeTitle || 'Video ôn tập buổi học Toán Học Khai Sáng'}
                        </p>
                        <p className="text-[11px] text-slate-600 break-all font-mono">
                          {digest.youtubeUrl}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <a
                            href={digest.youtubeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-8 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Xem trên YouTube</span>
                          </a>
                          {onOpenShareKit && (
                            <button
                              type="button"
                              onClick={launchParentShareKit}
                              className="h-8 px-3 rounded-lg border border-red-300 bg-white text-[#C8102E] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Chia sẻ kèm link YouTube</span>
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-slate-600">
                        Video buổi học đang được xử lý hậu kỳ. Ngay khi xuất bản lên kênh YouTube chính thống của Trung tâm, link sẽ tự động gắn vào đây và vào bài chia sẻ mạng xã hội.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {digestTab === 'concepts' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {(digest?.coreConcepts || []).map((c, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] space-y-2.5"
                  >
                    <p className="text-xs font-bold text-[#0F2D52]">
                      {idx + 1}. {c.title}
                    </p>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-center">
                      <MathFormula latex={c.formulaLatex} block />
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{c.plainExplanation}</p>
                    <p className="text-[11px] text-emerald-900 bg-emerald-50 border border-emerald-200 rounded p-2">
                      <strong>Lỗi thường gặp đã gỡ:</strong> {c.commonMistakeFixed}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {digestTab === 'mindmap' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600">
                    Lược đồ tiến trình nhận thức 4 chặng của con {activeReport.studentName} trong buổi học:
                  </p>
                  <button
                    type="button"
                    onClick={handleDownloadMindmapPng}
                    className="h-8 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tải ảnh Mindmap PNG</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-3">
                  <svg
                    ref={mindmapSvgRef}
                    viewBox="0 0 1120 320"
                    className="w-full min-w-[760px] h-auto"
                    role="img"
                    aria-label="Lược đồ Mindmap tiến trình buổi học"
                  >
                    <rect x="0" y="0" width="1120" height="320" fill="#FFFFFF" rx="12" />
                    <text
                      x="24"
                      y="34"
                      fill="#0F2D52"
                      fontSize="16"
                      fontWeight="700"
                      fontFamily="sans-serif"
                    >
                      LƯỢC ĐỒ MINDMAP TIẾN TRÌNH BUỔI HỌC · {activeReport.studentName.toUpperCase()} ({activeReport.grade})
                    </text>

                    {/* Connecting Path */}
                    <line
                      x1="150"
                      y1="170"
                      x2="970"
                      y2="170"
                      stroke="#CBD5E1"
                      strokeWidth="4"
                      strokeDasharray="8 6"
                    />

                    {(digest?.mindmapNodes || []).slice(0, 4).map((node, i) => {
                      const x = 30 + i * 270;
                      const colors = ['#0F2D52', '#C8102E', '#047857', '#B45309'];
                      const bgColors = ['#EFF6FF', '#FEF2F2', '#ECFDF5', '#FFFBEB'];
                      const accent = colors[i % colors.length];
                      const bg = bgColors[i % bgColors.length];
                      return (
                        <g key={node.id} transform={`translate(${x}, 70)`}>
                          <rect
                            x="0"
                            y="0"
                            width="245"
                            height="210"
                            rx="14"
                            fill={bg}
                            stroke={accent}
                            strokeWidth="2"
                          />
                          <rect x="0" y="0" width="245" height="36" rx="14" fill={accent} />
                          <rect x="0" y="20" width="245" height="16" fill={accent} />
                          <text
                            x="14"
                            y="24"
                            fill="#FFFFFF"
                            fontSize="13"
                            fontWeight="700"
                            fontFamily="sans-serif"
                          >
                            {node.title.slice(0, 28)}
                          </text>
                          <foreignObject x="14" y="48" width="217" height="115">
                            <div
                              style={{
                                fontSize: '12px',
                                lineHeight: 1.45,
                                color: '#1E293B',
                                fontFamily: 'sans-serif',
                              }}
                            >
                              {node.detail}
                            </div>
                          </foreignObject>
                          {node.formula && (
                            <g transform="translate(14, 168)">
                              <rect
                                x="0"
                                y="0"
                                width="217"
                                height="28"
                                rx="6"
                                fill="#FFFFFF"
                                stroke="#CBD5E1"
                              />
                              <text
                                x="108"
                                y="18"
                                textAnchor="middle"
                                fill="#0F2D52"
                                fontSize="12"
                                fontWeight="700"
                                fontFamily="monospace"
                              >
                                {node.formula.slice(0, 26)}
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Warm Teacher Feedback + Attached Board Snapshot */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-[#0F2D52] inline-flex items-center gap-2">
                <Heart className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Lời nhắn trìu mến từ Thầy/Cô dành cho gia đình</span>
              </h3>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Cập nhật: {new Date(activeReport.updatedAt).toLocaleTimeString('vi-VN')}
              </span>
            </div>

            <div className="p-4 rounded-lg bg-red-50/50 border border-red-200 text-sm text-[#0F2D52] leading-relaxed">
              {activeReport.teacherWarmNote}
            </div>

            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
              <p className="text-xs font-bold text-[#0F2D52]">
                Gợi ý đồng hành nhẹ nhàng sau buổi học:
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {activeReport.nextPracticeSuggestion}
              </p>
            </div>

            {/* Child's Live Q&A Timeline */}
            <div className="space-y-2 pt-2">
              <p className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                <span>Câu hỏi con đã gửi lên Thầy ({studentQuestions.length})</span>
              </p>
              {studentQuestions.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Con chưa gửi câu hỏi riêng nào trong ca học này — con đang làm bài theo hướng dẫn
                  chung.
                </p>
              ) : (
                studentQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="p-3 rounded-lg border border-slate-200 bg-[#F8FAFC] space-y-1.5 text-xs"
                  >
                    <p className="font-medium text-[#0F2D52]">{q.text}</p>
                    {q.sketchSnapshotUrl && (
                      <img
                        src={q.sketchSnapshotUrl}
                        alt="Ảnh nháp câu hỏi của học sinh"
                        className="max-h-36 rounded border border-slate-200 bg-white"
                      />
                    )}
                    {q.imageDataUrl && (
                      <img
                        src={q.imageDataUrl}
                        alt="Ảnh câu hỏi của học sinh"
                        className="max-h-36 rounded border border-slate-200 bg-white"
                      />
                    )}
                    {q.audioDataUrl && (
                      <audio controls src={q.audioDataUrl} className="h-8 w-full max-w-xs" />
                    )}
                    {q.teacherFeedback && (
                      <p className="text-emerald-800 font-medium">
                        Thầy/Cô phản hồi: {q.teacherFeedback}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0F2D52] inline-flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#0F2D52]" aria-hidden="true" />
              <span>Ảnh chụp Bảng giảng bài đính kèm</span>
            </h3>
            {activeReport.boardSnapshotUrl ? (
              <div className="space-y-2">
                <p className="text-xs text-slate-600">
                  {activeReport.boardSnapshotTitle || 'Bảng giảng giải trực tiếp'}
                </p>
                <img
                  src={activeReport.boardSnapshotUrl}
                  alt="Ảnh chụp bảng giảng ZPD"
                  className="w-full rounded-lg border border-slate-200 bg-white object-contain max-h-72"
                />
              </div>
            ) : (
              <div className="p-6 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] text-center space-y-1.5">
                <p className="text-xs font-semibold text-[#0F2D52]">
                  Chưa có ảnh chụp bảng cho buổi hôm nay
                </p>
                <p className="text-[11px] text-slate-500">
                  Khi Thầy bấm nút &ldquo;Gửi Báo cáo PH&rdquo; trên Bảng vẽ CAD, ảnh chụp nét giảng
                  sẽ tự động xuất hiện ngay tại đây.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // VIEW 2: PRINCIPAL / ACADEMIC MANAGERS OPERATIONS RADAR & ENROLLMENT ROUTING
  // =========================================================================
  if (roleView === 'principal') {
    const pendingCount = classRequests.filter((r) => r.status === 'pending').length;
    const liveCount = radarClasses.filter((c) => c.timeframe === 'live').length;
    const upcomingCount = radarClasses.filter((c) => c.timeframe === 'upcoming').length;
    const scheduledCount = radarClasses.filter((c) => c.timeframe === 'scheduled').length;
    const totalNewStudents = radarClasses.reduce((acc, c) => acc + c.newStudents.length, 0);

    return (
      <section className="space-y-5">
        {/* Principal Role Identity Banner */}
        <div className="bg-[#0F2D52] text-white rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-semibold text-amber-300 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>BAN GIÁM HIỆU & CÁN BỘ QUẢN LÝ GIÁO DỤC PHÂN QUYỀN · GIÁM SÁT CHẤT LƯỢNG ZPD</span>
            </p>
            <h2 className="font-display text-lg font-bold text-white">
              Bảng Điều Hành Lớp Học Trực Tuyến · Dự Giờ Ngẫu Nhiên & Chăm Sóc Học Sinh Mới
            </h2>
            <p className="text-xs text-slate-200 max-w-3xl leading-relaxed">
              Quan sát tức thời toàn bộ các lớp đang diễn ra, sắp mở ca và lịch học thời gian tới. Bấm vào bất kỳ phòng học nào để dự giờ im lặng, gửi góp ý kín cho giáo viên và theo sát khả năng thích nghi của học sinh mới (Buổi 1–4).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-lg bg-white/10 p-1 border border-white/15">
              <button
                type="button"
                onClick={() => setPrincipalTab('radar')}
                className={`h-8 px-3 rounded-md text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  principalTab === 'radar'
                    ? 'bg-white text-[#0F2D52]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <Radio className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                <span>Radar Lớp học ({liveCount} live)</span>
              </button>
              <button
                type="button"
                onClick={() => setPrincipalTab('enrollments')}
                className={`h-8 px-3 rounded-md text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  principalTab === 'enrollments'
                    ? 'bg-white text-[#0F2D52]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5 text-[#0F2D52]" aria-hidden="true" />
                <span>Duyệt xếp lớp ({pendingCount} chờ)</span>
              </button>
            </div>
          </div>
        </div>

        {principalTab === 'radar' ? (
          <div className="space-y-5">
            {/* Executive Summary KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-[11px] text-slate-500">Lớp đang diễn ra trực tiếp</p>
                <p className="font-mono text-2xl font-bold text-[#C8102E] tabular-nums mt-0.5">
                  {liveCount}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-[11px] text-slate-500">Lớp sắp bắt đầu hôm nay</p>
                <p className="font-mono text-2xl font-bold text-[#0F2D52] tabular-nums mt-0.5">
                  {upcomingCount}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-[11px] text-slate-500">Học sinh mới cần theo sát (Buổi 1–4)</p>
                <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-0.5">
                  {totalNewStudents}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-[11px] text-slate-500">Phiếu dự giờ đã lưu gần đây</p>
                <p className="font-mono text-2xl font-bold text-emerald-800 tabular-nums mt-0.5">
                  {radarObservations.length}
                </p>
              </div>
            </div>

            {/* 3-Timeframe Classrooms Radar Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {/* Timeframe Tabs + Refresh */}
              <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['live', `Đang diễn ra (${liveCount})`, Radio],
                      ['upcoming', `Sắp bắt đầu (${upcomingCount})`, CalendarClock],
                      ['scheduled', `Lịch học thời gian tới (${scheduledCount})`, ClipboardList],
                    ] as const
                  ).map(([tf, label, Icon]) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setRadarTimeframe(tf)}
                      className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        radarTimeframe === tf
                          ? tf === 'live'
                            ? 'bg-[#C8102E] text-white'
                            : 'bg-[#0F2D52] text-white'
                          : 'bg-white border border-slate-300 text-slate-700 hover:border-[#0F2D52]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void fetchPrincipalRadar()}
                  disabled={radarLoading}
                  className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${radarLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Làm mới dữ liệu</span>
                </button>
              </div>

              {/* Filter & Multi-Sort Toolbar */}
              <div className="px-4 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center gap-2.5 text-xs">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={radarSearch}
                    onChange={(e) => setRadarSearch(e.target.value)}
                    placeholder="Tìm mã phòng, tên lớp, giáo viên, chủ đề..."
                    className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-300 bg-[#F8FAFC] text-xs text-[#0F2D52] focus:outline-none focus:border-[#0F2D52]"
                  />
                </div>

                <select
                  aria-label="Lọc theo giáo viên"
                  value={radarTeacherFilter}
                  onChange={(e) => setRadarTeacherFilter(e.target.value)}
                  className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F2D52]"
                >
                  <option value="all">Tất cả Giáo viên</option>
                  {teacherOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Sắp xếp danh sách lớp"
                  value={radarSort}
                  onChange={(e) =>
                    setRadarSort(
                      e.target.value as
                        | 'priority_new'
                        | 'priority_stuck'
                        | 'time_asc'
                        | 'teacher'
                        | 'room_code'
                    )
                  }
                  className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F2D52]"
                >
                  <option value="priority_new">Sắp xếp: Ưu tiên lớp có HS mới</option>
                  <option value="priority_stuck">Sắp xếp: Ưu tiên cảnh báo ZPD</option>
                  <option value="time_asc">Sắp xếp: Thời gian sớm nhất</option>
                  <option value="teacher">Sắp xếp: Tên Giáo viên (A–Z)</option>
                  <option value="room_code">Sắp xếp: Mã phòng</option>
                </select>

                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={radarOnlyNewStudents}
                    onChange={(e) => setRadarOnlyNewStudents(e.target.checked)}
                  />
                  <span>Chỉ lớp có HS mới</span>
                </label>

                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8102E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={radarOnlyZpdAlerts}
                    onChange={(e) => setRadarOnlyZpdAlerts(e.target.checked)}
                  />
                  <span>Có cảnh báo ZPD</span>
                </label>
              </div>

              {/* Tabular Classrooms Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-600">
                      <th className="py-2.5 px-4 font-bold">Thời gian</th>
                      <th className="py-2.5 px-4 font-bold">Mã phòng & Thông tin lớp</th>
                      <th className="py-2.5 px-4 font-bold">Giáo viên phụ trách</th>
                      <th className="py-2.5 px-4 font-bold">Sĩ số & Trạng thái ZPD</th>
                      <th className="py-2.5 px-4 font-bold">Học sinh mới (Buổi 1–4)</th>
                      <th className="py-2.5 px-4 font-bold text-right">Tham dự / Dự giờ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredRadarClasses.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500">
                          Không có lớp học nào khớp bộ lọc hiện tại.
                        </td>
                      </tr>
                    ) : (
                      filteredRadarClasses.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/80 align-top">
                          <td className="py-3 px-4 whitespace-nowrap tabular-nums">
                            <p className="font-bold text-[#0F2D52]">{item.timeWindowLabel}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {item.scheduleDateLabel}
                            </p>
                          </td>

                          <td className="py-3 px-4 min-w-[230px]">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[11px] font-bold text-[#C8102E]">
                                {item.classCode}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="text-[11px] font-semibold text-slate-600">
                                {item.gradeRange}
                              </span>
                            </div>
                            <p className="font-bold text-[#0F2D52] mt-0.5">{item.className}</p>
                            <p className="text-[11px] text-slate-600 mt-0.5">{item.subjectTopic}</p>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-bold text-[#0F2D52]">{item.teacherName}</p>
                            <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                              {item.teacherEmail}
                            </p>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap tabular-nums space-y-1">
                            <p className="font-semibold text-[#0F2D52] inline-flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                              <span>
                                {item.timeframe === 'live'
                                  ? `${item.onlineStudents}/${item.totalStudents} HS trực tuyến`
                                  : `${item.totalStudents} HS ghi danh`}
                              </span>
                            </p>
                            {item.parentObserversCount > 0 && (
                              <p className="text-[11px] text-slate-600">
                                PH dự thính: <strong>{item.parentObserversCount}</strong>
                              </p>
                            )}
                            {item.stuckCount > 0 ? (
                              <p className="text-[11px] font-bold text-[#C8102E] inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                <span>
                                  {item.stuckCount} HS đang vướng ZPD · {item.pendingQuestionsCount} câu hỏi
                                </span>
                              </p>
                            ) : (
                              <p className="text-[11px] text-emerald-800 font-medium">
                                Nhịp học ổn định
                              </p>
                            )}
                          </td>

                          <td className="py-3 px-4 min-w-[210px]">
                            {item.newStudents.length === 0 ? (
                              <span className="text-[11px] text-slate-400">Không có HS mới</span>
                            ) : (
                              <div className="space-y-1.5">
                                {item.newStudents.map((ns) => (
                                  <div
                                    key={ns.studentId}
                                    className="p-2 rounded bg-amber-50/70 border border-amber-200 text-[11px]"
                                  >
                                    <p className="font-bold text-[#0F2D52]">
                                      {ns.studentName} · Buổi {ns.sessionNumber}{' '}
                                      <span
                                        className={
                                          ns.adaptationLevel === 'needs_care'
                                            ? 'text-[#C8102E]'
                                            : 'text-emerald-800'
                                        }
                                      >
                                        (
                                        {ns.adaptationLevel === 'needs_care'
                                          ? 'Cần hỗ trợ'
                                          : ns.adaptationLevel === 'watching'
                                            ? 'Theo dõi'
                                            : 'Tốt'}
                                        )
                                      </span>
                                    </p>
                                    <p className="text-slate-600 leading-snug mt-0.5">{ns.note}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="flex flex-col items-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onEnterClassroomAsPrincipal?.(item.roomId, 'silent', item)
                                }
                                className="h-8 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {item.timeframe === 'live'
                                    ? 'Dự giờ im lặng ngay'
                                    : 'Vào kiểm tra phòng'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onEnterClassroomAsPrincipal?.(item.roomId, 'active', item)
                                }
                                className="h-7 px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#C8102E] text-[#0F2D52] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>Vào hỗ trợ trực tiếp</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent Principal Observation Records Log */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#0F2D52] inline-flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Nhật ký Phiếu Dự giờ & Kiến nghị Chuyên môn gần đây ({radarObservations.length})</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {radarObservations.slice(0, 6).map((obs) => {
                  const avg = (
                    (obs.scores.zpdDifferentiation +
                      obs.scores.studentEngagement +
                      obs.scores.scaffoldClarity +
                      obs.scores.newStudentCare) /
                    4
                  ).toFixed(1);
                  return (
                    <div
                      key={obs.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-[#0F2D52] truncate">{obs.className}</p>
                        <span className="font-mono font-bold text-emerald-800 tabular-nums shrink-0">
                          {avg}/5.0
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        GV: <strong>{obs.teacherName}</strong> · Dự giờ:{' '}
                        {obs.mode === 'silent' ? 'Im lặng' : 'Hỗ trợ trực tiếp'} ·{' '}
                        {new Date(obs.createdAt).toLocaleString('vi-VN')}
                      </p>
                      <p className="text-slate-700">
                        <strong>Điểm mạnh:</strong> {obs.strengths}
                      </p>
                      {obs.recommendations && (
                        <p className="text-[#0F2D52]">
                          <strong>Kiến nghị:</strong> {obs.recommendations}
                        </p>
                      )}
                      {obs.newStudentFollowUp && (
                        <p className="text-amber-900">
                          <strong>Theo sát HS mới:</strong> {obs.newStudentFollowUp}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: ENROLLMENT APPROVAL QUEUE & GMAIL REGISTRATION */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Incoming Requests Queue for Principal Approval */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="font-display text-base font-bold text-[#0F2D52] inline-flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                  <span>Danh sách Học sinh đăng ký & đề xuất Giáo viên</span>
                </h3>
                <span className="font-mono text-xs text-slate-600 tabular-nums">
                  {pendingCount} chờ duyệt / {classRequests.length} tổng
                </span>
              </div>

              <div className="space-y-3">
                {classRequests.map((req) => {
                  const chosenBoard = principalBoards[req.id] || req.assignedBoardId;
                  const noteVal = principalNotes[req.id] ?? req.principalNote ?? '';
                  const isDone = req.status !== 'pending';

                  return (
                    <div
                      key={req.id}
                      className={`p-4 rounded-xl border space-y-3 ${
                        isDone
                          ? 'border-emerald-200 bg-emerald-50/30'
                          : 'border-slate-200 bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#0F2D52]">
                            {req.studentName}{' '}
                            <span className="font-mono text-xs text-[#C8102E]">({req.grade})</span>
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            Đề xuất GV: <strong>{req.preferredTeacher}</strong> · Khung giờ:{' '}
                            {req.requestedSlot}
                            {req.studentEmail ? ` · Gmail: ${req.studentEmail}` : ''}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-1 rounded text-[11px] font-semibold ${
                            isDone
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {req.status === 'assigned_room'
                            ? 'Đã vào phòng học live'
                            : req.status === 'approved'
                              ? 'Đã duyệt xếp lớp'
                              : 'Chờ Hiệu trưởng duyệt'}
                        </span>
                      </div>

                      <p className="text-xs text-[#0F2D52] bg-white border border-slate-200 rounded-lg p-2.5">
                        <strong>Điểm cần tháo gỡ:</strong> {req.topicStuck}
                      </p>

                      {!isDone ? (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              aria-label={`Chọn bảng xếp lớp cho ${req.studentName}`}
                              value={chosenBoard}
                              onChange={(e) =>
                                setPrincipalBoards((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value as
                                    | 'board-1'
                                    | 'board-2'
                                    | 'board-3'
                                    | 'board-4',
                                }))
                              }
                              className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F2D52]"
                            >
                              {boards.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.boardNumber} · {b.gradeLabel} ({b.topicVi})
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={noteVal}
                              onChange={(e) =>
                                setPrincipalNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              placeholder="Ghi chú Hiệu trưởng gửi GV phụ trách..."
                              className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                            />
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onApproveEnrollment({
                                  requestId: req.id,
                                  assignedBoardId: chosenBoard,
                                  principalNote:
                                    noteVal.trim() ||
                                    `Hiệu trưởng duyệt ghép ca ZPD trực tiếp tại ${chosenBoard}.`,
                                  addToLiveRoom: true,
                                })
                              }
                              className="h-8 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Duyệt & Ghép ngay vào phòng live</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onApproveEnrollment({
                                  requestId: req.id,
                                  assignedBoardId: chosenBoard,
                                  principalNote:
                                    noteVal.trim() || 'Hiệu trưởng duyệt lịch xếp lớp kỳ tới.',
                                  addToLiveRoom: false,
                                })
                              }
                              className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[#0F2D52] text-xs font-semibold cursor-pointer"
                            >
                              Chỉ duyệt hồ sơ
                            </button>
                          </div>
                        </div>
                      ) : (
                        req.principalNote && (
                          <p className="text-[11px] text-emerald-900">
                            <strong>Ghi chú Hiệu trưởng:</strong> {req.principalNote}
                          </p>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: New Student Registration with Gmail Policy */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="pb-3 border-b border-slate-200">
                <h3 className="font-display text-base font-bold text-[#0F2D52] inline-flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                  <span>Đăng ký vào ca ZPD & Đề xuất Giáo viên</span>
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Học sinh cần có Gmail (hoặc Gmail phụ huynh với Lớp 4–6) để nhận nhắc lịch trước 10
                  phút và đăng nhập lớp học.
                </p>
              </div>

              <form onSubmit={handleEnrollmentSubmit} className="space-y-3 text-xs">
                {reqError && (
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[#C8102E]">
                    {reqError}
                  </div>
                )}
                {reqSuccess && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                    {reqSuccess}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1 block">
                    <span className="font-semibold text-[#0F2D52]">Họ tên học sinh *</span>
                    <input
                      type="text"
                      value={reqName}
                      onChange={(e) => setReqName(e.target.value)}
                      placeholder="VD: Nguyễn Gia Bảo"
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                    />
                  </label>

                  <label className="space-y-1 block">
                    <span className="font-semibold text-[#0F2D52]">Khối lớp *</span>
                    <select
                      value={reqGrade}
                      onChange={(e) => setReqGrade(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                    >
                      {['Lớp 4', 'Lớp 5', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12'].map(
                        (g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        )
                      )}
                    </select>
                  </label>
                </div>

                <label className="space-y-1 block">
                  <span className="font-semibold text-[#0F2D52] inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                    <span>Tài khoản Gmail đăng nhập lớp *</span>
                  </span>
                  <input
                    type="email"
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    placeholder="hocsinh@gmail.com (hoặc Gmail phụ huynh)"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-[#0F2D52]"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                    <span>Chưa có Gmail riêng?</span>
                    <a
                      href="https://accounts.google.com/signup"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#C8102E] font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      <span>Tạo Gmail miễn phí tại Google</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="space-y-1 block">
                    <span className="font-semibold text-[#0F2D52]">Đề xuất Giáo viên</span>
                    <select
                      value={reqTeacher}
                      onChange={(e) => setReqTeacher(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                    >
                      <option value="ThS. Nguyễn Minh Khôi">ThS. Nguyễn Minh Khôi (Đa cấp ZPD)</option>
                      <option value="Cô Trần Phương Lan">Cô Trần Phương Lan (Tiểu học 4–6)</option>
                      <option value="Thầy Hoàng Anh Đức">Thầy Hoàng Anh Đức (THPT 10–12)</option>
                    </select>
                  </label>

                  <label className="space-y-1 block">
                    <span className="font-semibold text-[#0F2D52]">Bảng ZPD mong muốn</span>
                    <select
                      value={reqBoard}
                      onChange={(e) =>
                        setReqBoard(
                          e.target.value as 'board-1' | 'board-2' | 'board-3' | 'board-4'
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                    >
                      {boards.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.boardNumber} · {b.gradeLabel}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="space-y-1 block">
                  <span className="font-semibold text-[#0F2D52]">Khung giờ mong muốn</span>
                  <input
                    type="text"
                    value={reqSlot}
                    onChange={(e) => setReqSlot(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="font-semibold text-[#0F2D52]">
                    Phần kiến thức con cần củng cố / mục tiêu học *
                  </span>
                  <textarea
                    rows={3}
                    value={reqTopic}
                    onChange={(e) => setReqTopic(e.target.value)}
                    placeholder="VD: Con chưa hiểu bản chất đồ thị hàm bậc nhất và hay nhầm dấu khi giải phương trình..."
                    className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-[#0F2D52] resize-none"
                  />
                </label>

                <button
                  type="submit"
                  className="w-full h-10 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Gửi đăng ký tới Hiệu trưởng điều phối</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </section>
    );
  }

  // =========================================================================
  // VIEW 3: TEACHER WARM REPORT COMPOSER (EMBEDDED INSIDE TEACHER COMMAND CENTER)
  // =========================================================================
  if (roleView === 'teacher') {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <p className="font-mono text-[11px] font-semibold text-[#C8102E] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>BÁO CÁO PHỤ HUYNH TRỰC TIẾP · TRAO TRÍ THỨC - GỬI YÊU THƯƠNG</span>
            </p>
            <h3 className="font-display text-base font-bold text-[#0F2D52] mt-0.5">
              Viết lời nhắn ân cần gửi gia đình & đính kèm ảnh chụp Bảng giảng CAD
            </h3>
          </div>

          <select
            aria-label="Chọn học sinh viết báo cáo phụ huynh"
            value={editingStudentId}
            onChange={(e) => {
              setEditingStudentId(e.target.value);
              setReportSavedMsg(null);
            }}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-[#F8FAFC] text-xs font-semibold text-[#0F2D52]"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.grade})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-8 space-y-3">
            <label className="space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">
                Lời nhắn trìu mến của Thầy/Cô gửi ba mẹ học sinh {activeReport.studentName}:
              </span>
              <textarea
                rows={3}
                value={warmNoteDraft}
                onChange={(e) => setWarmNoteDraft(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-[#0F2D52] resize-none"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-[#0F2D52]">Gợi ý luyện tập tại nhà:</span>
              <input
                type="text"
                value={practiceDraft}
                onChange={(e) => setPracticeDraft(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-[#0F2D52]"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateParentReport({
                    studentId: activeReport.studentId,
                    teacherWarmNote: warmNoteDraft.trim() || activeReport.teacherWarmNote,
                    nextPracticeSuggestion:
                      practiceDraft.trim() || activeReport.nextPracticeSuggestion,
                    boardSnapshotUrl: activeReport.boardSnapshotUrl,
                    boardSnapshotTitle: activeReport.boardSnapshotTitle,
                  });
                  setReportSavedMsg(
                    `Đã đồng bộ báo cáo học tập tới góc nhìn Phụ huynh của ${activeReport.studentName}.`
                  );
                }}
                className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cập nhật Báo cáo Phụ huynh</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadStudentReportHtml(
                    {
                      ...activeReport,
                      teacherWarmNote: warmNoteDraft,
                      nextPracticeSuggestion: practiceDraft,
                    },
                    studentQuestions,
                    'ThS. Nguyễn Minh Khôi'
                  )
                }
                className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[#0F2D52] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tải phiếu HTML</span>
              </button>

              {reportSavedMsg && (
                <span className="text-emerald-800 font-medium">{reportSavedMsg}</span>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 space-y-2">
            <p className="font-semibold text-[#0F2D52]">Ảnh chụp bảng đính kèm:</p>
            {activeReport.boardSnapshotUrl ? (
              <img
                src={activeReport.boardSnapshotUrl}
                alt="Snapshot bảng giảng"
                className="w-full h-32 object-contain rounded border border-slate-200 bg-white"
              />
            ) : (
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Bấm nút <strong>Gửi Báo cáo PH</strong> trên bất kỳ Bảng vẽ CAD nào để tự động gắn
                ảnh bài giảng vào báo cáo của học sinh.
              </p>
            )}
          </div>
        </div>
      </section>
    );
  }

  return null;
}
