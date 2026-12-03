import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { Lang } from '../types/app';
import {
  fetchZpdMasteryList,
  generateAdaptiveZpdWorksheet,
  upsertZpdMasteryRecord,
  type ZpdMasteryItem,
} from '../services/zpdMasteryService';
import { downloadCsvFile } from '../utils/csvExport';
import { useToast } from './ToastProvider';

interface ZpdMasteryRadarPanelProps {
  lang: Lang;
  defaultStudentName?: string;
  defaultStudentId?: string;
  canEditAnyStudent?: boolean;
}

const ZONE_META: Record<
  ZpdMasteryItem['zpdZone'],
  {
    masteryCode: 'LOCKED' | 'ASSISTED_YELLOW' | 'MASTERED_BLUE';
    labelVi: string;
    labelEn: string;
    barClass: string;
    badgeClass: string;
  }
> = {
  frustration: {
    masteryCode: 'LOCKED',
    labelVi: 'Đỏ · Cần đệm nền (<48%)',
    labelEn: 'Red · Foundation Buffer (<48%)',
    barClass: 'bg-rose-600',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  zpd_optimal: {
    masteryCode: 'ASSISTED_YELLOW',
    labelVi: 'Vàng · Đã hiểu khi có Trợ lực (48–81%)',
    labelEn: 'Yellow · Assisted Mastery (48–81%)',
    barClass: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  comfort: {
    masteryCode: 'MASTERED_BLUE',
    labelVi: 'Xanh · Đã Tự chủ ở TL0 (≥82%)',
    labelEn: 'Blue · Independent Mastery at TL0 (≥82%)',
    barClass: 'bg-sky-600',
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-200',
  },
};

export function ZpdMasteryRadarPanel({
  lang,
  defaultStudentName = '',
  defaultStudentId = '',
  canEditAnyStudent = false,
}: ZpdMasteryRadarPanelProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [gradeFilter, setGradeFilter] = useState<string>('');
  const [studentName, setStudentName] = useState(defaultStudentName);
  const [studentId, setStudentId] = useState(defaultStudentId);
  const [grade, setGrade] = useState('12');
  const [topicCode, setTopicCode] = useState('');
  const [topicLabel, setTopicLabel] = useState('');
  const [masteryScore, setMasteryScore] = useState(62);
  const [lastErrorPattern, setLastErrorPattern] = useState('');
  const [activeWorksheet, setActiveWorksheet] = useState<{
    topicLabel: string;
    studentName: string;
    content: string;
    cached: boolean;
  } | null>(null);
  const [worksheetError, setWorksheetError] = useState<string | null>(null);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const masteryQuery = useQuery({
    queryKey: ['zpd-mastery', gradeFilter],
    queryFn: () => fetchZpdMasteryList(gradeFilter ? { grade: gradeFilter } : undefined),
  });

  const upsertMutation = useMutation({
    mutationFn: upsertZpdMasteryRecord,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['zpd-mastery'] });
      setTopicCode('');
      setTopicLabel('');
      setLastErrorPattern('');
      toast.success(
        lang === 'vi'
          ? 'Đã lưu hồ sơ năng lực ZPD thành công.'
          : 'Saved ZPD mastery record successfully.'
      );
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Không thể lưu hồ sơ ZPD.');
    },
  });

  const items = masteryQuery.data ?? [];
  const avgScore =
    items.length > 0
      ? Math.round(items.reduce((acc, item) => acc + item.masteryScore, 0) / items.length)
      : 0;
  const frustrationCount = items.filter((i) => i.zpdZone === 'frustration').length;
  const zpdCount = items.filter((i) => i.zpdZone === 'zpd_optimal').length;
  const masteredCount = items.filter((i) => i.zpdZone === 'comfort').length;

  async function handleGenerateWorksheet(item: ZpdMasteryItem) {
    setGeneratingId(item.id);
    setWorksheetError(null);
    try {
      const result = await generateAdaptiveZpdWorksheet({
        studentName: item.studentName,
        grade: item.grade,
        topicLabel: item.topicLabel,
        masteryScore: item.masteryScore,
        lastErrorPattern: item.lastErrorPattern,
      });
      setActiveWorksheet({
        topicLabel: item.topicLabel,
        studentName: item.studentName,
        content: result.text,
        cached: result.cached,
      });
      toast.success(
        lang === 'vi'
          ? `Đã sinh phiếu bài tập ZPD cho "${item.topicLabel}".`
          : `Generated adaptive worksheet for "${item.topicLabel}".`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi tạo phiếu bài tập ZPD.';
      setWorksheetError(msg);
      toast.error(msg);
    } finally {
      setGeneratingId(null);
    }
  }

  function handleExportCsv() {
    if (items.length === 0) {
      toast.info(lang === 'vi' ? 'Chưa có bản ghi ZPD để xuất CSV.' : 'No ZPD records to export.');
      return;
    }
    downloadCsvFile('tks-zpd-mastery', items, [
      { header: 'Học sinh', accessor: (item) => item.studentName },
      { header: 'Khối lớp', accessor: (item) => `Lớp ${item.grade}` },
      { header: 'Chuyên đề', accessor: (item) => item.topicLabel },
      { header: 'Điểm làm chủ (%)', accessor: (item) => item.masteryScore },
      { header: 'Phân vùng ZPD', accessor: (item) => item.zpdZone },
      { header: 'Lỗi sai điển hình', accessor: (item) => item.lastErrorPattern || '' },
      { header: 'Khuyến nghị', accessor: (item) => item.recommendedAction || '' },
      { header: 'Cập nhật', accessor: (item) => item.updatedAt || '' },
    ]);
    toast.success(
      lang === 'vi'
        ? `Đã xuất ${items.length} bản ghi ZPD ra tệp CSV (hỗ trợ Excel tiếng Việt).`
        : `Exported ${items.length} ZPD records to CSV.`
    );
  }

  function handleSubmitRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!topicLabel.trim()) return;
    const normalizedCode =
      topicCode.trim() ||
      topicLabel
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48);

    upsertMutation.mutate({
      studentId: canEditAnyStudent ? studentId.trim() || undefined : undefined,
      studentName: studentName.trim() || undefined,
      grade,
      topicCode: normalizedCode || `topic-${Date.now()}`,
      topicLabel: topicLabel.trim(),
      masteryScore,
      lastErrorPattern: lastErrorPattern.trim(),
    });
  }

  return (
    <section className="space-y-6">
      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{lang === 'vi' ? 'Điểm làm chủ TB' : 'Average Mastery'}</span>
            <TrendingUp className="w-4 h-4 text-[#0F2D52]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0F2D52] tabular-nums">{avgScore}%</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{lang === 'vi' ? 'Đỏ · Cần đệm nền' : 'Red · Foundation'}</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-700 tabular-nums">{frustrationCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{lang === 'vi' ? 'Vàng · Hiểu có Trợ lực' : 'Yellow · Assisted'}</span>
            <Target className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">{zpdCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{lang === 'vi' ? 'Xanh · Tự chủ TL0' : 'Blue · TL0 Mastered'}</span>
            <CheckCircle2 className="w-4 h-4 text-sky-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-sky-700 tabular-nums">{masteredCount}</p>
        </div>
      </div>

      {/* Record / Update ZPD Mastery Form */}
      <form
        onSubmit={handleSubmitRecord}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#C8102E]" />
              <span>
                {lang === 'vi'
                  ? 'Ghi nhận Hồ sơ Làm chủ ZPD (Lưu D1 & Đồng bộ AI)'
                  : 'Record Student ZPD Mastery (Persisted to D1)'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'vi'
                ? 'Cập nhật năng lực theo chuyên đề để hệ thống tự động phân vùng ZPD và sinh phiếu bài tập thích ứng.'
                : 'Log topic mastery to classify ZPD zones and generate adaptive practice worksheets.'}
            </p>
          </div>
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-[#0F2D52]"
            aria-label={lang === 'vi' ? 'Lọc theo khối lớp' : 'Filter by grade'}
          >
            <option value="">{lang === 'vi' ? 'Tất cả khối lớp' : 'All Grades'}</option>
            {['6', '7', '8', '9', '10', '11', '12'].map((g) => (
              <option key={g} value={g}>
                {lang === 'vi' ? `Lớp ${g}` : `Grade ${g}`}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {canEditAnyStudent && (
            <input
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder={lang === 'vi' ? 'Mã/Email học sinh (tùy chọn)' : 'Student ID/Email (optional)'}
              className="h-10 rounded-lg border border-slate-300 px-3 text-xs"
            />
          )}
          <input
            type="text"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder={lang === 'vi' ? 'Họ tên học sinh' : 'Student name'}
            className="h-10 rounded-lg border border-slate-300 px-3 text-xs"
          />
          <select
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 px-3 text-xs bg-white"
          >
            {['6', '7', '8', '9', '10', '11', '12'].map((g) => (
              <option key={g} value={g}>
                {lang === 'vi' ? `Lớp ${g}` : `Grade ${g}`}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={topicLabel}
            onChange={(e) => setTopicLabel(e.target.value)}
            placeholder={lang === 'vi' ? 'Chuyên đề (vd: Thiết diện hình chóp S.ABCD)' : 'Math topic'}
            className="h-10 rounded-lg border border-slate-300 px-3 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">
                {lang === 'vi' ? 'Điểm làm chủ' : 'Mastery score'}
              </span>
              <span className="font-mono font-bold text-[#0F2D52]">{masteryScore}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={masteryScore}
              onChange={(e) => setMasteryScore(Number(e.target.value))}
              className="w-full accent-[#0F2D52]"
            />
          </div>
          <input
            type="text"
            value={lastErrorPattern}
            onChange={(e) => setLastErrorPattern(e.target.value)}
            placeholder={lang === 'vi' ? 'Lỗi sai điển hình (vd: nhầm góc nhị diện)' : 'Typical error pattern'}
            className="h-10 rounded-lg border border-slate-300 px-3 text-xs"
          />
          <button
            type="submit"
            disabled={upsertMutation.isPending || !topicLabel.trim()}
            className="h-10 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#1E4B85] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {upsertMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>{lang === 'vi' ? 'Lưu Hồ sơ ZPD' : 'Save ZPD Record'}</span>
          </button>
        </div>

        {upsertMutation.isError && (
          <p className="text-xs text-rose-700 font-medium">
            {upsertMutation.error instanceof Error
              ? upsertMutation.error.message
              : 'Không thể lưu dữ liệu.'}
          </p>
        )}
      </form>

      {/* Mastery Radar Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#0F2D52]">
            {lang === 'vi' ? 'Bản đồ Chuyên đề ZPD Đang Theo Dõi' : 'Tracked ZPD Topic Mastery Graph'}
          </h4>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs text-slate-500 tabular-nums">{items.length} bản ghi</span>
            <button
              type="button"
              disabled={items.length === 0}
              onClick={handleExportCsv}
              className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-45 text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? 'Xuất CSV' : 'Export CSV'}</span>
            </button>
          </div>
        </div>

        {masteryQuery.isLoading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{lang === 'vi' ? 'Đang tải hồ sơ ZPD...' : 'Loading ZPD records...'}</span>
          </div>
        ) : masteryQuery.isError ? (
          <div className="p-6 text-xs text-rose-700">
            {masteryQuery.error instanceof Error
              ? masteryQuery.error.message
              : 'Vui lòng đăng nhập để xem hồ sơ ZPD.'}
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {lang === 'vi'
              ? 'Chưa có bản ghi năng lực ZPD nào. Hãy thêm chuyên đề đầu tiên ở biểu mẫu phía trên.'
              : 'No ZPD mastery records yet. Add the first topic record above.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((item) => {
              const meta = ZONE_META[item.zpdZone] || ZONE_META.zpd_optimal;
              return (
                <div
                  key={item.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#0F2D52]">{item.topicLabel}</span>
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        Lớp {item.grade}
                      </span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${meta.badgeClass}`}>
                        {lang === 'vi' ? meta.labelVi : meta.labelEn}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold text-[#0F2D52]">{item.studentName}</span>
                      {item.lastErrorPattern ? ` · Lỗi gần nhất: ${item.lastErrorPattern}` : ''}
                    </p>
                    <p className="text-xs text-slate-500">{item.recommendedAction}</p>
                    <div className="w-full max-w-md h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${meta.barClass}`}
                        style={{ width: `${Math.max(4, Math.min(100, item.masteryScore))}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-lg font-bold text-[#0F2D52] tabular-nums w-12 text-right">
                      {item.masteryScore}%
                    </span>
                    <button
                      type="button"
                      disabled={generatingId === item.id}
                      onClick={() => void handleGenerateWorksheet(item)}
                      className="h-9 px-3.5 rounded-lg border border-[#0F2D52]/25 bg-[#0F2D52]/5 hover:bg-[#0F2D52] hover:text-white text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {generatingId === item.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>{lang === 'vi' ? 'Sinh Phiếu ZPD AI' : 'Generate ZPD Sheet'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {worksheetError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {worksheetError}
        </div>
      )}

      {activeWorksheet && (
        <div className="rounded-xl border border-[#0F2D52]/20 bg-white p-5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h4 className="text-sm font-bold text-[#0F2D52]">
                Phiếu Bài Tập ZPD Thích Ứng — {activeWorksheet.topicLabel}
              </h4>
              <p className="text-xs text-slate-500">
                Học sinh: {activeWorksheet.studentName}
                {activeWorksheet.cached ? ' · Phản hồi tức thì từ Edge KV Cache' : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveWorksheet(null)}
              className="text-xs font-semibold text-slate-500 hover:text-[#0F2D52] cursor-pointer"
            >
              Đóng
            </button>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800 bg-slate-50 p-4 rounded-lg border border-slate-200 max-h-[420px] overflow-y-auto">
            {activeWorksheet.content}
          </pre>
        </div>
      )}
    </section>
  );
}
