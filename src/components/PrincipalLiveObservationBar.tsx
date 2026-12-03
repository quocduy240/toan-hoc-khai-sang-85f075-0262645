import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  HeartHandshake,
  Lock,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import type { ZpdClassroomStudent } from '../data/zpdClassroomData';
import type { PrincipalClassRadarItem, PrincipalObservationRecord } from '../types/zpdWhiteboard';

export interface PrincipalLiveObservationBarProps {
  roomId: string;
  classItem: PrincipalClassRadarItem | null;
  teacherName: string;
  students: ZpdClassroomStudent[];
  dropInMode: 'silent' | 'active';
  onChangeDropInMode: (mode: 'silent' | 'active') => void;
  onSendWhisper: (text: string, targetBoardId?: string) => void;
  onExitObservation: () => void;
  onObservationSaved?: (record: PrincipalObservationRecord) => void;
}

export const PrincipalLiveObservationBar: React.FC<PrincipalLiveObservationBarProps> = ({
  roomId,
  classItem,
  teacherName,
  students,
  dropInMode,
  onChangeDropInMode,
  onSendWhisper,
  onExitObservation,
  onObservationSaved,
}) => {
  const [whisperText, setWhisperText] = useState('');
  const [whisperSentLog, setWhisperSentLog] = useState<string | null>(null);
  const [showRubric, setShowRubric] = useState(false);

  // Quick Observation Rubric state
  const [scores, setScores] = useState({
    zpdDifferentiation: 5,
    studentEngagement: 5,
    scaffoldClarity: 5,
    newStudentCare: 4,
  });
  const [strengths, setStrengths] = useState(
    'Giảng bài mạch lạc theo 3 vùng ZPD, sử dụng đồ thị trực quan giúp học sinh tự nhận ra bản chất.'
  );
  const [recommendations, setRecommendations] = useState('');
  const [newStudentFollowUp, setNewStudentFollowUp] = useState('');
  const [savingObs, setSavingObs] = useState(false);
  const [obsNotice, setObsNotice] = useState<string | null>(null);

  const newStudents = classItem?.newStudents || [];
  const stuckStudents = students.filter((s) => s.zpdState === 'stuck');

  const handleWhisperSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = whisperText.trim();
    if (!clean) return;
    onSendWhisper(clean);
    setWhisperText('');
    setWhisperSentLog(`Đã gửi góp ý kín tới riêng ${teacherName} (Học sinh & Phụ huynh không nhìn thấy).`);
    window.setTimeout(() => setWhisperSentLog(null), 4000);
  };

  const handleQuickCareWhisper = (studentName: string, sessionNum: number) => {
    const msg = `Góp ý dự giờ kín: Thầy/Cô lưu tâm tương tác nhẹ với em ${studentName} (HS mới buổi ${sessionNum}) thêm 1 câu hỏi gợi mở dễ để em tự tin nhé.`;
    onSendWhisper(msg);
    setWhisperSentLog(`Đã gửi nhắc kín chăm sóc HS mới ${studentName} tới ${teacherName}.`);
    window.setTimeout(() => setWhisperSentLog(null), 4000);
  };

  const handleSaveObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingObs(true);
    setObsNotice(null);
    try {
      const resp = await fetch('/api/principal/observations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          className: classItem?.className || `Phòng học ${roomId}`,
          teacherName,
          observerName: 'Hiệu trưởng / Cán bộ Quản lý TKS',
          observerTitle: 'Ban Điều hành & Giám sát Học vụ',
          mode: dropInMode,
          scores,
          strengths,
          recommendations,
          newStudentFollowUp,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; observation?: PrincipalObservationRecord; error?: string };
      if (!resp.ok || !data.observation) {
        throw new Error(data.error || 'Không thể lưu phiếu dự giờ.');
      }
      setObsNotice('Đã lưu Phiếu Dự giờ Nhanh vào hồ sơ quản trị chất lượng của Trung tâm.');
      onObservationSaved?.(data.observation);
      setRecommendations('');
      setNewStudentFollowUp('');
    } catch (err) {
      setObsNotice(err instanceof Error ? err.message : 'Lỗi khi lưu phiếu dự giờ.');
    } finally {
      setSavingObs(false);
    }
  };

  return (
    <section className="bg-[#0F2D52] text-white rounded-xl border border-slate-700 overflow-hidden shadow-md">
      {/* Primary Observation Control Strip */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/15">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExitObservation}
            className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Về Radar Hiệu trưởng</span>
          </button>

          <div className="min-w-0">
            <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5 truncate">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                ĐANG DỰ GIỜ TRỰC TIẾP: {classItem?.className || `Phòng ${roomId}`} · GV: {teacherName}
              </span>
            </p>
            <p className="text-[11px] text-slate-300 truncate">
              Mã phòng: <span className="font-mono">{roomId}</span> · Sĩ số bảng live:{' '}
              <span className="font-mono tabular-nums">{students.length}</span> · Đang có nút thắt ZPD:{' '}
              <span className="font-mono tabular-nums text-amber-300">{stuckStudents.length}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Silent vs Active Support Switch */}
          <div className="inline-flex rounded-lg bg-white/10 p-0.5 border border-white/15">
            <button
              type="button"
              onClick={() => onChangeDropInMode('silent')}
              className={`h-7 px-2.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                dropInMode === 'silent' ? 'bg-amber-400 text-[#0F2D52]' : 'text-slate-200 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dự giờ im lặng</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeDropInMode('active')}
              className={`h-7 px-2.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                dropInMode === 'active' ? 'bg-[#C8102E] text-white' : 'text-slate-200 hover:text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tham gia hỗ trợ</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowRubric((p) => !p)}
            className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              showRubric
                ? 'bg-[#C8102E] text-white'
                : 'bg-white text-[#0F2D52] hover:bg-slate-100'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showRubric ? 'Ẩn Phiếu Dự giờ' : 'Phiếu Dự giờ Nhanh'}</span>
          </button>
        </div>
      </div>

      {/* Private Whisper Bar (Principal -> Teacher ONLY) + New Student Onboarding Radar */}
      <div className="px-4 py-3 bg-[#0A203C] space-y-3">
        <form onSubmit={handleWhisperSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-300 whitespace-nowrap shrink-0">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Góp ý kín chỉ riêng Giáo viên thấy:</span>
          </div>
          <input
            type="text"
            value={whisperText}
            onChange={(e) => setWhisperText(e.target.value)}
            placeholder="VD: Thầy giảng rất tốt, nhờ thầy gọi thêm em Bảo Khang (HS mới buổi 1) phát biểu 1 câu dễ nhé..."
            className="flex-1 h-8 px-3 rounded-lg bg-white text-[#0F2D52] text-xs placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            className="h-8 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Gửi kín cho Thầy</span>
          </button>
        </form>

        {whisperSentLog && (
          <p className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{whisperSentLog}</span>
          </p>
        )}

        {/* New Student Adaptation Strip (Buổi 1–4) */}
        {newStudents.length > 0 && (
          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <p className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span>Theo dõi thích nghi Học sinh mới trong lớp này (Buổi 1–4):</span>
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {newStudents.map((ns) => (
                <div
                  key={ns.studentId}
                  className="p-2.5 rounded-lg bg-white/10 border border-white/15 flex flex-col justify-between gap-1.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white truncate">
                      {ns.studentName} · {ns.grade} (Buổi {ns.sessionNumber})
                    </span>
                    <span
                      className={`font-mono font-bold text-[10px] shrink-0 ${
                        ns.adaptationLevel === 'needs_care'
                          ? 'text-red-300'
                          : ns.adaptationLevel === 'watching'
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                      }`}
                    >
                      {ns.adaptationLevel === 'needs_care'
                        ? 'Cần hỗ trợ'
                        : ns.adaptationLevel === 'watching'
                          ? 'Đang theo dõi'
                          : 'Thích nghi tốt'}
                    </span>
                  </div>
                  <p className="text-slate-300 leading-snug">{ns.note}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10px] text-slate-300 font-mono tabular-nums">
                      Tương tác bảng: {ns.boardInteractions} · PH dự thính:{' '}
                      {ns.parentObserving ? 'Có' : 'Chưa'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuickCareWhisper(ns.studentName, ns.sessionNumber)}
                      className="text-[10px] font-bold text-amber-300 hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <HeartHandshake className="w-3 h-3" aria-hidden="true" />
                      <span>Nhắc Thầy hỗ trợ</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Expandable Quick Observation Rubric Form */}
      {showRubric && (
        <form
          onSubmit={(e) => void handleSaveObservation(e)}
          className="p-4 bg-white text-[#0F2D52] border-t border-slate-200 space-y-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-sm font-bold text-[#0F2D52]">
              Phiếu Dự giờ & Góp ý Chất lượng Chuyên môn (4 tiêu chí ZPD · Thang 1–5)
            </h4>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              Điểm TB:{' '}
              {(
                (scores.zpdDifferentiation +
                  scores.studentEngagement +
                  scores.scaffoldClarity +
                  scores.newStudentCare) /
                4
              ).toFixed(1)}{' '}
              / 5.0
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                ['zpdDifferentiation', 'Phân hóa 3 vùng ZPD'],
                ['studentEngagement', 'Tương tác học sinh'],
                ['scaffoldClarity', 'Độ rõ Trợ lực — Hạ trợ lực 3 nấc'],
                ['newStudentCare', 'Chăm sóc HS mới'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="space-y-1 block">
                <span className="font-semibold text-slate-700">{label}</span>
                <select
                  value={scores[key]}
                  onChange={(e) =>
                    setScores((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                  className="w-full h-8 px-2 rounded border border-slate-300 bg-[#F8FAFC] font-mono font-bold text-[#0F2D52]"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5 điểm
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Điểm mạnh chuyên môn</span>
              <textarea
                rows={2}
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
                className="w-full p-2 rounded border border-slate-300 bg-white text-xs"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Kiến nghị / Góp ý nâng cao cho GV</span>
              <textarea
                rows={2}
                value={recommendations}
                onChange={(e) => setRecommendations(e.target.value)}
                placeholder="VD: Tăng thời lượng cho học sinh tự giải thích bằng lời..."
                className="w-full p-2 rounded border border-slate-300 bg-white text-xs"
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold text-slate-700">Hành động hỗ trợ HS mới thích nghi</span>
              <textarea
                rows={2}
                value={newStudentFollowUp}
                onChange={(e) => setNewStudentFollowUp(e.target.value)}
                placeholder="VD: Gửi Zalo động viên phụ huynh, sắp thêm 15p phụ đạo..."
                className="w-full p-2 rounded border border-slate-300 bg-white text-xs"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {obsNotice ? (
              <p className="text-xs font-semibold text-emerald-800">{obsNotice}</p>
            ) : (
              <span className="text-[11px] text-slate-500">
                Phiếu dự giờ được lưu bảo mật trong hồ sơ Ban Giám hiệu Trung tâm.
              </span>
            )}
            <button
              type="submit"
              disabled={savingObs}
              className="h-8 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingObs ? 'Đang lưu...' : 'Lưu Phiếu Dự giờ'}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
