import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Calendar,
  Compass,
  FileText,
  GraduationCap,
  Search,
  ShieldCheck,
  Video,
  X,
  Zap,
} from 'lucide-react';
import type { CmsArticle, CmsCourse, Lang } from '../types/app';

export interface CommandPaletteItem {
  id: string;
  group: 'shortcuts' | 'courses' | 'library' | 'recordings' | 'articles';
  title: string;
  subtitle: string;
  keywords: string;
  onSelect: () => void;
}

interface GlobalCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  courses: CmsCourse[];
  articles: CmsArticle[];
  isVerifiedAdmin: boolean;
  onNavigateView: (
    view:
      | 'public'
      | 'learning'
      | 'operations'
      | 'backend'
      | 'zpd'
      | 'schedule'
      | 'library'
      | 'recordings'
      | 'handbook'
      | 'live'
  ) => void;
  onOpenLibraryItem: (itemId: string) => void;
  onOpenArticle: (article: CmsArticle) => void;
  onSelectCourse: (course: CmsCourse) => void;
  onOpenQuickJoin: () => void;
}

function normalizeSearch(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

const GROUP_LABELS: Record<CommandPaletteItem['group'], { vi: string; en: string }> = {
  shortcuts: { vi: 'Điều hướng nhanh', en: 'Quick Navigation' },
  courses: { vi: 'Chương trình học', en: 'Courses' },
  library: { vi: 'Thư viện học liệu', en: 'Library Resources' },
  recordings: { vi: 'Kho video bài giảng', en: 'Class Recordings' },
  articles: { vi: 'Bài viết chuyên môn', en: 'Articles' },
};

export function GlobalCommandPalette({
  open,
  onClose,
  lang,
  courses,
  articles,
  isVerifiedAdmin,
  onNavigateView,
  onOpenLibraryItem,
  onOpenArticle,
  onSelectCourse,
  onOpenQuickJoin,
}: GlobalCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const libraryQuery = useQuery({
    queryKey: ['command-palette-library'],
    enabled: open,
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      const res = await fetch('/api/library');
      if (!res.ok) return [] as Array<{ id: string; title: string; grade?: string; subjectTopic?: string }>;
      const data = (await res.json()) as {
        resources?: Array<{ id: string; title: string; grade?: string; subjectTopic?: string }>;
      };
      return Array.isArray(data.resources) ? data.resources : [];
    },
  });

  const recordingsQuery = useQuery({
    queryKey: ['command-palette-recordings'],
    enabled: open,
    staleTime: 2 * 60 * 1000,
    queryFn: async () => {
      const res = await fetch('/api/recordings');
      if (!res.ok) return [] as Array<{ id: string; title: string; className?: string; teacherName?: string }>;
      const data = (await res.json()) as {
        recordings?: Array<{ id: string; title: string; className?: string; teacherName?: string }>;
      };
      return Array.isArray(data.recordings) ? data.recordings : [];
    },
  });

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  const allItems = useMemo<CommandPaletteItem[]>(() => {
    const shortcuts: CommandPaletteItem[] = [
      {
        id: 'nav-learning',
        group: 'shortcuts',
        title: lang === 'vi' ? 'Cổng Học Tập Cá Nhân & Phụ Huynh' : 'Personal Learning & Parent Hub',
        subtitle: lang === 'vi' ? 'Hồ sơ ZPD · Lịch học · Phiếu ôn tập AI' : 'ZPD Profile · Schedule · AI Sheets',
        keywords: 'hoc tap ca nhan phu huynh zpd ho so tien do',
        onSelect: () => onNavigateView('learning'),
      },
      {
        id: 'nav-zpd',
        group: 'shortcuts',
        title: lang === 'vi' ? 'Phòng Học ZPD 4 Bảng & Hình Học 3D' : '4-Board ZPD Classroom & 3D Lab',
        subtitle: lang === 'vi' ? 'Bảng trắng realtime · Đồng bộ 3D trực tiếp' : 'Live whiteboard · Synced 3D lab',
        keywords: 'phong hoc zpd 4 bang 3d hinh hoc khong gian whiteboard',
        onSelect: () => onNavigateView('zpd'),
      },
      {
        id: 'nav-quickjoin',
        group: 'shortcuts',
        title: lang === 'vi' ? 'Vào lớp nhanh bằng Gmail' : 'Quick Join via Gmail',
        subtitle: lang === 'vi' ? 'Tự nhận diện phòng học đang mở' : 'Auto-detect active classroom',
        keywords: 'vao lop nhanh gmail quick join',
        onSelect: () => onOpenQuickJoin(),
      },
      {
        id: 'nav-library',
        group: 'shortcuts',
        title: lang === 'vi' ? 'Thư viện Học liệu Toán TKS' : 'TKS Math Resource Library',
        subtitle: lang === 'vi' ? 'Đề cương · Phiếu bài tập · Tài liệu PDF' : 'Worksheets · PDF Study Guides',
        keywords: 'thu vien tai lieu pdf phieu bai tap de cuong',
        onSelect: () => onNavigateView('library'),
      },
      {
        id: 'nav-recordings',
        group: 'shortcuts',
        title: lang === 'vi' ? 'Kho Video Buổi Học' : 'Class Recordings Archive',
        subtitle: lang === 'vi' ? 'Xem lại bài giảng theo chuyên đề' : 'Replay lessons by topic',
        keywords: 'video bai giang xem lai youtube recording',
        onSelect: () => onNavigateView('recordings'),
      },
      {
        id: 'nav-schedule',
        group: 'shortcuts',
        title: lang === 'vi' ? 'Lịch Học & Phòng Đang Mở' : 'Class Schedule Hub',
        subtitle: lang === 'vi' ? 'Theo dõi ca học trong tuần' : 'Weekly timetable',
        keywords: 'lich hoc thoi khoa bieu ca hoc',
        onSelect: () => onNavigateView('schedule'),
      },
      {
        id: 'nav-handbook',
        group: 'shortcuts',
        title: lang === 'vi' ? 'Cẩm Nang Trực Quan 3 Nấc ZPD' : 'Interactive 3-Tier ZPD Handbook',
        subtitle: lang === 'vi' ? 'Hướng dẫn học sinh, phụ huynh và giáo viên' : 'Interactive platform guide',
        keywords: 'cam nang huong dan so tay zpd',
        onSelect: () => onNavigateView('handbook'),
      },
      {
        id: 'nav-operations',
        group: 'shortcuts',
        title: lang === 'vi' ? 'Cổng Vận Hành & Lộ Trình 2 Chiều' : 'Operations & 2-Way Roadmaps',
        subtitle: lang === 'vi' ? 'Hồ sơ ZPD · Tiếp nhận · SLA' : 'ZPD Mastery · Admissions · SLA',
        keywords: 'van hanh lo trinh sla de xuat',
        onSelect: () => onNavigateView('operations'),
      },
    ];

    if (isVerifiedAdmin) {
      shortcuts.push({
        id: 'nav-backend',
        group: 'shortcuts',
        title: lang === 'vi' ? 'Trung tâm Quản trị Backend CMS & RBAC' : 'Backend CMS & Edge RBAC Portal',
        subtitle: lang === 'vi' ? 'Quản trị nội dung · RBAC 5 vai trò · Audit Log · VietQR' : 'CMS · RBAC · Audit · VietQR',
        keywords: 'admin backend cms quan tri rbac audit vietqr cron cloudflare',
        onSelect: () => onNavigateView('backend'),
      });
    }

    const courseItems: CommandPaletteItem[] = courses.map((course) => ({
      id: `course-${course.id}`,
      group: 'courses',
      title: lang === 'vi' ? course.titleVi : course.titleEn,
      subtitle: `${course.gradeRange} · ${course.tuitionVnd}`,
      keywords: `${course.titleVi} ${course.titleEn} ${course.gradeRange} ${course.summaryVi}`,
      onSelect: () => onSelectCourse(course),
    }));

    const libraryItems: CommandPaletteItem[] = (libraryQuery.data ?? []).slice(0, 24).map((res) => ({
      id: `lib-${res.id}`,
      group: 'library',
      title: res.title,
      subtitle: [res.grade ? `Lớp ${res.grade}` : '', res.subjectTopic || 'Tài liệu TKS']
        .filter(Boolean)
        .join(' · '),
      keywords: `${res.title} ${res.grade || ''} ${res.subjectTopic || ''}`,
      onSelect: () => onOpenLibraryItem(res.id),
    }));

    const recordingItems: CommandPaletteItem[] = (recordingsQuery.data ?? []).slice(0, 16).map((rec) => ({
      id: `rec-${rec.id}`,
      group: 'recordings',
      title: rec.title,
      subtitle: [rec.className, rec.teacherName].filter(Boolean).join(' · ') || 'Video buổi học',
      keywords: `${rec.title} ${rec.className || ''} ${rec.teacherName || ''}`,
      onSelect: () => onNavigateView('recordings'),
    }));

    const articleItems: CommandPaletteItem[] = articles.map((art) => ({
      id: `art-${art.id}`,
      group: 'articles',
      title: lang === 'vi' ? art.titleVi : art.titleEn,
      subtitle: `${lang === 'vi' ? art.categoryVi : art.categoryEn} · ${art.readMinutes} ${
        lang === 'vi' ? 'phút đọc' : 'min read'
      }`,
      keywords: `${art.titleVi} ${art.titleEn} ${art.categoryVi} ${art.categoryEn} ${art.excerptVi}`,
      onSelect: () => onOpenArticle(art),
    }));

    return [...shortcuts, ...courseItems, ...libraryItems, ...recordingItems, ...articleItems];
  }, [
    lang,
    courses,
    articles,
    isVerifiedAdmin,
    libraryQuery.data,
    recordingsQuery.data,
    onNavigateView,
    onOpenQuickJoin,
    onSelectCourse,
    onOpenLibraryItem,
    onOpenArticle,
  ]);

  const filteredItems = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return allItems.slice(0, 14);
    return allItems
      .filter((item) => {
        const hay = normalizeSearch(`${item.title} ${item.subtitle} ${item.keywords}`);
        return hay.includes(q);
      })
      .slice(0, 20);
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length > 0 ? (prev - 1 + filteredItems.length) % filteredItems.length : 0
        );
      } else if (e.key === 'Enter' && filteredItems[activeIndex]) {
        e.preventDefault();
        filteredItems[activeIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, filteredItems, activeIndex, onClose]);

  if (!open) return null;

  function renderGroupIcon(group: CommandPaletteItem['group']) {
    if (group === 'courses') return <GraduationCap className="w-4 h-4 text-[#0F2D52] shrink-0" />;
    if (group === 'library') return <BookOpen className="w-4 h-4 text-[#0F2D52] shrink-0" />;
    if (group === 'recordings') return <Video className="w-4 h-4 text-[#C8102E] shrink-0" />;
    if (group === 'articles') return <FileText className="w-4 h-4 text-slate-600 shrink-0" />;
    return <Compass className="w-4 h-4 text-[#0F2D52] shrink-0" />;
  }

  const grouped = new Map<CommandPaletteItem['group'], Array<{ item: CommandPaletteItem; flatIdx: number }>>();
  filteredItems.forEach((item, idx) => {
    const arr = grouped.get(item.group) ?? [];
    arr.push({ item, flatIdx: idx });
    grouped.set(item.group, arr);
  });

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#0F2D52]/45 backdrop-blur-[2px] flex items-start justify-center p-3 sm:p-6 sm:pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? 'Tìm kiếm nhanh toàn hệ thống' : 'Global quick search'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
          <Search className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'vi'
                ? 'Tìm khóa học, tài liệu thư viện, video, phòng ZPD...'
                : 'Search courses, library, videos, ZPD classroom...'
            }
            className="w-full bg-transparent text-sm text-[#0F2D52] placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-medium text-slate-500 hover:text-[#0F2D52] px-2 py-1 cursor-pointer"
            >
              Xóa
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tìm kiếm"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#0F2D52] hover:bg-slate-100 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="overflow-y-auto flex-1 py-2">
          {filteredItems.length === 0 ? (
            <div className="px-6 py-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0F2D52]">
                {lang === 'vi' ? 'Không tìm thấy kết quả phù hợp' : 'No matching results'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'vi'
                  ? 'Thử nhập tên chuyên đề (ví dụ: hình chóp, đạo hàm, lớp 9) hoặc mở trực tiếp Phòng học ZPD.'
                  : 'Try another topic keyword or jump directly to the ZPD Classroom.'}
              </p>
            </div>
          ) : (
            Array.from(grouped.entries()).map(([groupKey, entries]) => (
              <div key={groupKey} className="mb-2 last:mb-0">
                <p className="px-4 py-1.5 text-xs font-semibold text-slate-500">
                  {lang === 'vi' ? GROUP_LABELS[groupKey].vi : GROUP_LABELS[groupKey].en}
                </p>
                {entries.map(({ item, flatIdx }) => {
                  const isActive = flatIdx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={() => {
                        item.onSelect();
                        onClose();
                      }}
                      className={`w-full px-4 py-2.5 min-h-[44px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isActive ? 'bg-[#0F2D52]/6 text-[#0F2D52]' : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.id === 'nav-quickjoin' ? (
                          <Zap className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : item.id === 'nav-schedule' ? (
                          <Calendar className="w-4 h-4 text-[#0F2D52] shrink-0" />
                        ) : item.id === 'nav-handbook' ? (
                          <BookMarked className="w-4 h-4 text-[#0F2D52] shrink-0" />
                        ) : item.id === 'nav-backend' ? (
                          <ShieldCheck className="w-4 h-4 text-[#C8102E] shrink-0" />
                        ) : (
                          renderGroupIcon(item.group)
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F2D52] truncate">{item.title}</p>
                          <p className="text-xs text-slate-500 truncate">{item.subtitle}</p>
                        </div>
                      </div>
                      <ArrowRight
                        className={`w-4 h-4 shrink-0 transition-opacity ${
                          isActive ? 'text-[#C8102E] opacity-100' : 'text-slate-300 opacity-60'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer keyboard hints */}
        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <div className="hidden sm:flex items-center gap-3">
            <span>↑↓ Di chuyển</span>
            <span aria-hidden="true">·</span>
            <span>Enter Mở mục</span>
            <span aria-hidden="true">·</span>
            <span>Esc Đóng</span>
          </div>
          <span className="font-mono tabular-nums">{filteredItems.length} kết quả</span>
        </div>
      </div>
    </div>
  );
}
