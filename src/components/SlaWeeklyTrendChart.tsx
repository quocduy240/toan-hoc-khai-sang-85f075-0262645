import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { BarChart3, CalendarDays } from 'lucide-react';
import type { Lang } from '../types/app';
import type { ProposalStatus } from '../types/operations';

export type WeeklyChartBucket = 'overdue' | 'approaching' | 'on_track' | 'closed';

export interface WeeklyChartTicketInput {
  id: string;
  bucket: WeeklyChartBucket;
  status: ProposalStatus;
  createdAtIso: string;
  updatedAtIso: string;
}

interface SlaWeeklyTrendChartProps {
  lang: Lang;
  items: WeeklyChartTicketInput[];
  activeBucket: 'all' | WeeklyChartBucket;
  onSelectBucket: (bucket: 'all' | WeeklyChartBucket) => void;
}

type ChartMode = 'daily' | 'status';

interface DailyBucketPoint {
  dateKey: string;
  dayLabel: string;
  fullDateLabel: string;
  overdue: number;
  approaching: number;
  onTrack: number;
  closed: number;
  total: number;
}

interface StatusBreakdownPoint {
  key: string;
  label: string;
  count: number;
  color: string;
  bucketTarget: WeeklyChartBucket | 'all';
}

const VI_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDayTick(d: Date, isToday: boolean, lang: Lang): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  if (isToday) {
    return lang === 'vi' ? `Hôm nay (${dd}/${mm})` : `Today (${mm}/${dd})`;
  }
  const wk = lang === 'vi' ? VI_WEEKDAYS[d.getDay()] : EN_WEEKDAYS[d.getDay()];
  return `${wk} ${dd}/${mm}`;
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  payload?: DailyBucketPoint | StatusBreakdownPoint;
}

function DailyTrendTooltip({
  active,
  payload,
  lang,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  lang: Lang;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload as DailyBucketPoint | undefined;
  if (!point) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg px-3.5 py-2.5 text-xs min-w-[190px]">
      <p className="font-semibold text-[#0F2D52] border-b border-slate-100 pb-1.5 mb-1.5">
        {point.fullDateLabel}
      </p>
      <div className="space-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#C8102E] font-semibold">
            <span className="w-2 h-2 rounded-xs bg-[#C8102E]" aria-hidden="true" />
            {lang === 'vi' ? 'Quá hạn' : 'Overdue'}
          </span>
          <span className="font-bold text-[#0F2D52]">{point.overdue}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-amber-800 font-semibold">
            <span className="w-2 h-2 rounded-xs bg-amber-500" aria-hidden="true" />
            {lang === 'vi' ? 'Sắp đến hạn' : 'Approaching'}
          </span>
          <span className="font-bold text-[#0F2D52]">{point.approaching}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#0F2D52]">
            <span className="w-2 h-2 rounded-xs bg-[#0F2D52]" aria-hidden="true" />
            {lang === 'vi' ? 'Trong hạn' : 'On Track'}
          </span>
          <span className="font-bold text-[#0F2D52]">{point.onTrack}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
            <span className="w-2 h-2 rounded-xs bg-emerald-600" aria-hidden="true" />
            {lang === 'vi' ? 'Hoàn thành' : 'Completed'}
          </span>
          <span className="font-bold text-[#0F2D52]">{point.closed}</span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-1 mt-1 text-slate-600">
          <span>{lang === 'vi' ? 'Tổng trong ngày' : 'Daily Total'}</span>
          <span className="font-bold text-[#0F2D52]">{point.total}</span>
        </div>
      </div>
    </div>
  );
}

function StatusBreakdownTooltip({
  active,
  payload,
  lang,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  lang: Lang;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload as StatusBreakdownPoint | undefined;
  if (!point) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg px-3.5 py-2 text-xs">
      <p className="font-semibold text-[#0F2D52]">{point.label}</p>
      <p className="font-mono text-[11px] text-slate-600 mt-1 tabular-nums">
        <span className="font-bold text-[#0F2D52]">{point.count}</span>{' '}
        {lang === 'vi' ? 'ticket trong 7 ngày qua' : 'ticket(s) in past 7 days'}
      </p>
    </div>
  );
}

export function SlaWeeklyTrendChart({
  lang,
  items,
  activeBucket,
  onSelectBucket,
}: SlaWeeklyTrendChartProps) {
  const [chartMode, setChartMode] = useState<ChartMode>('daily');

  const analytics = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days: DailyBucketPoint[] = [];
    const dayMap = new Map<string, DailyBucketPoint>();

    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const key = toLocalDateKey(d);
      const isToday = offset === 0;
      const point: DailyBucketPoint = {
        dateKey: key,
        dayLabel: formatDayTick(d, isToday, lang),
        fullDateLabel: d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
          weekday: 'long',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }),
        overdue: 0,
        approaching: 0,
        onTrack: 0,
        closed: 0,
        total: 0,
      };
      days.push(point);
      dayMap.set(key, point);
    }

    let weeklyTotal = 0;
    let weeklyOverdue = 0;
    let weeklyApproaching = 0;
    let weeklyOnTrack = 0;
    let weeklyClosed = 0;
    let weeklyPendingApproval = 0;
    let weeklyInProgress = 0;

    for (const item of items) {
      const refIso =
        item.bucket === 'closed' && item.updatedAtIso ? item.updatedAtIso : item.createdAtIso;
      const parsed = new Date(refIso);
      const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
      const key = toLocalDateKey(safeDate);
      const target = dayMap.get(key);
      if (!target) continue;

      weeklyTotal += 1;
      target.total += 1;

      if (item.bucket === 'overdue') {
        target.overdue += 1;
        weeklyOverdue += 1;
      } else if (item.bucket === 'approaching') {
        target.approaching += 1;
        weeklyApproaching += 1;
      } else if (item.bucket === 'closed') {
        target.closed += 1;
        weeklyClosed += 1;
      } else {
        target.onTrack += 1;
        weeklyOnTrack += 1;
      }

      if (item.status === 'new' || item.status === 'triaged') {
        weeklyPendingApproval += 1;
      } else if (item.status === 'in_progress') {
        weeklyInProgress += 1;
      }
    }

    const activeDayCount = days.filter((d) => d.total > 0).length;
    const weeklyCompletionRate =
      weeklyTotal > 0 ? Math.round((weeklyClosed / weeklyTotal) * 100) : 0;
    const weeklyOverdueRate =
      weeklyTotal > 0 ? Math.round((weeklyOverdue / weeklyTotal) * 100) : 0;

    const statusData: StatusBreakdownPoint[] = [
      {
        key: 'overdue',
        label: lang === 'vi' ? 'Quá hạn SLA' : 'Overdue',
        count: weeklyOverdue,
        color: '#C8102E',
        bucketTarget: 'overdue',
      },
      {
        key: 'approaching',
        label: lang === 'vi' ? 'Sắp đến hạn' : 'Approaching',
        count: weeklyApproaching,
        color: '#D97706',
        bucketTarget: 'approaching',
      },
      {
        key: 'pending_approval',
        label: lang === 'vi' ? 'Chờ duyệt' : 'Pending Review',
        count: weeklyPendingApproval,
        color: '#475569',
        bucketTarget: 'all',
      },
      {
        key: 'in_progress',
        label: lang === 'vi' ? 'Đang xử lý' : 'In Progress',
        count: weeklyInProgress,
        color: '#0F2D52',
        bucketTarget: 'on_track',
      },
      {
        key: 'closed',
        label: lang === 'vi' ? 'Hoàn thành' : 'Completed',
        count: weeklyClosed,
        color: '#16A34A',
        bucketTarget: 'closed',
      },
    ];

    return {
      days,
      statusData,
      weeklyTotal,
      weeklyOverdue,
      weeklyApproaching,
      weeklyOnTrack,
      weeklyClosed,
      weeklyCompletionRate,
      weeklyOverdueRate,
      activeDayCount,
    };
  }, [items, lang]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Chart Header */}
      <div className="px-4 py-3.5 border-b border-slate-200 bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-[#0F2D52] shrink-0 mt-0.5">
            <BarChart3 className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#0F2D52]">
              {lang === 'vi'
                ? 'Biểu đồ xu hướng ticket SLA trong 7 ngày qua'
                : 'Past 7 Days SLA Ticket Status Overview'}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
              {lang === 'vi'
                ? `${analytics.weeklyTotal}/${items.length} ticket ghi nhận trong tuần qua · Hoàn thành ${analytics.weeklyCompletionRate}% · Quá hạn ${analytics.weeklyOverdueRate}%`
                : `${analytics.weeklyTotal}/${items.length} tickets in past 7 days · ${analytics.weeklyCompletionRate}% completed · ${analytics.weeklyOverdueRate}% overdue`}
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div
          className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg shrink-0 self-start lg:self-auto"
          role="group"
          aria-label={lang === 'vi' ? 'Chế độ hiển thị biểu đồ' : 'Chart view mode'}
        >
          <button
            type="button"
            onClick={() => setChartMode('daily')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              chartMode === 'daily'
                ? 'bg-[#0F2D52] text-white'
                : 'text-slate-600 hover:text-[#0F2D52]'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'vi' ? 'Xu hướng 7 ngày' : '7-Day Trend'}</span>
          </button>
          <button
            type="button"
            onClick={() => setChartMode('status')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              chartMode === 'status'
                ? 'bg-[#0F2D52] text-white'
                : 'text-slate-600 hover:text-[#0F2D52]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'vi' ? 'Theo trạng thái' : 'By Status'}</span>
          </button>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="p-4 sm:p-5 space-y-3">
        <div className="h-[245px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'daily' ? (
              <BarChart
                data={analytics.days}
                margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                barCategoryGap="24%"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  content={<DailyTrendTooltip lang={lang} />}
                />
                <Bar
                  dataKey="closed"
                  stackId="sla"
                  name={lang === 'vi' ? 'Hoàn thành' : 'Completed'}
                  fill="#16A34A"
                  maxBarSize={44}
                />
                <Bar
                  dataKey="onTrack"
                  stackId="sla"
                  name={lang === 'vi' ? 'Trong hạn' : 'On Track'}
                  fill="#0F2D52"
                  maxBarSize={44}
                />
                <Bar
                  dataKey="approaching"
                  stackId="sla"
                  name={lang === 'vi' ? 'Sắp đến hạn' : 'Approaching'}
                  fill="#D97706"
                  maxBarSize={44}
                />
                <Bar
                  dataKey="overdue"
                  stackId="sla"
                  name={lang === 'vi' ? 'Quá hạn' : 'Overdue'}
                  fill="#C8102E"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            ) : (
              <BarChart
                data={analytics.statusData}
                margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                barCategoryGap="28%"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#334155', fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  content={<StatusBreakdownTooltip lang={lang} />}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={56}>
                  {analytics.statusData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Interactive Legend & Quick-Filter Controls */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  id: 'overdue',
                  labelVi: `Quá hạn (${analytics.weeklyOverdue})`,
                  labelEn: `Overdue (${analytics.weeklyOverdue})`,
                  swatch: 'bg-[#C8102E]',
                },
                {
                  id: 'approaching',
                  labelVi: `Sắp đến hạn (${analytics.weeklyApproaching})`,
                  labelEn: `Approaching (${analytics.weeklyApproaching})`,
                  swatch: 'bg-amber-600',
                },
                {
                  id: 'on_track',
                  labelVi: `Trong hạn (${analytics.weeklyOnTrack})`,
                  labelEn: `On Track (${analytics.weeklyOnTrack})`,
                  swatch: 'bg-[#0F2D52]',
                },
                {
                  id: 'closed',
                  labelVi: `Hoàn thành (${analytics.weeklyClosed})`,
                  labelEn: `Completed (${analytics.weeklyClosed})`,
                  swatch: 'bg-emerald-600',
                },
              ] as Array<{
                id: WeeklyChartBucket;
                labelVi: string;
                labelEn: string;
                swatch: string;
              }>
            ).map((legend) => {
              const selected = activeBucket === legend.id;
              return (
                <button
                  key={legend.id}
                  type="button"
                  onClick={() => onSelectBucket(selected ? 'all' : legend.id)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-mono tabular-nums inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#0F2D52] bg-[#0F2D52] text-white font-semibold'
                      : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-xs shrink-0 ${
                      selected ? 'bg-white' : legend.swatch
                    }`}
                    aria-hidden="true"
                  />
                  <span>{lang === 'vi' ? legend.labelVi : legend.labelEn}</span>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-slate-500">
            {analytics.activeDayCount <= 1 && analytics.weeklyTotal > 0
              ? lang === 'vi'
                ? 'Nhấn chú giải để lọc bảng · Tự cộng dồn theo từng ngày phát sinh'
                : 'Click legend to filter · Accumulates daily as tickets arrive'
              : lang === 'vi'
                ? 'Nhấn vào từng trạng thái chú giải để lọc nhanh danh sách bên dưới'
                : 'Click any legend item to filter the ticket table below'}
          </p>
        </div>
      </div>
    </div>
  );
}
