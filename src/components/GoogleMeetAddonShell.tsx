import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  GraduationCap,
  Layers,
  Lock,
  MonitorPlay,
  Radio,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import { meet } from '@googleworkspace/meet-addons';
import type { MeetSidePanelClient } from '@googleworkspace/meet-addons';
import { ZpdMultiBoardClassroom } from './ZpdMultiBoardClassroom';
import { GoogleMeetExamStage } from './GoogleMeetExamStage';
import type { ClassroomRole, LivePublicSharePolicy } from '../types/zpdWhiteboard';

export type GoogleMeetAddonView = 'sidepanel' | 'mainstage' | 'zpd_learning' | 'exam';

export interface GoogleMeetAddonShellProps {
  initialView: GoogleMeetAddonView;
  initialRoomId?: string;
  initialRole?: ClassroomRole;
  onExitEmbed?: () => void;
}

export function GoogleMeetAddonShell({
  initialView,
  initialRoomId = 'tks-zpd-4board-live',
  initialRole = 'teacher',
  onExitEmbed,
}: GoogleMeetAddonShellProps) {
  const [view, setView] = useState<GoogleMeetAddonView>(initialView);
  const [roomId, setRoomId] = useState<string>(initialRoomId);
  const [role, setRole] = useState<ClassroomRole>(initialRole);
  const [sharePolicy, setSharePolicy] = useState<LivePublicSharePolicy>('public_watch');
  const [hideStudents, setHideStudents] = useState<boolean>(true);
  const [sdkStatus, setSdkStatus] = useState<'detecting' | 'connected_meet' | 'standalone_preview'>(
    'detecting'
  );
  const [sidePanelClient, setSidePanelClient] = useState<MeetSidePanelClient | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const cloudProjectNumber =
    (import.meta.env.VITE_GOOGLE_MEET_CLOUD_PROJECT_NUMBER as string | undefined)?.trim() || '';

  useEffect(() => {
    let cancelled = false;
    async function initMeetSdk() {
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;
      if (!inIframe || !cloudProjectNumber) {
        if (!cancelled) setSdkStatus('standalone_preview');
        return;
      }
      try {
        const session = await meet.addon.createAddonSession({
          cloudProjectNumber,
        });
        if (view === 'sidepanel') {
          const client = await session.createSidePanelClient();
          if (!cancelled) {
            setSidePanelClient(client);
            setSdkStatus('connected_meet');
          }
        } else {
          await session.createMainStageClient();
          if (!cancelled) setSdkStatus('connected_meet');
        }
      } catch {
        if (!cancelled) setSdkStatus('standalone_preview');
      }
    }
    void initMeetSdk();
    return () => {
      cancelled = true;
    };
  }, [view, cloudProjectNumber]);

  const cleanRoomId = roomId.trim() || 'tks-zpd-4board-live';
  const appOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://toankhaisang.app';

  const buildMainStageUrl = (targetView: 'mainstage' | 'zpd_learning' = 'mainstage') => {
    const params = new URLSearchParams({
      embed: 'google-meet',
      view: targetView,
      room: cleanRoomId,
      role: targetView === 'zpd_learning' ? 'student' : role,
    });
    return `${appOrigin}/?${params.toString()}`;
  };

  const buildSidePanelUrl = () => {
    const params = new URLSearchParams({
      embed: 'google-meet',
      view: 'sidepanel',
      room: cleanRoomId,
    });
    return `${appOrigin}/?${params.toString()}`;
  };

  const buildOneTapJoinMessage = () => {
    const directUrl = `${appOrigin}/#zpd?roomId=${encodeURIComponent(cleanRoomId)}`;
    return [
      `📐 Vào Lớp Học Toán ZPD (1 chạm): ${directUrl}`,
      `💡 Mẹo cho HS dùng iPad/Điện thoại: Giữ Google Meet chạy nền (hoặc PiP) để nghe tiếng Thầy, rồi bấm link trên để làm bài & xem bảng tương tác mượt 60fps.`,
    ].join('\n');
  };

  const handleLaunchMainStage = async (targetView: 'mainstage' | 'zpd_learning' = 'mainstage') => {
    const mainStageUrl = buildMainStageUrl(targetView);
    const sidePanelUrl = buildSidePanelUrl();
    if (sidePanelClient) {
      try {
        await sidePanelClient.startActivity({
          mainStageUrl,
          sidePanelUrl,
          additionalData: JSON.stringify({
            roomId: cleanRoomId,
            sharePolicy,
            hideStudents,
            mode: targetView,
            audioMode: 'google_meet_only',
          }),
        });
        setActionMsg(
          targetView === 'zpd_learning'
            ? 'Đã đẩy chế độ Học ZPD Tinh gọn (Student Zen Mode · Âm thanh Google Meet 0đ) lên Màn hình Chính Google Meet!'
            : 'Đã đẩy Lớp học 4 Bảng ZPD lên Màn hình Chính Google Meet cho toàn bộ học sinh!'
        );
        return;
      } catch {
        setActionMsg(
          'Không thể gọi startActivity trực tiếp (kiểm tra quyền Host Google Meet). Đã mở giao diện Main Stage tại chỗ.'
        );
      }
    }
    setView(targetView);
    setActionMsg(
      targetView === 'zpd_learning'
        ? 'Đang mở Chế độ Học ZPD Tinh gọn (Zen Mode) — Tự động tắt Cloudflare SFU, dùng 100% âm thanh Google Meet chống vọng tiếng.'
        : 'Đang mở giao diện Màn hình Chính Google Meet (4 Bảng ZPD — Camera & Micro do Google Meet đảm nhiệm 0đ).'
    );
  };

  const buildExamStageUrl = () => {
    const params = new URLSearchParams({
      embed: 'google-meet',
      view: 'exam',
      room: cleanRoomId,
      role,
    });
    return `${appOrigin}/?${params.toString()}`;
  };

  const handleLaunchExamStage = async () => {
    const examUrl = buildExamStageUrl();
    const sidePanelUrl = buildSidePanelUrl();
    if (sidePanelClient) {
      try {
        await sidePanelClient.startActivity({
          mainStageUrl: examUrl,
          sidePanelUrl,
          additionalData: JSON.stringify({ roomId: cleanRoomId, mode: 'exam' }),
        });
        setActionMsg('Đã kích hoạt Phòng Thi & Chấm Bài lên Màn hình Chính Google Meet!');
        return;
      } catch {
        setActionMsg('Đã chuyển sang chế độ Phòng Thi & Chấm Bài Trực Tiếp Google Meet tại chỗ.');
      }
    }
    setView('exam');
  };

  const handleCopy = (key: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  if (view === 'exam') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <header className="sticky top-0 z-40 bg-[#0F2D52] text-white border-b border-white/15 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <GraduationCap className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold tracking-tight truncate">
              Google Meet Main Stage · Phòng Thi & Chấm Bài Trực Tiếp
            </span>
            <span className="hidden sm:inline text-[11px] text-white/75 truncate">
              · Camera giám thị chạy trực tiếp trên Google Meet (0đ)
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setView('zpd_learning')}
              className="min-h-[34px] px-2.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/40 text-[11px] font-semibold text-emerald-100 cursor-pointer"
            >
              Học ZPD Tinh gọn
            </button>
            <button
              type="button"
              onClick={() => setView('mainstage')}
              className="min-h-[34px] px-2.5 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer"
            >
              Lớp 4 Bảng
            </button>
            <button
              type="button"
              onClick={() => setView('sidepanel')}
              className="min-h-[34px] px-2.5 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer"
            >
              Side Panel GV
            </button>
            {onExitEmbed && (
              <button
                type="button"
                onClick={onExitEmbed}
                className="min-h-[34px] px-2.5 rounded-md bg-[#C8102E] hover:bg-[#A30D25] text-[11px] font-semibold text-white cursor-pointer"
              >
                Về trang chính
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 min-w-0">
          <GoogleMeetExamStage
            roomId={cleanRoomId}
            role={role}
            onSwitchToFourBoards={() => setView('mainstage')}
          />
        </main>
      </div>
    );
  }

  if (view === 'zpd_learning' || view === 'mainstage') {
    const isZenLearning = view === 'zpd_learning';
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        {/* Ultra-slim Google Meet Main Stage Status Strip (<=44px) */}
        <header className="sticky top-0 z-40 bg-[#0F2D52] text-white border-b border-white/15 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Video className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold tracking-tight truncate">
              {isZenLearning
                ? 'Google Meet Main Stage · Học ZPD Tinh gọn (Zen Mode)'
                : 'Google Meet Main Stage · Lớp 4 Bảng ZPD'}
            </span>
            <span className="hidden sm:inline text-[11px] text-emerald-200/90 truncate">
              · Âm thanh Google Meet Only (Đã tắt SFU chống echo)
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setView(isZenLearning ? 'mainstage' : 'zpd_learning')}
              className="min-h-[34px] px-2.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/40 text-[11px] font-semibold text-emerald-100 cursor-pointer"
            >
              {isZenLearning ? 'Đầy đủ 4 Bảng' : 'Zen Mode HS'}
            </button>
            <button
              type="button"
              onClick={() => setView('exam')}
              className="min-h-[34px] px-2.5 rounded-md bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-[11px] font-semibold text-amber-100 inline-flex items-center gap-1 cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Phòng Thi</span>
            </button>
            <button
              type="button"
              onClick={() => setView('sidepanel')}
              className="min-h-[34px] px-2.5 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer"
            >
              Side Panel GV
            </button>
            {onExitEmbed && (
              <button
                type="button"
                onClick={onExitEmbed}
                className="min-h-[34px] px-2.5 rounded-md bg-[#C8102E] hover:bg-[#A30D25] text-[11px] font-semibold text-white cursor-pointer"
              >
                Về trang chính
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 min-w-0">
          <ZpdMultiBoardClassroom
            embeddedInGoogleMeet={true}
            meetZenMode={isZenLearning}
            initialRoomId={cleanRoomId}
            initialRole={isZenLearning ? 'student' : role}
            initialMeetRoomCode={cleanRoomId}
          />
        </main>
      </div>
    );
  }

  // SIDE PANEL MODE (Optimized for 320px–380px Google Meet right sidebar)
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex justify-center p-3 sm:p-5">
      <div className="w-full max-w-[400px] bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col self-start">
        <div className="bg-[#0F2D52] text-white px-4 py-3.5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-white/75">
              Google Meet Add-on · Side Panel
            </span>
            <span className="text-[11px] font-semibold text-emerald-300">
              {sdkStatus === 'connected_meet' ? 'Đã nối Google Meet' : 'Chế độ Xem trước'}
            </span>
          </div>
          <h1 className="text-base font-bold leading-snug">
            Nhúng Lớp Học ZPD vào Google Meet
          </h1>
          <p className="text-[11px] text-white/80 leading-relaxed">
            Dạy 1 Thầy – 20 Trò miễn phí video/micro trên Google Meet, tự động khóa chống echo SFU và đồng bộ bảng toán tương tác ngay trên Main Stage.
          </p>
        </div>

        <div className="p-4 space-y-4">
          {actionMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{actionMsg}</span>
            </div>
          )}

          {/* Room ID */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#0F2D52]">
              Mã phòng đồng bộ Lớp Học ZPD
            </label>
            <input
              type="text"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="tks-zpd-4board-live"
              className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 text-xs font-mono text-[#0F2D52] focus:outline-none focus:border-[#0F2D52]"
            />
            <p className="text-[11px] text-slate-500">
              Học sinh trên máy tính dùng trực tiếp Main Stage; học sinh dùng iPad/điện thoại chỉ cần bấm Link 1 chạm dán vào Chat Meet.
            </p>
          </div>

          {/* Role Preview */}
          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-[#0F2D52]">Vai trò hiển thị mặc định</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'teacher', label: 'Giáo viên' },
                  { id: 'student', label: 'Học sinh' },
                  { id: 'parent', label: 'Phụ huynh' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRole(r.id)}
                  className={`min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer ${
                    role === r.id
                      ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Share Governance */}
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                Quyền Học sinh / Phụ huynh chia sẻ Live
              </span>
            </div>
            <div className="space-y-1.5">
              {(
                [
                  {
                    id: 'locked',
                    label: 'Khóa chia sẻ (Lớp nội bộ)',
                    icon: Lock,
                  },
                  {
                    id: 'public_watch',
                    label: 'Mở chia sẻ Live công khai (Ẩn học sinh)',
                    icon: Radio,
                  },
                  {
                    id: 'public_affiliate',
                    label: 'Mở chia sẻ + Gắn mã giới thiệu Phụ huynh',
                    icon: Sparkles,
                  },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSharePolicy(opt.id)}
                    className={`w-full text-left min-h-[38px] px-2.5 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer ${
                      sharePolicy === opt.id
                        ? 'border-[#0F2D52] bg-white text-[#0F2D52] font-semibold'
                        : 'border-slate-200 bg-transparent text-slate-600 hover:bg-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0 text-[#0F2D52]" aria-hidden="true" />
                    <span className="leading-snug">{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-2 text-[11px] text-slate-700 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={hideStudents}
                onChange={(e) => setHideStudents(e.target.checked)}
                className="rounded border-slate-300 text-[#0F2D52]"
              />
              <span>Tự động ẩn mặt & tên học sinh khi xuất luồng Livestream</span>
            </label>
          </div>

          {/* Primary CTAs: Launch Zen ZPD Learning, 4-Board, or Exam Stage on Google Meet Main Stage */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => void handleLaunchMainStage('zpd_learning')}
              className="w-full min-h-[46px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <MonitorPlay className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Mở Học ZPD Tinh gọn (Main Stage · Zen Mode)</span>
            </button>

            <button
              type="button"
              onClick={() => void handleLaunchMainStage('mainstage')}
              className="w-full min-h-[42px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#173D6E] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Layers className="w-4 h-4 shrink-0 text-emerald-300" aria-hidden="true" />
              <span>Mở Đầy đủ Lớp 4 Bảng ZPD (Main Stage)</span>
            </button>

            <button
              type="button"
              onClick={() => void handleLaunchExamStage()}
              className="w-full min-h-[40px] px-4 rounded-lg border border-[#0F2D52] bg-white hover:bg-slate-50 text-[#0F2D52] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <GraduationCap className="w-4 h-4 shrink-0 text-[#0F2D52]" aria-hidden="true" />
              <span>Mở Phòng Thi & Chấm Bài (Main Stage)</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopy('onetap', buildOneTapJoinMessage())}
              className="w-full min-h-[40px] px-3 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {copiedKey === 'onetap'
                  ? 'Đã chép Link 1 chạm + Mẹo iPad/Meet!'
                  : 'Copy Link Vào lớp 1 Chạm (Dán Chat Meet)'}
              </span>
            </button>
          </div>

          {/* Quick Share Links */}
          <div className="border-t border-slate-200 pt-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-slate-600 inline-flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-[#0F2D52]" aria-hidden="true" />
                URL Main Stage (Zen Mode)
              </span>
              <button
                type="button"
                onClick={() => handleCopy('main', buildMainStageUrl('zpd_learning'))}
                className="text-[#0F2D52] hover:text-[#C8102E] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" aria-hidden="true" />
                <span>{copiedKey === 'main' ? 'Đã chép' : 'Sao chép'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <a
                href={`/#zpd-stage?roomId=${encodeURIComponent(cleanRoomId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 hover:border-[#0F2D52] text-[#0F2D52] font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <MonitorPlay className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                <span>Sân khấu Sạch</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              {onExitEmbed ? (
                <button
                  type="button"
                  onClick={onExitEmbed}
                  className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 hover:border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  Đóng xem trước
                </button>
              ) : (
                <a
                  href="https://meet.google.com/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#0F2D52] text-[#0F2D52] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tạo phòng Meet</span>
                </a>
              )}
            </div>
            <p className="text-[11px] text-slate-500 flex items-start gap-1.5 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Single Active Audio Rule: Trong Google Meet, hệ thống mặc định khóa Cloudflare SFU để loại bỏ 100% tiếng vọng (echo).
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
