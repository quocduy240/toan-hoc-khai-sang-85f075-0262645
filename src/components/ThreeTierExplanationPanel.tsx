import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Eraser,
  ImagePlus,
  Loader2,
  MessageSquare,
  Mic,
  PenTool,
  Send,
  Sparkles,
  Square,
  Star,
  UserCheck,
  Users,
  Volume2,
  ArrowRight,
  Brain,
} from 'lucide-react';
import {
  ExplanationTargetType,
  ExplanationThread,
  PEER_MENTOR_POOL,
} from '../types/recordings';
import {
  createExplanationThreadApi,
  fetchExplanationThreadsApi,
  requestTier3ExpertAiApi,
  updateExplanationThreadApi,
} from '../services/recordingsService';

interface ThreeTierExplanationPanelProps {
  targetType: ExplanationTargetType;
  targetId: string;
  targetTitle: string;
  contextExcerpt: string;
  defaultSectionOrTimestamp?: string;
  currentUserName?: string;
  currentUserEmail?: string;
  currentUserRole?: 'student' | 'parent' | 'teacher';
}

interface MiniInteractiveBoardProps {
  onCaptureDataUrl: (dataUrl: string) => void;
  capturedDataUrl: string;
  label: string;
}

const MiniInteractiveBoard: React.FC<MiniInteractiveBoardProps> = ({
  onCaptureDataUrl,
  capturedDataUrl,
  label,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [penColor, setPenColor] = useState<string>('#C8102E');
  const [bgImageUrl, setBgImageUrl] = useState<string>('');
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const drawGridBase = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 24; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawGridBase(ctx, canvas.width, canvas.height);
  }, []);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDrawing(true);
    lastPtRef.current = getPos(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !lastPtRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getPos(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPtRef.current = pt;
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
    lastPtRef.current = null;
    if (canvasRef.current) {
      onCaptureDataUrl(canvasRef.current.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawGridBase(ctx, canvas.width, canvas.height);
    setBgImageUrl('');
    onCaptureDataUrl('');
  };

  const handleUploadBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      setBgImageUrl(url);
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        drawGridBase(ctx, canvas.width, canvas.height);
        const ratio = Math.min(canvas.width / img.width, canvas.height / img.height);
        const dw = img.width * ratio;
        const dh = img.height * ratio;
        ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
        onCaptureDataUrl(canvas.toDataURL('image/png'));
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="border border-slate-200 rounded-lg bg-slate-50 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5">
          <PenTool className="w-3.5 h-3.5 text-[#C8102E]" />
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          {['#C8102E', '#0F2D52', '#047857', '#B45309'].map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => setPenColor(hex)}
              className={`w-5 h-5 rounded border ${
                penColor === hex ? 'ring-2 ring-[#0F2D52] border-white' : 'border-slate-300'
              }`}
              style={{ backgroundColor: hex }}
              aria-label={`Chọn bút màu ${hex}`}
            />
          ))}
          <label className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0">
            <ImagePlus className="w-3.5 h-3.5" />
            Ảnh đề bài
            <input type="file" accept="image/*" onChange={handleUploadBg} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            <Eraser className="w-3.5 h-3.5" />
            Xóa bảng
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={640}
        height={240}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="w-full h-44 bg-white border border-slate-300 rounded cursor-crosshair touch-none"
      />
      <p className="text-[11px] text-slate-500">
        {bgImageUrl
          ? 'Đã chèn ảnh tài liệu làm nền — vẽ mũi tên, khoanh vùng trực tiếp lên hình để học sinh hiểu ngay.'
          : capturedDataUrl
            ? 'Đã tự động lưu nét vẽ tương tác kèm lời giải.'
            : 'Vẽ sơ đồ, hình học hoặc tải ảnh chụp bài toán lên để khoanh chú thích trực tiếp.'}
      </p>
    </div>
  );
};

export const ThreeTierExplanationPanel: React.FC<ThreeTierExplanationPanelProps> = ({
  targetType,
  targetId,
  targetTitle,
  contextExcerpt,
  defaultSectionOrTimestamp = 'Toàn bài',
  currentUserName = 'Học viên Toán Khai Sáng',
  currentUserEmail = '',
  currentUserRole = 'student',
}) => {
  const [threads, setThreads] = useState<ExplanationThread[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  // New feedback/question composer
  const [rating, setRating] = useState<number>(5);
  const [sectionNote, setSectionNote] = useState<string>(defaultSectionOrTimestamp);
  const [askerName, setAskerName] = useState<string>(currentUserName);
  const [askerRole, setAskerRole] = useState<'student' | 'parent' | 'teacher'>(currentUserRole);
  const [questionText, setQuestionText] = useState<string>('');
  const [submittingTier1, setSubmittingTier1] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Tier 2 / Tier 3 active responder state keyed by threadId
  const [selectedMentorId, setSelectedMentorId] = useState<Record<string, string>>({});
  const [tier2DraftText, setTier2DraftText] = useState<Record<string, string>>({});
  const [tier2Sketch, setTier2Sketch] = useState<Record<string, string>>({});
  const [tier2Audio, setTier2Audio] = useState<Record<string, string>>({});

  const [tier3AuthorName, setTier3AuthorName] = useState<Record<string, string>>({});
  const [tier3DraftText, setTier3DraftText] = useState<Record<string, string>>({});
  const [tier3Sketch, setTier3Sketch] = useState<Record<string, string>>({});
  const [tier3Audio, setTier3Audio] = useState<Record<string, string>>({});
  const [loadingTier3AiId, setLoadingTier3AiId] = useState<string | null>(null);

  // Voice recording via MediaRecorder
  const [recordingKey, setRecordingKey] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setSectionNote(defaultSectionOrTimestamp || 'Toàn bài');
  }, [defaultSectionOrTimestamp]);

  useEffect(() => {
    let active = true;
    setLoadingList(true);
    fetchExplanationThreadsApi(targetType, targetId)
      .then((list) => {
        if (active) setThreads(list);
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [targetType, targetId]);

  const startVoiceRecord = async (key: string, onReady: (dataUrl: string) => void) => {
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          onReady(String(reader.result || ''));
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = mr;
      mr.start();
      setRecordingKey(key);
    } catch {
      setErrorMsg('Không thể mở micro để thu âm lời giảng. Hãy kiểm tra quyền Micro của trình duyệt.');
    }
  };

  const stopVoiceRecord = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecordingKey(null);
  };

  const handleSubmitQuestionTier1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim()) return;
    setErrorMsg('');
    setSubmittingTier1(true);
    try {
      const created = await createExplanationThreadApi({
        targetType,
        targetId,
        targetTitle,
        sectionOrTimestamp: sectionNote.trim() || 'Toàn bài',
        askerName: askerName.trim() || 'Học viên TKS',
        askerEmail: currentUserEmail,
        askerRole,
        rating,
        questionText: questionText.trim(),
        contextExcerpt,
      });
      setThreads((prev) => [created, ...prev]);
      setQuestionText('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể gửi câu hỏi tới AI Tầng 1.');
    } finally {
      setSubmittingTier1(false);
    }
  };

  const handleMarkResolved = async (thread: ExplanationThread, tier: 1 | 2 | 3) => {
    setErrorMsg('');
    try {
      const updated = await updateExplanationThreadApi(thread.id, {
        resolved: true,
        resolvedAtTier: tier,
        tier1FeedbackNote:
          tier === 1
            ? 'Người học xác nhận ĐÃ HIỂU RÕ ở Tầng 1 — Dừng luồng giải thích.'
            : thread.tier1FeedbackNote,
      });
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái.');
    }
  };

  const handleEscalateToTier2 = async (thread: ExplanationThread, selfPropose = false) => {
    setErrorMsg('');
    const mentorId = selectedMentorId[thread.id] || PEER_MENTOR_POOL[2].id;
    const mentor = PEER_MENTOR_POOL.find((m) => m.id === mentorId) || PEER_MENTOR_POOL[0];
    try {
      const updated = await updateExplanationThreadApi(thread.id, {
        currentTier: 2,
        resolved: false,
        tier2AssigneeName: mentor.name,
        tier2AssigneeRole: mentor.roleLabel,
        tier2ProposedBySelf: selfPropose,
      });
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể chuyển sang Tầng 2.');
    }
  };

  const handleSubmitTier2Reply = async (thread: ExplanationThread) => {
    const text = (tier2DraftText[thread.id] || '').trim();
    const audio = tier2Audio[thread.id] || '';
    const sketch = tier2Sketch[thread.id] || '';
    if (!text && !audio && !sketch) {
      setErrorMsg('Hãy nhập lời giải, thu âm hoặc vẽ minh họa trước khi gửi Tầng 2.');
      return;
    }
    setErrorMsg('');
    try {
      const updated = await updateExplanationThreadApi(thread.id, {
        currentTier: 2,
        tier2ReplyText: text || 'Đã gửi hướng dẫn bằng giọng nói / hình vẽ trực quan bên dưới.',
        tier2AudioDataUrl: audio,
        tier2SketchDataUrl: sketch,
        tier2RepliedAt: new Date().toISOString(),
      });
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể gửi phản hồi Tầng 2.');
    }
  };

  const handleEscalateToTier3 = async (thread: ExplanationThread) => {
    setErrorMsg('');
    try {
      const updated = await updateExplanationThreadApi(thread.id, {
        currentTier: 3,
        resolved: false,
      });
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể chuyển sang Tầng 3.');
    }
  };

  const handleRunTier3ExpertAi = async (thread: ExplanationThread) => {
    setErrorMsg('');
    setLoadingTier3AiId(thread.id);
    try {
      const updated = await requestTier3ExpertAiApi({
        threadId: thread.id,
        contextExcerpt,
      });
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể gọi AI Chuyên Môn Cao Tầng 3.');
    } finally {
      setLoadingTier3AiId(null);
    }
  };

  const handleSubmitTier3MasterTeacher = async (thread: ExplanationThread) => {
    const text = (tier3DraftText[thread.id] || '').trim();
    const audio = tier3Audio[thread.id] || '';
    const sketch = tier3Sketch[thread.id] || '';
    if (!text && !audio && !sketch) {
      setErrorMsg('Giáo viên hãy ghi lời giải, thu âm giọng giảng hoặc vẽ minh họa trước khi lưu.');
      return;
    }
    setErrorMsg('');
    try {
      const updated = await updateExplanationThreadApi(thread.id, {
        currentTier: 3,
        tier3ExpertMode: 'master_teacher',
        tier3AuthorName: (tier3AuthorName[thread.id] || 'ThS. Nguyễn Minh Khôi (Giáo viên Giỏi TKS)').trim(),
        tier3ReplyText:
          text || 'Giáo viên đã thu âm lời giảng & vẽ minh họa trực tiếp lên bài toán bên dưới.',
        tier3AudioDataUrl: audio,
        tier3SketchDataUrl: sketch,
        tier3RepliedAt: new Date().toISOString(),
      });
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu lời giảng Tầng 3.');
    }
  };

  const avgRating =
    threads.length > 0
      ? (threads.reduce((acc, t) => acc + (t.rating || 5), 0) / threads.length).toFixed(1)
      : '5.0';

  return (
    <section className="mt-6 border border-slate-200 rounded-xl bg-white overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 bg-[#0F2D52] text-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Cơ chế Góp ý, Đánh giá & Giải thích Tức thì 3 Lớp
          </p>
          <h3 className="text-base font-bold mt-0.5">
            Hỏi đáp & Tháo gỡ Vướng mắc ngay trên Tài liệu / Bài giảng
          </h3>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-md tabular-nums">
            <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
            <span className="font-bold">{avgRating}/5</span>
            <span className="text-slate-300">({threads.length} lượt)</span>
          </div>
        </div>
      </div>

      {/* 3-Tier Visual Pipeline Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 border-b border-slate-200 bg-slate-50 text-xs">
        <div className="p-3.5 border-b md:border-b-0 md:border-r border-slate-200">
          <p className="font-bold text-[#0F2D52] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C8102E]" />
            Lớp 1 · AI Hệ thống TKS
          </p>
          <p className="text-slate-600 mt-1">
            Hiểu phương pháp ZPD & học liệu trung tâm → giải thích khoa học ngay. Check OK là dừng.
          </p>
        </div>
        <div className="p-3.5 border-b md:border-b-0 md:border-r border-slate-200">
          <p className="font-bold text-[#0F2D52] flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#0F2D52]" />
            Lớp 2 · Chuyên môn / GV / HS Giỏi lớp trên
          </p>
          <p className="text-slate-600 mt-1">
            Nếu chưa thông → chọn hoặc tự đề xuất người phù hợp hỗ trợ (chữ + giọng nói + vẽ nhanh).
          </p>
        </div>
        <div className="p-3.5">
          <p className="font-bold text-[#0F2D52] flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-[#C8102E]" />
            Lớp 3 · AI Chuyên môn cao / Giáo viên Giỏi
          </p>
          <p className="text-slate-600 mt-1">
            Giải sâu đa góc nhìn hoặc Thầy thu âm lời giảng + vẽ tương tác trực tiếp trên đề bài.
          </p>
        </div>
      </div>

      {/* Composer Form */}
      <form onSubmit={handleSubmitQuestionTier1} className="p-5 border-b border-slate-200 space-y-3 bg-white">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Họ tên người góp ý / hỏi
            </label>
            <input
              type="text"
              value={askerName}
              onChange={(e) => setAskerName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F2D52]"
              placeholder="Ví dụ: Trần Minh Quân (Lớp 8A)"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Vai trò
            </label>
            <select
              value={askerRole}
              onChange={(e) => setAskerRole(e.target.value as 'student' | 'parent' | 'teacher')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0F2D52]"
            >
              <option value="student">Học sinh</option>
              <option value="parent">Phụ huynh</option>
              <option value="teacher">Giáo viên / Chuyên môn</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Vị trí câu / Mốc thời gian
            </label>
            <input
              type="text"
              value={sectionNote}
              onChange={(e) => setSectionNote(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F2D52]"
              placeholder="VD: Câu 3b hoặc phút 14:20"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600 mr-1">Đánh giá học liệu:</span>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-0.5 hover:scale-110 transition-transform"
                aria-label={`Đánh giá ${star} sao`}
              >
                <Star
                  className={`w-5 h-5 ${
                    star <= rating ? 'text-amber-400 fill-amber-400' : 'text-slate-300'
                  }`}
                />
              </button>
            ))}
          </div>
          <span className="text-[11px] text-slate-500">
            Câu hỏi gửi lên sẽ được AI Hệ thống (Lớp 1) giải thích ngay lập tức
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <textarea
            rows={2}
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Nhập đoạn chưa hiểu, bước biến đổi còn thắc mắc hoặc góp ý cải thiện tài liệu / bài giảng..."
            className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0F2D52]"
          />
          <button
            type="submit"
            disabled={submittingTier1 || !questionText.trim()}
            className="px-4 py-2.5 bg-[#C8102E] hover:bg-[#A60D26] disabled:bg-slate-300 text-white text-sm font-bold rounded-md flex items-center justify-center gap-2 whitespace-nowrap shrink-0 self-end sm:self-stretch"
          >
            {submittingTier1 ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                AI Lớp 1 đang giải...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Gửi & Giải Lớp 1
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
            {errorMsg}
          </div>
        )}
      </form>

      {/* Threads List */}
      <div className="p-5 space-y-5 bg-slate-50/70">
        {loadingList ? (
          <div className="py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Đang tải các luồng hỏi đáp & giải thích 3 lớp...
          </div>
        ) : threads.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Chưa có câu hỏi hay góp ý nào cho học liệu này. Hãy đặt câu hỏi đầu tiên ở khung trên!
          </div>
        ) : (
          threads.map((thread) => (
            <div
              key={thread.id}
              className="bg-white border border-slate-200 rounded-lg p-4 space-y-4 shadow-xs"
            >
              {/* Question Header */}
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#0F2D52]">{thread.askerName}</span>
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] font-semibold">
                      {thread.askerRole === 'parent'
                        ? 'Phụ huynh'
                        : thread.askerRole === 'teacher'
                          ? 'Giáo viên'
                          : 'Học sinh'}
                    </span>
                    <span className="text-slate-500">· Vị trí: {thread.sectionOrTimestamp}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 mt-1.5">{thread.questionText}</p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs font-bold tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    {thread.rating}/5
                  </span>
                  {thread.resolved ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-[11px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Đã hiểu rõ (Dừng ở Lớp {thread.resolvedAtTier || thread.currentTier})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded text-[11px] font-bold">
                      Đang ở Lớp {thread.currentTier}/3
                    </span>
                  )}
                </div>
              </div>

              {/* TIER 1 BLOCK */}
              <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#C8102E]" />
                    Lớp 1 · Giải thích bởi AI Hệ thống Toán Học Khai Sáng
                  </span>
                  <span className="text-[11px] text-slate-500">Tức thì</span>
                </div>
                <div className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                  {thread.tier1AiReply}
                </div>

                {!thread.resolved && thread.currentTier === 1 && (
                  <div className="pt-2 border-t border-blue-100 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleMarkResolved(thread, 1)}
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Check OK — Đã hiểu (Ngưng luồng)
                    </button>
                    <select
                      value={selectedMentorId[thread.id] || PEER_MENTOR_POOL[2].id}
                      onChange={(e) =>
                        setSelectedMentorId((prev) => ({ ...prev, [thread.id]: e.target.value }))
                      }
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-800"
                    >
                      {PEER_MENTOR_POOL.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.roleLabel})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleEscalateToTier2(thread, false)}
                      className="px-3 py-1.5 bg-[#0F2D52] hover:bg-[#1A3F6E] text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      Chưa rõ — Chuyển Lớp 2
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEscalateToTier2(thread, true)}
                      className="px-3 py-1.5 bg-white border border-[#0F2D52] text-[#0F2D52] hover:bg-slate-50 text-xs font-bold rounded whitespace-nowrap shrink-0"
                    >
                      Tự đề xuất người hỗ trợ này
                    </button>
                  </div>
                )}
              </div>

              {/* TIER 2 BLOCK */}
              {thread.currentTier >= 2 && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-indigo-700" />
                      Lớp 2 · Chuyên môn / Giáo viên / Học sinh Giỏi lớp trên hỗ trợ
                    </span>
                    <span className="text-[11px] font-semibold text-indigo-800 bg-white px-2 py-0.5 rounded border border-indigo-200">
                      Người phụ trách: {thread.tier2AssigneeName || 'Ban Chuyên môn TKS'}
                      {thread.tier2ProposedBySelf ? ' (Tự đề xuất)' : ''}
                    </span>
                  </div>

                  {thread.tier2ReplyText ? (
                    <div className="space-y-2.5">
                      <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                        {thread.tier2ReplyText}
                      </p>
                      {thread.tier2AudioDataUrl && (
                        <div className="flex items-center gap-2 bg-white p-2 rounded border border-indigo-200">
                          <Volume2 className="w-4 h-4 text-indigo-700 shrink-0" />
                          <audio controls src={thread.tier2AudioDataUrl} className="h-8 flex-1" />
                        </div>
                      )}
                      {thread.tier2SketchDataUrl && (
                        <img
                          src={thread.tier2SketchDataUrl}
                          alt="Hình vẽ giải thích Tầng 2"
                          className="max-h-56 rounded border border-indigo-200 bg-white"
                        />
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5 bg-white p-3 rounded border border-indigo-100">
                      <p className="text-xs font-semibold text-slate-700">
                        Khung trả lời của Giáo viên / Học sinh lớp trên ({thread.tier2AssigneeName}):
                      </p>
                      <textarea
                        rows={2}
                        value={tier2DraftText[thread.id] || ''}
                        onChange={(e) =>
                          setTier2DraftText((prev) => ({ ...prev, [thread.id]: e.target.value }))
                        }
                        placeholder="Nhập lời giải gợi mở dễ hiểu cho em..."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        {recordingKey === `t2-${thread.id}` ? (
                          <button
                            type="button"
                            onClick={stopVoiceRecord}
                            className="px-3 py-1.5 bg-[#C8102E] text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <Square className="w-3.5 h-3.5" />
                            Dừng thu âm lời giảng
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              startVoiceRecord(`t2-${thread.id}`, (url) =>
                                setTier2Audio((prev) => ({ ...prev, [thread.id]: url }))
                              )
                            }
                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <Mic className="w-3.5 h-3.5" />
                            Thu âm lời giảng
                          </button>
                        )}
                        {tier2Audio[thread.id] && (
                          <audio controls src={tier2Audio[thread.id]} className="h-8" />
                        )}
                        <button
                          type="button"
                          onClick={() => handleSubmitTier2Reply(thread)}
                          className="px-3.5 py-1.5 bg-[#0F2D52] hover:bg-[#1A3F6E] text-white text-xs font-bold rounded whitespace-nowrap shrink-0 ml-auto"
                        >
                          Gửi Giải thích Lớp 2
                        </button>
                      </div>
                      <MiniInteractiveBoard
                        label="Vẽ minh họa nhanh (Tầng 2)"
                        capturedDataUrl={tier2Sketch[thread.id] || ''}
                        onCaptureDataUrl={(url) =>
                          setTier2Sketch((prev) => ({ ...prev, [thread.id]: url }))
                        }
                      />
                    </div>
                  )}

                  {!thread.resolved && thread.currentTier === 2 && (
                    <div className="pt-2 border-t border-indigo-100 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleMarkResolved(thread, 2)}
                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Check OK — Đã hiểu ở Lớp 2 (Ngưng luồng)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEscalateToTier3(thread)}
                        className="px-3 py-1.5 bg-[#C8102E] hover:bg-[#A60D26] text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                        Chưa thông — Lên Lớp 3 (AI Chuyên môn cao / GV Giỏi)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TIER 3 BLOCK */}
              {thread.currentTier >= 3 && (
                <div className="rounded-lg border border-rose-200 bg-rose-50/35 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#C8102E] flex items-center gap-1.5">
                      <Award className="w-4 h-4" />
                      Lớp 3 · AI Chuyên Môn Cao / Giáo Viên Giỏi Giảng Trực Tiếp (Thu âm + Vẽ Tương Tác)
                    </span>
                    <button
                      type="button"
                      disabled={loadingTier3AiId === thread.id}
                      onClick={() => handleRunTier3ExpertAi(thread)}
                      className="px-3 py-1.5 bg-[#0F2D52] hover:bg-[#1A3F6E] disabled:bg-slate-400 text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {loadingTier3AiId === thread.id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          AI Chuyên Gia đang phân tích...
                        </>
                      ) : (
                        <>
                          <Brain className="w-3.5 h-3.5" />
                          Gọi AI Chuyên Môn Cao (4 Bước)
                        </>
                      )}
                    </button>
                  </div>

                  {thread.tier3ReplyText && (
                    <div className="bg-white border border-rose-200 rounded-md p-3.5 space-y-2.5">
                      <p className="text-[11px] font-bold uppercase text-[#0F2D52]">
                        {thread.tier3AuthorName || 'Chuyên gia Tầng 3'}
                      </p>
                      <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                        {thread.tier3ReplyText}
                      </p>
                      {thread.tier3AudioDataUrl && (
                        <div className="flex items-center gap-2 bg-slate-50 p-2 rounded border border-slate-200">
                          <Volume2 className="w-4 h-4 text-[#C8102E] shrink-0" />
                          <audio controls src={thread.tier3AudioDataUrl} className="h-8 flex-1" />
                        </div>
                      )}
                      {thread.tier3SketchDataUrl && (
                        <img
                          src={thread.tier3SketchDataUrl}
                          alt="Bảng vẽ tương tác Tầng 3"
                          className="max-h-64 rounded border border-slate-200 bg-white"
                        />
                      )}
                    </div>
                  )}

                  {/* Master Teacher Voice + Interactive Board Composer */}
                  <div className="bg-white border border-slate-200 rounded-md p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-[#C8102E]" />
                        Giáo viên Giỏi giảng trực tiếp (Thu âm lời giảng + Vẽ tương tác lên đề bài)
                      </span>
                      <input
                        type="text"
                        value={
                          tier3AuthorName[thread.id] ??
                          'ThS. Nguyễn Minh Khôi (Giáo viên Giỏi TKS)'
                        }
                        onChange={(e) =>
                          setTier3AuthorName((prev) => ({ ...prev, [thread.id]: e.target.value }))
                        }
                        className="px-2.5 py-1 text-xs border border-slate-300 rounded w-64"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={tier3DraftText[thread.id] || ''}
                      onChange={(e) =>
                        setTier3DraftText((prev) => ({ ...prev, [thread.id]: e.target.value }))
                      }
                      placeholder="Ghi chú lời chốt cốt lõi (kết hợp thu âm + vẽ minh họa trực tiếp bên dưới)..."
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      {recordingKey === `t3-${thread.id}` ? (
                        <button
                          type="button"
                          onClick={stopVoiceRecord}
                          className="px-3 py-1.5 bg-[#C8102E] text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Square className="w-3.5 h-3.5" />
                          Dừng thu âm lời giảng
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            startVoiceRecord(`t3-${thread.id}`, (url) =>
                              setTier3Audio((prev) => ({ ...prev, [thread.id]: url }))
                            )
                          }
                          className="px-3 py-1.5 bg-[#C8102E] hover:bg-[#A60D26] text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          Thu âm Giảng bài (Tầng 3)
                        </button>
                      )}
                      {tier3Audio[thread.id] && (
                        <audio controls src={tier3Audio[thread.id]} className="h-8" />
                      )}
                      <button
                        type="button"
                        onClick={() => handleSubmitTier3MasterTeacher(thread)}
                        className="px-3.5 py-1.5 bg-[#0F2D52] hover:bg-[#1A3F6E] text-white text-xs font-bold rounded whitespace-nowrap shrink-0 ml-auto"
                      >
                        Đăng Lời Giảng Giáo Viên Giỏi
                      </button>
                    </div>
                    <MiniInteractiveBoard
                      label="Bảng vẽ tương tác Tầng 3 (Tải ảnh đề bài / tài liệu để vẽ chồng lên)"
                      capturedDataUrl={tier3Sketch[thread.id] || ''}
                      onCaptureDataUrl={(url) =>
                        setTier3Sketch((prev) => ({ ...prev, [thread.id]: url }))
                      }
                    />
                  </div>

                  {!thread.resolved && (
                    <div className="pt-2 border-t border-rose-200 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleMarkResolved(thread, 3)}
                        className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Check OK — Em đã hiểu hoàn toàn!
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
};
