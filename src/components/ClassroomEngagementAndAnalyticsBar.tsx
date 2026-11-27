import React, { useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Brain,
  CheckCircle2,
  ClipboardList,
  Heart,
  Loader2,
  Plus,
  Sparkles,
  ThumbsUp,
  Users,
} from 'lucide-react';
import type { ZpdClassroomStudent } from '../data/zpdClassroomData';
import type { ClassroomRole } from '../types/zpdWhiteboard';
import {
  ClassroomActivityLogEntry,
  ClassroomAiAnalyticsReport,
  WarmReactionKey,
} from '../types/recordings';
import { analyzeClassroomSessionApi } from '../services/recordingsService';

interface ClassroomEngagementAndAnalyticsBarProps {
  roomId: string;
  role: ClassroomRole;
  teacherName: string;
  activeTopic: string;
  students: ZpdClassroomStudent[];
  activeStudentName: string;
  activityLog: ClassroomActivityLogEntry[];
  onAppendLog: (entry: Omit<ClassroomActivityLogEntry, 'id' | 'timestampIso' | 'timeLabel'>) => void;
  onOpenRecordingsArchive?: () => void;
}

const TEACHER_REACTIONS: Array<{ key: WarmReactionKey; emoji: string; label: string }> = [
  { key: 'like', emoji: '👍', label: 'Tuyệt vời' },
  { key: 'love', emoji: '❤️', label: 'Yêu thương' },
  { key: 'clap', emoji: '👏', label: 'Khen ngợi' },
  { key: 'aha', emoji: '💡', label: 'Khai sáng' },
  { key: 'fire', emoji: '🔥', label: 'Bứt phá' },
];

const STUDENT_REACTIONS: Array<{ key: WarmReactionKey; emoji: string; label: string }> = [
  { key: 'thank', emoji: '🙏', label: 'Cảm ơn Thầy' },
  { key: 'aha', emoji: '💡', label: 'Em đã hiểu!' },
  { key: 'love', emoji: '❤️', label: 'Rất thích bài giảng' },
  { key: 'clap', emoji: '👏', label: 'Thầy giảng dễ hiểu' },
  { key: 'fire', emoji: '🔥', label: 'Sẵn sàng câu khó' },
];

export const ClassroomEngagementAndAnalyticsBar: React.FC<
  ClassroomEngagementAndAnalyticsBarProps
> = ({
  roomId,
  role,
  teacherName,
  activeTopic,
  students,
  activeStudentName,
  activityLog,
  onAppendLog,
  onOpenRecordingsArchive,
}) => {
  const [targetStudentId, setTargetStudentId] = useState<string>('ALL');
  const [reactionCounts, setReactionCounts] = useState<Record<string, number>>({
    like: 6,
    love: 5,
    clap: 8,
    aha: 4,
    fire: 3,
    thank: 7,
  });
  const [studentReactionMap, setStudentReactionMap] = useState<Record<string, number>>({});
  const [recentBurst, setRecentBurst] = useState<string>('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'log' | 'analytics'>('log');
  const [customLogCategory, setCustomLogCategory] =
    useState<ClassroomActivityLogEntry['category']>('resolved');
  const [customLogBoard, setCustomLogBoard] = useState<string>('Bảng 1–4');
  const [customLogText, setCustomLogText] = useState<string>('');

  const [analyzing, setAnalyzing] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string>('');
  const [analyticsReport, setAnalyticsReport] = useState<ClassroomAiAnalyticsReport | null>(null);

  const handleSendReaction = (item: { key: WarmReactionKey; emoji: string; label: string }) => {
    setReactionCounts((prev) => ({ ...prev, [item.key]: (prev[item.key] || 0) + 1 }));

    if (role === 'teacher') {
      const targetStudent =
        targetStudentId === 'ALL' ? null : students.find((s) => s.id === targetStudentId);
      const targetLabel = targetStudent ? targetStudent.name : 'Cả lớp';
      if (targetStudent) {
        setStudentReactionMap((prev) => ({
          ...prev,
          [targetStudent.id]: (prev[targetStudent.id] || 0) + 1,
        }));
      }
      const msg = `${teacherName} khen tặng ${targetLabel}: ${item.emoji} ${item.label}`;
      setRecentBurst(msg);
      onAppendLog({
        category: 'reaction',
        actorName: teacherName,
        actorRole: 'teacher',
        boardLabel: targetStudent ? targetStudent.boardId.toUpperCase() : 'Toàn lớp',
        summary: msg,
      });
    } else {
      const sender = role === 'parent' ? 'Phụ huynh dự thính' : activeStudentName;
      const msg = `${sender} gửi tới Thầy: ${item.emoji} ${item.label}`;
      setRecentBurst(msg);
      onAppendLog({
        category: 'reaction',
        actorName: sender,
        actorRole: role === 'parent' ? 'parent' : 'student',
        boardLabel: 'Toàn lớp',
        summary: msg,
      });
    }
  };

  const handleAddManualLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customLogText.trim()) return;
    onAppendLog({
      category: customLogCategory,
      actorName: role === 'teacher' ? teacherName : activeStudentName,
      actorRole: role === 'teacher' ? 'teacher' : role === 'parent' ? 'parent' : 'student',
      boardLabel: customLogBoard,
      summary: customLogText.trim(),
    });
    setCustomLogText('');
  };

  const handleRunAiAnalytics = async () => {
    setAnalyzing(true);
    setAnalyticsError('');
    setDrawerOpen(true);
    setDrawerTab('analytics');
    try {
      const report = await analyzeClassroomSessionApi({
        roomId,
        teacherName,
        activeTopic,
        activityLog,
        reactionTotals: reactionCounts,
        studentSnapshots: students.map((s) => ({
          name: s.name,
          grade: s.grade,
          zpdZone: s.zpdState,
          handsRaised: s.zpdState === 'stuck' ? 1 : 0,
          reactionsReceived: studentReactionMap[s.id] || 1,
        })),
      });
      setAnalyticsReport(report);
    } catch (err) {
      setAnalyticsError(
        err instanceof Error ? err.message : 'Không thể chạy AI Phân tích Lớp học lúc này.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const reactionsToDisplay = role === 'teacher' ? TEACHER_REACTIONS : STUDENT_REACTIONS;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
      {/* Row 1: Facebook-Style Bidirectional Warm Reactions + Log / AI Analytics Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5 mr-1">
            {role === 'teacher' ? (
              <>
                <Heart className="w-3.5 h-3.5 text-[#C8102E]" />
                Khen tặng biểu cảm:
              </>
            ) : (
              <>
                <ThumbsUp className="w-3.5 h-3.5 text-[#0F2D52]" />
                Biểu cảm gửi Thầy:
              </>
            )}
          </span>

          {role === 'teacher' && (
            <select
              value={targetStudentId}
              onChange={(e) => setTargetStudentId(e.target.value)}
              className="h-8 px-2 text-xs border border-slate-300 rounded-md bg-slate-50 font-semibold text-[#0F2D52]"
            >
              <option value="ALL">Gửi tới: Cả lớp</option>
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name} ({st.grade})
                </option>
              ))}
            </select>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {reactionsToDisplay.map((rx) => (
              <button
                key={rx.key}
                type="button"
                onClick={() => handleSendReaction(rx)}
                className="h-8 px-2.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-[#0F2D52] hover:text-white hover:border-[#0F2D52] text-xs font-semibold text-slate-800 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{rx.emoji}</span>
                <span>{rx.label}</span>
                <span className="text-[11px] opacity-75 font-mono tabular-nums">
                  {reactionCounts[rx.key] || 0}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDrawerOpen((prev) => !prev || drawerTab !== 'log');
              setDrawerTab('log');
            }}
            className={`h-8 px-3 rounded-md text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer whitespace-nowrap shrink-0 ${
              drawerOpen && drawerTab === 'log'
                ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                : 'bg-white text-[#0F2D52] border-slate-300 hover:bg-slate-50'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Nhật ký Diễn tiến ({activityLog.length})</span>
          </button>

          <button
            type="button"
            disabled={analyzing}
            onClick={() => void handleRunAiAnalytics()}
            className="h-8 px-3 rounded-md bg-[#C8102E] hover:bg-[#A30D25] disabled:bg-slate-400 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            {analyzing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Brain className="w-3.5 h-3.5" />
            )}
            <span>AI Phân tích Lớp học (Thầy &amp; Trò)</span>
          </button>

          {onOpenRecordingsArchive && (
            <button
              type="button"
              onClick={onOpenRecordingsArchive}
              className="h-8 px-3 rounded-md border border-[#0F2D52] text-[#0F2D52] hover:bg-[#0F2D52] hover:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Kho Video Buổi Học</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Reaction Toast Banner */}
      {recentBurst && (
        <div className="px-3 py-1.5 rounded-md bg-amber-50 border border-amber-200 text-xs font-semibold text-[#0F2D52] flex items-center justify-between gap-2">
          <span>{recentBurst}</span>
          <button
            type="button"
            onClick={() => setRecentBurst('')}
            className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Ẩn
          </button>
        </div>
      )}

      {/* Expandable Drawer: Structured Activity Log & Gemini AI Class Analytics */}
      {drawerOpen && (
        <div className="border-t border-slate-200 pt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawerTab('log')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                  drawerTab === 'log'
                    ? 'bg-[#0F2D52] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Activity className="w-3.5 h-3.5 inline mr-1" />
                Nhật ký Diễn tiến Lớp học ({activityLog.length})
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('analytics')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                  drawerTab === 'analytics'
                    ? 'bg-[#C8102E] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 inline mr-1" />
                Phân tích AI: Tiêu chí Thầy &amp; Trò
              </button>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Thu gọn
            </button>
          </div>

          {drawerTab === 'log' && (
            <div className="space-y-3">
              {/* Quick Manual Milestone Entry */}
              <form
                onSubmit={handleAddManualLog}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200"
              >
                <select
                  value={customLogCategory}
                  onChange={(e) =>
                    setCustomLogCategory(e.target.value as ClassroomActivityLogEntry['category'])
                  }
                  className="sm:col-span-3 px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                >
                  <option value="problem">Vấn đề / Đề bài</option>
                  <option value="teacher_action">Hoạt động của Thầy</option>
                  <option value="student_activity">Hoạt động của Trò</option>
                  <option value="resolved">Đã giải quyết / Khai thông</option>
                </select>
                <input
                  type="text"
                  value={customLogBoard}
                  onChange={(e) => setCustomLogBoard(e.target.value)}
                  placeholder="Bảng 1 / Bảng 2..."
                  className="sm:col-span-2 px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                />
                <input
                  type="text"
                  value={customLogText}
                  onChange={(e) => setCustomLogText(e.target.value)}
                  placeholder="Ghi nhận cột mốc buổi học (VD: Đã tháo gỡ điểm nghẽn dấu trừ cho Minh Quân)..."
                  className="sm:col-span-5 px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 px-3 py-1.5 bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold rounded inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ghi Log
                </button>
              </form>

              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                {activityLog.map((item) => (
                  <div
                    key={item.id}
                    className="px-3 py-2 rounded-md border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {item.timeLabel}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[#0F2D52] font-bold text-[10px]">
                        {item.boardLabel}
                      </span>
                      <span className="font-semibold text-[#0F2D52]">{item.actorName}:</span>
                      <span className="text-slate-700">{item.summary}</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      {item.category}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {drawerTab === 'analytics' && (
            <div className="space-y-3">
              {analyticsError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {analyticsError}
                </div>
              )}

              {analyzing && (
                <div className="p-6 text-center text-xs text-slate-600 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#C8102E]" />
                  Gemini AI đang phân tích toàn bộ Nhật ký Diễn tiến Lớp học theo tiêu chí của Thầy và Trò...
                </div>
              )}

              {analyticsReport && !analyzing && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Teacher Pedagogy Axis */}
                  <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-[#0F2D52] flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-[#C8102E]" />
                        Phân tích Chuyên môn của Thầy
                      </h4>
                      <span className="px-2.5 py-0.5 rounded bg-[#0F2D52] text-white font-bold tabular-nums">
                        {analyticsReport.teacherPedagogy.score}/100
                      </span>
                    </div>
                    <p className="text-slate-700">
                      <strong>Độ khớp ZPD:</strong> {analyticsReport.teacherPedagogy.zpdCalibrationVi}
                    </p>
                    <p className="text-slate-700">
                      <strong>Nhịp độ &amp; Độ rõ:</strong>{' '}
                      {analyticsReport.teacherPedagogy.pacingAndClarityVi}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <div className="bg-white p-2.5 rounded border border-blue-100">
                        <p className="font-bold text-emerald-800 mb-1">Điểm mạnh nổi bật</p>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                          {analyticsReport.teacherPedagogy.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-white p-2.5 rounded border border-blue-100">
                        <p className="font-bold text-amber-800 mb-1">Đề xuất tối ưu thêm</p>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                          {analyticsReport.teacherPedagogy.improvements.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Student Satisfaction & Unblock Axis */}
                  <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-[#0F2D52] flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-emerald-700" />
                        Trải nghiệm &amp; Khai thông của Học sinh
                      </h4>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-700 text-white font-bold tabular-nums">
                        Tổng buổi: {analyticsReport.overallScore}/100
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
                      <div className="bg-white p-2 rounded border border-emerald-100">
                        <span className="text-[10px] text-slate-500 block">Hài lòng</span>
                        <strong className="text-[#0F2D52]">
                          {analyticsReport.studentExperience.satisfactionScore}%
                        </strong>
                      </div>
                      <div className="bg-white p-2 rounded border border-emerald-100">
                        <span className="text-[10px] text-slate-500 block">Yêu thích</span>
                        <strong className="text-[#0F2D52]">
                          {analyticsReport.studentExperience.enjoymentScore}%
                        </strong>
                      </div>
                      <div className="bg-white p-2 rounded border border-emerald-100">
                        <span className="text-[10px] text-slate-500 block">Thỏa mãn hỗ trợ</span>
                        <strong className="text-[#0F2D52]">
                          {analyticsReport.studentExperience.supportFulfillmentScore}%
                        </strong>
                      </div>
                      <div className="bg-white p-2 rounded border border-emerald-100">
                        <span className="text-[10px] text-slate-500 block">Khai thông bế tắc</span>
                        <strong className="text-emerald-700">
                          {analyticsReport.studentExperience.unblockRateScore}%
                        </strong>
                      </div>
                    </div>
                    <p className="text-slate-700">{analyticsReport.studentExperience.summaryVi}</p>
                    {analyticsReport.nextSessionProposals.length > 0 && (
                      <div className="bg-white p-2.5 rounded border border-emerald-100">
                        <p className="font-bold text-[#0F2D52] mb-1 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          Đề xuất của AI cho buổi học tiếp theo
                        </p>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                          {analyticsReport.nextSessionProposals.map((p, i) => (
                            <li key={i}>{p}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {!analyticsReport && !analyzing && !analyticsError && (
                <div className="p-5 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
                  Nhấn nút <strong>"AI Phân tích Lớp học (Thầy &amp; Trò)"</strong> để Gemini đánh giá chi tiết chuyên môn của Thầy và mức độ hài lòng, yêu thích, khai thông bế tắc của từng Học sinh từ Nhật ký buổi học.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
