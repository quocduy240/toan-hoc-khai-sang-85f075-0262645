import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Video,
} from 'lucide-react';
import type { ClassroomRole } from '../types/zpdWhiteboard';
import type { OnlineExamAssignment } from '../types/examStudioAndCommerce';
import { isSafeDataImageUrl } from '../utils/examExportAndPrint';

interface ExamQuestion {
  id: string;
  section: string;
  prompt: string;
  type: 'mcq' | 'short';
  options?: string[];
  correctAnswer: string;
  maxPoints: number;
  topicTag: string;
}

interface MeetExamSubmission {
  id: string;
  roomId: string;
  examTitle: string;
  studentName: string;
  studentGrade: string;
  calculatorKeystrokes: string[];
  tabSwitchWarnings: number;
  aiScore10: number;
  aiBreakdown: Array<{
    questionId: string;
    isCorrect: boolean;
    earnedPoints: number;
    maxPoints: number;
    feedback: string;
  }>;
  calculatorDiagnostic: string;
  conceptualSummary: string;
  recommendedZpdDrill: string;
  teacherApproved: boolean;
  teacherFinalScore10?: number;
  teacherNote?: string;
  submittedAt: string;
}

const LIVE_MEET_EXAM_QUESTIONS: ExamQuestion[] = [
  {
    id: 'q1',
    section: 'Phần I · Trắc nghiệm 4 lựa chọn',
    prompt: 'Hoành độ đỉnh I của parabol y = -2x² + 8x - 5 là giá trị nào sau đây?',
    type: 'mcq',
    options: ['x = -2', 'x = 2', 'x = 4', 'x = -4'],
    correctAnswer: 'x = 2',
    maxPoints: 2.5,
    topicTag: 'Đỉnh Parabol y = ax² + bx + c',
  },
  {
    id: 'q2',
    section: 'Phần I · Trắc nghiệm 4 lựa chọn',
    prompt: 'Tổng hai nghiệm thực của phương trình 3x² - 12x + 7 = 0 theo định lý Vi-ét bằng:',
    type: 'mcq',
    options: ['-4', '4', '7/3', '-7/3'],
    correctAnswer: '4',
    maxPoints: 2.5,
    topicTag: 'Định lý Vi-ét & Kiểm chứng EQN',
  },
  {
    id: 'q3',
    section: 'Phần II · Trả lời ngắn chuẩn Bộ GD&ĐT',
    prompt: 'Tính giá trị sin(30°) + cos(60°) (nhập số thập phân hoặc số nguyên, lưu ý chế độ góc DEG):',
    type: 'short',
    correctAnswer: '1',
    maxPoints: 2.5,
    topicTag: 'Lượng giác & Chế độ góc DEG/RAD',
  },
  {
    id: 'q4',
    section: 'Phần II · Trả lời ngắn chuẩn Bộ GD&ĐT',
    prompt: 'Cho hàm số f(x) = x² - 6x + 11. Giá trị nhỏ nhất của f(x) trên ℝ bằng bao nhiêu?',
    type: 'short',
    correctAnswer: '2',
    maxPoints: 2.5,
    topicTag: 'Tách bình phương tìm Cực trị ZPD',
  },
];

interface GoogleMeetExamStageProps {
  roomId: string;
  role: ClassroomRole;
  onSwitchToFourBoards?: () => void;
}

function evalSimpleMath(expr: string, angleMode: 'DEG' | 'RAD'): string {
  try {
    const cleaned = expr
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/\^/g, '**')
      .replace(/π/g, 'Math.PI')
      .replace(/√\(/g, 'Math.sqrt(');
    const toRad = angleMode === 'DEG' ? '*(Math.PI/180)' : '';
    const withTrig = cleaned
      .replace(/sin\(([^)]+)\)/g, `Math.sin(($1)${toRad})`)
      .replace(/cos\(([^)]+)\)/g, `Math.cos(($1)${toRad})`)
      .replace(/tan\(([^)]+)\)/g, `Math.tan(($1)${toRad})`);
    if (/[^0-9+\-*/().,\sMathsincoqrtPI]/.test(withTrig)) return 'Lỗi cú pháp';
    const val = Function(`"use strict"; return (${withTrig});`)() as number;
    if (typeof val !== 'number' || !Number.isFinite(val)) return 'Lỗi phép tính';
    return String(Math.round(val * 1_000_000) / 1_000_000);
  } catch {
    return 'Lỗi cú pháp';
  }
}

export function GoogleMeetExamStage({
  roomId,
  role,
  onSwitchToFourBoards,
}: GoogleMeetExamStageProps) {
  const [viewMode, setViewMode] = useState<'student_exam' | 'teacher_proctor'>(
    role === 'teacher' ? 'teacher_proctor' : 'student_exam'
  );
  const [studentName, setStudentName] = useState('Nguyễn Minh Quân');
  const [studentGrade, setStudentGrade] = useState('Lớp 9A1');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [remainSec, setRemainSec] = useState<number>(15 * 60);
  const [tabWarnings, setTabWarnings] = useState<number>(0);

  // Exam-Locked MOET Calculator (No quick templates allowed; logs every keystroke!)
  const [calcExpr, setCalcExpr] = useState('');
  const [calcRes, setCalcRes] = useState('0');
  const [angleMode, setAngleMode] = useState<'DEG' | 'RAD'>('DEG');
  const [keystrokeLog, setKeystrokeLog] = useState<string[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [mySubmission, setMySubmission] = useState<MeetExamSubmission | null>(null);
  const [allSubmissions, setAllSubmissions] = useState<MeetExamSubmission[]>([]);
  const [libraryAssignments, setLibraryAssignments] = useState<OnlineExamAssignment[]>([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>('default-live-15p');
  const [approvalDrafts, setApprovalDrafts] = useState<
    Record<string, { score: string; note: string }>
  >({});
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const selectedLibraryAssignment = useMemo(
    () => libraryAssignments.find((a) => a.id === selectedAssignmentId) || null,
    [libraryAssignments, selectedAssignmentId]
  );

  const activeExamTitle = selectedLibraryAssignment
    ? `${selectedLibraryAssignment.title} (${selectedLibraryAssignment.grade})`
    : 'Kiểm tra trực tiếp 15p chuẩn Bộ GD&ĐT (Google Meet Main Stage)';

  const activeExamQuestions: ExamQuestion[] = useMemo(() => {
    if (!selectedLibraryAssignment || !selectedLibraryAssignment.questions?.length) {
      return LIVE_MEET_EXAM_QUESTIONS;
    }
    return selectedLibraryAssignment.questions.map((q, idx) => ({
      id: q.id || `lib-q-${idx + 1}`,
      section: q.topicTag || `Câu ${idx + 1} · Đề từ Thư viện`,
      prompt: q.promptText || q.label || `Câu hỏi ${idx + 1}`,
      type: q.questionType === 'multiple_choice' ? 'mcq' : 'short',
      options: q.questionType === 'multiple_choice' ? ['A', 'B', 'C', 'D'] : undefined,
      correctAnswer: q.expectedAnswer || '',
      maxPoints: q.maxPoints || 2.5,
      topicTag: q.topicTag || selectedLibraryAssignment.grade,
    }));
  }, [selectedLibraryAssignment]);

  const loadSubmissions = useCallback(async () => {
    try {
      const [liveRes, assignRes] = await Promise.all([
        fetch('/api/live-suite/state'),
        fetch('/api/exam-studio/assignments'),
      ]);
      if (liveRes.ok) {
        const json = await liveRes.json();
        setAllSubmissions(Array.isArray(json.examSubmissions) ? json.examSubmissions : []);
      }
      if (assignRes.ok) {
        const assignJson = await assignRes.json();
        if (Array.isArray(assignJson.assignments)) {
          setLibraryAssignments(assignJson.assignments as OnlineExamAssignment[]);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadSubmissions();
  }, [loadSubmissions]);

  // Countdown & Tab-Switch Anti-Cheat Monitor while Student is taking Exam
  useEffect(() => {
    if (viewMode !== 'student_exam' || mySubmission) return;
    const timer = window.setInterval(() => {
      setRemainSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    const onVis = () => {
      if (document.hidden) setTabWarnings((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [viewMode, mySubmission]);

  const handleCalcPress = (token: string) => {
    if (token === 'AC') {
      setCalcExpr('');
      setCalcRes('0');
      return;
    }
    if (token === '=') {
      const result = evalSimpleMath(calcExpr, angleMode);
      setCalcRes(result);
      setKeystrokeLog((prev) => [...prev.slice(-29), `[${angleMode}] ${calcExpr} = ${result}`]);
      return;
    }
    setCalcExpr((prev) => prev + token);
  };

  const handleSubmitExam = async () => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/live-suite/exam/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          examTitle: activeExamTitle,
          studentName,
          studentGrade,
          questions: activeExamQuestions,
          answers,
          calculatorKeystrokes: keystrokeLog,
          tabSwitchWarnings: tabWarnings,
        }),
      });
      const json = await res.json();
      if (res.ok && json.submission) {
        setMySubmission(json.submission);
        void loadSubmissions();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveSubmission = async (sub: MeetExamSubmission) => {
    setApprovingId(sub.id);
    const draft = approvalDrafts[sub.id];
    const finalScore = draft ? Number(draft.score) : sub.aiScore10;
    const note = draft?.note || 'Đã duyệt điểm chính thức và đồng bộ về Học bạ Zalo Phụ huynh.';
    try {
      const res = await fetch('/api/live-suite/exam/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: sub.id,
          teacherFinalScore10: Number.isFinite(finalScore) ? finalScore : sub.aiScore10,
          teacherNote: note,
        }),
      });
      if (res.ok) {
        void loadSubmissions();
      }
    } finally {
      setApprovingId(null);
    }
  };

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="max-w-6xl mx-auto p-3 sm:p-5 space-y-4">
      {/* Proctoring & Mode Switcher Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="inline-flex items-center gap-1 font-bold text-[#C8102E]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>KHÓA PHÒNG THI CHUẨN BỘ GD&ĐT</span>
            </span>
            <span className="text-slate-400">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <Video className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Giám sát Camera 20 HS trực tiếp trên Google Meet (0đ)</span>
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-[#0F2D52]">
            Phòng Thi Trực Tiếp & Chấm Bài AI Tức Thì · Phòng {roomId}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('student_exam')}
              className={`min-h-[36px] px-3 rounded-md text-xs font-bold cursor-pointer ${
                viewMode === 'student_exam'
                  ? 'bg-[#0F2D52] text-white'
                  : 'text-slate-600 hover:text-[#0F2D52]'
              }`}
            >
              Góc Học sinh thi
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('teacher_proctor');
                void loadSubmissions();
              }}
              className={`min-h-[36px] px-3 rounded-md text-xs font-bold cursor-pointer ${
                viewMode === 'teacher_proctor'
                  ? 'bg-[#C8102E] text-white'
                  : 'text-slate-600 hover:text-[#0F2D52]'
              }`}
            >
              Góc Thầy coi thi & Duyệt ({allSubmissions.length})
            </button>
          </div>
          {onSwitchToFourBoards && (
            <button
              type="button"
              onClick={onSwitchToFourBoards}
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] cursor-pointer"
            >
              Về Lớp 4 Bảng ZPD
            </button>
          )}
        </div>
      </div>

      {/* Library Exam Selector Bridge (Exams saved from #exam-studio / ResourceLibraryHub) */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 text-xs text-[#0F2D52] min-w-0">
          <BookOpen className="w-4 h-4 text-[#C8102E] shrink-0" />
          <span className="font-bold whitespace-nowrap">Đề đang phát trong Phòng thi:</span>
          <span className="text-slate-600 truncate">{activeExamTitle}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={selectedAssignmentId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedAssignmentId(nextId);
              setAnswers({});
              setMySubmission(null);
              const found = libraryAssignments.find((a) => a.id === nextId);
              setRemainSec((found?.durationMinutes || 15) * 60);
            }}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-[#F8FAFC] text-xs font-semibold text-[#0F2D52] max-w-[320px]"
          >
            <option value="default-live-15p">
              Đề kiểm tra nhanh 15p mặc định (Google Meet)
            </option>
            {libraryAssignments.map((a) => (
              <option key={a.id} value={a.id}>
                [Thư viện] {a.title} ({a.grade} · {a.durationMinutes}p)
              </option>
            ))}
          </select>
        </div>
      </div>

      {viewMode === 'student_exam' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left 8 cols: Questions or Instant AI Result */}
          <div className="lg:col-span-8 space-y-4">
            {mySubmission ? (
              <div className="bg-white border border-emerald-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[11px] font-mono uppercase text-emerald-700 font-bold">
                      AI Đã Chấm Sơ Bộ · Chờ Thầy Phê Duyệt Chính Thức
                    </span>
                    <h3 className="text-lg font-bold text-[#0F2D52] mt-0.5">
                      Kết quả của {mySubmission.studentName} ({mySubmission.studentGrade})
                    </h3>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-extrabold text-[#C8102E] font-mono tabular-nums">
                      {mySubmission.aiScore10}/10
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Cảnh báo rời tab: {mySubmission.tabSwitchWarnings}
                    </p>
                  </div>
                </div>

                {/* AI Calculator vs Conceptual Diagnostics */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 space-y-1">
                    <p className="font-bold text-[#0F2D52] flex items-center gap-1.5">
                      <Calculator className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                      <span>AI Soi Nhật ký Bấm Máy tính GD&ĐT</span>
                    </p>
                    <p className="text-slate-700 leading-relaxed">
                      {mySubmission.calculatorDiagnostic}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 space-y-1">
                    <p className="font-bold text-[#0F2D52] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#0F2D52]" aria-hidden="true" />
                      <span>Đánh giá Vùng ZPD & Lộ trình Bổ túc</span>
                    </p>
                    <p className="text-slate-700 leading-relaxed">
                      {mySubmission.conceptualSummary} {mySubmission.recommendedZpdDrill}
                    </p>
                  </div>
                </div>

                {/* Question-by-question breakdown */}
                <div className="space-y-2">
                  {mySubmission.aiBreakdown.map((b, i) => (
                    <div
                      key={b.questionId}
                      className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-start justify-between gap-3 ${
                        b.isCorrect
                          ? 'border-emerald-200 bg-emerald-50/60'
                          : 'border-red-200 bg-red-50/60'
                      }`}
                    >
                      <div>
                        <p className="font-bold text-[#0F2D52]">Câu {i + 1}</p>
                        <p className="text-slate-700 mt-0.5">{b.feedback}</p>
                      </div>
                      <span className="font-mono font-bold text-[#0F2D52] shrink-0 tabular-nums">
                        {b.earnedPoints}/{b.maxPoints}đ
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMySubmission(null);
                      setAnswers({});
                      setKeystrokeLog([]);
                      setTabWarnings(0);
                      setRemainSec(15 * 60);
                    }}
                    className="min-h-[40px] px-4 rounded-lg border border-[#0F2D52] text-[#0F2D52] text-xs font-bold cursor-pointer"
                  >
                    Làm lại lượt mới
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('teacher_proctor');
                      void loadSubmissions();
                    }}
                    className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] text-white text-xs font-bold cursor-pointer"
                  >
                    Mở Góc Thầy phê duyệt điểm ngay
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="Họ tên học sinh"
                      className="min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F2D52]"
                    />
                    <input
                      type="text"
                      value={studentGrade}
                      onChange={(e) => setStudentGrade(e.target.value)}
                      placeholder="Lớp"
                      className="w-28 min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                    />
                  </div>
                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 font-bold text-[#C8102E]">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                      <span>{formatTimer(remainSec)}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        tabWarnings > 0 ? 'text-[#C8102E]' : 'text-emerald-700'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Rời tab: {tabWarnings}</span>
                    </span>
                  </div>
                </div>

                {/* Embedded Figures from Exam Studio (3D, 2D Graph, BBT, QR) */}
                {selectedLibraryAssignment?.embeddedFigures &&
                  selectedLibraryAssignment.embeddedFigures.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5">
                      <p className="text-xs font-bold text-[#0F2D52]">
                        Hình minh họa đính kèm từ đề thi ({selectedLibraryAssignment.embeddedFigures.length})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selectedLibraryAssignment.embeddedFigures
                          .filter((f) => isSafeDataImageUrl(f.dataUrl))
                          .map((fig) => (
                            <figure
                              key={fig.id}
                              className="bg-white rounded-lg border border-slate-200 p-2 text-center"
                            >
                              <img
                                src={fig.dataUrl}
                                alt={fig.caption || 'Hình minh họa bài thi'}
                                className="max-h-52 w-auto mx-auto rounded"
                              />
                              {fig.caption && (
                                <figcaption className="text-[11px] italic text-slate-600 mt-1">
                                  {fig.caption}
                                </figcaption>
                              )}
                            </figure>
                          ))}
                      </div>
                    </div>
                  )}

                <div className="space-y-4">
                  {activeExamQuestions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                        <span>{q.section}</span>
                        <span className="font-bold text-[#0F2D52]">{q.maxPoints} điểm</span>
                      </div>
                      <p className="text-sm font-bold text-[#0F2D52] leading-snug">
                        Câu {idx + 1}. {q.prompt}
                      </p>

                      {q.type === 'mcq' && q.options ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {q.options.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                              className={`min-h-[42px] px-3 rounded-lg border text-left text-xs font-semibold cursor-pointer ${
                                answers[q.id] === opt
                                  ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                                  : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <input
                          type="text"
                          value={answers[q.id] || ''}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="Nhập đáp án ngắn (ví dụ: 1 hoặc 2)..."
                          className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-mono text-[#0F2D52]"
                        />
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmitExam()}
                  className="w-full min-h-[46px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {submitting
                      ? 'AI đang chấm & phân tích nhật ký bấm máy...'
                      : 'Nộp bài thi — AI Chấm sơ bộ & Gửi Thầy duyệt'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Right 4 cols: Exam-Locked MOET Calculator with Keystroke Audit */}
          <div className="lg:col-span-4 space-y-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                  <span>Máy tính GD&ĐT (Khóa Phòng Thi)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
                  className="px-2 py-0.5 rounded bg-[#0F2D52] text-white font-mono text-[11px] font-bold cursor-pointer"
                >
                  {angleMode}
                </button>
              </div>

              <div className="rounded-lg bg-[#1E293B] text-emerald-200 p-3 font-mono text-right space-y-1">
                <div className="text-[11px] text-slate-400 truncate min-h-[16px]">
                  {calcExpr || '0'}
                </div>
                <div className="text-lg font-bold tabular-nums">{calcRes}</div>
              </div>

              <div className="grid grid-cols-4 gap-1.5 font-mono text-xs">
                {[
                  'sin(', 'cos(', '(', ')',
                  '7', '8', '9', '÷',
                  '4', '5', '6', '×',
                  '1', '2', '3', '-',
                  '0', '.', 'AC', '+',
                  '√(', '^', 'π', '=',
                ].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => handleCalcPress(k)}
                    className={`min-h-[38px] rounded-lg font-bold cursor-pointer ${
                      k === '='
                        ? 'bg-[#C8102E] text-white'
                        : k === 'AC'
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-slate-100 hover:bg-slate-200 text-[#0F2D52]'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>

              <div className="border-t border-slate-100 pt-2.5 space-y-1">
                <p className="text-[11px] font-bold text-slate-600">
                  Nhật ký phím bấm tự gửi AI soi lỗi ({keystrokeLog.length})
                </p>
                <div className="max-h-28 overflow-y-auto bg-[#F8FAFC] border border-slate-200 rounded-lg p-2 font-mono text-[10px] text-slate-600 space-y-0.5">
                  {keystrokeLog.length === 0 ? (
                    <p className="text-slate-400">Chưa có phép bấm nào...</p>
                  ) : (
                    keystrokeLog.map((entry, idx) => <div key={idx}>{entry}</div>)
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Teacher Proctoring & 1-Click Approval Table */
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Bảng Duyệt Bài Thi Trực Tiếp Của Giáo Viên ({allSubmissions.length} bài nộp)</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                AI đã chấm sơ bộ & soi nhật ký máy tính — Thầy kiểm tra nhanh và bấm Phê duyệt điểm chính thức trong 1 chạm.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViewMode('student_exam')}
              className="min-h-[36px] px-3 rounded-lg border border-[#0F2D52] text-[#0F2D52] text-xs font-semibold cursor-pointer"
            >
              Thử làm bài như Học sinh
            </button>
          </div>

          {allSubmissions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 space-y-2">
              <p>Chưa có học sinh nào nộp bài trong phiên thi này.</p>
              <button
                type="button"
                onClick={() => setViewMode('student_exam')}
                className="min-h-[38px] px-4 rounded-lg bg-[#0F2D52] text-white font-bold cursor-pointer"
              >
                Chuyển sang Góc Học sinh thi để làm thử & kiểm tra AI chấm
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {allSubmissions.map((sub) => {
                const draft = approvalDrafts[sub.id] || {
                  score: String(sub.teacherFinalScore10 ?? sub.aiScore10),
                  note: sub.teacherNote || '',
                };
                return (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#0F2D52]">
                          {sub.studentName} · <span className="font-normal text-slate-600">{sub.studentGrade}</span>
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          AI sơ bộ: <strong className="font-mono text-[#0F2D52]">{sub.aiScore10}/10</strong> ·
                          Thao tác máy tính: {sub.calculatorKeystrokes.length} ·
                          {sub.tabSwitchWarnings > 0 ? (
                            <span className="text-[#C8102E] font-bold ml-1 inline-flex items-center gap-0.5">
                              <AlertTriangle className="w-3 h-3" /> Rời tab {sub.tabSwitchWarnings} lần
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-semibold ml-1"> Nghiêm túc (0 rời tab)</span>
                          )}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-mono font-bold ${
                          sub.teacherApproved ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {sub.teacherApproved
                          ? `ĐÃ DUYỆT · ${sub.teacherFinalScore10}/10`
                          : 'CHỜ THẦY DUYỆT'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                      <p className="bg-white border border-slate-200 rounded-lg p-2.5 text-slate-700">
                        <strong className="text-[#0F2D52]">Soi máy tính:</strong> {sub.calculatorDiagnostic}
                      </p>
                      <p className="bg-white border border-slate-200 rounded-lg p-2.5 text-slate-700">
                        <strong className="text-[#0F2D52]">Gợi ý ZPD:</strong> {sub.recommendedZpdDrill}
                      </p>
                    </div>

                    {!sub.teacherApproved ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          max="10"
                          value={draft.score}
                          onChange={(e) =>
                            setApprovalDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, score: e.target.value },
                            }))
                          }
                          className="w-24 min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold text-[#0F2D52]"
                        />
                        <input
                          type="text"
                          value={draft.note}
                          onChange={(e) =>
                            setApprovalDrafts((prev) => ({
                              ...prev,
                              [sub.id]: { ...draft, note: e.target.value },
                            }))
                          }
                          placeholder="Lời phê ngắn của Thầy gửi kèm học bạ Zalo..."
                          className="flex-1 min-w-[200px] min-h-[38px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                        />
                        <button
                          type="button"
                          disabled={approvingId === sub.id}
                          onClick={() => void handleApproveSubmission(sub)}
                          className="min-h-[38px] px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserCheck className="w-4 h-4" aria-hidden="true" />
                          <span>{approvingId === sub.id ? 'Đang duyệt...' : 'Phê duyệt điểm'}</span>
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-800 flex items-center gap-1.5 font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                        <span>Lời phê đã chốt: {sub.teacherNote}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
