import { useEffect, useState } from 'react';
import {
  Zap,
  X,
  LogIn,
  CheckCircle2,
  Clock,
  GraduationCap,
  Users,
  ArrowRight,
  Loader2,
  Mail,
  AlertCircle,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { signInWithPopup, type User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import type { Lang } from '../types/app';
import type { ClassroomRole } from '../types/zpdWhiteboard';
import {
  requestQuickJoinApi,
  type QuickJoinCandidate,
  type QuickJoinResolution,
} from '../services/academyService';

interface QuickJoinModalProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
  onEnterClassroom: (roomId: string, role: ClassroomRole, bannerNote?: string) => void;
}

const DEMO_GMAIL_PROFILES = [
  {
    label: 'ThS. Nguyễn Minh Khôi (Giáo viên)',
    email: 'toankhaisang@gmail.com',
    roleHint: 'GV Thầy Khôi',
  },
  {
    label: 'Trần Minh Quân (Học sinh Lớp 8)',
    email: 'minhquan.tks8@gmail.com',
    roleHint: 'HS Lớp 8',
  },
  {
    label: 'Nguyễn Minh An (Gmail PH Lớp 5)',
    email: 'phuhuynh.minhan@gmail.com',
    roleHint: 'HS Lớp 5 (PH)',
  },
  {
    label: 'Phạm Khánh Linh (Học sinh Lớp 9)',
    email: 'khanhlinh.tks9@gmail.com',
    roleHint: 'HS Lớp 9',
  },
];

export function QuickJoinModal({
  open,
  lang,
  onClose,
  onEnterClassroom,
}: QuickJoinModalProps) {
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [manualEmail, setManualEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resolution, setResolution] = useState<QuickJoinResolution | null>(null);
  const [autoCountdown, setAutoCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (!open) {
      setAutoCountdown(null);
      setErrorMsg(null);
      return;
    }
    const current = auth.currentUser;
    setAuthUser(current);
    if (current?.email) {
      void runLookup(current.email, true);
    } else {
      setResolution(null);
    }
  }, [open]);

  // Smooth 3-second auto-entry countdown when an active/pre-10m class is matched
  useEffect(() => {
    if (!open || autoCountdown === null || !resolution) return;
    if (autoCountdown <= 0) {
      const note = resolution.reasonVi;
      onEnterClassroom(resolution.roomId, resolution.role, note);
      onClose();
      return;
    }
    const timer = window.setTimeout(() => {
      setAutoCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [open, autoCountdown, resolution, onEnterClassroom, onClose]);

  async function runLookup(email: string, allowAutoCountdown: boolean) {
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setErrorMsg('Vui lòng nhập đúng địa chỉ Gmail (ví dụ: tenban@gmail.com).');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setAutoCountdown(null);
    try {
      const result = await requestQuickJoinApi(cleaned);
      setResolution(result);
      if (
        allowAutoCountdown &&
        result.found &&
        (result.status === 'live_now' || result.status === 'starting_soon') &&
        result.allMatches.length <= 1
      ) {
        setAutoCountdown(3);
      }
    } catch {
      setErrorMsg('Không thể tra cứu lớp học lúc này. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleQuickJoin() {
    setLoading(true);
    setErrorMsg(null);
    setAutoCountdown(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setAuthUser(cred.user);
      if (cred.user.email) {
        await runLookup(cred.user.email, true);
      } else {
        setErrorMsg('Tài khoản Google chưa trả về địa chỉ Gmail.');
        setLoading(false);
      }
    } catch (err) {
      setLoading(false);
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg(
          'Cửa sổ đăng nhập Google bị chặn hoặc lỗi kết nối. Bạn có thể nhập trực tiếp Gmail bên dưới để vào lớp ngay.'
        );
      }
    }
  }

  function handleJoinCandidate(candidate: QuickJoinCandidate) {
    setAutoCountdown(null);
    const note = `Vào lớp nhanh (${candidate.role === 'teacher' ? 'Giáo viên' : 'Học sinh'}): ${candidate.title} — ${candidate.timeHintVi}`;
    onEnterClassroom(candidate.roomId, candidate.role, note);
    onClose();
  }

  function handleJoinPrimary() {
    if (!resolution) return;
    setAutoCountdown(null);
    onEnterClassroom(resolution.roomId, resolution.role, resolution.reasonVi);
    onClose();
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A203B]/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-join-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        {/* Top Header */}
        <div className="bg-[#0F2D52] text-white px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#C8102E] flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="quick-join-title" className="font-display text-base font-bold text-white truncate">
                {lang === 'vi' ? 'Vào Lớp Nhanh Bằng Gmail' : 'One-Click Gmail Quick Join'}
              </h2>
              <p className="text-xs text-slate-300 truncate">
                {lang === 'vi'
                  ? 'Không cần nhớ khối lớp hay mã phòng — tự động nhận diện GV & HS'
                  : 'Auto-routes teachers & students straight into their active room'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-lg hover:bg-white/10 inline-flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Primary Google Sign-In CTA */}
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F2D52]">
                  {authUser?.email
                    ? `Đang đăng nhập Gmail: ${authUser.email}`
                    : 'Chỉ cần đăng nhập Gmail — hệ thống tự tìm đúng lớp đang dạy / trước 10 phút'}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Kể cả khi nhận thông báo muộn hay vào trễ, bạn vẫn vào đúng phòng lớp ngay lập tức.
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleQuickJoin()}
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{authUser?.email ? 'Đổi tài khoản Gmail' : 'Đăng nhập Gmail & Vào ngay'}</span>
              </button>
            </div>

            {/* Direct Gmail Lookup Form (instant fallback / demo verification) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runLookup(manualEmail, false);
              }}
              className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200"
            >
              <div className="relative flex-1">
                <Mail
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="email"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  placeholder="Hoặc nhập nhanh Gmail đã đăng ký (vd: minhquan.lop8@gmail.com)"
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52] focus:border-[#0F2D52] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !manualEmail.trim()}
                className="h-10 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Tìm đúng lớp</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>

            {/* Quick One-Tap Test Accounts */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-medium text-slate-500 mr-1">
                Thử nhanh vai trò:
              </span>
              {DEMO_GMAIL_PROFILES.map((item) => (
                <button
                  key={item.email}
                  type="button"
                  onClick={() => {
                    setManualEmail(item.email);
                    void runLookup(item.email, false);
                  }}
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:border-[#0F2D52] text-[11px] font-medium text-[#0F2D52] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {item.roleHint}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#C8102E] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Resolution Result Card */}
          {resolution && (
            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
              <div
                className={`px-4 py-3 flex items-center justify-between gap-2 border-b ${
                  resolution.status === 'live_now'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : resolution.status === 'starting_soon'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-[#0F2D52]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {resolution.status === 'live_now' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                  )}
                  <span className="text-xs font-bold truncate">
                    {resolution.status === 'live_now'
                      ? resolution.lateMinutes > 0
                        ? `LỚP ĐANG DẠY (VÀO TRỄ ${resolution.lateMinutes} PHÚT)`
                        : 'LỚP ĐANG DIỄN RA TRỰC TIẾP'
                      : resolution.status === 'starting_soon'
                      ? `SẮP VÀO LỚP TRONG ${resolution.startsInMinutes} PHÚT`
                      : resolution.found
                      ? 'ĐÃ TÌM THẤY LỚP HỌC CỦA BẠN'
                      : 'GMAIL CHƯA XẾP LỚP CỐ ĐỊNH'}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-white/80 border border-current/20 shrink-0">
                  {resolution.role === 'teacher' ? 'GIÁO VIÊN' : 'HỌC SINH'}
                </span>
              </div>

              <div className="p-4 space-y-3">
                <div>
                  <h3 className="text-base font-bold text-[#0F2D52]">{resolution.classTitle}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{resolution.reasonVi}</p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-[#F8FAFC] border border-slate-200 rounded-lg p-3">
                  <div>
                    <p className="text-[11px] text-slate-500">Tài khoản nhận diện</p>
                    <p className="font-semibold text-[#0F2D52] truncate">{resolution.displayName}</p>
                    <p className="font-mono text-[11px] text-slate-500 truncate">{resolution.email}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Nhóm & Phòng học</p>
                    <p className="font-semibold text-[#0F2D52] truncate">{resolution.groupName}</p>
                    <p className="font-mono text-[11px] text-[#C8102E] truncate">
                      Phòng: {resolution.roomId} · {resolution.gradeLabel}
                    </p>
                  </div>
                </div>

                {/* Primary Join Button + Auto Countdown */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleJoinPrimary}
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Zap className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {autoCountdown !== null
                        ? `Đang tự động vào lớp sau ${autoCountdown}s — Vào ngay`
                        : resolution.role === 'teacher'
                        ? 'Vào thẳng lớp mình phụ trách dạy'
                        : 'Vào thẳng lớp học của mình ngay'}
                    </span>
                  </button>

                  {autoCountdown !== null && (
                    <button
                      type="button"
                      onClick={() => setAutoCountdown(null)}
                      className="min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F2D52] hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      Dừng đếm ngược
                    </button>
                  )}
                </div>

                {/* If user belongs to multiple rooms/schedules, allow 1-click pick */}
                {resolution.allMatches.length > 1 && (
                  <div className="pt-3 border-t border-slate-200 space-y-2">
                    <p className="text-xs font-semibold text-[#0F2D52] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#1E4B85]" aria-hidden="true" />
                      <span>Các lớp khác gắn với Gmail của bạn ({resolution.allMatches.length}):</span>
                    </p>
                    <div className="space-y-1.5">
                      {resolution.allMatches.slice(1).map((m) => (
                        <div
                          key={`${m.roomId}-${m.scheduleId || m.title}`}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC]"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0F2D52] truncate">{m.title}</p>
                            <p className="text-[11px] text-slate-600 truncate">
                              {m.timeHintVi} · Phòng {m.roomId}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleJoinCandidate(m)}
                            className="px-3 py-1.5 rounded-md bg-[#0F2D52] hover:bg-[#163B6B] text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Vào lớp này
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Footer Helper */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-[11px] text-slate-500">
            <div className="inline-flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-[#1E4B85]" aria-hidden="true" />
              <span>Tự động nhận diện cả Gmail học sinh & Gmail phụ huynh giám hộ.</span>
            </div>
            <div className="flex items-center gap-3">
              {authUser?.email && (
                <button
                  type="button"
                  onClick={() => void runLookup(authUser.email!, false)}
                  className="inline-flex items-center gap-1 font-medium text-[#0F2D52] hover:text-[#C8102E] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Quét lại lịch</span>
                </button>
              )}
              <a
                href="https://accounts.google.com/signup"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#1E4B85] hover:underline"
              >
                <span>Chưa có Gmail? Tạo miễn phí</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
