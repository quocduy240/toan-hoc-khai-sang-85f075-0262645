import { useEffect, useRef, useState } from 'react';
import {
  Send,
  ImagePlus,
  Mic,
  Square,
  CheckCircle2,
  GitMerge,
  UserCheck,
  Monitor,
  Heart,
  X,
  MessageSquarePlus,
  ExternalLink,
  PenTool,
  Eraser,
  Undo2,
  Trash2,
  ThumbsUp,
  Users,
  MessageCircle,
  Maximize2,
} from 'lucide-react';
import type { ZpdClassroomStudent } from '../data/zpdClassroomData';
import type { ClassroomRole, MediaQuestionItem } from '../types/zpdWhiteboard';

interface MultimodalQuestionHubProps {
  roleView: ClassroomRole;
  activeStudent: ZpdClassroomStudent;
  questions: MediaQuestionItem[];
  onSubmitQuestion: (q: Omit<MediaQuestionItem, 'status' | 'createdAt'>) => void;
  onRouteQuestion: (questionId: string, mode: 'private' | 'class' | 'bridge') => void;
  onResolveQuestion: (questionId: string, teacherFeedback: string) => void;
  onOpenPopupForQuestion?: (question: MediaQuestionItem) => void;
  onUpvoteQuestion?: (questionId: string, studentId: string) => void;
  onAddPeerHint?: (payload: {
    questionId: string;
    authorId: string;
    authorName: string;
    grade: string;
    text: string;
    anonymous?: boolean;
  }) => void;
  onApprovePeerHint?: (questionId: string, hintId: string, approved: boolean) => void;
}

function detectFinalAnswerLeak(text: string): boolean {
  const norm = text.toLowerCase();
  return (
    /(đáp án|kết quả|dap an|ket qua)\s*(là|la|=|:)/i.test(norm) ||
    /(^|\s)[xy]\s*=\s*-?\d+(\.\d+)?(\s|$|,|;)/i.test(norm)
  );
}

interface MiniStroke {
  color: string;
  width: number;
  points: Array<{ x: number; y: number }>;
}

const MATH_QUICK_SYMBOLS = ['x²', '√()', 'Δy/Δx', '∠', '⊥', '∥', '⇒', '≠', '≤', '≥'];

async function resizeQuestionImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 720 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas error'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.76));
      };
      img.onerror = () => reject(new Error('Ảnh không hợp lệ'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc file'));
    reader.readAsDataURL(file);
  });
}

export function MultimodalQuestionHub({
  roleView,
  activeStudent,
  questions,
  onSubmitQuestion,
  onRouteQuestion,
  onResolveQuestion,
  onOpenPopupForQuestion,
  onUpvoteQuestion,
  onAddPeerHint,
  onApprovePeerHint,
}: MultimodalQuestionHubProps) {
  // Student 2-tab mode: private scratchpad composer vs shared class discussion board
  const [studentTab, setStudentTab] = useState<'compose' | 'class_board'>('compose');

  // Student Composer State
  const [text, setText] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [audioDataUrl, setAudioDataUrl] = useState<string | undefined>(undefined);
  const [shareToClassBoard, setShareToClassBoard] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [composerNote, setComposerNote] = useState<string | null>(null);

  // Mini Scratchpad Canvas State
  const [showScratchpad, setShowScratchpad] = useState(true);
  const [penColor, setPenColor] = useState('#0F2D52');
  const [isEraser, setIsEraser] = useState(false);
  const [strokes, setStrokes] = useState<MiniStroke[]>([]);
  const isDrawingRef = useRef(false);
  const currentStrokeRef = useRef<MiniStroke | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Peer hint inline drafts by questionId + Anonymous Micro-MKO state
  const [peerHintDrafts, setPeerHintDrafts] = useState<Record<string, string>>({});
  const [mkoDraft, setMkoDraft] = useState('');
  const [mkoSubmittedNotice, setMkoSubmittedNotice] = useState<string | null>(null);

  // Lightbox preview for zoomed sketch / photo
  const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Teacher Resolution Draft State
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [warmNote, setWarmNote] = useState('');

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  useEffect(() => {
    if (!zoomedImageUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedImageUrl(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedImageUrl]);

  // Redraw mini scratchpad canvas cleanly whenever strokes change
  useEffect(() => {
    const canvas = scratchCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Subtle dot grid for neat math handwriting
    ctx.fillStyle = '#CBD5E1';
    for (let x = 20; x < W; x += 24) {
      for (let y = 20; y < H; y += 24) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    for (const s of strokes) {
      if (s.points.length < 2) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i += 1) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
    }
  }, [strokes, showScratchpad, studentTab]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = scratchCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleScratchPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    const nextStroke: MiniStroke = {
      color: isEraser ? '#FFFFFF' : penColor,
      width: isEraser ? 16 : 2.5,
      points: [pt],
    };
    currentStrokeRef.current = nextStroke;
    setStrokes((prev) => [...prev, nextStroke]);
  };

  const handleScratchPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !currentStrokeRef.current) return;
    const pt = getCanvasPoint(e);
    currentStrokeRef.current = {
      ...currentStrokeRef.current,
      points: [...currentStrokeRef.current.points, pt],
    };
    const activeStroke = currentStrokeRef.current;
    setStrokes((prev) => {
      if (prev.length === 0) return [activeStroke];
      return [...prev.slice(0, -1), activeStroke];
    });
  };

  const handleScratchPointerUp = () => {
    isDrawingRef.current = false;
    currentStrokeRef.current = null;
  };

  async function handleStartRecording() {
    setComposerNote(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setComposerNote('Trình duyệt không hỗ trợ ghi âm trực tiếp — con hãy nhập chữ hoặc vẽ lên bảng nháp nhé.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunksRef.current = [];
      const mr = new MediaRecorder(stream);
      recorderRef.current = mr;

      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = String(reader.result || '');
          if (res.startsWith('data:audio/') && res.length < 650_000) {
            setAudioDataUrl(res);
          } else {
            setComposerNote('Đoạn ghi âm hơi dài, con vui lòng ghi ngắn dưới 20 giây nhé.');
          }
        };
        reader.readAsDataURL(blob);
      };

      mr.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 19) {
            handleStopRecording();
            return 20;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setComposerNote('Chưa cấp quyền Micro. Con vẫn có thể gõ câu hỏi, vẽ bảng nháp hoặc gửi ảnh cho Thầy!');
    }
  }

  function handleStopRecording() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  }

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const resized = await resizeQuestionImage(file);
      setImageDataUrl(resized);
    } catch {
      setComposerNote('Không thể xử lý ảnh này, vui lòng chọn ảnh PNG/JPG khác.');
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const hasSketch = strokes.length > 0 && scratchCanvasRef.current;
    if (!text.trim() && !imageDataUrl && !audioDataUrl && !hasSketch) {
      setComposerNote('Con hãy nhập câu hỏi, vẽ bước đang vướng trên bảng nháp, chụp ảnh hoặc ghi âm gửi Thầy nhé.');
      return;
    }

    let sketchSnapshotUrl: string | undefined;
    if (hasSketch && scratchCanvasRef.current) {
      try {
        sketchSnapshotUrl = scratchCanvasRef.current.toDataURL('image/png');
      } catch {
        sketchSnapshotUrl = undefined;
      }
    }

    onSubmitQuestion({
      id: `mq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      studentId: activeStudent.id,
      studentName: activeStudent.name,
      grade: activeStudent.grade,
      boardId: activeStudent.boardId,
      text: text.trim() || '(Học sinh gửi bản vẽ nháp / ảnh / ghi âm nút thắt cần Thầy tháo gỡ)',
      imageDataUrl,
      sketchSnapshotUrl,
      audioDataUrl,
      sharedToClassBoard: shareToClassBoard,
      upvoterIds: [],
      peerHints: [],
    });

    setText('');
    setImageDataUrl(undefined);
    setAudioDataUrl(undefined);
    setStrokes([]);
    setComposerNote(
      shareToClassBoard
        ? 'Đã gửi câu hỏi kèm bản nháp tới Thầy và đưa lên Bảng thảo luận chung của lớp!'
        : 'Đã gửi riêng tới Thầy! Thầy sẽ nhận thông báo nổi và hỗ trợ con ngay.'
    );
  }

  const unreadCount = questions.filter((q) => q.status === 'pending' && !q.readByTeacher).length;
  const classSharedQuestions = questions.filter(
    (q) =>
      q.sharedToClassBoard ||
      q.status === 'presenting_class' ||
      q.status === 'presenting_shared' ||
      q.status === 'resolved' ||
      q.studentId === activeStudent.id
  );
  const ownQuestions = questions.filter((q) => q.studentId === activeStudent.id);

  const visibleQuestions =
    roleView === 'student'
      ? studentTab === 'class_board'
        ? classSharedQuestions
        : ownQuestions
      : questions;

  const handleSendPeerHint = (questionId: string, anonymous = false) => {
    const draft = (peerHintDrafts[questionId] || '').trim();
    if (!draft || !onAddPeerHint) return;
    onAddPeerHint({
      questionId,
      authorId: roleView === 'teacher' ? 'teacher-main' : activeStudent.id,
      authorName:
        roleView === 'teacher'
          ? 'Thầy giảng bài'
          : anonymous
            ? 'Bạn học gợi mở (Ẩn danh)'
            : activeStudent.name,
      grade: roleView === 'teacher' ? 'Giáo viên' : activeStudent.grade,
      text: draft,
      anonymous,
    });
    setPeerHintDrafts((prev) => ({ ...prev, [questionId]: '' }));
  };

  // Micro-MKO: for independent students (BLUE / Tự chủ), find 1 open peer question from same grade/topic (anonymized)
  const microMkoCandidate =
    roleView === 'student' && activeStudent.zpdState === 'independent'
      ? questions.find(
          (q) =>
            q.status !== 'resolved' &&
            q.studentId !== activeStudent.id &&
            (q.grade === activeStudent.grade || q.boardId === activeStudent.boardId)
        ) ||
        questions.find((q) => q.status !== 'resolved' && q.studentId !== activeStudent.id) ||
        null
      : null;

  const handleSendMicroMkoHint = () => {
    if (!microMkoCandidate || !mkoDraft.trim() || !onAddPeerHint) return;
    onAddPeerHint({
      questionId: microMkoCandidate.id,
      authorId: activeStudent.id,
      authorName: 'Bạn học gợi mở (Ẩn danh)',
      grade: activeStudent.grade,
      text: mkoDraft.trim(),
      anonymous: true,
    });
    setMkoDraft('');
    setMkoSubmittedNotice(
      'Đã gửi câu hỏi gợi mở ẩn danh tới Thầy duyệt 1 chạm trước khi hiện cho bạn nhé!'
    );
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
            <MessageSquarePlus className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
            <span>
              {roleView === 'student'
                ? 'Hỏi Thầy (Bảng Nháp Riêng) & Bảng Thảo Luận Chung Lớp'
                : 'Hàng đợi Câu hỏi Đa phương tiện & Bảng Thảo luận Lớp'}
            </span>
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {roleView === 'student'
              ? 'Vẽ nháp bước đang vướng gửi Thầy hoặc xem gợi ý, lời giải của Thầy và các bạn cùng lớp.'
              : `Tổng ${questions.length} câu hỏi · ${unreadCount} mới chưa mở · ${classSharedQuestions.length} câu trên bảng chung lớp.`}
          </p>
        </div>

        {/* 2-Tab Switcher for Student */}
        {roleView === 'student' && (
          <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setStudentTab('compose')}
              className={`h-7 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                studentTab === 'compose'
                  ? 'bg-[#0F2D52] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bảng nháp gửi Thầy ({ownQuestions.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setStudentTab('class_board')}
              className={`h-7 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                studentTab === 'class_board'
                  ? 'bg-[#C8102E] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bảng chung của lớp ({classSharedQuestions.length})</span>
            </button>
          </div>
        )}
      </div>

      <div className="p-4 space-y-4">
        {/* Micro-MKO Anonymous Peer Scaffolding Card (Shown optionally for independent / BLUE students) */}
        {microMkoCandidate && onAddPeerHint && (
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-sky-700" aria-hidden="true" />
                <span>Giúp 1 bạn gỡ nút thắt (Ẩn danh · Micro-MKO)</span>
              </p>
              <span className="font-mono text-[10px] font-semibold text-sky-800">
                Bạn học ẩn danh · {microMkoCandidate.grade}
              </span>
            </div>
            <p className="text-[#0F2D52] bg-white border border-sky-200 rounded-lg p-2.5 leading-relaxed">
              &ldquo;{microMkoCandidate.text}&rdquo;
            </p>
            <p className="text-[11px] text-sky-900 font-medium">
              Nguyên tắc gợi mở Socratic: Chỉ đặt 1 câu hỏi gợi mở hoặc chỉ ra định lý cần dùng — không viết đáp số cuối.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={mkoDraft}
                onChange={(e) => setMkoDraft(e.target.value)}
                placeholder="VD: Bạn thử kiểm tra lại điều kiện xác định hoặc hệ thức Vi-ét xem sao nhé?"
                className="flex-1 h-8 px-2.5 rounded-lg border border-sky-300 bg-white text-xs text-[#0F2D52]"
              />
              <button
                type="button"
                disabled={!mkoDraft.trim()}
                onClick={handleSendMicroMkoHint}
                className="h-8 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-45 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Gửi gợi mở ẩn danh
              </button>
            </div>
            {mkoDraft.trim() && detectFinalAnswerLeak(mkoDraft) && (
              <p className="text-[11px] font-semibold text-amber-800">
                Lưu ý: Nội dung có vẻ chứa đáp số cuối — hãy đổi thành 1 câu hỏi gợi mở để bạn tự tìm ra nhé!
              </p>
            )}
            {mkoSubmittedNotice && (
              <p className="text-[11px] font-semibold text-emerald-800">{mkoSubmittedNotice}</p>
            )}
          </div>
        )}

        {/* Student Tab 1: Private Math Scratchpad & Question Composer */}
        {roleView === 'student' && studentTab === 'compose' && (
          <form onSubmit={handleSubmit} className="space-y-3 pb-4 border-b border-slate-200">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Mô tả câu hỏi / Công thức toán
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  {MATH_QUICK_SYMBOLS.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => setText((prev) => `${prev}${sym}`)}
                      className="h-6 px-1.5 rounded border border-slate-300 bg-slate-50 hover:border-[#0F2D52] text-[11px] font-mono text-[#0F2D52] cursor-pointer"
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={2}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={`Thầy ơi, em (${activeStudent.name} · ${activeStudent.grade}) đang vướng bước biến đổi này...`}
                className="w-full p-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] focus:outline-none focus:border-[#0F2D52]"
              />
            </div>

            {/* Built-in Private Math Scratchpad Canvas */}
            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] overflow-hidden">
              <div className="px-3 py-1.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowScratchpad((p) => !p)}
                  className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PenTool className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                  <span>Bảng nháp vẽ tay gửi kèm câu hỏi ({strokes.length} nét)</span>
                </button>

                {showScratchpad && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['#0F2D52', '#C8102E', '#047857'].map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => {
                          setPenColor(col);
                          setIsEraser(false);
                        }}
                        aria-label={`Chọn màu mực ${col}`}
                        className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                          !isEraser && penColor === col ? 'border-amber-500 scale-110' : 'border-white'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => setIsEraser((p) => !p)}
                      className={`h-6 px-2 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        isEraser
                          ? 'bg-[#0F2D52] text-white'
                          : 'border border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      <Eraser className="w-3 h-3" aria-hidden="true" />
                      <span>Tẩy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                      disabled={strokes.length === 0}
                      className="h-6 px-2 rounded border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                    >
                      <Undo2 className="w-3 h-3" aria-hidden="true" />
                      <span>Lùi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStrokes([])}
                      disabled={strokes.length === 0}
                      className="h-6 px-2 rounded border border-red-200 bg-red-50 text-[11px] font-semibold text-[#C8102E] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>Xóa nháp</span>
                    </button>
                  </div>
                )}
              </div>

              {showScratchpad && (
                <div className="p-2 bg-white">
                  <canvas
                    ref={scratchCanvasRef}
                    width={640}
                    height={190}
                    onPointerDown={handleScratchPointerDown}
                    onPointerMove={handleScratchPointerMove}
                    onPointerUp={handleScratchPointerUp}
                    onPointerCancel={handleScratchPointerUp}
                    className="w-full h-[170px] rounded border border-slate-200 touch-none cursor-crosshair bg-white"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Vẽ nhanh hình tam giác, sơ đồ trục số hoặc biểu thức em đang làm dở — ảnh nháp sẽ tự đính kèm khi bấm Gửi.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handlePhotoPick(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#0F2D52]" aria-hidden="true" />
                  <span>Đính kèm Ảnh vở</span>
                </button>

                {!isRecording ? (
                  <button
                    type="button"
                    onClick={() => void handleStartRecording()}
                    className="h-8 px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-[#C8102E] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ghi âm (≤20s)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="h-8 px-2.5 rounded-lg bg-[#C8102E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-3 h-3" aria-hidden="true" />
                    <span className="font-mono tabular-nums">Dừng ({recordSeconds}s)</span>
                  </button>
                )}

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer ml-1">
                  <input
                    type="checkbox"
                    checked={shareToClassBoard}
                    onChange={(e) => setShareToClassBoard(e.target.checked)}
                    className="rounded border-slate-300 text-[#0F2D52]"
                  />
                  <span>Chia sẻ lên Bảng chung của lớp</span>
                </label>
              </div>

              <button
                type="submit"
                className="h-8 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Gửi ngay cho Thầy</span>
              </button>
            </div>

            {(imageDataUrl || audioDataUrl) && (
              <div className="flex flex-wrap items-center gap-3 p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200">
                {imageDataUrl && (
                  <div className="relative">
                    <img
                      src={imageDataUrl}
                      alt="Ảnh bài học sinh đính kèm"
                      className="h-16 rounded border border-slate-300 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImageDataUrl(undefined)}
                      aria-label="Xóa ảnh"
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#C8102E] text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                )}
                {audioDataUrl && (
                  <div className="flex items-center gap-2">
                    <audio controls src={audioDataUrl} className="h-8 max-w-[220px]" />
                    <button
                      type="button"
                      onClick={() => setAudioDataUrl(undefined)}
                      className="text-[11px] text-[#C8102E] underline cursor-pointer"
                    >
                      Xóa ghi âm
                    </button>
                  </div>
                )}
              </div>
            )}

            {composerNote && (
              <p className="text-xs font-medium text-emerald-800">{composerNote}</p>
            )}
          </form>
        )}

        {/* Class Discussion Board Info Banner for Students */}
        {roleView === 'student' && studentTab === 'class_board' && (
          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs text-slate-700">
            <strong className="text-[#0F2D52]">Bảng Thảo Luận Chung Của Lớp:</strong> Xem câu hỏi của các bạn, lời giải chi tiết của Thầy, bấm{' '}
            <strong className="text-[#C8102E]">+1 Em cũng vướng ý này</strong> để Thầy ưu tiên giảng chung, hoặc góp ý gợi mở cho bạn mình nhé!
          </div>
        )}

        {/* Questions List */}
        <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
          {visibleQuestions.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">
              {roleView === 'student' && studentTab === 'class_board'
                ? 'Chưa có câu hỏi nào được chia sẻ lên bảng chung của lớp.'
                : 'Chưa có câu hỏi nào trong hàng đợi.'}
            </p>
          ) : (
            visibleQuestions.map((q) => {
              const isNew = q.status === 'pending' && !q.readByTeacher;
              const upvoters = Array.isArray(q.upvoterIds) ? q.upvoterIds : [];
              const hasUpvoted = upvoters.includes(activeStudent.id);
              const peerHints = Array.isArray(q.peerHints) ? q.peerHints : [];

              return (
                <div
                  key={q.id}
                  className={`p-3 rounded-lg border text-xs space-y-2.5 ${
                    q.status === 'resolved'
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : isNew && roleView === 'teacher'
                        ? 'bg-red-50/50 border-[#C8102E]'
                        : 'bg-[#F8FAFC] border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-[#0F2D52]">
                      <span>{q.studentName}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span>{q.grade}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span className="font-mono text-[11px] text-slate-600">{q.boardId}</span>
                      {q.sharedToClassBoard && (
                        <span className="ml-2 font-mono text-[10px] font-semibold text-blue-800">
                          [Bảng chung lớp]
                        </span>
                      )}
                      {isNew && roleView === 'teacher' && (
                        <span className="ml-2 font-mono text-[10px] font-bold text-[#C8102E]">
                          [MỚI]
                        </span>
                      )}
                    </div>

                    <span className="font-mono text-[10px] font-semibold text-slate-600 tabular-nums">
                      {q.status === 'resolved'
                        ? 'Đã tháo gỡ'
                        : q.status === 'presenting_private'
                          ? 'Đang giảng 1-1'
                          : q.status === 'presenting_class'
                            ? 'Đang chiếu Bảng lớp'
                            : q.status === 'presenting_shared'
                              ? 'Đang gộp Bảng chung'
                              : 'Chờ Thầy giải đáp'}
                    </span>
                  </div>

                  <p className="text-[#0F2D52] leading-relaxed">{q.text}</p>

                  {/* Sketch Snapshot & Uploaded Photo with Click-to-Zoom */}
                  {(q.sketchSnapshotUrl || q.imageDataUrl) && (
                    <div className="flex flex-wrap items-start gap-2.5">
                      {q.sketchSnapshotUrl && (
                        <div className="relative group">
                          <img
                            src={q.sketchSnapshotUrl}
                            alt={`Bảng nháp của ${q.studentName}`}
                            onClick={() => setZoomedImageUrl(q.sketchSnapshotUrl!)}
                            className="max-h-36 rounded-lg border border-slate-300 bg-white object-contain cursor-zoom-in"
                          />
                          <button
                            type="button"
                            onClick={() => setZoomedImageUrl(q.sketchSnapshotUrl!)}
                            className="mt-1 text-[10px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 hover:underline cursor-pointer"
                          >
                            <Maximize2 className="w-3 h-3" aria-hidden="true" />
                            <span>Phóng to bản nháp vẽ tay</span>
                          </button>
                        </div>
                      )}
                      {q.imageDataUrl && (
                        <div className="relative group">
                          <img
                            src={q.imageDataUrl}
                            alt={`Ảnh đề bài của ${q.studentName}`}
                            onClick={() => setZoomedImageUrl(q.imageDataUrl!)}
                            className="max-h-36 rounded-lg border border-slate-300 bg-white object-contain cursor-zoom-in"
                          />
                          <button
                            type="button"
                            onClick={() => setZoomedImageUrl(q.imageDataUrl!)}
                            className="mt-1 text-[10px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 hover:underline cursor-pointer"
                          >
                            <Maximize2 className="w-3 h-3" aria-hidden="true" />
                            <span>Phóng to ảnh đính kèm</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {q.audioDataUrl && (
                    <div className="pt-1">
                      <audio controls src={q.audioDataUrl} className="h-8 w-full max-w-xs" />
                    </div>
                  )}

                  {q.teacherFeedback && (
                    <div className="p-2.5 rounded-lg bg-white border border-emerald-200 text-emerald-950 flex items-start gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        <strong>Lời giải & Nhận xét của Thầy:</strong> {q.teacherFeedback}
                      </span>
                    </div>
                  )}

                  {/* Upvote & Peer Discussion Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80">
                    <div className="flex items-center gap-2">
                      {onUpvoteQuestion && (roleView === 'student' || roleView === 'teacher') && (
                        <button
                          type="button"
                          onClick={() => onUpvoteQuestion(q.id, activeStudent.id)}
                          className={`h-7 px-2.5 rounded border text-[11px] font-semibold inline-flex items-center gap-1.5 tabular-nums cursor-pointer ${
                            hasUpvoted
                              ? 'bg-[#C8102E] border-[#C8102E] text-white'
                              : 'bg-white border-slate-300 text-[#0F2D52] hover:border-[#0F2D52]'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" aria-hidden="true" />
                          <span>
                            +1 Em cũng vướng ý này ({upvoters.length})
                          </span>
                        </button>
                      )}
                      {!onUpvoteQuestion && upvoters.length > 0 && (
                        <span className="text-[11px] font-semibold text-[#C8102E] tabular-nums">
                          +{upvoters.length} bạn cùng vướng ý này
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500 inline-flex items-center gap-1 tabular-nums">
                        <MessageCircle className="w-3 h-3" aria-hidden="true" />
                        <span>{peerHints.length} ý kiến thảo luận</span>
                      </span>
                    </div>
                  </div>

                  {/* Peer Hints Thread (Filtered by Teacher Approval for Students) */}
                  {(peerHints.length > 0 || (roleView === 'student' && studentTab === 'class_board')) && (
                    <div className="space-y-1.5 pl-2.5 border-l-2 border-slate-300">
                      {peerHints
                        .filter((hint) => roleView === 'teacher' || hint.approved !== false)
                        .map((hint) => {
                          const isPendingApproval = hint.approved === false;
                          return (
                            <div
                              key={hint.id}
                              className={`p-2 rounded border text-[11px] text-slate-800 flex flex-wrap items-center justify-between gap-2 ${
                                isPendingApproval
                                  ? 'bg-amber-50/80 border-amber-300'
                                  : 'bg-white border-slate-200'
                              }`}
                            >
                              <div>
                                <span className="font-bold text-[#0F2D52]">
                                  {hint.anonymous && roleView !== 'teacher'
                                    ? 'Bạn học gợi mở (Ẩn danh)'
                                    : hint.authorName}
                                </span>
                                <span className="text-slate-400 mx-1">·</span>
                                <span className="text-slate-500">{hint.grade}:</span>{' '}
                                <span>{hint.text}</span>
                                {isPendingApproval && roleView === 'teacher' && (
                                  <span className="ml-2 font-mono text-[10px] font-bold text-amber-800">
                                    [Chờ Thầy duyệt Micro-MKO]
                                  </span>
                                )}
                              </div>
                              {roleView === 'teacher' && onApprovePeerHint && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onApprovePeerHint(q.id, hint.id, isPendingApproval)
                                    }
                                    className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                                      isPendingApproval
                                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                        : 'border border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                                    }`}
                                  >
                                    {isPendingApproval ? 'Duyệt gợi mở' : 'Ẩn gợi ý'}
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}

                      {onAddPeerHint && (roleView === 'student' || roleView === 'teacher') && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            value={peerHintDrafts[q.id] || ''}
                            onChange={(e) =>
                              setPeerHintDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSendPeerHint(q.id);
                              }
                            }}
                            placeholder={
                              roleView === 'teacher'
                                ? 'Ghi chú nhanh gợi mở lên bảng thảo luận...'
                                : 'Góp ý cách hiểu hoặc gợi mở giúp bạn mình...'
                            }
                            className="flex-1 h-7 px-2.5 rounded border border-slate-300 bg-white text-[11px] text-[#0F2D52] focus:outline-none focus:border-[#0F2D52]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSendPeerHint(q.id)}
                            className="h-7 px-2.5 rounded bg-[#0F2D52] hover:bg-[#163B6B] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Gửi ý kiến
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Teacher 1-Click Routing & Popup Actions */}
                  {roleView === 'teacher' && q.status !== 'resolved' && (
                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onOpenPopupForQuestion && (
                          <button
                            type="button"
                            onClick={() => onOpenPopupForQuestion(q)}
                            className="h-7 px-2.5 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            <span>Mở Popup Bảng HS</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRouteQuestion(q.id, 'private')}
                          className="h-7 px-2 rounded border border-slate-300 bg-white hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserCheck className="w-3 h-3" aria-hidden="true" />
                          <span>Giảng 1-1</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRouteQuestion(q.id, 'class')}
                          className="h-7 px-2 rounded border border-slate-300 bg-white hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Monitor className="w-3 h-3" aria-hidden="true" />
                          <span>Bảng lớp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRouteQuestion(q.id, 'bridge')}
                          className="h-7 px-2 rounded border border-slate-300 bg-white hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <GitMerge className="w-3 h-3" aria-hidden="true" />
                          <span>Gộp Bảng chung</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResolvingId(resolvingId === q.id ? null : q.id);
                            setWarmNote(
                              `Con ${q.studentName} đã nắm rõ bản chất bước này rồi! Thầy rất vui thấy con chủ động hỏi, cứ giữ tinh thần này nhé.`
                            );
                          }}
                          className="h-7 px-2 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>Đã tháo gỡ</span>
                        </button>
                      </div>

                      {resolvingId === q.id && (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            type="text"
                            value={warmNote}
                            onChange={(e) => setWarmNote(e.target.value)}
                            placeholder="Nhập lời động viên nhẫn nại, yêu thương gửi học sinh & phụ huynh..."
                            className="flex-1 h-8 px-2.5 rounded border border-emerald-300 bg-white text-xs text-[#0F2D52]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onResolveQuestion(q.id, warmNote);
                              setResolvingId(null);
                              setWarmNote('');
                            }}
                            className="h-8 px-3 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Lưu & Gửi lời khen
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Prominent Red Close Lightbox for Zooming Student Sketch / Photo */}
      {zoomedImageUrl && (
        <div
          className="fixed inset-0 z-[98] bg-slate-950/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Phóng to ảnh bài làm học sinh"
        >
          <div className="max-w-4xl w-full bg-white rounded-xl border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-4 py-2.5 bg-[#0F2D52] text-white flex items-center justify-between gap-2">
              <span className="text-sm font-bold">Xem chi tiết ảnh nháp / bài làm</span>
              <button
                type="button"
                onClick={() => setZoomedImageUrl(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Đóng (Esc)</span>
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 overflow-auto flex items-center justify-center">
              <img
                src={zoomedImageUrl}
                alt="Bản phóng to bài làm học sinh"
                className="max-w-full max-h-[78vh] rounded-lg border border-slate-300 bg-white object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
