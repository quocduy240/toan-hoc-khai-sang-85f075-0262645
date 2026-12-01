import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Compass,
  Download,
  GraduationCap,
  LogIn,
  LogOut,
  Search,
  Target,
  Video,
  Zap,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { signInWithGoogle, signOutGoogle } from '../firebase';
import type { Lang } from '../types/app';
import { ZpdMasteryRadarPanel } from './ZpdMasteryRadarPanel';
import { fetchZpdMasteryList } from '../services/zpdMasteryService';
import { downloadCsvFile } from '../utils/csvExport';
import { useToast } from './ToastProvider';

interface PersonalLearningHubProps {
  lang: Lang;
  authUser: User | null;
  onBackToHome: () => void;
  onOpenZpdClassroom: (roomId: string, role: 'student' | 'parent' | 'teacher') => void;
  onOpenSchedule: () => void;
  onOpenLibrary: () => void;
  onOpenRecordings: () => void;
  onOpenQuickJoin: () => void;
  onOpenCommandSearch: () => void;
}

type LearningTab = 'zpd' | 'schedule_videos' | 'quick_tools';

interface SessionMePayload {
  authenticated: boolean;
  role: string;
  email: string | null;
  displayName: string | null;
}

interface AcademyScheduleSummary {
  id: string;
  className?: string;
  title?: string;
  teacherName?: string;
  dayLabel?: string;
  timeRange?: string;
  roomId?: string;
}

interface RecordingSummary {
  id: string;
  title: string;
  className?: string;
  teacherName?: string;
  videoUrl?: string;
  updatedAt?: string;
}

const ROLE_LABELS: Record<string, { vi: string; en: string }> = {
  superadmin: { vi: 'Quản trị tối cao', en: 'Super Admin' },
  admin: { vi: 'Quản trị viên', en: 'Administrator' },
  teacher: { vi: 'Giáo viên', en: 'Teacher' },
  parent: { vi: 'Phụ huynh', en: 'Parent' },
  student: { vi: 'Học sinh', en: 'Student' },
  guest: { vi: 'Khách', en: 'Guest' },
};

export function PersonalLearningHub({
  lang,
  authUser,
  onBackToHome,
  onOpenZpdClassroom,
  onOpenSchedule,
  onOpenLibrary,
  onOpenRecordings,
  onOpenQuickJoin,
  onOpenCommandSearch,
}: PersonalLearningHubProps) {
  const [activeTab, setActiveTab] = useState<LearningTab>('zpd');
  const [signingIn, setSigningIn] = useState(false);
  const toast = useToast();

  const meQuery = useQuery<SessionMePayload>({
    queryKey: ['session-me', authUser?.uid || 'guest'],
    queryFn: async () => {
      const res = await fetch('/api/me');
      if (!res.ok) {
        return { authenticated: Boolean(authUser), role: 'student', email: authUser?.email || null, displayName: authUser?.displayName || null };
      }
      return (await res.json()) as SessionMePayload;
    },
  });

  const academyQuery = useQuery<AcademyScheduleSummary[]>({
    queryKey: ['learning-hub-academy'],
    queryFn: async () => {
      const res = await fetch('/api/academy');
      if (!res.ok) return [];
      const body = (await res.json()) as {
        data?: { schedules?: AcademyScheduleSummary[] };
        schedules?: AcademyScheduleSummary[];
      };
      const list = body.data?.schedules ?? body.schedules ?? [];
      return Array.isArray(list) ? list : [];
    },
  });

  const recordingsQuery = useQuery<RecordingSummary[]>({
    queryKey: ['learning-hub-recordings'],
    queryFn: async () => {
      const res = await fetch('/api/recordings');
      if (!res.ok) return [];
      const body = (await res.json()) as { recordings?: RecordingSummary[] };
      return Array.isArray(body.recordings) ? body.recordings : [];
    },
  });

  const masterySummaryQuery = useQuery({
    queryKey: ['zpd-mastery', ''],
    enabled: Boolean(authUser),
    queryFn: () => fetchZpdMasteryList(),
  });

  const role = meQuery.data?.role || (authUser ? 'student' : 'guest');
  const isStaff = role === 'superadmin' || role === 'admin' || role === 'teacher';
  const roleLabel = (ROLE_LABELS[role] ?? ROLE_LABELS.student)[lang];
  const schedules = academyQuery.data ?? [];
  const recordings = recordingsQuery.data ?? [];
  const masteryItems = masterySummaryQuery.data ?? [];

  async function handleSignIn() {
    setSigningIn(true);
    try {
      await signInWithGoogle();
      toast.success(
        lang === 'vi' ? 'Đăng nhập thành công' : 'Signed in',
        lang === 'vi' ? 'Hồ sơ học tập ZPD đã sẵn sàng.' : 'Your ZPD learning profile is ready.'
      );
    } catch {
      toast.error(
        lang === 'vi' ? 'Không thể đăng nhập lúc này' : 'Sign-in failed',
        lang === 'vi' ? 'Vui lòng thử lại hoặc kiểm tra cửa sổ bật lên.' : 'Please try again.'
      );
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    await signOutGoogle();
    toast.info(lang === 'vi' ? 'Đã đăng xuất khỏi tài khoản học tập' : 'Signed out');
  }

  function handleExportMasteryCsv() {
    if (masteryItems.length === 0) {
      toast.warning(
        lang === 'vi' ? 'Chưa có dữ liệu ZPD để xuất' : 'No ZPD records to export',
        lang === 'vi' ? 'Hãy ghi nhận ít nhất một chuyên đề ZPD trước khi tải file CSV.' : 'Log a ZPD topic first.'
      );
      return;
    }
    downloadCsvFile('tks-ho-so-zpd', masteryItems, [
      { header: 'Học sinh', accessor: (r) => r.studentName },
      { header: 'Khối lớp', accessor: (r) => r.grade },
      { header: 'Chuyên đề', accessor: (r) => r.topicLabel },
      { header: 'Điểm làm chủ (%)', accessor: (r) => r.masteryScore },
      { header: 'Vùng ZPD', accessor: (r) => r.zpdZone },
      { header: 'Số lần luyện', accessor: (r) => r.attemptsCount },
      { header: 'Lỗi sai điển hình', accessor: (r) => r.lastErrorPattern },
      { header: 'Gợi ý bước tiếp theo', accessor: (r) => r.recommendedAction },
      { header: 'Cập nhật lúc', accessor: (r) => r.updatedAt },
    ]);
    toast.success(lang === 'vi' ? 'Đã tải xuống báo cáo ZPD (.csv)' : 'Downloaded ZPD report (.csv)');
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex flex-col">
      {/* Clean Single-Row Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0F2D52] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Trang chủ' : 'Home'}</span>
            </button>
            <span className="text-slate-300" aria-hidden="true">/</span>
            <h1 className="font-display text-base sm:text-lg font-bold text-[#0F2D52] truncate">
              {lang === 'vi' ? 'Cổng Học Tập Cá Nhân' : 'Personal Learning Hub'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCommandSearch}
              className="min-h-[40px] px-3 rounded-lg border border-slate-200 hover:border-[#0F2D52] text-xs font-medium text-slate-700 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'vi' ? 'Tìm nhanh' : 'Search'}</span>
              <span className="hidden md:inline font-mono text-[11px] text-slate-400">Ctrl+K</span>
            </button>
            {authUser ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-h-[40px] px-3 rounded-lg border border-slate-200 hover:border-[#C8102E] hover:text-[#C8102E] text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{lang === 'vi' ? 'Đăng xuất' : 'Sign out'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#1E4B85] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Đăng nhập Google' : 'Sign in'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 flex-1">
        {/* Account & Quick Overview Banner */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs font-medium text-slate-500">
              {authUser
                ? `${roleLabel} · ${authUser.email || ''}`
                : lang === 'vi'
                  ? 'Chưa đăng nhập tài khoản học tập'
                  : 'Not signed in'}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F2D52] text-balance">
              {authUser
                ? lang === 'vi'
                  ? `Xin chào, ${authUser.displayName || 'Thành viên TKS'}`
                  : `Welcome back, ${authUser.displayName || 'TKS Learner'}`
                : lang === 'vi'
                  ? 'Theo dõi tiến độ ZPD, lịch học và phiếu ôn tập AI của riêng bạn'
                  : 'Track your ZPD mastery, class schedule, and adaptive AI worksheets'}
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl">
              {lang === 'vi'
                ? 'Mọi buổi học sắp tới, biểu đồ chuyên đề ZPD và video bài giảng đều được đồng bộ tự động trên cả máy tính, tablet và điện thoại.'
                : 'Upcoming classes, ZPD topic mastery, and class recordings stay synced across desktop, tablet, and mobile.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenQuickJoin}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Vào lớp nhanh' : 'Quick Join'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenZpdClassroom('tks-zpd-room-1', isStaff ? 'teacher' : 'student')}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#0F2D52] hover:bg-[#1E4B85] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Phòng ZPD 4 Bảng' : '4-Board Classroom'}</span>
            </button>
            {authUser && (
              <button
                type="button"
                onClick={handleExportMasteryCsv}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 hover:border-[#0F2D52] bg-white text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{lang === 'vi' ? 'Xuất CSV ZPD' : 'Export ZPD CSV'}</span>
              </button>
            )}
          </div>
        </section>

        {/* Segmented Navigation Control */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {[
              { id: 'zpd' as LearningTab, label: lang === 'vi' ? 'Hồ sơ ZPD & Phiếu AI' : 'ZPD Mastery & AI', Icon: Target },
              { id: 'schedule_videos' as LearningTab, label: lang === 'vi' ? 'Lịch học & Video gần nhất' : 'Schedule & Videos', Icon: Calendar },
              { id: 'quick_tools' as LearningTab, label: lang === 'vi' ? 'Thư viện & Công cụ' : 'Library & Tools', Icon: BookOpen },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === id
                    ? 'bg-white text-[#0F2D52] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F2D52]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span className="font-mono tabular-nums">{schedules.length} lịch học</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{recordings.length} video</span>
            {authUser && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{masteryItems.length} chuyên đề ZPD</span>
              </>
            )}
          </div>
        </div>

        {/* Tab 1: Personal ZPD Mastery Graph & Adaptive AI Worksheets */}
        {activeTab === 'zpd' && (
          authUser ? (
            <ZpdMasteryRadarPanel
              lang={lang}
              defaultStudentName={authUser.displayName || ''}
              defaultStudentId={authUser.uid}
              canEditAnyStudent={isStaff}
            />
          ) : (
            <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
              <GraduationCap className="w-8 h-8 text-[#0F2D52] mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-bold text-[#0F2D52]">
                  {lang === 'vi' ? 'Đăng nhập để mở Hồ sơ Năng lực ZPD cá nhân' : 'Sign in to view your ZPD Profile'}
                </h3>
                <p className="text-sm text-slate-600">
                  {lang === 'vi'
                    ? 'Sau khi đăng nhập Google, hệ thống sẽ lưu lịch sử chuyên đề, xác định vùng ZPD tối ưu và sinh phiếu bài tập AI sát với lỗi sai gần nhất của bạn.'
                    : 'Sign in with Google to save topic progress, track your ZPD zone, and generate personalized AI worksheets.'}
                </p>
              </div>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{lang === 'vi' ? 'Đăng nhập bằng Google ngay' : 'Sign in with Google'}</span>
              </button>
            </section>
          )
        )}

        {/* Tab 2: Upcoming Classes & Recent Recordings */}
        {activeTab === 'schedule_videos' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0F2D52]">
                  {lang === 'vi' ? 'Lịch học đang hoạt động' : 'Active Class Schedules'}
                </h3>
                <button
                  type="button"
                  onClick={onOpenSchedule}
                  className="text-xs font-semibold text-[#C8102E] hover:underline cursor-pointer"
                >
                  {lang === 'vi' ? 'Xem toàn bộ lịch' : 'View all'}
                </button>
              </div>
              <div className="divide-y divide-slate-100 flex-1">
                {academyQuery.isLoading ? (
                  <p className="p-6 text-xs text-slate-500">Đang tải lịch học...</p>
                ) : schedules.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500 space-y-3">
                    <p>{lang === 'vi' ? 'Chưa có ca học nào được công bố trong tuần này.' : 'No schedules published yet.'}</p>
                    <button
                      type="button"
                      onClick={onOpenSchedule}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 text-[#0F2D52] font-semibold cursor-pointer"
                    >
                      Mở bảng lịch học
                    </button>
                  </div>
                ) : (
                  schedules.slice(0, 6).map((item) => (
                    <div key={item.id} className="p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F2D52] truncate">
                          {item.className || item.title || 'Lớp Toán ZPD'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {[item.dayLabel, item.timeRange, item.teacherName].filter(Boolean).join(' · ') || 'Lịch trực tuyến TKS'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenZpdClassroom(item.roomId || 'tks-zpd-room-1', isStaff ? 'teacher' : 'student')}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Vào phòng
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0F2D52]">
                  {lang === 'vi' ? 'Video buổi học mới cập nhật' : 'Latest Class Recordings'}
                </h3>
                <button
                  type="button"
                  onClick={onOpenRecordings}
                  className="text-xs font-semibold text-[#C8102E] hover:underline cursor-pointer"
                >
                  {lang === 'vi' ? 'Mở kho video' : 'Open archive'}
                </button>
              </div>
              <div className="divide-y divide-slate-100 flex-1">
                {recordingsQuery.isLoading ? (
                  <p className="p-6 text-xs text-slate-500">Đang tải danh sách video...</p>
                ) : recordings.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500 space-y-3">
                    <p>{lang === 'vi' ? 'Chưa có video buổi học nào được lưu.' : 'No recordings available yet.'}</p>
                    <button
                      type="button"
                      onClick={onOpenRecordings}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 text-[#0F2D52] font-semibold cursor-pointer"
                    >
                      Mở kho video
                    </button>
                  </div>
                ) : (
                  recordings.slice(0, 6).map((rec) => (
                    <div key={rec.id} className="p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F2D52] truncate">{rec.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {[rec.className, rec.teacherName].filter(Boolean).join(' · ') || 'Bài giảng TKS'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenRecordings}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Xem lại</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* Tab 3: Quick Study Tools */}
        {activeTab === 'quick_tools' && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                title: lang === 'vi' ? 'Thư viện Học liệu & Đề cương' : 'Study Library & Worksheets',
                desc: lang === 'vi'
                  ? 'Truy cập tài liệu PDF, đề cương ôn thi và học liệu được phân loại theo từng khối lớp.'
                  : 'Access PDF worksheets and guides organized by grade.',
                cta: lang === 'vi' ? 'Mở Thư viện' : 'Open Library',
                onClick: onOpenLibrary,
              },
              {
                title: lang === 'vi' ? 'Phòng Học 4 Bảng & Hình Học 3D' : '4-Board ZPD & 3D Lab',
                desc: lang === 'vi'
                  ? 'Vẽ bảng trắng đồng bộ thời gian thực và quan sát mô hình hình học không gian 3D trực tiếp cùng thầy.'
                  : 'Collaborate on live whiteboards and follow synced 3D geometry models.',
                cta: lang === 'vi' ? 'Vào Phòng Học' : 'Enter Classroom',
                onClick: () => onOpenZpdClassroom('tks-zpd-room-1', isStaff ? 'teacher' : 'student'),
              },
              {
                title: lang === 'vi' ? 'Kho Video & Nhật Ký Buổi Học' : 'Video Archive',
                desc: lang === 'vi'
                  ? 'Ôn tập lại từng chương bài giảng và ghi chú trọng tâm sau mỗi ca học.'
                  : 'Review recorded sessions and key takeaways after class.',
                cta: lang === 'vi' ? 'Xem Kho Video' : 'View Videos',
                onClick: onOpenRecordings,
              },
            ].map((card) => (
              <div
                key={card.title}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-[#0F2D52]">{card.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{card.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={card.onClick}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#0F2D52] hover:bg-[#1E4B85] text-white text-xs font-semibold self-start cursor-pointer"
                >
                  {card.cta}
                </button>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
