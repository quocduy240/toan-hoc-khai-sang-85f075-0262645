import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import { Users, Scale, BarChart2 } from 'lucide-react';
import type { Lang } from '../types/app';
import type { ProposalOwnerRole } from '../types/operations';

export interface MentorWorkloadInput {
  key: string;
  name: string;
  ownerRole: ProposalOwnerRole;
  isTeacher: boolean;
  total: number;
  overdue: number;
  approaching: number;
  onTrack: number;
  closed: number;
  complianceRate: number;
}

interface SlaMentorWorkloadChartProps {
  lang: Lang;
  mentors: MentorWorkloadInput[];
  activeAssigneeKey: string;
  onSelectMentor: (mentorKey: string) => void;
}

type WorkloadScope = 'all' | 'teachers';
type WorkloadMetricMode = 'stacked' | 'total';

interface WorkloadChartRow extends MentorWorkloadInput {
  shortName: string;
  openCount: number;
  roleLabel: string;
  deltaFromAvg: number;
}

function shortenMentorName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length <= 18) return trimmed;
  // Preserve title prefix + last 2 words (e.g., "ThS. Trần Minh Khôi" -> "ThS. Minh Khôi")
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 3) {
    const first = parts[0];
    const lastTwo = parts.slice(-2).join(' ');
    const candidate = `${first} ${lastTwo}`;
    if (candidate.length <= 20) return candidate;
  }
  return `${trimmed.slice(0, 17)}…`;
}

interface CustomTooltipPayloadItem {
  payload?: WorkloadChartRow;
}

function MentorWorkloadTooltip({
  active,
  payload,
  lang,
  avgLoad,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  lang: Lang;
  avgLoad: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const deltaLabel =
    row.deltaFromAvg > 0.35
      ? lang === 'vi'
        ? `+${row.deltaFromAvg.toFixed(1)} so với TB (tải cao)`
        : `+${row.deltaFromAvg.toFixed(1)} vs avg (high load)`
      : row.deltaFromAvg < -0.35
        ? lang === 'vi'
          ? `${row.deltaFromAvg.toFixed(1)} so với TB (còn dư tải)`
          : `${row.deltaFromAvg.toFixed(1)} vs avg (spare capacity)`
        : lang === 'vi'
          ? 'Cân bằng quanh mức trung bình'
          : 'Balanced near average';

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-lg px-3.5 py-2.5 text-xs min-w-[225px]">
      <div className="border-b border-slate-100 pb-1.5 mb-1.5">
        <p className="font-bold text-[#0F2D52]">{row.name}</p>
        <p className="text-[11px] text-slate-500">{row.roleLabel}</p>
      </div>

      <div className="space-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#C8102E] font-semibold">
            <span className="w-2 h-2 rounded-xs bg-[#C8102E]" aria-hidden="true" />
            {lang === 'vi' ? 'Quá hạn SLA' : 'Overdue'}
          </span>
          <span className="font-bold text-[#0F2D52]">{row.overdue}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-amber-800 font-semibold">
            <span className="w-2 h-2 rounded-xs bg-amber-500" aria-hidden="true" />
            {lang === 'vi' ? 'Sắp đến hạn' : 'Approaching'}
          </span>
          <span className="font-bold text-[#0F2D52]">{row.approaching}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#0F2D52]">
            <span className="w-2 h-2 rounded-xs bg-[#0F2D52]" aria-hidden="true" />
            {lang === 'vi' ? 'Trong hạn' : 'On Track'}
          </span>
          <span className="font-bold text-[#0F2D52]">{row.onTrack}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
            <span className="w-2 h-2 rounded-xs bg-emerald-600" aria-hidden="true" />
            {lang === 'vi' ? 'Hoàn thành' : 'Completed'}
          </span>
          <span className="font-bold text-[#0F2D52]">{row.closed}</span>
        </div>

        <div className="border-t border-slate-100 pt-1.5 mt-1.5 space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-600">{lang === 'vi' ? 'Tổng phụ trách' : 'Total Assigned'}</span>
            <span className="font-bold text-[#0F2D52]">
              {row.total} ({row.complianceRate}% SLA)
            </span>
          </div>
          <p className="font-sans text-[11px] text-slate-500">
            {deltaLabel} ({lang === 'vi' ? 'TB' : 'Avg'}: {avgLoad.toFixed(1)})
          </p>
        </div>
      </div>
    </div>
  );
}

export function SlaMentorWorkloadChart({
  lang,
  mentors,
  activeAssigneeKey,
  onSelectMentor,
}: SlaMentorWorkloadChartProps) {
  const [scope, setScope] = useState<WorkloadScope>('all');
  const [metricMode, setMetricMode] = useState<WorkloadMetricMode>('stacked');

  const teacherCount = useMemo(
    () => mentors.filter((m) => m.isTeacher).length,
    [mentors]
  );

  const analytics = useMemo(() => {
    const scoped = scope === 'teachers' ? mentors.filter((m) => m.isTeacher) : mentors;
    const totalTickets = scoped.reduce((sum, m) => sum + m.total, 0);
    const avgLoad = scoped.length > 0 ? totalTickets / scoped.length : 0;

    const roleText = (m: MentorWorkloadInput) => {
      if (m.isTeacher) return lang === 'vi' ? 'Giáo viên / Mentor' : 'Teacher / Mentor';
      if (m.ownerRole === 'admin') return lang === 'vi' ? 'Quản trị Web' : 'Web Admin';
      return lang === 'vi' ? 'Giáo vụ & Điều phối' : 'Operations Coordinator';
    };

    const rows: WorkloadChartRow[] = [...scoped]
      .sort((a, b) => {
        if (b.total !== a.total) return b.total - a.total;
        if (a.isTeacher !== b.isTeacher) return a.isTeacher ? -1 : 1;
        return a.name.localeCompare(b.name, 'vi');
      })
      .map((m) => ({
        ...m,
        shortName: shortenMentorName(m.name),
        openCount: m.overdue + m.approaching + m.onTrack,
        roleLabel: roleText(m),
        deltaFromAvg: m.total - avgLoad,
      }));

    const busiest = rows[0] ?? null;
    const lightest = rows.length > 1 ? rows[rows.length - 1] : null;
    const spread = busiest && lightest ? Math.max(0, busiest.total - lightest.total) : 0;

    return {
      rows,
      totalTickets,
      avgLoad,
      busiest,
      lightest,
      spread,
    };
  }, [mentors, scope, lang]);

  function handleBarClick(entry: unknown) {
    if (!entry || typeof entry !== 'object') return;
    const row = entry as { key?: string; payload?: { key?: string } };
    const targetKey = row.key || row.payload?.key;
    if (!targetKey) return;
    onSelectMentor(activeAssigneeKey === targetKey ? 'all' : targetKey);
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-200 bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-[#0F2D52] shrink-0 mt-0.5">
            <Scale className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#0F2D52]">
              {lang === 'vi'
                ? 'Phân bổ khối lượng ticket theo Giáo viên / Mentor phụ trách'
                : 'Ticket Workload Distribution by Assigned Mentor'}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
              {analytics.rows.length === 0
                ? lang === 'vi'
                  ? 'Chưa có dữ liệu phân công mentor'
                  : 'No mentor assignment data yet'
                : lang === 'vi'
                  ? `TB ${analytics.avgLoad.toFixed(1)} ticket/người · Cao nhất: ${analytics.busiest?.name ?? '—'} (${analytics.busiest?.total ?? 0}) · Chênh lệch tải: ${analytics.spread} ticket`
                  : `Avg ${analytics.avgLoad.toFixed(1)} tickets/person · Highest: ${analytics.busiest?.name ?? '—'} (${analytics.busiest?.total ?? 0}) · Spread: ${analytics.spread}`}
            </p>
          </div>
        </div>

        {/* Scope & Mode Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-auto">
          {teacherCount > 0 && (
            <div
              className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg"
              role="group"
              aria-label={lang === 'vi' ? 'Phạm vi nhân sự biểu đồ' : 'Workload chart scope'}
            >
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  scope === 'all'
                    ? 'bg-[#0F2D52] text-white'
                    : 'text-slate-600 hover:text-[#0F2D52]'
                }`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {lang === 'vi'
                    ? `Tất cả (${mentors.length})`
                    : `All (${mentors.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setScope('teachers')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  scope === 'teachers'
                    ? 'bg-[#0F2D52] text-white'
                    : 'text-slate-600 hover:text-[#0F2D52]'
                }`}
              >
                {lang === 'vi'
                  ? `Chỉ Mentor (${teacherCount})`
                  : `Mentors Only (${teacherCount})`}
              </button>
            </div>
          )}

          <div
            className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg"
            role="group"
            aria-label={lang === 'vi' ? 'Kiểu cột biểu đồ' : 'Bar chart breakdown mode'}
          >
            <button
              type="button"
              onClick={() => setMetricMode('stacked')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                metricMode === 'stacked'
                  ? 'bg-[#0F2D52] text-white'
                  : 'text-slate-600 hover:text-[#0F2D52]'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? 'Theo trạng thái' : 'By Status'}</span>
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('total')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                metricMode === 'total'
                  ? 'bg-[#0F2D52] text-white'
                  : 'text-slate-600 hover:text-[#0F2D52]'
              }`}
            >
              {lang === 'vi' ? 'Tổng tải' : 'Total Load'}
            </button>
          </div>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="p-4 sm:p-5 space-y-3">
        {analytics.rows.length === 0 ? (
          <div className="h-[245px] flex items-center justify-center text-xs text-slate-500">
            {lang === 'vi'
              ? 'Chưa có ticket nào được gán cho giáo viên/mentor trong phạm vi này.'
              : 'No tickets assigned to mentors in this scope yet.'}
          </div>
        ) : (
          <div className="h-[245px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.rows}
                margin={{ top: 10, right: 16, left: -14, bottom: 4 }}
                barCategoryGap="26%"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="shortName"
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
                  content={<MentorWorkloadTooltip lang={lang} avgLoad={analytics.avgLoad} />}
                />
                {analytics.avgLoad > 0 && (
                  <ReferenceLine
                    y={analytics.avgLoad}
                    stroke="#64748B"
                    strokeDasharray="4 4"
                    label={{
                      value:
                        lang === 'vi'
                          ? `TB ${analytics.avgLoad.toFixed(1)}`
                          : `Avg ${analytics.avgLoad.toFixed(1)}`,
                      position: 'insideTopRight',
                      fill: '#475569',
                      fontSize: 10,
                      fontWeight: 600,
                    }}
                  />
                )}

                {metricMode === 'stacked' ? (
                  <>
                    <Bar
                      dataKey="closed"
                      stackId="workload"
                      name={lang === 'vi' ? 'Hoàn thành' : 'Completed'}
                      fill="#16A34A"
                      maxBarSize={52}
                      className="cursor-pointer"
                      onClick={(data) => handleBarClick(data)}
                    />
                    <Bar
                      dataKey="onTrack"
                      stackId="workload"
                      name={lang === 'vi' ? 'Trong hạn' : 'On Track'}
                      fill="#0F2D52"
                      maxBarSize={52}
                      className="cursor-pointer"
                      onClick={(data) => handleBarClick(data)}
                    />
                    <Bar
                      dataKey="approaching"
                      stackId="workload"
                      name={lang === 'vi' ? 'Sắp đến hạn' : 'Approaching'}
                      fill="#D97706"
                      maxBarSize={52}
                      className="cursor-pointer"
                      onClick={(data) => handleBarClick(data)}
                    />
                    <Bar
                      dataKey="overdue"
                      stackId="workload"
                      name={lang === 'vi' ? 'Quá hạn' : 'Overdue'}
                      fill="#C8102E"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={52}
                      className="cursor-pointer"
                      onClick={(data) => handleBarClick(data)}
                    />
                  </>
                ) : (
                  <Bar
                    dataKey="total"
                    name={lang === 'vi' ? 'Tổng ticket phụ trách' : 'Total Assigned Tickets'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={56}
                    className="cursor-pointer"
                    onClick={(data) => handleBarClick(data)}
                  >
                    {analytics.rows.map((entry) => {
                      const isSelected = activeAssigneeKey === entry.key;
                      const isDimmed =
                        activeAssigneeKey !== 'all' &&
                        activeAssigneeKey !== '__teachers_only__' &&
                        !isSelected;
                      const baseFill =
                        entry.overdue > 0
                          ? '#C8102E'
                          : entry.deltaFromAvg > 0.5
                            ? '#D97706'
                            : '#0F2D52';
                      return (
                        <Cell
                          key={entry.key}
                          fill={baseFill}
                          fillOpacity={isDimmed ? 0.35 : 1}
                        />
                      );
                    })}
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Interactive Mentor Filter Footer & Workload Balance Cue */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {analytics.rows.map((row) => {
              const selected = activeAssigneeKey === row.key;
              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => onSelectMentor(selected ? 'all' : row.key)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-mono tabular-nums inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#C8102E] bg-[#C8102E] text-white font-semibold'
                      : 'border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-[#0F2D52]'
                  }`}
                >
                  <span className="font-sans font-medium truncate max-w-[140px]">
                    {row.shortName}
                  </span>
                  <span>({row.total})</span>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-slate-500">
            {lang === 'vi'
              ? 'Bấm vào cột hoặc tên mentor để lọc bảng SLA · Đường nét đứt là mức tải trung bình'
              : 'Click any bar or mentor button to filter SLA table · Dashed line marks average workload'}
          </p>
        </div>
      </div>
    </div>
  );
}
