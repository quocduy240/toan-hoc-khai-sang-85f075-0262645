import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  Send,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import type {
  OnlineExamAssignment,
  StudentExamSubmission,
} from '../types/examStudioAndCommerce';
import { MathFormula } from './MathFormula';
import { MoetCalculatorWidget } from './MoetCalculatorWidget';

interface OnlineExamGradingModalProps {
  isOpen: boolean;
  onClose: () => void;
  userRole: 'teacher' | 'student' | 'admin';
  userName: string;
  userEmail: string;
}

export const OnlineExamGradingModal: React.FC<OnlineExamGradingModalProps> = ({
  isOpen,
  onClose,
  userRole,
  userName,
  userEmail,
}) => {
  const [activeTab, setActiveTab] = useState<'take_exam' | 'grade_reports'>(
    userRole === 'student' ? 'take_exam' : 'grade_reports'
  );
  const [assignments, setAssignments] = useState<OnlineExamAssignment[]>([]);
  const [submissions, setSubmissions] = useState<StudentExamSubmission[]>([]);
  const [selectedAssignId, setSelectedAssignId] = useState<string>('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [calcOpen, setCalcOpen] = useState<boolean>(false);
  const [notice, setNotice] = useState<string>('');

  // Teacher approval drafts keyed by submission ID
  const [scoreEdits, setScoreEdits] = useState<Record<string, string>>({});
  const [noteEdits, setNoteEdits] = useState<Record<string, string>>({});
  const [approvingId, setApprovingId] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch('/api/exam-studio/assignments');
      if (res.ok) {
        const data = await res.json();
        const nextAssigns: OnlineExamAssignment[] = data.assignments || [];
        const nextSubs: StudentExamSubmission[] = data.submissions || [];
        setAssignments(nextAssigns);
        setSubmissions(nextSubs);
        if (!selectedAssignId && nextAssigns[0]) {
          setSelectedAssignId(nextAssigns[0].id);
        }
        const initScores: Record<string, string> = {};
        const initNotes: Record<string, string> = {};
        nextSubs.forEach((s) => {
          initScores[s.id] = String(s.finalApprovedScore);
          initNotes[s.id] = s.teacherNote || '';
        });
        setScoreEdits(initScores);
        setNoteEdits(initNotes);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    void loadData();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !calcOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, calcOpen, onClose]);

  if (!isOpen) return null;

  const activeAssignment =
    assignments.find((a) => a.id === selectedAssignId) || assignments[0] || null;

  async function handleSubmitExam(e: React.FormEvent) {
    e.preventDefault();
    if (!activeAssignment) return;
    setSubmitting(true);
    setNotice('');
    try {
      const res = await fetch('/api/exam-studio/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignmentId: activeAssignment.id,
          studentName: userName,
          studentEmail: userEmail,
          grade: activeAssignment.grade,
          answers,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Không thể nộp bài.');
      setAnswers({});
      await loadData();
      setActiveTab('grade_reports');
      setNotice(
        data.submission?.status === 'ai_graded'
          ? 'Đã nộp bài thành công! AI Giám khảo đã chấm sơ bộ và phân tích đúng/sai, đang chờ Thầy/Cô phê duyệt.'
          : 'Đã nộp bài thành công! Bài làm đã gửi đến giáo viên chấm tay.'
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Lỗi khi nộp bài.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApproveSubmission(sub: StudentExamSubmission) {
    setApprovingId(sub.id);
    setNotice('');
    try {
      const res = await fetch(`/api/exam-studio/submissions/${encodeURIComponent(sub.id)}/approve`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          finalApprovedScore: Number(scoreEdits[sub.id] ?? sub.finalApprovedScore),
          teacherNote: noteEdits[sub.id] ?? sub.teacherNote,
          approvedBy: userName,
        }),
      });
      if (res.ok) {
        await loadData();
        setNotice(`Đã phê duyệt báo cáo điểm chính thức cho học sinh ${sub.studentName}!`);
      }
    } finally {
      setApprovingId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A203B]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#0F2D52] text-white px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Kiểm Tra Online · Chấm Điểm AI & Phê Duyệt Báo Cáo Lỗ Hổng Kiến Thức
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Học sinh nộp bài trực tuyến → AI phân tích đúng/sai & lộ trình bổ túc → Giáo viên chấm/duyệt chốt điểm
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCalcOpen(true)}
              className="h-9 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0F2D52] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Máy tính GD&ĐT</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Đóng</span>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-tab bar */}
        <div className="px-5 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('take_exam')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                activeTab === 'take_exam'
                  ? 'bg-white text-[#0F2D52] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F2D52]'
              }`}
            >
              Làm bài Online ({assignments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('grade_reports')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                activeTab === 'grade_reports'
                  ? 'bg-white text-[#0F2D52] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F2D52]'
              }`}
            >
              Báo cáo Điểm & Duyệt Chấm ({submissions.length})
            </button>
          </div>

          {notice && <p className="text-xs font-semibold text-emerald-800">{notice}</p>}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-slate-500 text-sm">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Đang tải danh sách bài kiểm tra...</span>
            </div>
          ) : activeTab === 'take_exam' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Assignment selector */}
              <div className="lg:col-span-4 space-y-2.5">
                <p className="text-xs font-bold text-[#0F2D52]">Bài kiểm tra đang mở</p>
                {assignments.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setSelectedAssignId(a.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      activeAssignment?.id === a.id
                        ? 'border-[#0F2D52] bg-[#F8FAFC]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <p className="font-bold text-xs text-[#0F2D52] leading-snug">{a.title}</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {a.groupName} · {a.grade} · {a.durationMinutes} phút
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Hạn nộp: {a.dueDateLabel} ·{' '}
                      {a.gradingMode === 'ai_then_teacher_approve'
                        ? 'AI tự chấm + Thầy duyệt'
                        : 'Thầy chấm tay'}
                    </p>
                  </button>
                ))}
              </div>

              {/* Active exam questions */}
              <form onSubmit={(e) => void handleSubmitExam(e)} className="lg:col-span-8 space-y-4">
                {activeAssignment ? (
                  <>
                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#0F2D52]">
                          {activeAssignment.title}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Giáo viên giao: {activeAssignment.teacherName} · {activeAssignment.questions.length} câu hỏi
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1 tabular-nums shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                        {activeAssignment.durationMinutes} phút
                      </span>
                    </div>

                    {activeAssignment.questions.map((q) => (
                      <div
                        key={q.id}
                        className="p-4 rounded-xl bg-white border border-slate-200 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#0F2D52]">{q.label}</span>
                          <span className="text-slate-500 tabular-nums">
                            {q.topicTag} · Tối đa {q.maxPoints}đ
                          </span>
                        </div>
                        <p className="text-sm text-slate-800 leading-relaxed">{q.promptText}</p>
                        {q.latex && (
                          <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-100">
                            <MathFormula latex={q.latex} />
                          </div>
                        )}
                        <textarea
                          rows={3}
                          value={answers[q.id] || ''}
                          onChange={(e) =>
                            setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder="Nhập lời giải từng bước hoặc đáp số của em (có thể dùng Máy tính GD&ĐT góc trên để tính nhanh)..."
                          className="w-full p-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52] focus:outline-none focus:border-[#0F2D52]"
                        />
                      </div>
                    ))}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="h-10 px-5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        {submitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>Nộp bài & Phân tích kết quả ngay</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-500">Chưa có đề kiểm tra Online nào.</p>
                )}
              </form>
            </div>
          ) : (
            /* TAB 2: AI GRADING + TEACHER APPROVAL & KNOWLEDGE GAP DIAGNOSTICS */
            <div className="space-y-5">
              {submissions.map((sub) => {
                const parentAssign = assignments.find((a) => a.id === sub.assignmentId);
                return (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-sm text-[#0F2D52]">
                          {sub.studentName} · {sub.grade}
                        </p>
                        <p className="text-xs text-slate-500">
                          {parentAssign?.title || 'Đề kiểm tra Online'} · Nộp lúc{' '}
                          {new Date(sub.submittedAt).toLocaleString('vi-VN')}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 text-xs tabular-nums">
                        <div>
                          <span className="text-slate-500">AI gợi ý: </span>
                          <strong className="text-[#0F2D52]">
                            {sub.aiSuggestedScore}/{sub.maxScore}đ
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Điểm chốt: </span>
                          <strong className="text-[#C8102E] text-sm">
                            {sub.finalApprovedScore}/{sub.maxScore}đ
                          </strong>
                        </div>
                        <span
                          className={`font-bold inline-flex items-center gap-1 ${
                            sub.status === 'teacher_approved'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {sub.status === 'teacher_approved' ? (
                            <>
                              <UserCheck className="w-4 h-4" />
                              Đã phê duyệt
                            </>
                          ) : (
                            <>
                              <Bot className="w-4 h-4" />
                              Chờ thầy duyệt
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 space-y-4 text-xs">
                      {/* Per-question diagnostic breakdown */}
                      <div className="space-y-2.5">
                        {sub.details.map((d, idx) => (
                          <div
                            key={d.questionId}
                            className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                                {d.isCorrect ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <XCircle className="w-4 h-4 text-[#C8102E]" />
                                )}
                                Câu {idx + 1} · {d.knowledgeGapTag}
                              </span>
                              <span className="font-bold tabular-nums text-[#0F2D52]">
                                {d.awardedPoints} / {d.maxPoints}đ
                              </span>
                            </div>
                            <p className="text-slate-600">
                              <strong>Bài làm:</strong> {d.studentAnswer}
                            </p>
                            <p className="text-slate-800">
                              <strong>Giải trình đúng/sai:</strong> {d.aiExplanation}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* AI Summary & Remedial Knowledge Gap Plan */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="p-3.5 rounded-lg bg-sky-50/60 border border-sky-200 space-y-1">
                          <p className="font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                            <ClipboardCheck className="w-4 h-4 text-sky-700" />
                            <span>Nhận xét tổng quan</span>
                          </p>
                          <p className="text-slate-700 leading-relaxed">{sub.aiSummaryReport}</p>
                        </div>
                        <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200 space-y-1">
                          <p className="font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                            <BookOpen className="w-4 h-4 text-amber-700" />
                            <span>Lộ trình bổ túc & Nâng cao kiến thức</span>
                          </p>
                          <ul className="list-disc pl-4 space-y-1 text-slate-700">
                            {sub.remedialPlan.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Teacher Manual Score Adjustment & Approval Bar */}
                      {userRole !== 'student' ? (
                        <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                          <label className="sm:w-32 block">
                            <span className="font-semibold text-[#0F2D52]">Chốt điểm (/{sub.maxScore})</span>
                            <input
                              type="number"
                              step="0.25"
                              min={0}
                              max={sub.maxScore}
                              value={scoreEdits[sub.id] ?? String(sub.finalApprovedScore)}
                              onChange={(e) =>
                                setScoreEdits((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-[#0F2D52] tabular-nums"
                            />
                          </label>
                          <label className="flex-1 block">
                            <span className="font-semibold text-[#0F2D52]">
                              Lời nhận xét & dặn dò của Thầy/Cô
                            </span>
                            <input
                              type="text"
                              value={noteEdits[sub.id] ?? sub.teacherNote}
                              onChange={(e) =>
                                setNoteEdits((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              placeholder="Ghi lời khen hoặc bài cần ôn thêm cho em..."
                              className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={approvingId === sub.id}
                            onClick={() => void handleApproveSubmission(sub)}
                            className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#193E6E] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {approvingId === sub.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>Phê duyệt Báo cáo Điểm</span>
                          </button>
                        </div>
                      ) : (
                        sub.teacherNote && (
                          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                            <strong>Lời dặn của Thầy/Cô ({sub.approvedBy || 'Giáo viên'}):</strong>{' '}
                            {sub.teacherNote}
                          </div>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <MoetCalculatorWidget
        isOpen={calcOpen}
        onClose={() => setCalcOpen(false)}
        contextLabel="Phòng Thi Online (#library)"
        examMode
        role={userRole === 'student' ? 'student' : 'teacher'}
      />
    </div>
  );
};
