import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Bell,
  BellRing,
  LogIn,
  LogOut,
  Video,
  Download,
  ExternalLink,
  CheckCircle2,
  Mail,
  ShieldCheck,
  Users,
  Send,
  Loader2,
  AlertCircle,
  Zap,
  BookOpen,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import type { Lang } from '../types/app';
import type { AcademySnapshot, ClassScheduleItem } from '../types/academy';
import type { ClassroomRole } from '../types/zpdWhiteboard';
import {
  buildGoogleCalendarUrl,
  downloadScheduleIcs,
  fetchAcademySnapshot,
  normalizeEmail,
  playGentleReminderChime,
  requestBrowserNotificationPermission,
  resolveUserAcademyIdentity,
  showBrowserNotification,
  subscribeUserSchedulesFirestore,
  triggerScheduleReminderCheck,
} from '../services/academyService';

interface ClassScheduleHubProps {
  lang: Lang;
  onBackToHome: () => void;
  onJoinClassroom: (roomId: string, role: ClassroomRole) => void;
  onOpenBackendCms?: () => void;
  onOpenQuickJoin?: () => void;
  onOpenLibrary?: () => void;
}

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return 'Đang diễn ra';
  const totalSec = Math.floor(msRemaining / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `Còn ${days} ngày ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  if (hours > 0) return `Còn ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  return `Còn ${pad(mins)} phút ${pad(secs)} giây`;
}

export function ClassScheduleHub({
  lang,
  onBackToHome,
  onJoinClassroom,
  onOpenBackendCms,
  onOpenQuickJoin,
  onOpenLibrary,
}: ClassScheduleHubProps) {
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<AcademySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [showAllSchedules, setShowAllSchedules] = useState<boolean>(true);
  const [emailReminderBusy, setEmailReminderBusy] = useState(false);
  const [emailReminderNotice, setEmailReminderNotice] = useState<string | null>(null);
  const alertedScheduleIdsRef = useRef<Set<string>>(new Set());

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthUser(u);
    });
    return () => unsub();
  }, []);

  // Load REST academy snapshot + optional Firestore schedule stream
  useEffect(() => {
    let active = true;
    void fetchAcademySnapshot().then((data) => {
      if (active) {
        setSnapshot(data);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authUser || !authUser.emailVerified) return;
    const unsub = subscribeUserSchedulesFirestore(authUser, (remoteSchedules) => {
      setSnapshot((prev) => (prev ? { ...prev, schedules: remoteSchedules } : prev));
    });
    return () => unsub();
  }, [authUser]);

  // 1-second live countdown clock
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const identity = useMemo(
    () => (snapshot ? resolveUserAcademyIdentity(authUser, snapshot) : null),
    [authUser, snapshot]
  );

  const visibleSchedules: ClassScheduleItem[] = useMemo(() => {
    if (!snapshot) return [];
    const sorted = [...snapshot.schedules]
      .filter((s) => s.status !== 'cancelled')
      .sort((a, b) => new Date(a.startAtIso).getTime() - new Date(b.startAtIso).getTime());

    if (!authUser?.email || showAllSchedules || identity?.role === 'admin') {
      return sorted;
    }
    const email = normalizeEmail(authUser.email);
    const mine = sorted.filter(
      (s) =>
        normalizeEmail(s.teacherEmail) === email ||
        s.participantEmails.some((p) => normalizeEmail(p) === email)
    );
    return mine.length > 0 ? mine : sorted;
  }, [snapshot, authUser, showAllSchedules, identity]);

  // Identify urgent sessions starting within <= 10 minutes (or currently live)
  const urgentSessions = useMemo(() => {
    return visibleSchedules.filter((s) => {
      const start = new Date(s.startAtIso).getTime();
      const end = new Date(s.endAtIso).getTime();
      const diff = start - nowMs;
      return (diff <= 10 * 60 * 1000 && diff > 0) || (nowMs >= start && nowMs <= end) || s.status === 'live';
    });
  }, [visibleSchedules, nowMs]);

  // Auto-trigger gentle chime + Browser Notification when a session crosses T-10min
  useEffect(() => {
    for (const s of urgentSessions) {
      if (!alertedScheduleIdsRef.current.has(s.id)) {
        alertedScheduleIdsRef.current.add(s.id);
        playGentleReminderChime('schedule');
        showBrowserNotification(
          `[Toán Khai Sáng] Sắp tới giờ học: ${s.title}`,
          `Phòng ${s.roomId} · GV: ${s.teacherName}. Bấm để vào lớp ngay!`
        );
      }
    }
  }, [urgentSessions]);

  async function handleGoogleSignIn() {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Đăng nhập Gmail thất bại. Vui lòng thử lại.'
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleEnableNotifications() {
    const res = await requestBrowserNotificationPermission();
    setNotifPerm(res);
    if (res === 'granted') {
      playGentleReminderChime('schedule');
      showBrowserNotification(
        'Đã bật Nhắc lịch Toán Học Khai Sáng',
        'Hệ thống sẽ tự động báo chuông & thông báo trước 10 phút mỗi buổi học.'
      );
    }
  }

  async function handleManualReminderCheck(scheduleId?: string) {
    setEmailReminderBusy(true);
    setEmailReminderNotice(null);
    try {
      const result = await triggerScheduleReminderCheck(scheduleId);
      const summary =
        result.emailResults.length > 0
          ? result.emailResults.map((r) => r.notice).join(' · ')
          : `Đã kiểm tra ${result.checkedCount} lịch học. Chưa có ca nào mới cần gửi Email.`;
      setEmailReminderNotice(summary);
      const refreshed = await fetchAcademySnapshot();
      setSnapshot(refreshed);
    } catch (err) {
      setEmailReminderNotice(err instanceof Error ? err.message : 'Lỗi kiểm tra nhắc lịch.');
    } finally {
      setEmailReminderBusy(false);
    }
  }

  function resolveJoinRole(schedule: ClassScheduleItem): ClassroomRole {
    if (!identity) return 'student';
    if (identity.role === 'admin') return 'teacher';
    if (
      identity.role === 'teacher' ||
      (identity.email && normalizeEmail(schedule.teacherEmail) === identity.email)
    ) {
      return 'teacher';
    }
    return 'student';
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#0F2D52] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Trang chủ TKS</span>
            </button>
            <span aria-hidden="true" className="text-white/25">
              /
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-white truncate">
                {lang === 'vi'
                  ? 'Lịch học Trực tuyến & Cổng Đăng nhập Gmail · Nhắc trước 10 phút'
                  : 'Online Class Schedule & Gmail Portal · 10-Min Auto Reminders'}
              </p>
              <p className="text-[11px] text-slate-300 truncate">
                toankhaisang.app · Trao Trí Thức - Gửi Yêu Thương
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenQuickJoin && (
              <button
                type="button"
                onClick={onOpenQuickJoin}
                className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Vào lớp nhanh</span>
              </button>
            )}

            {onOpenLibrary && (
              <button
                type="button"
                onClick={onOpenLibrary}
                className="hidden sm:inline-flex h-9 px-3 rounded-lg border border-white/25 hover:bg-white/10 text-xs font-semibold text-white items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Thư viện TKS</span>
              </button>
            )}

            {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void handleEnableNotifications()}
                className="h-9 px-3 rounded-lg border border-white/25 hover:bg-white/10 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Bật thông báo trước 10p</span>
              </button>
            )}

            {authUser ? (
              <div className="inline-flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-lg text-xs">
                <span className="font-mono text-slate-100 truncate max-w-[170px]">
                  {authUser.email}
                </span>
                <button
                  type="button"
                  onClick={() => void signOut(auth)}
                  title="Đăng xuất Gmail"
                  className="text-slate-300 hover:text-white cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleGoogleSignIn()}
                className="h-9 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {authLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Đăng nhập Gmail vào lớp</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 flex-1">
        {/* LAYER 1: T-10 MINUTE URGENT IN-APP REMINDER BANNER */}
        {urgentSessions.map((s) => {
          const diffMs = new Date(s.startAtIso).getTime() - nowMs;
          const isLiveNow = diffMs <= 0 || s.status === 'live';
          const joinRole = resolveJoinRole(s);

          return (
            <div
              key={`alert-${s.id}`}
              className="rounded-xl bg-[#0F2D52] text-white p-5 border-2 border-[#C8102E] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <p className="font-mono text-xs font-bold text-amber-300 inline-flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-[#F87171]" aria-hidden="true" />
                  <span>
                    {isLiveNow
                      ? 'BUỔI HỌC ĐANG DIỄN RA TRỰC TIẾP'
                      : `NHẮC LỊCH TỰ ĐỘNG TRƯỚC 10 PHÚT · ${formatCountdown(diffMs).toUpperCase()}`}
                  </span>
                </p>
                <h2 className="font-display text-lg font-bold text-white">{s.title}</h2>
                <p className="text-xs text-slate-200">
                  Nhóm: <strong>{s.groupName}</strong> · Giáo viên: <strong>{s.teacherName}</strong>{' '}
                  · Mã phòng: <code className="font-mono text-amber-200">{s.roomId}</code>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onJoinClassroom(s.roomId, joinRole)}
                  className="h-10 px-5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Video className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Vào phòng học ZPD ngay ({joinRole === 'teacher' ? 'Giáo viên' : 'Học sinh'})
                  </span>
                </button>
              </div>
            </div>
          );
        })}

        {/* GMAIL AUTHENTICATION & ACCOUNT POLICY CARD */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#C8102E]">
                  XÁC THỰC TÀI KHOẢN GMAIL BẮT BUỘC KHI VÀO LỚP HỌC
                </p>
                <h1 className="font-display text-xl font-bold text-[#0F2D52] mt-1">
                  Mỗi Giáo viên & Học sinh sử dụng tài khoản Gmail riêng
                </h1>
              </div>
              <ShieldCheck className="w-6 h-6 text-[#0F2D52] shrink-0" aria-hidden="true" />
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#C8102E] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            {authUser && identity ? (
              <div className="p-4 rounded-lg bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-emerald-900 inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>Đã xác thực Gmail thành công</span>
                  </p>
                  <p className="text-sm font-bold text-[#0F2D52]">
                    {identity.displayName}{' '}
                    <span className="font-mono text-xs font-normal text-slate-600">
                      ({identity.email})
                    </span>
                  </p>
                  <p className="text-xs text-slate-600">
                    Vai trò tự động nhận diện từ danh sách học vụ:{' '}
                    <strong className="text-[#C8102E]">
                      {identity.role === 'admin'
                        ? 'Quản trị / SuperAdmin (Toàn quyền)'
                        : identity.role === 'teacher'
                          ? 'Giáo viên phụ trách lớp ZPD'
                          : 'Học sinh / Tài khoản Phụ huynh bảo trợ'}
                    </strong>
                  </p>
                </div>

                {identity.role === 'admin' && onOpenBackendCms && (
                  <button
                    type="button"
                    onClick={onOpenBackendCms}
                    className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Mở Quản trị Danh sách & Lịch
                  </button>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <p className="font-bold text-[#0F2D52]">
                    Đăng nhập bằng Gmail đã đăng ký để nhận lịch cá nhân & mở đúng phòng học
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    Hệ thống tự động đối chiếu Gmail với danh sách Giáo viên / Học sinh do Admin cấp
                    phép và gửi email nhắc lịch trước 10 phút.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleGoogleSignIn()}
                  className="h-10 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Đăng nhập với Google / Gmail</span>
                </button>
              </div>
            )}
          </div>

          {/* Right: "Chưa có Gmail?" Guided Helper & Parent-Guardian Policy */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
              <span>Chưa có tài khoản Gmail? Hướng dẫn tạo trong 2 phút</span>
            </h2>
            <ol className="space-y-1.5 text-xs text-slate-600 list-decimal pl-4 leading-relaxed">
              <li>
                Với học sinh <strong>Lớp 4–6</strong>: có thể dùng ngay <strong>Gmail của Ba/Mẹ</strong>{' '}
                (chế độ Tài khoản Phụ huynh bảo trợ) — không bắt buộc trẻ lập email riêng.
              </li>
              <li>
                Với học sinh <strong>Lớp 7–12 & Giáo viên</strong>: tạo Gmail cá nhân miễn phí trên
                trang chính thức của Google để đồng bộ lịch học & bảng vẽ.
              </li>
              <li>
                Sau khi tạo xong, quay lại trang này bấm <strong>Đăng nhập với Google</strong> và gửi
                địa chỉ Gmail cho giáo vụ xếp lớp.
              </li>
            </ol>
            <a
              href="https://accounts.google.com/signup"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-9 px-3.5 rounded-lg border border-slate-300 hover:border-[#0F2D52] bg-[#F8FAFC] text-[#0F2D52] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Mở trang tạo tài khoản Gmail mới (accounts.google.com)</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* SCHEDULE LIST & 3-LAYER REMINDER CONTROLS */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#0F2D52] inline-flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Lịch học Trực tuyến ZPD sắp diễn ra ({visibleSchedules.length} buổi)</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tự động nhắc 3 lớp: Chuông + Thông báo trình duyệt · Email Resend trước 10 phút ·
                Google Calendar / tệp .ICS
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {authUser && (
                <button
                  type="button"
                  onClick={() => setShowAllSchedules((v) => !v)}
                  className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] cursor-pointer"
                >
                  {showAllSchedules ? 'Lọc lịch của riêng tôi' : 'Xem toàn bộ lịch trung tâm'}
                </button>
              )}

              <button
                type="button"
                disabled={emailReminderBusy}
                onClick={() => void handleManualReminderCheck()}
                className="h-8 px-3 rounded-lg border border-slate-300 bg-[#F8FAFC] hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {emailReminderBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                )}
                <span>Quét & Gửi Email nhắc 10p</span>
              </button>
            </div>
          </div>

          {emailReminderNotice && (
            <div className="px-5 py-2.5 bg-[#F8FAFC] border-b border-slate-200 text-xs text-[#0F2D52] flex items-center justify-between gap-2">
              <span>{emailReminderNotice}</span>
              <button
                type="button"
                onClick={() => setEmailReminderNotice(null)}
                className="underline text-slate-500 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          )}

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500">Đang tải lịch học...</div>
          ) : visibleSchedules.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Chưa có lịch học nào được lên lịch. Quản trị viên có thể tạo buổi học mới trong Backend
              CMS.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {visibleSchedules.map((s) => {
                const startMs = new Date(s.startAtIso).getTime();
                const endMs = new Date(s.endAtIso).getTime();
                const diffMs = startMs - nowMs;
                const isImminent = diffMs > 0 && diffMs <= 10 * 60 * 1000;
                const isLive = (nowMs >= startMs && nowMs <= endMs) || s.status === 'live';
                const joinRole = resolveJoinRole(s);

                return (
                  <article
                    key={s.id}
                    className={`p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                      isLive || isImminent ? 'bg-red-50/30' : 'bg-white'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#0F2D52] tabular-nums inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                          <span>
                            {new Date(s.startAtIso).toLocaleString('vi-VN', {
                              weekday: 'short',
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${
                            isLive || isImminent ? 'text-[#C8102E]' : 'text-emerald-800'
                          }`}
                        >
                          {isLive ? 'Đang diễn ra' : formatCountdown(diffMs)}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          Phòng: {s.roomId}
                        </span>
                        {s.reminder10mSent && (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            · Đã gửi Email nhắc 10p
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-base font-bold text-[#0F2D52]">
                        {s.title}
                      </h3>

                      <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          Nhóm: <strong className="text-[#0F2D52]">{s.groupName}</strong>
                        </span>
                        <span>
                          Giáo viên: <strong className="text-[#0F2D52]">{s.teacherName}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Users className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          <span>{s.participantEmails.length} Gmail tham gia</span>
                        </span>
                      </p>

                      {s.notes && (
                        <p className="text-xs text-slate-500 leading-relaxed">{s.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={buildGoogleCalendarUrl(s)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[#0F2D52]" aria-hidden="true" />
                        <span>Google Calendar</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>

                      <button
                        type="button"
                        onClick={() => downloadScheduleIcs(s)}
                        className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tải .ICS (-10p)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onJoinClassroom(s.roomId, joinRole)}
                        className={`h-9 px-4 rounded-lg text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                          isLive || isImminent
                            ? 'bg-[#C8102E] hover:bg-[#A30D25]'
                            : 'bg-[#0F2D52] hover:bg-[#163B6B]'
                        }`}
                      >
                        <Video className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Vào lớp ZPD</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
