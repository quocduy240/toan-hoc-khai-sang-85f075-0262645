import { useEffect, useMemo, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Shield,
  BellOff,
  BellRing,
  BookOpen,
  Heart,
  Hand,
  Lightbulb,
  Clock,
  Sparkles,
  Check,
  X,
  Plus,
  Printer,
  Download,
  PlayCircle,
  FileCheck2,
  Compass,
  Send,
  Users,
  Eye,
  Calculator,
  Share2,
} from 'lucide-react';
import type { ClassroomRole, MediaQuestionItem } from '../types/zpdWhiteboard';
import type { ZpdBoardConfig, ZpdClassroomStudent, ZpdZone } from '../data/zpdClassroomData';
import {
  LIBRARY_TYPE_META,
  createInitialLibrarySnapshot,
  type LibraryResourceItem,
} from '../types/library';
import {
  downloadResourceAsPrintableHtml,
  downloadResourceAsWordDoc,
  extractYouTubeEmbedUrl,
  fetchLibrarySnapshot,
  isDirectVideoFileUrl,
} from '../services/libraryService';
import { MathFormula } from './MathFormula';

export interface StagedMaterialEntry {
  resourceId: string;
  targetStudentId: string; // 'all' or specific student id
  teacherNote: string;
  stagedAt: string;
}

export interface StudentCultureSignal {
  studentId: string;
  studentName: string;
  grade: string;
  kind: 'thinking' | 'polite_raise' | 'understood';
  note: string;
  updatedAt: string;
  teacherAck?: string;
}

interface ClassroomSmartCultureDockProps {
  roleView: ClassroomRole;
  students: ZpdClassroomStudent[];
  activeStudent: ZpdClassroomStudent;
  activeBoard: ZpdBoardConfig;
  activeTier: ZpdZone;
  stageZoom: number;
  onChangeStageZoom: (nextZoom: number) => void;
  expandedStage: boolean;
  onToggleExpandedStage: () => void;
  teacherFocusMode: boolean;
  onToggleTeacherFocusMode: () => void;
  unreadQuestions: MediaQuestionItem[];
  onOpenQuestionPopup: (q: MediaQuestionItem) => void;
  onOpenLibrary: () => void;
  onOpenCalculator?: () => void;
  onOpenSocialShare?: () => void;
}

const ZOOM_PRESETS = [85, 100, 115, 130, 150] as const;

export function ClassroomSmartCultureDock({
  roleView,
  students,
  activeStudent,
  activeBoard,
  activeTier,
  stageZoom,
  onChangeStageZoom,
  expandedStage,
  onToggleExpandedStage,
  teacherFocusMode,
  onToggleTeacherFocusMode,
  unreadQuestions,
  onOpenQuestionPopup,
  onOpenLibrary,
  onOpenCalculator,
  onOpenSocialShare,
}: ClassroomSmartCultureDockProps) {
  const [libraryItems, setLibraryItems] = useState<LibraryResourceItem[]>(
    () => createInitialLibrarySnapshot().resources
  );
  const [stagedMaterials, setStagedMaterials] = useState<StagedMaterialEntry[]>([
    {
      resourceId: 'lib-center-exam-01',
      targetStudentId: 'all',
      teacherNote: 'Thầy chuẩn bị sẵn Phiếu ZPD Phương trình & Hàm số — các con mở xem hoặc in A4 khi cần nhé!',
      stagedAt: new Date().toISOString(),
    },
    {
      resourceId: 'lib-center-doc-01',
      targetStudentId: 'all',
      teacherNote: 'Cẩm nang Bản chất Phân số → Tỉ lệ thức xuyên cấp (Lớp 5–8).',
      stagedAt: new Date().toISOString(),
    },
    {
      resourceId: 'lib-center-res-01',
      targetStudentId: 'stu-2',
      teacherNote: 'Riêng cho Minh Quân: Sổ tay 7 Hằng đẳng thức để con tra cứu nhanh khi làm bài.',
      stagedAt: new Date().toISOString(),
    },
  ]);

  const [cultureSignals, setCultureSignals] = useState<StudentCultureSignal[]>([
    {
      studentId: 'stu-1',
      studentName: 'Lê Gia Hân',
      grade: 'Lớp 5',
      kind: 'thinking',
      note: 'Con đang tự vẽ sơ đồ đoạn thẳng, cho con thêm 2 phút suy nghĩ ạ.',
      updatedAt: new Date().toISOString(),
    },
    {
      studentId: 'stu-2',
      studentName: 'Trần Minh Quân',
      grade: 'Lớp 8',
      kind: 'polite_raise',
      note: 'Con xin phép hỏi về dấu âm ở Câu 2 sau khi Thầy giảng xong cho các bạn ạ.',
      updatedAt: new Date().toISOString(),
    },
  ]);

  // Interactive panels & zoomable presentation loupe
  const [showCharter, setShowCharter] = useState(false);
  const [showMaterialsDrawer, setShowMaterialsDrawer] = useState(false);
  const [showQueueDrawer, setShowQueueDrawer] = useState(false);
  const [stageTargetStudentId, setStageTargetStudentId] = useState<string>('all');
  const [stagePickResourceId, setStagePickResourceId] = useState<string>('lib-center-exam-02');
  const [stageTeacherNote, setStageTeacherNote] = useState<string>('');
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);

  // Zoomable Presentation Lightbox (works for Problem/Answer OR any Staged Library Resource!)
  const [loupeMode, setLoupeMode] = useState<
    | null
    | { kind: 'problem'; showAnswer: boolean }
    | { kind: 'resource'; resource: LibraryResourceItem; teacherNote?: string }
  >(null);
  const [loupeZoom, setLoupeZoom] = useState<number>(125);

  useEffect(() => {
    let active = true;
    fetchLibrarySnapshot()
      .then((snap) => {
        if (active && Array.isArray(snap.resources) && snap.resources.length > 0) {
          setLibraryItems(snap.resources);
        }
      })
      .catch(() => {
        // Keep seeded library items
      });
    return () => {
      active = false;
    };
  }, []);

  // Ergonomic Ctrl + Mouse Wheel smooth zoom across teaching workspace
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 10 : -10;
      if (loupeMode) {
        setLoupeZoom((z) => Math.max(80, Math.min(200, z + delta)));
      } else {
        onChangeStageZoom(Math.max(75, Math.min(150, stageZoom + delta)));
      }
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [loupeMode, stageZoom, onChangeStageZoom]);

  useEffect(() => {
    if (!loupeMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLoupeMode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loupeMode]);

  function notify(text: string) {
    setFeedbackToast(text);
    window.setTimeout(() => {
      setFeedbackToast((prev) => (prev === text ? null : prev));
    }, 3200);
  }

  const visibleStagedForUser = useMemo(() => {
    return stagedMaterials
      .filter((entry) => {
        if (roleView === 'teacher' || roleView === 'principal') return true;
        return entry.targetStudentId === 'all' || entry.targetStudentId === activeStudent.id;
      })
      .map((entry) => ({
        entry,
        resource: libraryItems.find((r) => r.id === entry.resourceId) || null,
      }))
      .filter((pair): pair is { entry: StagedMaterialEntry; resource: LibraryResourceItem } =>
        Boolean(pair.resource)
      );
  }, [stagedMaterials, libraryItems, roleView, activeStudent.id]);

  function handleStageResource() {
    if (!stagePickResourceId) return;
    const targetName =
      stageTargetStudentId === 'all'
        ? 'Cả lớp'
        : students.find((s) => s.id === stageTargetStudentId)?.name || 'Học sinh';
    const entry: StagedMaterialEntry = {
      resourceId: stagePickResourceId,
      targetStudentId: stageTargetStudentId,
      teacherNote:
        stageTeacherNote.trim() ||
        `Thầy vừa chuẩn bị sẵn tài liệu cho ${targetName} — mở xem hoặc phóng to bất cứ lúc nào nhé!`,
      stagedAt: new Date().toISOString(),
    };
    setStagedMaterials((prev) => [
      entry,
      ...prev.filter(
        (m) => !(m.resourceId === entry.resourceId && m.targetStudentId === entry.targetStudentId)
      ),
    ]);
    setStageTeacherNote('');
    notify(`Đã phát sẵn tài liệu tới ${targetName}!`);
  }

  function handleSendStudentSignal(kind: StudentCultureSignal['kind']) {
    const noteMap: Record<StudentCultureSignal['kind'], string> = {
      thinking: 'Con đang kiên nhẫn tự suy nghĩ, xin Thầy cho con thêm 2 phút ạ.',
      polite_raise: 'Con xin phép giơ tay hỏi sau khi Thầy giảng xong ý hiện tại ạ.',
      understood: 'Con đã hiểu sáng rõ bản chất rồi ạ — cảm ơn Thầy!',
    };
    const nextSig: StudentCultureSignal = {
      studentId: activeStudent.id,
      studentName: activeStudent.name,
      grade: activeStudent.grade,
      kind,
      note: noteMap[kind],
      updatedAt: new Date().toISOString(),
    };
    setCultureSignals((prev) => [nextSig, ...prev.filter((s) => s.studentId !== activeStudent.id)]);
    notify(
      kind === 'thinking'
        ? 'Đã báo Thầy chế độ Kiên nhẫn suy nghĩ (+2 phút) — Thầy sẽ chờ con tự khám phá!'
        : kind === 'polite_raise'
        ? teacherFocusMode
          ? 'Thầy đang giảng nốt ý quan trọng — tín hiệu của con đã xếp hàng ưu tiên êm dịu!'
          : 'Đã gửi tín hiệu giơ tay lịch sự tới Thầy!'
        : 'Tuyệt vời! Đã gửi niềm vui hiểu bài tới Thầy và cả lớp!'
    );
  }

  function handleTeacherAckSignal(studentId: string, ackText: string) {
    setCultureSignals((prev) =>
      prev.map((s) => (s.studentId === studentId ? { ...s, teacherAck: ackText } : s))
    );
    notify(`Đã gửi lời động viên ấm áp tới học sinh!`);
  }

  const myCurrentSignal = cultureSignals.find((s) => s.studentId === activeStudent.id);
  const currentProblem = activeBoard.tiers[activeTier];
  const queuedTotal = unreadQuestions.length + cultureSignals.filter((s) => !s.teacherAck).length;

  return (
    <div className="bg-white border-b border-slate-200">
      {/* PRIMARY ERGONOMIC ZOOM, FOCUS & CULTURE TOOLBAR */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        {/* Left: Universal Smart Zoom Controls (Mouse Ctrl+Wheel or Buttons) */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-1"
            title="Giữ Ctrl + Cuộn chuột hoặc bấm nút để phóng to / thu nhỏ toàn bộ giao diện giảng dạy"
          >
            <span className="text-[11px] font-semibold text-slate-600 px-1.5 hidden sm:inline">
              Thu phóng:
            </span>
            <button
              type="button"
              onClick={() => onChangeStageZoom(Math.max(75, stageZoom - 10))}
              aria-label="Thu nhỏ"
              className="w-7 h-7 rounded hover:bg-white hover:border-slate-300 border border-transparent inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <select
              value={String(stageZoom)}
              onChange={(e) => onChangeStageZoom(Number(e.target.value))}
              aria-label="Mức phóng đại giao diện"
              className="h-7 px-1.5 rounded bg-white border border-slate-200 font-mono text-[11px] font-bold text-[#0F2D52] tabular-nums cursor-pointer"
            >
              {!ZOOM_PRESETS.includes(stageZoom as (typeof ZOOM_PRESETS)[number]) && (
                <option value={stageZoom}>{stageZoom}%</option>
              )}
              {ZOOM_PRESETS.map((p) => (
                <option key={p} value={p}>
                  {p}%
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onChangeStageZoom(Math.min(150, stageZoom + 10))}
              aria-label="Phóng to"
              className="w-7 h-7 rounded hover:bg-white hover:border-slate-300 border border-transparent inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            {stageZoom !== 100 && (
              <button
                type="button"
                onClick={() => onChangeStageZoom(100)}
                title="Đưa về 100%"
                className="w-7 h-7 rounded hover:bg-white inline-flex items-center justify-center text-slate-500 hover:text-[#C8102E] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleExpandedStage}
            className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              expandedStage
                ? 'bg-[#0F2D52] border-[#0F2D52] text-white'
                : 'bg-white border-slate-300 text-[#0F2D52] hover:border-[#0F2D52]'
            }`}
          >
            {expandedStage ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span>{expandedStage ? 'Thu gọn bố cục' : 'Mở rộng toàn bảng'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLoupeZoom(125);
              setLoupeMode({ kind: 'problem', showAnswer: roleView === 'teacher' });
            }}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#C8102E] text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#C8102E]" />
            <span>Phóng to Đề & Đáp án</span>
          </button>

          {onOpenCalculator && (
            <button
              type="button"
              onClick={onOpenCalculator}
              title="Mở máy tính cầm tay chuẩn Bộ GD&ĐT (Casio fx-580VN X, fx-880BTG, Vinacal 680EX Plus, Flexio Fx799VN)"
              className="h-9 px-3 rounded-lg border border-blue-300 bg-blue-50 hover:bg-blue-100 text-[#0F2D52] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Calculator className="w-3.5 h-3.5 text-[#0F2D52]" />
              <span>Máy tính GD&ĐT</span>
            </button>
          )}

          {onOpenSocialShare && (
            <button
              type="button"
              onClick={onOpenSocialShare}
              title="Tạo thẻ ảnh thành tích PNG & chia sẻ lan tỏa lên Facebook / Zalo"
              className="h-9 px-3 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>Chia sẻ Thành tích</span>
            </button>
          )}
        </div>

        {/* Right: Teacher Focus Shield, Pre-Staged Materials & Civilized Culture */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Teacher Focus Mode Toggle & Calm Queue */}
          {roleView === 'teacher' && (
            <>
              <button
                type="button"
                onClick={onToggleTeacherFocusMode}
                title="Bật khi đang giảng ý quan trọng: gom thông báo êm dịu không làm ngắt nhịp, tự động nhắn học sinh kiên nhẫn chờ"
                className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  teacherFocusMode
                    ? 'bg-amber-100 border-amber-400 text-amber-950'
                    : 'bg-white border-slate-300 text-[#0F2D52] hover:border-[#0F2D52]'
                }`}
              >
                {teacherFocusMode ? (
                  <BellOff className="w-3.5 h-3.5 text-amber-800" />
                ) : (
                  <BellRing className="w-3.5 h-3.5 text-[#1E4B85]" />
                )}
                <span>{teacherFocusMode ? 'Đang Tập trung Giảng (Gom êm dịu)' : 'Tập trung Giảng bài'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowQueueDrawer((v) => !v);
                  setShowMaterialsDrawer(false);
                  setShowCharter(false);
                }}
                className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  showQueueDrawer
                    ? 'bg-[#0F2D52] border-[#0F2D52] text-white'
                    : 'bg-white border-slate-300 text-[#0F2D52] hover:border-[#0F2D52]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Hàng đợi êm dịu</span>
                {queuedTotal > 0 && (
                  <span className="font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded bg-[#C8102E] text-white">
                    {queuedTotal}
                  </span>
                )}
              </button>
            </>
          )}

          {/* Pre-Staged Materials Button */}
          <button
            type="button"
            onClick={() => {
              setShowMaterialsDrawer((v) => !v);
              setShowQueueDrawer(false);
              setShowCharter(false);
            }}
            className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              showMaterialsDrawer
                ? 'bg-[#0F2D52] border-[#0F2D52] text-white'
                : 'bg-white border-slate-300 text-[#0F2D52] hover:border-[#0F2D52]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-700" />
            <span>
              {roleView === 'teacher' ? 'Học liệu phát sẵn' : 'Tài liệu Thầy chuẩn bị'}
            </span>
            <span className="font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">
              {visibleStagedForUser.length}
            </span>
          </button>

          {/* Civilized Culture & Respect Charter */}
          <button
            type="button"
            onClick={() => {
              setShowCharter((v) => !v);
              setShowMaterialsDrawer(false);
              setShowQueueDrawer(false);
            }}
            className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              showCharter
                ? 'bg-[#0F2D52] border-[#0F2D52] text-white'
                : 'bg-white border-slate-300 text-[#0F2D52] hover:border-[#0F2D52]'
            }`}
          >
            <Heart className="w-3.5 h-3.5 text-[#C8102E]" />
            <span>Văn hóa Tôn trọng</span>
          </button>
        </div>
      </div>

      {/* STUDENT RESPECTFUL PATIENCE & QUICK SIGNALS BAR */}
      {roleView === 'student' && (
        <div className="bg-[#F8FAFC] border-t border-slate-200">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#0F2D52]">
                Tín hiệu văn minh của con ({activeStudent.name}):
              </span>
              <button
                type="button"
                onClick={() => handleSendStudentSignal('thinking')}
                className={`h-8 px-2.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  myCurrentSignal?.kind === 'thinking'
                    ? 'bg-[#0F2D52] border-[#0F2D52] text-white'
                    : 'bg-white border-slate-300 text-[#0F2D52] hover:border-[#0F2D52]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Chờ con thêm 2p tự tư duy</span>
              </button>
              <button
                type="button"
                onClick={() => handleSendStudentSignal('polite_raise')}
                className={`h-8 px-2.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  myCurrentSignal?.kind === 'polite_raise'
                    ? 'bg-amber-600 border-amber-600 text-white'
                    : 'bg-white border-slate-300 text-[#0F2D52] hover:border-amber-500'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                <span>Xin hỏi (chờ Thầy giảng xong)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSendStudentSignal('understood')}
                className={`h-8 px-2.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  myCurrentSignal?.kind === 'understood'
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-white border-slate-300 text-emerald-800 hover:border-emerald-600'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Con đã hiểu sáng rõ rồi ạ!</span>
              </button>
            </div>

            {teacherFocusMode && (
              <p className="text-[11px] font-medium text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
                Thầy đang giảng ý quan trọng cho nhóm bạn — yêu cầu của con luôn được ghi nhận ưu tiên & phản hồi ngay sau đó!
              </p>
            )}
            {myCurrentSignal?.teacherAck && (
              <p className="text-[11px] font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md inline-flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-[#C8102E]" />
                <span>Thầy nhắn con: “{myCurrentSignal.teacherAck}”</span>
              </p>
            )}
          </div>
        </div>
      )}

      {/* INLINE TOAST */}
      {feedbackToast && (
        <div className="bg-emerald-50 border-t border-emerald-200 px-4 py-2 text-xs font-semibold text-emerald-900 text-center flex items-center justify-center gap-2">
          <Check className="w-4 h-4 text-emerald-700" />
          <span>{feedbackToast}</span>
        </div>
      )}

      {/* COLLAPSIBLE PANEL 1: PRE-STAGED LIBRARY MATERIALS */}
      {showMaterialsDrawer && (
        <div className="bg-[#F8FAFC] border-t border-slate-200">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#0F2D52]">
                  {roleView === 'teacher'
                    ? 'Tài liệu Chuẩn Sẵn Sàng Từ Thư Viện TKS — Phát Ngay Cho Cả Lớp Hoặc Từng Học Sinh'
                    : `Tài liệu Thầy đã chuẩn bị sẵn cho ${activeStudent.name} (${activeStudent.grade})`}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Mở xem trực tiếp ngay trong lớp với tính năng phóng to 200%, xem video, in A4 hoặc tải về máy.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenLibrary}
                className="h-8 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Mở toàn bộ Thư viện Số TKS</span>
              </button>
            </div>

            {roleView === 'teacher' && (
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end text-xs">
                <label className="md:col-span-4 block">
                  <span className="font-semibold text-[#0F2D52]">Chọn tài liệu / đề / video từ Thư viện</span>
                  <select
                    value={stagePickResourceId}
                    onChange={(e) => setStagePickResourceId(e.target.value)}
                    className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                  >
                    {libraryItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        [{LIBRARY_TYPE_META[item.type].shortVi} · {item.grade}] {item.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="md:col-span-3 block">
                  <span className="font-semibold text-[#0F2D52]">Phát riêng cho em nào?</span>
                  <select
                    value={stageTargetStudentId}
                    onChange={(e) => setStageTargetStudentId(e.target.value)}
                    className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                  >
                    <option value="all">Tất cả học sinh trong phòng</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        Riêng em {st.name} ({st.grade})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="md:col-span-3 block">
                  <span className="font-semibold text-[#0F2D52]">Lời nhắn trìu mến kèm tài liệu</span>
                  <input
                    type="text"
                    value={stageTeacherNote}
                    onChange={(e) => setStageTeacherNote(e.target.value)}
                    placeholder="VD: Con xem kỹ ví dụ 2 trước nhé..."
                    className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </label>

                <div className="md:col-span-2">
                  <button
                    type="button"
                    onClick={handleStageResource}
                    className="w-full h-9 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Phát sẵn ngay</span>
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {visibleStagedForUser.map(({ entry, resource }) => {
                const targetLabel =
                  entry.targetStudentId === 'all'
                    ? 'Cả lớp cùng xem'
                    : `Riêng cho ${
                        students.find((s) => s.id === entry.targetStudentId)?.name || 'Học sinh'
                      }`;
                const Icon =
                  resource.type === 'exam'
                    ? FileCheck2
                    : resource.type === 'video'
                    ? PlayCircle
                    : resource.type === 'resource'
                    ? Compass
                    : BookOpen;
                return (
                  <div
                    key={`${entry.resourceId}-${entry.targetStudentId}`}
                    className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#0F2D52] inline-flex items-center gap-1">
                          <Icon className="w-3.5 h-3.5 text-[#C8102E]" />
                          <span>
                            {LIBRARY_TYPE_META[resource.type].shortVi} · {resource.grade}
                          </span>
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                          {targetLabel}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-[#0F2D52] line-clamp-2">
                        {resource.title}
                      </h4>
                      {entry.teacherNote && (
                        <p className="text-[11px] text-slate-600 bg-[#F8FAFC] border border-slate-200 rounded p-2">
                          “{entry.teacherNote}”
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setLoupeZoom(115);
                          setLoupeMode({
                            kind: 'resource',
                            resource,
                            teacherNote: entry.teacherNote,
                          });
                        }}
                        className="flex-1 h-8 px-2.5 rounded-md bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Mở & Phóng to</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadResourceAsPrintableHtml(resource)}
                        title="Tải bản in A4"
                        className="h-8 w-8 rounded-md border border-slate-300 hover:border-[#0F2D52] inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* COLLAPSIBLE PANEL 2: TEACHER CALM NOTIFICATION & PATIENCE QUEUE */}
      {showQueueDrawer && roleView === 'teacher' && (
        <div className="bg-[#F8FAFC] border-t border-slate-200">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0F2D52]">
                  Hàng đợi Tín hiệu & Câu hỏi Êm dịu — Xử lý nhịp nhàng không gián đoạn bài giảng
                </h3>
                <p className="text-xs text-slate-600">
                  Nhấn 1 chạm để gửi lời động viên kiên nhẫn hoặc mở bảng học sinh khi Thầy giảng xong ý đang trình bày.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQueueDrawer(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-200 inline-flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Student Respectful Signals */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#0F2D52]">
                  Tín hiệu Tư duy & Giơ tay Lịch sự ({cultureSignals.length})
                </p>
                {cultureSignals.map((sig) => (
                  <div
                    key={sig.studentId}
                    className="p-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#0F2D52]">
                        {sig.studentName} ({sig.grade})
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                          sig.kind === 'thinking'
                            ? 'bg-sky-100 text-sky-900'
                            : sig.kind === 'understood'
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {sig.kind === 'thinking'
                          ? 'Đang kiên nhẫn suy nghĩ'
                          : sig.kind === 'understood'
                          ? 'Đã hiểu sáng rõ'
                          : 'Xin hỏi sau khi giảng'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{sig.note}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleTeacherAckSignal(
                            sig.studentId,
                            'Thầy khen con kiên nhẫn suy nghĩ rất tốt! Cứ bình tĩnh nhé, thầy luôn bên con.'
                          )
                        }
                        className="px-2.5 py-1 rounded bg-[#0F2D52] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>Khen con kiên nhẫn</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleTeacherAckSignal(
                            sig.studentId,
                            'Thầy đã nhận tín hiệu rồi — chờ thầy 1 phút giảng nốt ý này rồi thầy sang ngay nhé!'
                          )
                        }
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white text-[#0F2D52] text-[11px] font-semibold cursor-pointer"
                      >
                        Nhắn chờ 1 phút
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Unread Media Questions Queue */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#0F2D52]">
                  Câu hỏi Ảnh / Ghi âm / Đề bài chưa mở ({unreadQuestions.length})
                </p>
                {unreadQuestions.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    Tất cả câu hỏi gửi lên đều đã được Thầy xem — lớp đang học rất nhịp nhàng!
                  </p>
                ) : (
                  unreadQuestions.map((q) => (
                    <div
                      key={q.id}
                      className="p-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F2D52] truncate">
                          {q.studentName} ({q.grade})
                        </p>
                        <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{q.text}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowQueueDrawer(false);
                          onOpenQuestionPopup(q);
                        }}
                        className="h-8 px-3 rounded-md bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Mở bảng & Trả lời
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COLLAPSIBLE PANEL 3: CIVILIZED CLASSROOM CHARTER (RIGHTS, RESPONSIBILITIES & RESPECT) */}
      {showCharter && (
        <div className="bg-[#F8FAFC] border-t border-slate-200">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#C8102E]" />
                <h3 className="text-sm font-bold text-[#0F2D52]">
                  Quy Ước Văn Minh Lớp Học Khai Sáng — Tôn Trọng · Nhẫn Nại · Hiểu Nhau · Vui Tươi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCharter(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-200 inline-flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                <p className="font-bold text-[#0F2D52]">1. Quyền lợi & Không gian Tự Tư duy của Học sinh</p>
                <p className="text-slate-600 leading-relaxed">
                  Mọi em đều có quyền được hỏi khi chưa hiểu, được nhận tài liệu chuẩn bị sẵn theo đúng cấp lớp, và có quyền bấm “Chờ con 2 phút suy nghĩ” mà không bao giờ bị thúc ép hay phán xét.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                <p className="font-bold text-[#0F2D52]">2. Nghĩa vụ, Trách nhiệm & Sự Tôn trọng Văn minh</p>
                <p className="text-slate-600 leading-relaxed">
                  Khi Thầy đang tập trung giảng ý quan trọng cho một bạn hoặc một nhóm khác, các em gửi tín hiệu êm dịu hoặc giơ tay lịch sự, kiên nhẫn lắng nghe và khích lệ bạn cùng tiến bộ.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                <p className="font-bold text-[#C8102E]">3. Cam kết Nhẫn nại & Trìu mến của Thầy TKS</p>
                <p className="text-slate-600 leading-relaxed">
                  Thầy luôn nhận mọi tín hiệu kịp thời, giữ nhịp lớp hài hòa, không bỏ sót bất kỳ nút thắt nào — đúng tinh thần “Khai sáng cho trẻ - Hạnh phúc của thầy”.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* FULL-SCREEN ZOOMABLE PRESENTATION LOUPE (PROBLEM/ANSWER OR DOCUMENT)  */}
      {/* ===================================================================== */}
      {loupeMode && (
        <div
          className="fixed inset-0 z-50 bg-[#0A203B]/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
            {/* Loupe Top Bar with Mouse/Button Zoom 80% -> 200% */}
            <div className="bg-[#0F2D52] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <p className="font-display text-sm font-bold text-white truncate">
                  {loupeMode.kind === 'problem'
                    ? `Trình chiếu Phóng đại · ${activeBoard.gradeLabel} — ${activeBoard.topicVi}`
                    : loupeMode.resource.title}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="inline-flex items-center gap-1 bg-white/10 rounded-lg px-2 py-1">
                  <button
                    type="button"
                    onClick={() => setLoupeZoom((z) => Math.max(80, z - 15))}
                    className="w-7 h-7 rounded hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                    aria-label="Thu nhỏ nội dung"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={80}
                    max={200}
                    step={5}
                    value={loupeZoom}
                    onChange={(e) => setLoupeZoom(Number(e.target.value))}
                    className="w-24 accent-[#C8102E]"
                  />
                  <span className="font-mono text-xs font-bold tabular-nums w-11 text-center">
                    {loupeZoom}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setLoupeZoom((z) => Math.min(200, z + 15))}
                    className="w-7 h-7 rounded hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                    aria-label="Phóng to nội dung"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>

                {loupeMode.kind === 'problem' && (
                  <button
                    type="button"
                    onClick={() =>
                      setLoupeMode((prev) =>
                        prev && prev.kind === 'problem'
                          ? { ...prev, showAnswer: !prev.showAnswer }
                          : prev
                      )
                    }
                    className="h-8 px-3 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {loupeMode.showAnswer ? 'Ẩn Đáp án / Gợi mở' : 'Hiện Đáp án & Giàn giáo'}
                  </button>
                )}

                {loupeMode.kind === 'resource' && (
                  <>
                    <button
                      type="button"
                      onClick={() => downloadResourceAsPrintableHtml(loupeMode.resource)}
                      className="h-8 px-2.5 rounded-md bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Tải bản in A4</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadResourceAsWordDoc(loupeMode.resource)}
                      className="h-8 px-2.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Word</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setLoupeMode(null)}
                  aria-label="Đóng cửa sổ phóng to"
                  title="Đóng cửa sổ phóng to (Nhấn Esc)"
                  className="h-9 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-extrabold shadow-md border border-red-300/60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Đóng</span>
                  <X className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>

            {/* Zoomable Content Body */}
            <div className="flex-1 overflow-auto p-6 sm:p-10 bg-white">
              <div
                style={{
                  fontSize: `${Math.round((16 * loupeZoom) / 100)}px`,
                  lineHeight: 1.75,
                }}
                className="max-w-4xl mx-auto space-y-5 text-[#0F2D52]"
              >
                {loupeMode.kind === 'problem' ? (
                  <>
                    <div className="pb-3 border-b border-slate-200">
                      <p className="text-xs font-bold uppercase tracking-wide text-[#C8102E]">
                        {activeBoard.gradeLabel} · Vùng {activeTier.toUpperCase()}
                      </p>
                      <h3 className="font-display font-bold mt-1" style={{ fontSize: '1.3em' }}>
                        {currentProblem.labelVi} — {currentProblem.objectiveVi}
                      </h3>
                    </div>

                    <p className="font-medium">{currentProblem.promptVi}</p>

                    <div className="p-5 rounded-xl bg-[#F8FAFC] border border-slate-200 overflow-x-auto">
                      <MathFormula latex={currentProblem.formulaLatex} block />
                    </div>

                    {loupeMode.showAnswer && (
                      <div className="space-y-4 pt-3 border-t border-slate-200">
                        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                          <p className="text-xs font-bold uppercase text-emerald-900 mb-1">
                            Đáp án chuẩn kiểm chứng
                          </p>
                          <p className="font-mono font-bold text-emerald-950">
                            {currentProblem.expectedCanonical}
                          </p>
                        </div>

                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                          <p className="text-xs font-bold uppercase text-amber-900">
                            Giàn giáo 3 nấc (Scaffolding Vygotsky)
                          </p>
                          {currentProblem.scaffoldsVi.map((step, i) => (
                            <p key={i} className="text-amber-950">
                              <strong>Nấc {i + 1}:</strong> {step}
                            </p>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {loupeMode.teacherNote && (
                      <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-950">
                        <strong>Lời nhắn từ Thầy:</strong> {loupeMode.teacherNote}
                      </div>
                    )}

                    {loupeMode.resource.videoUrl && (
                      <div>
                        {extractYouTubeEmbedUrl(loupeMode.resource.videoUrl) ? (
                          <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-300 bg-black">
                            <iframe
                              src={extractYouTubeEmbedUrl(loupeMode.resource.videoUrl) || ''}
                              title={loupeMode.resource.title}
                              className="w-full h-full"
                              allowFullScreen
                            />
                          </div>
                        ) : isDirectVideoFileUrl(loupeMode.resource.videoUrl) ? (
                          <video
                            src={loupeMode.resource.videoUrl}
                            controls
                            className="w-full rounded-xl border border-slate-300 bg-black"
                          />
                        ) : null}
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {loupeMode.resource.contentMarkdown.split(/\r?\n/).map((line, i) => {
                        const t = line.trim();
                        if (!t) return <div key={i} className="h-2" />;
                        if (t.startsWith('## ')) {
                          return (
                            <h4
                              key={i}
                              className="font-display font-bold border-b border-slate-200 pt-3 pb-1 text-[#0F2D52]"
                              style={{ fontSize: '1.15em' }}
                            >
                              {t.slice(3)}
                            </h4>
                          );
                        }
                        return <p key={i}>{t}</p>;
                      })}
                    </div>

                    {loupeMode.resource.latexSnippets.length > 0 && (
                      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                        {loupeMode.resource.latexSnippets.map((tex, i) => (
                          <MathFormula key={i} latex={tex} block />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Bottom Sticky Bar with Obvious Red Close Action + Calculator Shortcut */}
            <div className="px-4 py-2.5 bg-slate-100 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs text-slate-600">
                Mẹo: Nhấn phím <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-[11px] font-bold">Esc</kbd> hoặc nút đỏ bên phải để đóng nhanh.
              </span>
              <div className="flex items-center gap-2">
                {onOpenCalculator && (
                  <button
                    type="button"
                    onClick={onOpenCalculator}
                    className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0F2D52] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Mở Máy tính GD&ĐT</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLoupeMode(null)}
                  className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-extrabold shadow-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <span>Đóng cửa sổ phóng to</span>
                  <X className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
