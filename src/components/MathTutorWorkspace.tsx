import { useState, useRef, useEffect } from 'react';
import {
  Send,
  RotateCcw,
  ArrowRight,
  SlidersHorizontal,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ImagePlus,
  X,
  Compass,
  ClipboardCheck,
  Cpu,
  Sparkles,
} from 'lucide-react';
import type { DiagnosticPlan, Lang, TutorMessage, TutorMode } from '../types/app';
import { MathVisualSimulator } from './MathVisualSimulator';
import { QuickThinkingTest } from './QuickThinkingTest';

interface MathTutorWorkspaceProps {
  lang: Lang;
  onApplyRecommendedPackage: (packageId: string, grade: string, summaryNote: string) => void;
}

type StudioTab = 'tutor' | 'simulator' | 'quiz';

interface AttachedImage {
  name: string;
  mimeType: string;
  base64: string;
  previewUrl: string;
}

const SAMPLE_PROMPTS: Record<Lang, Array<{ label: string; grade: string; prompt: string }>> = {
  vi: [
    {
      label: 'Hình học lớp 8',
      grade: 'Lớp 8',
      prompt:
        'Cho tam giác ABC cân tại A, đường cao AH. Gọi M là trung điểm của AC. Làm sao em bắt đầu chứng minh HM = 1/2 AC?',
    },
    {
      label: 'Phương trình lớp 9',
      grade: 'Lớp 9',
      prompt:
        'Tìm tham số m để phương trình x² - 2(m+1)x + m² = 0 có hai nghiệm phân biệt x₁, x₂ thỏa mãn x₁² + x₂² = 12. Em nên đặt điều kiện gì trước tiên?',
    },
    {
      label: 'Số học tư duy lớp 5',
      grade: 'Lớp 5',
      prompt:
        'Tổng số bi của An và Bình là 54 viên. Nếu An cho Bình 6 viên thì số bi của An vẫn nhiều hơn Bình 4 viên. Hướng dẫn em vẽ sơ đồ đoạn thẳng nhé.',
    },
    {
      label: 'Kiểm tra bước giải lớp 12',
      grade: 'Lớp 12',
      prompt:
        'Em giải bất phương trình log₂(x - 1) < 3 ra kết quả x < 9 nhưng bị trừ điểm. Em bị thiếu bước tư duy nào ạ?',
    },
  ],
  en: [
    {
      label: 'Grade 8 Geometry',
      grade: 'Grade 8',
      prompt:
        'In triangle ABC isosceles at A with altitude AH, M is the midpoint of AC. How should I begin proving HM = 1/2 AC?',
    },
    {
      label: 'Grade 9 Quadratics',
      grade: 'Grade 9',
      prompt:
        'Find m so that x² - 2(m+1)x + m² = 0 has two distinct real roots satisfying x₁² + x₂² = 12. What condition must I verify first?',
    },
    {
      label: 'Grade 5 Bar Model',
      grade: 'Grade 5',
      prompt:
        'An and Binh have 54 marbles together. After An gives Binh 6 marbles, An still has 4 more than Binh. Guide me to model this visually.',
    },
    {
      label: 'Grade 12 Error Check',
      grade: 'Grade 12',
      prompt:
        'I solved log₂(x - 1) < 3 and wrote x < 9, but lost points. What logical constraint did I miss?',
    },
  ],
};

const GRADES_VI = ['Lớp 4', 'Lớp 5', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12'];
const GRADES_EN = [
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
];

const GOALS_VI = [
  'Lấp lỗ hổng kiến thức & lấy lại gốc',
  'Bứt phá điểm 9+ và tự tin chứng minh',
  'Ôn thi vào lớp 10 Chuyên / Công lập top đầu',
  'Luyện thi THPT Quốc gia mục tiêu 9+',
];

const GOALS_EN = [
  'Close foundational gaps & rebuild confidence',
  'Reach 9+ scores with independent proof skills',
  'Prepare for selective Grade 10 entrance exams',
  'Master National High School Exam (9+ target)',
];

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function MathTutorWorkspace({ lang, onApplyRecommendedPackage }: MathTutorWorkspaceProps) {
  const [studioTab, setStudioTab] = useState<StudioTab>('tutor');
  const [mode, setMode] = useState<TutorMode>('socratic');
  const [hintStep, setHintStep] = useState<1 | 2 | 3>(1);
  const [tutorGrade, setTutorGrade] = useState<string>(lang === 'vi' ? 'Lớp 8' : 'Grade 8');
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState<AttachedImage | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([
    {
      id: 'welcome-msg',
      role: 'model',
      timestamp: nowTimeLabel(),
      text:
        lang === 'vi'
          ? 'Chào em! Thầy là Gia sư AI Toán Học Khai Sáng, trực tuyến hỗ trợ 24/7.\n\n1. Em có thể gõ đề bài, chọn đề mẫu hoặc tải ảnh chụp bài tập Toán lên.\n2. Ở chế độ Gợi mở Socratic, em sẽ đi qua 3 nấc tư duy (Giả thiết → Chiến lược → Kiểm chứng) để tự tìm ra lời giải mà không bị ỷ lại.\n\nEm muốn bắt đầu với bài Toán nào hôm nay?'
          : 'Hello! I am the Toán Học Khai Sáng 24/7 AI Math Tutor.\n\n1. Type a problem, choose a starter, or upload a photo of your math exercise.\n2. In Socratic Mode, progress across 3 scaffolding tiers (Givens → Strategy → Verification) to solve independently.\n\nWhich math problem shall we work on today?',
    },
  ]);
  const [isSending, setIsSending] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [lastEngineMeta, setLastEngineMeta] = useState<{
    engine: 'deterministic_core' | 'ai_enhanced';
    latencyMs?: number;
    fallbackNotice?: string;
  } | null>(null);

  // Right Control Deck: AI Automated Study Roadmap state
  const [diagGrade, setDiagGrade] = useState<string>(lang === 'vi' ? 'Lớp 8' : 'Grade 8');
  const [diagGoal, setDiagGoal] = useState<string>(lang === 'vi' ? GOALS_VI[1] : GOALS_EN[1]);
  const [weakTopic, setWeakTopic] = useState<string>(
    lang === 'vi' ? 'Hình học chứng minh & biến đổi phương trình' : 'Geometric proofs & algebraic transformations'
  );
  const [hoursPerWeek, setHoursPerWeek] = useState<number>(6);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [plan, setPlan] = useState<DiagnosticPlan | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending]);

  function handleSelectImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setTutorError(null);

    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setTutorError(
        lang === 'vi'
          ? 'Chỉ hỗ trợ ảnh chụp định dạng PNG, JPG hoặc WebP.'
          : 'Only PNG, JPG, or WebP images are supported.'
      );
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setTutorError(
        lang === 'vi'
          ? 'Ảnh đề bài cần nhỏ hơn 4MB để tải nhanh trên di động.'
          : 'Problem photo must be under 4MB.'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      if (base64) {
        setAttachedImage({
          name: file.name,
          mimeType: file.type,
          base64,
          previewUrl: result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function sendTutorMessage(
    customText?: string,
    overrideGrade?: string,
    overrideHintStep?: 1 | 2 | 3
  ) {
    const textToSend = (customText ?? input).trim();
    const currentImage = customText ? null : attachedImage;
    if ((!textToSend && !currentImage) || isSending) return;

    const activeGrade = overrideGrade ?? tutorGrade;
    if (overrideGrade) setTutorGrade(overrideGrade);
    const targetStep = overrideHintStep ?? hintStep;
    if (overrideHintStep) setHintStep(overrideHintStep);

    const displayUserText = currentImage
      ? `${textToSend || (lang === 'vi' ? 'Nhờ thầy đọc đề bài trong ảnh này và gợi mở giúp em.' : 'Please read the math problem in this photo and guide me.')}\n[${lang === 'vi' ? 'Đính kèm ảnh' : 'Attached photo'}: ${currentImage.name}]`
      : textToSend;

    const userMsg: TutorMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: displayUserText,
      timestamp: nowTimeLabel(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setAttachedImage(null);
    setTutorError(null);
    setIsSending(true);

    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== 'welcome-msg')
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          mode,
          grade: activeGrade,
          hintStep: targetStep,
          lang,
          image: currentImage
            ? { mimeType: currentImage.mimeType, base64: currentImage.base64 }
            : undefined,
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        error?: string;
        engine?: 'deterministic_core' | 'ai_enhanced';
        latencyMs?: number;
        fallbackNotice?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(
          data.error ||
            (lang === 'vi'
              ? 'Không thể nhận phản hồi từ Gia sư Toán.'
              : 'Could not receive a response from the Math Tutor.')
        );
      }

      if (data.engine) {
        setLastEngineMeta({
          engine: data.engine,
          latencyMs: data.latencyMs,
          fallbackNotice: data.fallbackNotice,
        });
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply as string,
          timestamp: nowTimeLabel(),
        },
      ]);
    } catch (err: unknown) {
      setTutorError(err instanceof Error ? err.message : 'Lỗi kết nối.');
    } finally {
      setIsSending(false);
    }
  }

  function handleResetChat() {
    setTutorError(null);
    setHintStep(1);
    setAttachedImage(null);
    setMessages([
      {
        id: 'welcome-msg',
        role: 'model',
        timestamp: nowTimeLabel(),
        text:
          lang === 'vi'
            ? 'Phiên học mới đã sẵn sàng ở Nấc gợi ý 1/3. Em hãy nhập bài Toán hoặc tải ảnh chụp đề bài lên để thầy cùng phân tích nhé.'
            : 'Fresh session ready at Scaffolding Tier 1/3. Type a math problem or upload a photo to begin.',
      },
    ]);
  }

  async function handleGenerateRoadmap(e: React.FormEvent) {
    e.preventDefault();
    if (isGeneratingPlan) return;
    setPlanError(null);
    setIsGeneratingPlan(true);

    try {
      const res = await fetch('/api/diagnostic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade: diagGrade,
          goal: diagGoal,
          weakTopic: weakTopic.trim() || (lang === 'vi' ? 'Tư duy chứng minh tổng hợp' : 'General proof skills'),
          hoursPerWeek,
          lang,
        }),
      });
      const data = (await res.json()) as DiagnosticPlan & { error?: string };
      if (!res.ok || !data.weeks) {
        throw new Error(
          data.error ||
            (lang === 'vi'
              ? 'Không thể khởi tạo lộ trình tự động.'
              : 'Unable to generate automated roadmap.')
        );
      }
      setPlan(data);
    } catch (err: unknown) {
      setPlanError(err instanceof Error ? err.message : 'Lỗi tạo lộ trình.');
    } finally {
      setIsGeneratingPlan(false);
    }
  }

  const gradeOptions = lang === 'vi' ? GRADES_VI : GRADES_EN;
  const goalOptions = lang === 'vi' ? GOALS_VI : GOALS_EN;
  const hasRealExchange = messages.length > 1;

  return (
    <section
      id="gia-su-ai"
      className="py-16 lg:py-24 bg-[#0F2D52] text-white border-y border-white/10"
      aria-labelledby="tutor-section-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-3xl mb-10 lg:mb-12">
          <p className="text-xs font-medium tracking-wide text-slate-300 mb-3">
            {lang === 'vi'
              ? 'Phòng Tự Học Toán 24/7 · Đọc ảnh đề bài · Mô phỏng trực quan · Test tư duy 3 câu'
              : '24/7 Smart Math Studio · Photo Reading · Visual Simulation · 3-Question Diagnostic'}
          </p>
          <h2
            id="tutor-section-heading"
            className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight"
          >
            {lang === 'vi'
              ? 'Trải nghiệm thực tế trước khi đăng ký học'
              : 'Experience our pedagogy firsthand before enrolling'}
          </h2>
          <p className="mt-4 text-slate-300 text-base leading-relaxed">
            {lang === 'vi'
              ? 'Học sinh thử hỏi Gia sư AI 24/7 bằng chữ hoặc ảnh chụp đề bài theo thang gợi ý 3 nấc, thực hành Kịch bản giảng 3D, Đồ thị đạo hàm f(x) ↔ f′(x), Tích phân lát cắt 3D, hoặc làm bài Test tư duy nhanh 3 câu để nhận chẩn đoán ngay lập tức.'
              : 'Try our photo-enabled 24/7 Socratic AI across 3 hint tiers, explore synchronized 3D geometry scripts, f(x) ↔ f′(x) derivative graphs, and 3D integral slicers, or take the 3-question diagnostic.'}
          </p>
        </div>

        {/* Two-Zone Educational Sandbox: Left 7 cols Unified Interactive Stage + Right 5 cols Roadmap Deck */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* LEFT ZONE: Unified 3-Mode Learning Stage (7 cols) */}
          <div className="lg:col-span-7 flex flex-col bg-[#10233C] border border-white/12 rounded-xl overflow-hidden">
            {/* Primary 3-Tab Studio Switcher */}
            <div className="p-3 sm:p-4 border-b border-white/10 bg-[#0F2D52] flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label={lang === 'vi' ? 'Chế độ phòng tự học' : 'Study studio modes'}
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={studioTab === 'tutor'}
                  onClick={() => setStudioTab('tutor')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    studioTab === 'tutor'
                      ? 'bg-[#C8102E] text-white'
                      : 'bg-[#10233C] text-slate-300 hover:text-white border border-white/10'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Gia sư AI 24/7' : '24/7 AI Tutor'}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={studioTab === 'simulator'}
                  onClick={() => setStudioTab('simulator')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    studioTab === 'simulator'
                      ? 'bg-[#C8102E] text-white'
                      : 'bg-[#10233C] text-slate-300 hover:text-white border border-white/10'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Mô phỏng Đồ thị & Hình' : 'Visual Math Lab'}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={studioTab === 'quiz'}
                  onClick={() => setStudioTab('quiz')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    studioTab === 'quiz'
                      ? 'bg-[#C8102E] text-white'
                      : 'bg-[#10233C] text-slate-300 hover:text-white border border-white/10'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Test Tư Duy 3 Câu' : '3-Q Quick Test'}</span>
                </button>
              </div>
            </div>

            {studioTab === 'simulator' && <MathVisualSimulator lang={lang} />}

            {studioTab === 'quiz' && (
              <QuickThinkingTest
                lang={lang}
                onSendDiagnosticToBooking={onApplyRecommendedPackage}
              />
            )}

            {studioTab === 'tutor' && (
              <>
                {/* Tutor Controls: Mode + Grade + Reset */}
                <div className="px-4 sm:px-5 py-3 border-b border-white/10 bg-[#0D1E34] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0F2D52] border border-white/10 rounded-lg">
                    {(
                      [
                        { id: 'socratic', vi: 'Gợi mở Socratic', en: 'Socratic' },
                        { id: 'verify', vi: 'Soi lỗi sai', en: 'Verify Work' },
                        { id: 'concept', vi: 'Bản chất', en: 'Intuition' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setMode(item.id)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          mode === item.id
                            ? 'bg-white text-[#0F2D52]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {lang === 'vi' ? item.vi : item.en}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label htmlFor="tutor-grade-select" className="sr-only">
                      {lang === 'vi' ? 'Chọn khối lớp' : 'Select grade'}
                    </label>
                    <select
                      id="tutor-grade-select"
                      value={tutorGrade}
                      onChange={(e) => setTutorGrade(e.target.value)}
                      className="h-8 px-2.5 rounded-md bg-[#0F2D52] border border-white/15 text-xs font-medium text-white focus:border-[#C8102E] focus:outline-none"
                    >
                      {gradeOptions.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleResetChat}
                      className="h-8 px-2.5 rounded-md border border-white/15 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'vi' ? 'Mới' : 'Reset'}</span>
                    </button>
                  </div>
                </div>

                {/* 3-Tier Socratic Scaffolding Ladder */}
                {mode === 'socratic' && (
                  <div className="px-4 sm:px-5 py-2.5 border-b border-white/10 bg-[#0F2D52] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-400">
                      {lang === 'vi' ? 'Thang gợi ý Socratic:' : 'Scaffolding Ladder:'}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { step: 1 as const, vi: 'Nấc 1 · Giả thiết', en: 'Tier 1 · Givens' },
                          { step: 2 as const, vi: 'Nấc 2 · Chiến lược', en: 'Tier 2 · Strategy' },
                          { step: 3 as const, vi: 'Nấc 3 · Kiểm chứng', en: 'Tier 3 · Verify' },
                        ] as const
                      ).map((tier) => (
                        <button
                          key={tier.step}
                          type="button"
                          onClick={() => setHintStep(tier.step)}
                          className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            hintStep === tier.step
                              ? 'bg-[#C8102E] text-white font-semibold'
                              : hintStep > tier.step
                              ? 'bg-white/15 text-white'
                              : 'bg-[#10233C] text-slate-400 hover:text-slate-200 border border-white/10'
                          }`}
                        >
                          {lang === 'vi' ? tier.vi : tier.en}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Conversation Viewport */}
                <div
                  ref={scrollRef}
                  className="flex-1 min-h-[300px] max-h-[390px] overflow-y-auto p-4 sm:p-5 space-y-4"
                >
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1.5 font-mono tabular-nums">
                        <span>
                          {msg.role === 'user'
                            ? lang === 'vi'
                              ? 'Học sinh'
                              : 'Student'
                            : lang === 'vi'
                            ? 'Gia sư Khai Sáng'
                            : 'Khai Sáng Tutor'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{msg.timestamp}</span>
                      </div>
                      <div
                        className={`max-w-[92%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                          msg.role === 'user'
                            ? 'bg-white text-[#0F2D52] font-medium'
                            : 'bg-[#0F2D52] border border-white/12 text-slate-100'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  ))}

                  {/* 1-Click Unlock Next Scaffolding Tier */}
                  {mode === 'socratic' && hasRealExchange && !isSending && hintStep < 3 && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const nextStep = (hintStep + 1) as 2 | 3;
                          sendTutorMessage(
                            nextStep === 2
                              ? lang === 'vi'
                                ? 'Em đã đọc kỹ giả thiết rồi. Thầy mở giúp em Nấc gợi ý 2 (chiến lược / đường phụ) nhé.'
                                : 'I reviewed the givens. Please unlock Tier 2 (strategy / auxiliary step).'
                              : lang === 'vi'
                              ? 'Em muốn mở Nấc 3 để kiểm chứng lại toàn bộ lời giải chuẩn và bài học rút ra ạ.'
                              : 'Please unlock Tier 3 to verify the complete solution and key takeaway.',
                            undefined,
                            nextStep
                          );
                        }}
                        className="px-3.5 py-2 rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 text-xs font-medium text-white transition-colors inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span>
                          {hintStep === 1
                            ? lang === 'vi'
                              ? 'Mở Nấc 2: Gợi ý chiến lược & đường phụ'
                              : 'Unlock Tier 2: Strategy & Auxiliary Hint'
                            : lang === 'vi'
                            ? 'Mở Nấc 3: Kiểm chứng & Chốt lời giải chuẩn'
                            : 'Unlock Tier 3: Full Verification & Takeaway'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {isSending && (
                    <div className="flex items-center gap-2.5 text-xs text-slate-300 py-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#E8455E]" aria-hidden="true" />
                      <span>
                        {lang === 'vi'
                          ? 'Gia sư đang đọc đề và chuẩn bị gợi mở...'
                          : 'Reading problem and preparing Socratic hint...'}
                      </span>
                    </div>
                  )}

                  {tutorError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#C8102E]/15 border border-[#C8102E]/40 text-xs text-red-100"
                    >
                      <AlertCircle className="w-4 h-4 text-[#FF6B81] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{tutorError}</span>
                    </div>
                  )}
                </div>

                {/* Engine Provenance Bar */}
                {lastEngineMeta && (
                  <div className="px-4 sm:px-5 py-1.5 border-t border-white/10 bg-[#0B1A2D] flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      {lastEngineMeta.engine === 'ai_enhanced' ? (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                          <span>{lang === 'vi' ? 'Nguồn: AI tăng cường (Backend bật)' : 'Engine: Optional AI Enhanced'}</span>
                        </>
                      ) : (
                        <>
                          <Cpu className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                          <span>{lang === 'vi' ? 'Nguồn: Động cơ Toán thuần 100%' : 'Engine: 100% Deterministic Core'}</span>
                        </>
                      )}
                    </span>
                    <span className="tabular-nums text-slate-400">
                      {typeof lastEngineMeta.latencyMs === 'number'
                        ? `${lastEngineMeta.latencyMs.toFixed(2)} ms`
                        : ''}
                      {lastEngineMeta.fallbackNotice ? ` · ${lastEngineMeta.fallbackNotice}` : ''}
                    </span>
                  </div>
                )}

                {/* Quick Problem Starters */}
                <div className="px-4 sm:px-5 py-2.5 border-t border-white/10 bg-[#0D1E34]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-slate-400">
                      {lang === 'vi' ? 'Đề mẫu:' : 'Samples:'}
                    </span>
                    {SAMPLE_PROMPTS[lang].map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        disabled={isSending}
                        onClick={() => sendTutorMessage(sample.prompt, sample.grade, 1)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-200 bg-[#0F2D52] border border-white/15 rounded-md hover:border-white/40 hover:text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Attached Photo Preview Bar */}
                {attachedImage && (
                  <div className="px-4 sm:px-5 py-2.5 bg-[#0F2D52] border-t border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={attachedImage.previewUrl}
                        alt={attachedImage.name}
                        className="w-10 h-10 rounded object-cover border border-white/20 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate">{attachedImage.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {lang === 'vi'
                            ? 'Ảnh đề bài sẵn sàng gửi cho Gia sư AI đọc'
                            : 'Math problem photo ready for AI analysis'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachedImage(null)}
                      aria-label="Remove attached image"
                      className="w-8 h-8 rounded-md hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Input Form + Multimodal Photo Upload */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendTutorMessage();
                  }}
                  className="p-4 border-t border-white/10 bg-[#0F2D52] flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSelectImage}
                    className="hidden"
                    aria-label={lang === 'vi' ? 'Tải ảnh đề bài Toán' : 'Upload math problem photo'}
                  />
                  <div className="flex items-center gap-2 flex-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isSending}
                      title={lang === 'vi' ? 'Tải ảnh chụp đề bài Toán' : 'Upload problem photo'}
                      className="min-h-[44px] px-3 rounded-lg bg-[#10233C] border border-white/15 hover:border-white/40 text-slate-200 hover:text-white text-xs font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" aria-hidden="true" />
                      <span className="hidden sm:inline">{lang === 'vi' ? 'Ảnh đề' : 'Photo'}</span>
                    </button>

                    <label htmlFor="tutor-input" className="sr-only">
                      {lang === 'vi' ? 'Nhập bài Toán hoặc câu hỏi của em' : 'Enter your math problem'}
                    </label>
                    <input
                      id="tutor-input"
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      maxLength={1500}
                      placeholder={
                        lang === 'vi'
                          ? 'Nhập đề bài, bước làm dở hoặc tải ảnh chụp đề...'
                          : 'Type a problem, your current step, or attach a photo...'
                      }
                      className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-[#10233C] border border-white/15 text-sm text-white placeholder:text-slate-400 focus:border-[#C8102E] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSending || (!input.trim() && !attachedImage)}
                    className="min-h-[44px] px-5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-50 text-white text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{lang === 'vi' ? 'Gửi bài' : 'Ask Tutor'}</span>
                    <Send className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>
              </>
            )}
          </div>

          {/* RIGHT ZONE: Automated 4-Week Study Roadmap Deck (5 cols) */}
          <div className="lg:col-span-5 flex flex-col bg-white text-[#0F2D52] rounded-xl border border-slate-200 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {lang === 'vi' ? 'Tự động hóa học thuật AI' : 'AI Academic Automation'}
                </p>
                <h3 className="text-lg font-bold text-[#0F2D52] mt-1">
                  {lang === 'vi' ? 'Tạo lộ trình 4 tuần tự động' : 'Generate 4-Week Study Roadmap'}
                </h3>
              </div>
              <SlidersHorizontal className="w-5 h-5 text-[#0F2D52] shrink-0 mt-1" strokeWidth={1.75} aria-hidden="true" />
            </div>

            <form onSubmit={handleGenerateRoadmap} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="diag-grade" className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                    {lang === 'vi' ? 'Khối lớp hiện tại' : 'Current Grade'}
                  </label>
                  <select
                    id="diag-grade"
                    value={diagGrade}
                    onChange={(e) => setDiagGrade(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0F2D52] focus:border-[#0F2D52] focus:outline-none"
                  >
                    {gradeOptions.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="diag-goal" className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                    {lang === 'vi' ? 'Mục tiêu ưu tiên' : 'Primary Goal'}
                  </label>
                  <select
                    id="diag-goal"
                    value={diagGoal}
                    onChange={(e) => setDiagGoal(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0F2D52] focus:border-[#0F2D52] focus:outline-none"
                  >
                    {goalOptions.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="diag-topic" className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                  {lang === 'vi' ? 'Chuyên đề con hay gặp khó khăn' : 'Topics needing the most clarity'}
                </label>
                <input
                  id="diag-topic"
                  type="text"
                  maxLength={120}
                  value={weakTopic}
                  onChange={(e) => setWeakTopic(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0F2D52] focus:border-[#0F2D52] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="diag-hours" className="text-xs font-semibold text-[#0F2D52]">
                    {lang === 'vi' ? 'Thời lượng tự học mỗi tuần' : 'Weekly self-study budget'}
                  </label>
                  <span className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums">
                    {hoursPerWeek} {lang === 'vi' ? 'giờ / tuần' : 'hrs / week'}
                  </span>
                </div>
                <input
                  id="diag-hours"
                  type="range"
                  min={2}
                  max={14}
                  step={1}
                  value={hoursPerWeek}
                  onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                  className="w-full accent-[#C8102E] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-500 tabular-nums mt-1">
                  <span>2h</span>
                  <span>6h</span>
                  <span>10h</span>
                  <span>14h</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={isGeneratingPlan}
                className="w-full min-h-[44px] px-5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {isGeneratingPlan ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Đang phân tích lộ trình...' : 'Building roadmap...'}</span>
                  </>
                ) : (
                  <span>{lang === 'vi' ? 'Phân tích & Lập lộ trình 4 tuần' : 'Generate 4-Week Plan'}</span>
                )}
              </button>
            </form>

            {planError && (
              <div
                role="alert"
                className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{planError}</span>
              </div>
            )}

            {/* Output Area */}
            <div className="mt-5 pt-5 border-t border-slate-200 flex-1 flex flex-col">
              {!plan ? (
                <div className="flex-1 flex flex-col justify-center bg-[#F8FAFC] border border-slate-200 rounded-lg p-4">
                  <p className="text-sm font-semibold text-[#0F2D52]">
                    {lang === 'vi' ? 'Lộ trình cá nhân hóa sẽ hiển thị tại đây' : 'Your personalized 4-week plan appears here'}
                  </p>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {lang === 'vi'
                      ? 'Hệ thống AI sẽ phân chia trọng tâm từng tuần, định lượng bài luyện và gợi ý đúng nhóm lớp phù hợp nhất với trình độ của học sinh.'
                      : 'AI structures weekly priorities, practice quotas, and matches the student to the ideal cohort level.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-[#C8102E] mb-1">
                      {lang === 'vi' ? 'Đánh giá nhanh' : 'Diagnostic Summary'}
                    </p>
                    <p className="text-xs text-slate-700 leading-relaxed">{plan.summary}</p>
                  </div>

                  <div className="divide-y divide-slate-200 border-y border-slate-200">
                    {plan.weeks.slice(0, 4).map((w) => (
                      <div key={w.weekNumber} className="py-2.5 flex items-start gap-3">
                        <span className="font-mono text-xs font-semibold text-[#0F2D52] tabular-nums shrink-0 mt-0.5">
                          {lang === 'vi' ? `T0${w.weekNumber}` : `W0${w.weekNumber}`}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0F2D52]">{w.focusTitle}</p>
                          <p className="text-xs text-slate-600 mt-0.5">{w.coreSkill}</p>
                          <p className="text-[11px] font-mono text-slate-500 mt-1">{w.practiceQuota}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-start gap-2 text-xs text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-[#0F2D52] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{plan.expectedOutcome}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onApplyRecommendedPackage(
                        plan.recommendedPackageId,
                        diagGrade,
                        `${diagGoal} — ${weakTopic} (${hoursPerWeek}h/tuần)`
                      )
                    }
                    className="w-full min-h-[42px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>
                      {lang === 'vi'
                        ? 'Chuyển lộ trình này vào Đặt lịch 1-1'
                        : 'Attach Plan to 1-on-1 Booking'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
