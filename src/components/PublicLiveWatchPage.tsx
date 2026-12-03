import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  EyeOff,
  Gift,
  MessageSquare,
  Radio,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Users,
  Youtube,
} from 'lucide-react';
import { Mafs, Coordinates, Plot, Point, Line } from 'mafs';
import { SocialShareKitModal, type SocialSharePayload } from './SocialShareKitModal';
import { INITIAL_ZPD_BOARDS } from '../data/zpdClassroomData';
import type { SanitizedCleanStageState } from '../core/domain/stageSanitizer';

interface PublicLiveSession {
  sessionId: string;
  title: string;
  teacherName: string;
  gradeLabel: string;
  topicSummary: string;
  isLive: boolean;
  viewerCount?: number;
  hideStudentsEnforced: boolean;
  sharePolicy: 'locked' | 'public_watch' | 'public_affiliate';
  playbackHlsUrl: string;
  playbackIframeUrl?: string;
  youtubeLiveUrl: string;
  facebookLiveUrl: string;
  tiktokLiveUrl?: string;
  zaloOaUrl: string;
}

type WatchSourceTab = 'cloudflare_stream' | 'youtube' | 'facebook' | 'tiktok';

interface ChatMsg {
  id: string;
  authorName: string;
  authorRole: 'guest' | 'parent' | 'student' | 'teacher';
  refCode?: string;
  text: string;
  pinned?: boolean;
  createdAt: string;
}

interface PublicLiveWatchPageProps {
  refCode?: string | null;
  onBackToHome: () => void;
  onStartZpdTest: () => void;
}

function getYoutubeEmbedSrc(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace(/^\/+/, '');
      return id ? `https://www.youtube.com/embed/${id}?autoplay=0&rel=0` : null;
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}?autoplay=0&rel=0`;
    }
  } catch {
    // non-embeddable channel URL
  }
  return null;
}

function parseLiveUrlContext(): { initialTab: 'video' | 'sandbox'; roomId: string } {
  if (typeof window === 'undefined') {
    return { initialTab: 'video', roomId: 'tks-zpd-room-1' };
  }
  const searchParams = new URLSearchParams(window.location.search);
  const hash = window.location.hash;
  const qIdx = hash.indexOf('?');
  const hashParams = qIdx !== -1 ? new URLSearchParams(hash.slice(qIdx + 1)) : new URLSearchParams();
  const mode = (searchParams.get('mode') || hashParams.get('mode') || '').trim().toLowerCase();
  const room = (
    searchParams.get('roomId') ||
    searchParams.get('room') ||
    hashParams.get('roomId') ||
    hashParams.get('room') ||
    'tks-zpd-room-1'
  )
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);

  return {
    initialTab: mode === 'sandbox' ? 'sandbox' : 'video',
    roomId: room || 'tks-zpd-room-1',
  };
}

interface SandboxQuickCheckResult {
  tier: 'green_mastery' | 'yellow_zpd' | 'red_foundation';
  headline: string;
  explanation: string;
  suggestedGradeNote: string;
  latencyMs: number;
}

/**
 * 100% Pure-Code ZPD Quick Diagnostic Evaluator (< 5ms, 0 LLM dependency).
 */
function evaluateSandboxZpdQuickCheck(
  rawAnswer: string,
  expectedValue: number,
  questionSummary: string
): SandboxQuickCheckResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const cleaned = rawAnswer.trim().replace(/,/g, '.').replace(/\s+/g, '');
  const parsed = Number(cleaned);
  const elapsed = Math.max(
    1,
    Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0)
  );

  if (!cleaned || Number.isNaN(parsed)) {
    return {
      tier: 'red_foundation',
      headline: 'Chưa nhận diện được giá trị số — Bắt đầu từ Bước 1 ZPD',
      explanation:
        'Hãy thử thay trực tiếp giá trị x vào công thức hoặc kéo thanh trượt trên đồ thị để quan sát tung độ giao điểm trước khi nhập số.',
      suggestedGradeNote: `[Sandbox ZPD · Chưa hoàn tất] ${questionSummary} — Cần đánh giá nền tảng đại số & đồ thị.`,
      latencyMs: elapsed,
    };
  }

  const diff = Math.abs(parsed - expectedValue);
  if (diff <= 0.05) {
    return {
      tier: 'green_mastery',
      headline: 'Xuất sắc! Đạt Vùng Độc Lập (Xanh) — Hiểu đúng bản chất biến thiên',
      explanation: `Đáp án ${parsed} hoàn toàn chính xác (= ${expectedValue}). Con có nền tảng tư duy hàm số rất tốt, phù hợp lộ trình nâng cao & liên thông xuyên cấp.`,
      suggestedGradeNote: `[Sandbox ZPD · Xanh Độc lập] Trả lời đúng ngay câu ${questionSummary} (Đáp án ${parsed}).`,
      latencyMs: elapsed,
    };
  }

  if (diff <= 2 || Math.abs(parsed + expectedValue) <= 0.05) {
    return {
      tier: 'yellow_zpd',
      headline: 'Đang ở Vùng Phát Triển Gần (ZPD Vàng) — Gần chạm đích!',
      explanation:
        Math.abs(parsed + expectedValue) <= 0.05
          ? `Con nhập ${parsed} (ngược dấu với đáp án đúng ${expectedValue}). Chỉ cần rà soát lại quy tắc dấu khi tính hệ số góc/tung độ là bứt phá ngay!`
          : `Con nhập ${parsed}, rất sát với đáp án đúng ${expectedValue}. Gợi ý: Kiểm tra lại bước nhân hệ số a với x rồi cộng tung độ gốc b.`,
      suggestedGradeNote: `[Sandbox ZPD · Vàng ZPD] Trả lời sát (${parsed} vs ${expectedValue}) câu ${questionSummary} — Phù hợp kèm rèn chắc lỗi dấu & biến đổi.`,
      latencyMs: elapsed,
    };
  }

  return {
    tier: 'red_foundation',
    headline: 'Cần củng cố nền tảng trực quan (Trạm Khởi động ZPD)',
    explanation: `Kết quả đúng là ${expectedValue} (con nhập ${parsed}). Hãy thử kéo thanh trượt đồ thị ngay bên trên để thấy trực quan điểm cắt trục và độ dốc của đường thẳng!`,
    suggestedGradeNote: `[Sandbox ZPD · Cần củng cố] Nhập ${parsed} (đúng ${expectedValue}) câu ${questionSummary} — Đề xuất đánh giá lỗ hổng nền tảng 1-1.`,
    latencyMs: elapsed,
  };
}

export function PublicLiveWatchPage({
  refCode,
  onBackToHome,
  onStartZpdTest,
}: PublicLiveWatchPageProps) {
  const initialUrlCtx = useMemo(() => parseLiveUrlContext(), []);
  const [mainTab, setMainTab] = useState<'video' | 'sandbox'>(initialUrlCtx.initialTab);
  const [sandboxRoomId] = useState<string>(initialUrlCtx.roomId);

  const [session, setSession] = useState<PublicLiveSession | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [totalLeads, setTotalLeads] = useState<number>(0);

  // Read-only Clean Stage snapshot hydrated into LOCAL-ONLY Sandbox controls (never writes back!)
  const [stageSnapshot, setStageSnapshot] = useState<SanitizedCleanStageState | null>(null);
  const [sandboxSlope, setSandboxSlope] = useState<number>(1.5);
  const [sandboxIntercept, setSandboxIntercept] = useState<number>(1);
  const [sandboxTangentX, setSandboxTangentX] = useState<number>(1);
  const [sandboxSliceRatio, setSandboxSliceRatio] = useState<number>(0.5);
  const [sandboxHydratedOnce, setSandboxHydratedOnce] = useState<boolean>(false);
  const [sandboxAnswerInput, setSandboxAnswerInput] = useState<string>('');
  const [sandboxResult, setSandboxResult] = useState<SandboxQuickCheckResult | null>(null);
  const leadNameInputRef = useRef<HTMLInputElement | null>(null);

  const [chatAuthor, setChatAuthor] = useState('');
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadGrade, setLeadGrade] = useState('Lớp 9');
  const [leadNote, setLeadNote] = useState('');
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadSuccess, setLeadSuccess] = useState<string | null>(null);
  const [sharePayload, setSharePayload] = useState<SocialSharePayload | null>(null);
  const [streamIframeFallback, setStreamIframeFallback] = useState<string>('');
  const [activeWatchSource, setActiveWatchSource] = useState<WatchSourceTab>('cloudflare_stream');

  const fetchWatchState = useCallback(async () => {
    try {
      const res = await fetch('/api/live-suite/watch/chat');
      if (res.ok) {
        const json = await res.json();
        setSession(json.activeSession);
        setMessages(Array.isArray(json.messages) ? json.messages : []);
        setTotalLeads(Number(json.totalLeads || 0));
      }
    } catch {
      // silent retry on next poll
    }
  }, []);

  const fetchStageSnapshot = useCallback(
    async (forceResetLocalSliders = false) => {
      try {
        const res = await fetch(
          `/api/zpd/stage-snapshot?roomId=${encodeURIComponent(sandboxRoomId)}`
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          stage?: SanitizedCleanStageState;
        };
        if (json?.ok && json.stage) {
          setStageSnapshot(json.stage);
          if (!sandboxHydratedOnce || forceResetLocalSliders) {
            setSandboxSlope(json.stage.slopeParam);
            setSandboxIntercept(json.stage.interceptParam);
            setSandboxTangentX(json.stage.tangentX);
            if (typeof json.stage.spatialGeometry?.sectionHeightRatio === 'number') {
              setSandboxSliceRatio(json.stage.spatialGeometry.sectionHeightRatio);
            }
            setSandboxHydratedOnce(true);
          }
        }
      } catch {
        // silent retry
      }
    },
    [sandboxRoomId, sandboxHydratedOnce]
  );

  useEffect(() => {
    void fetchWatchState();
    void fetchStageSnapshot(false);
    void fetch('/api/cloudflare/media/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        const iframe = cfg?.ids?.playbackUrls?.iframeUrl;
        if (typeof iframe === 'string' && iframe.startsWith('https://')) {
          setStreamIframeFallback(iframe);
        }
      })
      .catch(() => {});
    const id = window.setInterval(() => {
      void fetchWatchState();
      void fetchStageSnapshot(false);
    }, 4500);
    return () => window.clearInterval(id);
  }, [fetchWatchState, fetchStageSnapshot]);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    setSendingChat(true);
    try {
      const res = await fetch('/api/live-suite/watch/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session?.sessionId,
          authorName: chatAuthor.trim() || 'Phụ huynh theo dõi Live',
          authorRole: 'parent',
          refCode: refCode || undefined,
          text: chatText.trim(),
        }),
      });
      if (res.ok) {
        setChatText('');
        void fetchWatchState();
      }
    } finally {
      setSendingChat(false);
    }
  };

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() || !leadPhone.trim()) return;
    setLeadSubmitting(true);
    setLeadSuccess(null);
    try {
      const res = await fetch('/api/live-suite/watch/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session?.sessionId,
          parentName: leadName.trim(),
          phone: leadPhone.trim(),
          studentGrade: leadGrade,
          note: leadNote.trim() || 'Đăng ký học thử & đánh giá năng lực ZPD từ Trang Xem Live Công Khai.',
          refCode: refCode || undefined,
          utmSource: sandboxResult
            ? 'public_live_sandbox'
            : refCode
              ? 'parent_live_affiliate'
              : 'public_live_watch',
        }),
      });
      if (res.ok) {
        setLeadSuccess(
          refCode
            ? `Đã đăng ký thành công! Đã ghi nhận mã giới thiệu ${refCode} (tặng suất Đánh giá ZPD miễn phí & ưu đãi 10% học phí). Giáo vụ sẽ liên hệ Zalo trong 10 phút.`
            : 'Đã đăng ký thành công suất Đánh giá Năng lực ZPD miễn phí! Giáo vụ Toán Học Khai Sáng sẽ liên hệ Zalo ngay.'
        );
        setLeadName('');
        setLeadPhone('');
        setLeadNote('');
        void fetchWatchState();
      }
    } finally {
      setLeadSubmitting(false);
    }
  };

  const ytEmbed = session?.youtubeLiveUrl ? getYoutubeEmbedSrc(session.youtubeLiveUrl) : null;
  const cfStreamIframe = session?.playbackIframeUrl || streamIframeFallback;
  const currentWatchUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?watch=live${refCode ? `&ref=${encodeURIComponent(refCode)}` : ''}#live`
      : 'https://toankhaisang.app/#live';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex flex-col">
      {/* Slim Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#0F2D52] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="min-h-[36px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Trang chủ</span>
            </button>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold truncate">
                Toán Học Khai Sáng · Kênh Phát Trực Tiếp Công Khai
              </p>
              <p className="text-[11px] text-white/75 truncate hidden sm:block">
                Xem mượt ngay trong Zalo & Trình duyệt — Không cần đăng nhập
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setSharePayload({
                  kind: 'achievement',
                  title: session?.title || 'Buổi giảng trực tiếp Toán Học Khai Sáng (4 Bảng ZPD)',
                  subtitle: refCode
                    ? `Xem trực tiếp miễn phí (Mã giới thiệu ${refCode} · Tặng suất Test trình độ ZPD)`
                    : 'Xem trực tiếp phương pháp Vùng Phát Triển Gần (ZPD) — Ẩn 100% thông tin học sinh',
                  highlightStat: 'Xem ngay trên Zalo / Facebook / YouTube không cần cài app',
                  studentOrAuthorName: session?.teacherName || 'ThS. Nguyễn Minh Khôi',
                  gradeLabel: session?.gradeLabel || 'Lớp 4 Bảng ZPD',
                  shareUrl: currentWatchUrl,
                })
              }
              className="min-h-[36px] px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chia sẻ Zalo · FB</span>
            </button>
          </div>
        </div>
      </header>

      {/* Referral Attribution Welcome Banner */}
      {refCode && (
        <div className="bg-emerald-900 text-white border-b border-emerald-700">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Gift className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
              <span>
                Bạn đang xem buổi Live qua lời giới thiệu mã{' '}
                <strong className="font-mono text-amber-200">{refCode}</strong> — Tặng ngay{' '}
                <strong>1 suất Đánh giá năng lực ZPD miễn phí</strong> & ưu đãi 10% học phí khi đăng ký bên dưới.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 cols: Mode Switcher (Live Video vs Interactive ZPD Sandbox) + Stage + Chat */}
        <div className="lg:col-span-8 space-y-4">
          {/* Primary View Mode Tabs: Video Live vs Interactive ZPD Sandbox */}
          <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMainTab('video')}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  mainTab === 'video'
                    ? 'bg-[#0F2D52] text-white'
                    : 'text-[#0F2D52] hover:bg-slate-100'
                }`}
              >
                <Radio className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                <span>Xem Livestream Đa Kênh</span>
              </button>
              <button
                type="button"
                onClick={() => setMainTab('sandbox')}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  mainTab === 'sandbox'
                    ? 'bg-[#C8102E] text-white'
                    : 'bg-rose-50 text-[#C8102E] hover:bg-rose-100'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Thử tư duy ZPD cùng Thầy (Sandbox)</span>
              </button>
            </div>
            <span className="text-[11px] font-mono text-slate-500 px-2">
              Phòng đồng bộ: {sandboxRoomId} · Chỉ đọc (0 lộ dữ liệu HS)
            </span>
          </div>

          {mainTab === 'sandbox' ? (
            /* INTERACTIVE ZPD SANDBOX (READ-ONLY SYNC + LOCAL EXPLORATION + PURE-CODE QUICK CHECK) */
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="px-4 py-3 bg-[#0F2D52] text-white flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-300">
                    ZPD Interactive Sandbox · Code Thuần 100% (&lt; 5ms)
                  </p>
                  <h2 className="text-sm sm:text-base font-bold truncate">
                    {(() => {
                      const activeBoard =
                        INITIAL_ZPD_BOARDS.find((b) => b.id === stageSnapshot?.focusedBoardId) ||
                        INITIAL_ZPD_BOARDS[2];
                      return stageSnapshot?.bridgeActive
                        ? 'Liên thông Xuyên Cấp: Hệ số góc Đường thẳng & Tiếp tuyến Parabol'
                        : `${activeBoard.boardNumber} · ${activeBoard.topicVi}`;
                    })()}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchStageSnapshot(true)}
                  className="min-h-[34px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Đồng bộ lại theo bảng Thầy</span>
                </button>
              </div>

              <div className="p-4 space-y-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong>Không gian trải nghiệm cục bộ:</strong> Khán giả có thể tự kéo thanh trượt đồ thị &amp; mặt cắt ngay trên máy mình mà hoàn toàn không ảnh hưởng tới lớp học đang diễn ra của Thầy.
                  </span>
                </div>

                {/* Local Interactive Mafs Graph + Sliders */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-7 rounded-xl border border-slate-200 overflow-hidden bg-white">
                    <div className="px-3 py-2 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0F2D52]">
                        Đồ thị trực quan: y = {sandboxSlope.toFixed(1)}x {sandboxIntercept >= 0 ? '+' : '−'}{' '}
                        {Math.abs(sandboxIntercept).toFixed(1)} &amp; y = x²
                      </span>
                      <span className="font-mono text-[11px] text-[#C8102E] font-bold">
                        k = f&apos;({sandboxTangentX.toFixed(1)}) = {(2 * sandboxTangentX).toFixed(1)}
                      </span>
                    </div>
                    <Mafs height={270} viewBox={{ x: [-4, 4], y: [-3, 6] }}>
                      <Coordinates.Cartesian />
                      <Plot.OfX y={(x) => x * x} color="#0F2D52" />
                      <Plot.OfX y={(x) => sandboxSlope * x + sandboxIntercept} color="#059669" />
                      <Line.PointSlope
                        point={[sandboxTangentX, sandboxTangentX * sandboxTangentX]}
                        slope={2 * sandboxTangentX}
                        color="#C8102E"
                      />
                      <Point x={sandboxTangentX} y={sandboxTangentX * sandboxTangentX} color="#C8102E" />
                    </Mafs>
                  </div>

                  <div className="md:col-span-5 space-y-3 bg-[#F8FAFC] border border-slate-200 rounded-xl p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F2D52]">
                      <Sliders className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                      <span>Kéo thử tham số trực tiếp (Local Sandbox)</span>
                    </div>

                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between font-medium text-slate-700">
                        <span>Hệ số góc a (đường xanh):</span>
                        <span className="font-mono font-bold text-[#0F2D52]">{sandboxSlope.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={-3}
                        max={3}
                        step={0.5}
                        value={sandboxSlope}
                        onChange={(e) => setSandboxSlope(Number(e.target.value))}
                        className="w-full accent-[#0F2D52]"
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between font-medium text-slate-700">
                        <span>Tung độ gốc b:</span>
                        <span className="font-mono font-bold text-[#0F2D52]">{sandboxIntercept.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={-2}
                        max={4}
                        step={0.5}
                        value={sandboxIntercept}
                        onChange={(e) => setSandboxIntercept(Number(e.target.value))}
                        className="w-full accent-emerald-700"
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <div className="flex justify-between font-medium text-slate-700">
                        <span>Hoành độ tiếp điểm x₀ (parabol):</span>
                        <span className="font-mono font-bold text-[#C8102E]">{sandboxTangentX.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={-2}
                        max={2}
                        step={0.5}
                        value={sandboxTangentX}
                        onChange={(e) => setSandboxTangentX(Number(e.target.value))}
                        className="w-full accent-[#C8102E]"
                      />
                    </label>

                    <label className="block space-y-1 text-xs pt-1 border-t border-slate-200">
                      <div className="flex justify-between font-medium text-slate-700">
                        <span>Mặt cắt Hình chóp 3D (h/H):</span>
                        <span className="font-mono font-bold text-[#0F2D52]">
                          {Math.round(sandboxSliceRatio * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={0.9}
                        step={0.05}
                        value={sandboxSliceRatio}
                        onChange={(e) => setSandboxSliceRatio(Number(e.target.value))}
                        className="w-full accent-indigo-600"
                      />
                      <p className="text-[11px] text-slate-500">
                        Tỉ số diện tích thiết diện song song đáy: k² = {(sandboxSliceRatio * sandboxSliceRatio).toFixed(2)}
                      </p>
                    </label>
                  </div>
                </div>

                {/* 1-Question Pure-Code ZPD Quick Check */}
                {(() => {
                  const testX = 2;
                  const expectedY = Number((sandboxSlope * testX + sandboxIntercept).toFixed(2));
                  const questionSummary = `y = ${sandboxSlope.toFixed(1)}x ${sandboxIntercept >= 0 ? '+' : '-'} ${Math.abs(sandboxIntercept).toFixed(1)} tại x = ${testX}`;
                  return (
                    <div className="rounded-xl border border-[#0F2D52]/20 bg-[#F8FAFC] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                          <span>Thử nhanh 1 câu Chẩn đoán ZPD (Chấm tức thì bằng Code Thuần)</span>
                        </span>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold">
                          0 LLM · &lt; 5ms
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-[#0F2D52] font-medium">
                        Với đường thẳng màu xanh trên đồ thị{' '}
                        <strong className="font-mono">
                          y = {sandboxSlope.toFixed(1)}x {sandboxIntercept >= 0 ? '+' : '−'}{' '}
                          {Math.abs(sandboxIntercept).toFixed(1)}
                        </strong>
                        , khi <strong className="font-mono">x = {testX}</strong> thì tung độ{' '}
                        <strong className="font-mono">y</strong> bằng bao nhiêu?
                      </p>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setSandboxResult(
                            evaluateSandboxZpdQuickCheck(
                              sandboxAnswerInput,
                              expectedY,
                              questionSummary
                            )
                          );
                        }}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="text"
                          value={sandboxAnswerInput}
                          onChange={(e) => setSandboxAnswerInput(e.target.value)}
                          placeholder="Nhập giá trị y (ví dụ: 4)..."
                          className="flex-1 min-w-[180px] min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52] font-mono"
                        />
                        <button
                          type="submit"
                          className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#173D6E] text-white text-xs font-bold cursor-pointer"
                        >
                          Kiểm tra ZPD ngay
                        </button>
                      </form>

                      {sandboxResult && (
                        <div
                          className={`rounded-lg border p-3 space-y-2 text-xs ${
                            sandboxResult.tier === 'green_mastery'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                              : sandboxResult.tier === 'yellow_zpd'
                                ? 'bg-amber-50 border-amber-300 text-amber-950'
                                : 'bg-rose-50 border-rose-300 text-rose-950'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-bold">
                            <span>{sandboxResult.headline}</span>
                            <span className="font-mono text-[10px] opacity-75">
                              {sandboxResult.latencyMs}ms
                            </span>
                          </div>
                          <p className="leading-relaxed">{sandboxResult.explanation}</p>
                          <button
                            type="button"
                            onClick={() => {
                              setLeadNote(sandboxResult.suggestedGradeNote);
                              leadNameInputRef.current?.focus();
                              leadNameInputRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'center',
                              });
                            }}
                            className="min-h-[36px] px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Gắn kết quả ZPD này &amp; Nhận phiếu bài tập qua Zalo →</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
            /* Video Stage */
            <div className="bg-[#0A203C] rounded-xl overflow-hidden border border-slate-200 shadow-sm">
            <div className="px-4 py-2.5 bg-[#0F2D52] text-white flex flex-wrap items-center justify-between gap-2 text-xs border-b border-white/10">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold inline-flex items-center gap-1 ${
                    session?.isLive ? 'bg-[#C8102E] text-white' : 'bg-slate-600 text-white'
                  }`}
                >
                  <Radio className="w-3 h-3" aria-hidden="true" />
                  <span>{session?.isLive ? 'ĐANG PHÁT TRỰC TIẾP' : 'CHỜ PHÁT SÓNG'}</span>
                </span>
                {session?.isLive && typeof session.viewerCount === 'number' && session.viewerCount > 0 && (
                  <span className="font-mono text-[11px] text-sky-200 inline-flex items-center gap-1 tabular-nums">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{session.viewerCount} người đang xem</span>
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-semibold">
                <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Đã ẩn 100% camera & tên học sinh</span>
              </span>
            </div>

            {/* Multi-Platform Watch Source Switcher */}
            <div className="px-4 py-2 bg-[#0A2240] border-b border-white/10 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[11px] text-slate-300 font-medium mr-1">Nguồn phát:</span>
              {(
                [
                  { id: 'cloudflare_stream' as const, label: 'Cloudflare Stream (Trực tiếp)' },
                  { id: 'youtube' as const, label: 'YouTube Live' },
                  { id: 'facebook' as const, label: 'Facebook Live' },
                  { id: 'tiktok' as const, label: 'TikTok Live' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveWatchSource(tab.id)}
                  className={`h-8 px-2.5 rounded-md font-semibold cursor-pointer whitespace-nowrap border ${
                    activeWatchSource === tab.id
                      ? 'bg-[#C8102E] border-[#E02442] text-white'
                      : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeWatchSource === 'cloudflare_stream' && cfStreamIframe && session?.isLive ? (
              <iframe
                src={cfStreamIframe}
                title={session?.title || 'Cloudflare Stream Live · Toán Học Khai Sáng'}
                className="w-full aspect-video border-0 bg-black"
                allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            ) : activeWatchSource === 'youtube' && ytEmbed ? (
              <iframe
                src={ytEmbed}
                title={session?.title || 'YouTube Live · Toán Học Khai Sáng'}
                className="w-full aspect-video border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="aspect-video w-full flex flex-col items-center justify-center p-6 text-center text-white bg-gradient-to-br from-[#0F2D52] via-[#133866] to-[#0A203C] space-y-3">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sky-300">
                  Phát trực tiếp đa nền tảng · Toán Học Khai Sáng
                </span>
                <h1 className="text-lg sm:text-2xl font-bold max-w-2xl leading-snug">
                  {session?.title || 'Lớp Học 4 Bảng ZPD · Toán Học Khai Sáng'}
                </h1>
                <p className="text-xs sm:text-sm text-white/80 max-w-xl leading-relaxed">
                  {session?.topicSummary ||
                    'Giảng dạy đồng bộ 4 bảng ZPD kết hợp Hình học không gian 3D & Cloudflare Stream đa nền tảng.'}
                </p>
                {activeWatchSource === 'cloudflare_stream' && cfStreamIframe && !session?.isLive && (
                  <p className="text-xs text-amber-200">
                    Luồng Cloudflare Stream đang ở trạng thái chờ Thầy bấm Phát Live. Khi Thầy bắt đầu giảng, video sẽ tự phát trực tiếp ngay tại khung này.
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {session?.youtubeLiveUrl && (
                    <a
                      href={session.youtubeLiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Youtube className="w-4 h-4" aria-hidden="true" />
                      <span>Mở YouTube Live</span>
                    </a>
                  )}
                  {session?.facebookLiveUrl && (
                    <a
                      href={session.facebookLiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <span>Mở Facebook Live</span>
                    </a>
                  )}
                  {session?.tiktokLiveUrl && (
                    <a
                      href={session.tiktokLiveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <span>Mở TikTok Live</span>
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="px-4 py-3 bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-slate-200">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#0F2D52]">
                  {session?.title || 'Buổi giảng trực tuyến Toán Học Khai Sáng'}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Giảng viên: <strong className="text-[#0F2D52]">{session?.teacherName}</strong> ·{' '}
                  {session?.gradeLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={onStartZpdTest}
                className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Làm bài Test ZPD miễn phí (3p)</span>
              </button>
            </div>
            </div>
          )}

          {/* Public Live Chat */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Bình luận & Hỏi đáp Công khai ({messages.length})</span>
              </span>
              <span className="text-[11px] text-slate-500">
                Tách biệt hoàn toàn với phòng học nội bộ
              </span>
            </div>

            <div className="p-4 space-y-2.5 max-h-72 overflow-y-auto">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg px-3 py-2 text-xs border ${
                    m.authorRole === 'teacher'
                      ? 'bg-[#F8FAFC] border-[#0F2D52]/25'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="font-bold text-[#0F2D52]">
                      {m.authorName}
                      {m.authorRole === 'teacher' && (
                        <span className="ml-1.5 text-[10px] font-mono text-[#C8102E] uppercase">
                          Giảng viên
                        </span>
                      )}
                    </span>
                    {m.refCode && (
                      <span className="text-[10px] font-mono text-emerald-700">
                        Ref: {m.refCode}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700 leading-relaxed">{m.text}</p>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => void handleSendChat(e)}
              className="p-3 border-t border-slate-200 bg-[#F8FAFC] grid grid-cols-1 sm:grid-cols-12 gap-2"
            >
              <input
                type="text"
                value={chatAuthor}
                onChange={(e) => setChatAuthor(e.target.value)}
                placeholder="Tên Phụ huynh / Học sinh..."
                className="sm:col-span-4 min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
              />
              <div className="sm:col-span-8 flex gap-2">
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Đặt câu hỏi cho Thầy về bài toán đang giảng..."
                  className="flex-1 min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                />
                <button
                  type="submit"
                  disabled={sendingChat || !chatText.trim()}
                  className="min-h-[40px] px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Gửi</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right 4 cols: High-Conversion Trial Booking & Affiliate Attribution Card */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="space-y-1 border-b border-slate-100 pb-3">
              <span className="text-[11px] font-mono uppercase text-[#C8102E] font-bold">
                Đăng ký 1 chạm từ Buổi Live
              </span>
              <h2 className="text-base font-bold text-[#0F2D52]">
                Nhận 1 Suất Đánh Giá Trình Độ ZPD Miễn Phí Cho Con
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Phân tích chính xác vùng hổng kiến thức, gợi ý lộ trình học 4 Bảng ZPD và tặng
                phiếu bài tập PDF qua Zalo.
              </p>
            </div>

            {leadSuccess ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2 text-xs text-emerald-900">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>Đăng ký thành công!</span>
                </div>
                <p className="leading-relaxed">{leadSuccess}</p>
                <button
                  type="button"
                  onClick={onStartZpdTest}
                  className="w-full min-h-[40px] mt-2 rounded-lg bg-[#0F2D52] text-white font-bold cursor-pointer"
                >
                  Làm ngay bài Test 3 phút trong lúc chờ Zalo
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmitLead(e)} className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#0F2D52]">
                    Họ tên Phụ huynh *
                  </label>
                  <input
                    ref={leadNameInputRef}
                    type="text"
                    required
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="Ví dụ: Chị Minh Hằng"
                    className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#0F2D52]">
                    Số Zalo / Điện thoại nhận lịch *
                  </label>
                  <input
                    type="tel"
                    required
                    value={leadPhone}
                    onChange={(e) => setLeadPhone(e.target.value)}
                    placeholder="09xx xxx xxx"
                    className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#0F2D52]">Khối lớp của con</label>
                  <select
                    value={leadGrade}
                    onChange={(e) => setLeadGrade(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white"
                  >
                    {['Lớp 5', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9 (Ôn thi vào 10)', 'Lớp 10', 'Lớp 11', 'Lớp 12 (Ôn thi THPT)'].map(
                      (g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#0F2D52]">
                    Phần kiến thức con đang vướng (tùy chọn)
                  </label>
                  <textarea
                    rows={2}
                    value={leadNote}
                    onChange={(e) => setLeadNote(e.target.value)}
                    placeholder="Ví dụ: Con hay mất điểm phần Hình học / Hàm số bậc hai..."
                    className="w-full p-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </div>

                {refCode && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-900 font-medium">
                    Mã giới thiệu áp dụng tự động: <strong className="font-mono">{refCode}</strong>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={leadSubmitting}
                  className="w-full min-h-[46px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {leadSubmitting
                    ? 'Đang gửi đăng ký...'
                    : 'Đăng ký Học thử & Test ZPD Miễn Phí'}
                </button>
              </form>
            )}

            <div className="border-t border-slate-100 pt-3 space-y-1.5 text-[11px] text-slate-600">
              <p className="flex items-start gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Trang phát công khai bảo vệ 100% quyền riêng tư học sinh đang học trong lớp và không cho phép người ngoài truy cập phòng nội bộ.
                </span>
              </p>
            </div>
          </div>
        </div>
      </main>

      <SocialShareKitModal
        isOpen={Boolean(sharePayload)}
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
      />
    </div>
  );
}
