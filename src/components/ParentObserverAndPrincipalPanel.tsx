import { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import type { ZpdBoardConfig, ZpdClassroomStudent, StudentZpdState } from '../data/zpdClassroomData';
import type {
  ClassEnrollmentRequest,
  ClassroomRole,
  MediaQuestionItem,
  StudentSessionReport,
} from '../types/zpdWhiteboard';
import { isValidGmailAddress, normalizeEmail } from '../services/academyService';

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
}

const ZPD_LABEL_VI: Record<StudentZpdState, string> = {
  independent: 'Độc lập (Vùng hiện tại)',
  in_zpd: 'Đang phát triển trong ZPD',
  stuck: 'Đang có nút thắt — Thầy đang gỡ',
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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
        <td style="padding:8px 0;color:#475569;">Giàn giáo đã dùng:</td>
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
      setReqError('Vui lòng mô tả ngắn điểm kiến thức con đang bế tắc hoặc mục tiêu học.');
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
  // VIEW 1: PARENT SILENT OBSERVER & LIVE PER-STUDENT REPORT
  // =========================================================================
  if (roleView === 'parent') {
    return (
      <section className="space-y-5">
        <div className="bg-[#0F2D52] text-white rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-semibold text-amber-300 inline-flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>CHẾ ĐỘ PHỤ HUYNH DỰ THÍNH IM LẶNG · TỰ ĐỘNG TẮT MIC & CAMERA</span>
            </p>
            <h2 className="font-display text-lg font-bold text-white">
              Theo dõi trực tiếp tiến bộ ZPD của con & Nhận báo cáo từ Thầy/Cô
            </h2>
            <p className="text-xs text-slate-200 leading-relaxed max-w-2xl">
              Ba mẹ có thể quan sát buổi học trực tuyến cùng bảng vẽ thực tế mà không làm ảnh hưởng
              tâm lý tự tin của con. Mọi nhận xét ân cần và ảnh chụp bảng giảng của Thầy sẽ cập nhật
              tức thì tại đây.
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

            <button
              type="button"
              onClick={() =>
                downloadStudentReportHtml(
                  activeReport,
                  studentQuestions,
                  'ThS. Nguyễn Minh Khôi'
                )
              }
              className="h-9 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tải Phiếu Báo cáo HTML</span>
            </button>
          </div>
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
            <p className="text-[11px] text-slate-500">Nấc Giàn giáo nhận thức</p>
            <p className="font-mono text-lg font-bold text-[#C8102E] tabular-nums mt-0.5">
              {activeReport.scaffoldUsed} / 3
            </p>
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
  // VIEW 2: PRINCIPAL / ACADEMIC DIRECTOR CLASS ROUTING & GMAIL ENROLLMENT
  // =========================================================================
  if (roleView === 'principal') {
    const pendingCount = classRequests.filter((r) => r.status === 'pending').length;

    return (
      <section className="space-y-5">
        <div className="bg-[#0F2D52] text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-semibold text-amber-300 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>BAN ĐIỀU HÀNH / HIỆU TRƯỞNG · KẾT NỐI THẦY – TRÒ THEO PHƯƠNG PHÁP ZPD</span>
            </p>
            <h2 className="font-display text-lg font-bold text-white">
              Duyệt đăng ký lớp đa cấp & Ghép học sinh vào đúng Bảng 1–4
            </h2>
          </div>
          <div className="font-mono text-xs bg-white/10 px-3.5 py-2 rounded-lg tabular-nums">
            Chờ duyệt: <strong className="text-amber-300">{pendingCount}</strong> · Tổng đơn:{' '}
            <strong>{classRequests.length}</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Incoming Requests Queue for Principal Approval */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-base font-bold text-[#0F2D52] inline-flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Danh sách Học sinh đăng ký & đề xuất Giáo viên</span>
              </h3>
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
                  Phần kiến thức con đang bế tắc / mong muốn gỡ *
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
