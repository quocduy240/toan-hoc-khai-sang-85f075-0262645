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
}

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
}: MultimodalQuestionHubProps) {
  // Student Composer State
  const [text, setText] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [audioDataUrl, setAudioDataUrl] = useState<string | undefined>(undefined);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [composerNote, setComposerNote] = useState<string | null>(null);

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

  async function handleStartRecording() {
    setComposerNote(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setComposerNote('Trình duyệt không hỗ trợ ghi âm trực tiếp — con hãy nhập chữ hoặc chụp ảnh đề nhé.');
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
      setComposerNote('Chưa cấp quyền Micro. Con vẫn có thể gõ câu hỏi hoặc gửi ảnh bài làm cho Thầy!');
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
    if (!text.trim() && !imageDataUrl && !audioDataUrl) {
      setComposerNote('Con hãy nhập câu hỏi, chụp ảnh phần đề đang vướng, hoặc ghi âm gửi Thầy nhé.');
      return;
    }
    onSubmitQuestion({
      id: `mq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      studentId: activeStudent.id,
      studentName: activeStudent.name,
      grade: activeStudent.grade,
      boardId: activeStudent.boardId,
      text: text.trim() || '(Học sinh gửi ảnh/ghi âm nút thắt cần Thầy tháo gỡ)',
      imageDataUrl,
      audioDataUrl,
    });
    setText('');
    setImageDataUrl(undefined);
    setAudioDataUrl(undefined);
    setComposerNote('Đã gửi nút thắt tới Thầy! Thầy sẽ nhận thông báo nổi và mở bảng hỗ trợ con ngay.');
  }

  const unreadCount = questions.filter((q) => q.status === 'pending' && !q.readByTeacher).length;
  const visibleQuestions =
    roleView === 'student'
      ? questions.filter((q) => q.studentId === activeStudent.id)
      : questions;

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
            <MessageSquarePlus className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
            <span>
              {roleView === 'student'
                ? 'Gửi Câu hỏi · Ảnh Đề bài · Ghi âm cho Thầy'
                : 'Hàng đợi Câu hỏi Đa phương tiện Học sinh'}
            </span>
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {roleView === 'student'
              ? 'Bất kỳ chỗ nào chưa hiểu, con cứ gửi chữ, chụp vở nháp hoặc ghi âm — Thầy sẽ kiên nhẫn tháo gỡ ngay.'
              : `Tổng ${questions.length} câu hỏi · ${unreadCount} thông báo mới chưa mở xem.`}
          </p>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Student Multimodal Composer */}
        {roleView === 'student' && (
          <form onSubmit={handleSubmit} className="space-y-3 pb-4 border-b border-slate-200">
            <textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Thầy ơi, em (${activeStudent.name} · ${activeStudent.grade}) đang vướng bước này...`}
              className="w-full p-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] focus:outline-none focus:border-[#0F2D52]"
            />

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
                  <span>Đính kèm Ảnh đề / Nháp</span>
                </button>

                {!isRecording ? (
                  <button
                    type="button"
                    onClick={() => void handleStartRecording()}
                    className="h-8 px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-[#C8102E] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ghi âm câu hỏi (≤20s)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="h-8 px-2.5 rounded-lg bg-[#C8102E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Square className="w-3 h-3" aria-hidden="true" />
                    <span className="font-mono tabular-nums">Dừng ghi ({recordSeconds}s)</span>
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="h-8 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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

        {/* Questions Queue */}
        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
          {visibleQuestions.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">
              Chưa có câu hỏi nào trong hàng đợi.
            </p>
          ) : (
            visibleQuestions.map((q) => {
              const isNew = q.status === 'pending' && !q.readByTeacher;
              return (
                <div
                  key={q.id}
                  className={`p-3 rounded-lg border text-xs space-y-2 ${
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
                      {isNew && roleView === 'teacher' && (
                        <span className="ml-2 font-mono text-[10px] font-bold text-[#C8102E]">
                          [MỚI]
                        </span>
                      )}
                    </div>

                    <span className="font-mono text-[10px] font-semibold text-slate-600">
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

                  {q.imageDataUrl && (
                    <img
                      src={q.imageDataUrl}
                      alt={`Ảnh đề bài của ${q.studentName}`}
                      className="max-h-40 rounded-lg border border-slate-200 bg-white object-contain"
                    />
                  )}

                  {q.audioDataUrl && (
                    <div className="pt-1">
                      <audio controls src={q.audioDataUrl} className="h-8 w-full max-w-xs" />
                    </div>
                  )}

                  {q.teacherFeedback && (
                    <div className="p-2 rounded bg-white border border-emerald-200 text-emerald-900 flex items-start gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        <strong>Lời Thầy nhắn gửi:</strong> {q.teacherFeedback}
                      </span>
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
    </section>
  );
}
