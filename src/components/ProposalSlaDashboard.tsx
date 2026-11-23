import { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  Search,
  ArrowRight,
  ShieldAlert,
  Play,
  Check,
  Inbox,
  Database,
  Loader2,
} from 'lucide-react';
import type { Lang } from '../types/app';
import type {
  KnowledgeProposalRecord,
  ProposalCategory,
  ProposalOwnerRole,
  ProposalPriority,
  ProposalStatus,
} from '../types/operations';
import { evaluateSla } from '../services/operationsService';

type SlaFilterBucket = 'all' | 'overdue' | 'approaching' | 'on_track' | 'closed';

interface ProposalSlaDashboardProps {
  lang: Lang;
  proposals: KnowledgeProposalRecord[];
  currentUserUid: string;
  isAdmin: boolean;
  busyAction: string | null;
  onQuickAction: (
    proposal: KnowledgeProposalRecord,
    mode: 'progress' | 'resolve',
    resolutionNote?: string
  ) => Promise<void>;
  onOpenProposalInHub: (proposal: KnowledgeProposalRecord) => void;
  onGoCreateProposal: () => void;
  onSeedSample?: () => void;
}

const PRIORITY_SLA_HOURS: Record<ProposalPriority, number> = {
  P1: 4,
  P2: 24,
  P3: 72,
};

const CATEGORY_TEXT: Record<ProposalCategory, { vi: string; en: string }> = {
  webapp: { vi: 'Cải tiến Webapp', en: 'Webapp' },
  pedagogy: { vi: 'Phương pháp & Bài giảng', en: 'Pedagogy' },
  schedule_tuition: { vi: 'Lịch học & Học phí', en: 'Schedule & Tuition' },
  care_ops: { vi: 'Vận hành & Chăm sóc', en: 'Care Ops' },
};

const OWNER_ROLE_TEXT: Record<ProposalOwnerRole, { vi: string; en: string }> = {
  admin: { vi: 'Quản trị Web', en: 'Web Admin' },
  teacher: { vi: 'Giáo viên', en: 'Teacher' },
  coordinator: { vi: 'Giáo vụ', en: 'Coordinator' },
};

const STAGE_INDEX: Record<ProposalStatus, number> = {
  new: 0,
  triaged: 1,
  in_progress: 2,
  resolved: 3,
  verified: 4,
};

function formatDeadlineShort(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDurationCompact(hoursAbs: number, lang: Lang): string {
  if (hoursAbs < 1) {
    const mins = Math.max(1, Math.round(hoursAbs * 60));
    return lang === 'vi' ? `${mins} phút` : `${mins}m`;
  }
  if (hoursAbs < 24) {
    return `${hoursAbs.toFixed(1)}h`;
  }
  const days = Math.floor(hoursAbs / 24);
  const remHours = Math.round(hoursAbs % 24);
  if (lang === 'vi') {
    return remHours > 0 ? `${days} ngày ${remHours}h` : `${days} ngày`;
  }
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

interface EnrichedProposalSla {
  proposal: KnowledgeProposalRecord;
  bucket: 'overdue' | 'approaching' | 'on_track' | 'closed';
  hoursDelta: number;
  elapsedPercent: number;
  slaTargetHours: number;
  isClosed: boolean;
}

export function ProposalSlaDashboard({
  lang,
  proposals,
  currentUserUid,
  isAdmin,
  busyAction,
  onQuickAction,
  onOpenProposalInHub,
  onGoCreateProposal,
  onSeedSample,
}: ProposalSlaDashboardProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [bucketFilter, setBucketFilter] = useState<SlaFilterBucket>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | ProposalPriority>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveNote, setResolveNote] = useState('');

  // Refresh live SLA countdown every 30 seconds
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const enriched = useMemo<EnrichedProposalSla[]>(() => {
    return proposals
      .map((proposal) => {
        const isClosed = proposal.status === 'resolved' || proposal.status === 'verified';
        const targetHours = PRIORITY_SLA_HOURS[proposal.priority] || 24;
        const dueMs = Date.parse(proposal.slaDueAtIso);
        const createdMs = Date.parse(proposal.createdAtIso);

        const baseEval = evaluateSla(proposal.slaDueAtIso, isClosed);
        const hoursDelta = Number.isNaN(dueMs)
          ? baseEval.hoursDelta
          : (dueMs - nowMs) / 3600000;

        let bucket: EnrichedProposalSla['bucket'];
        if (isClosed) {
          bucket = 'closed';
        } else if (hoursDelta < 0) {
          bucket = 'overdue';
        } else if (hoursDelta <= 6 || hoursDelta / targetHours <= 0.25) {
          bucket = 'approaching';
        } else {
          bucket = 'on_track';
        }

        let elapsedPercent = 100;
        if (!isClosed) {
          const totalWindowMs =
            !Number.isNaN(dueMs) && !Number.isNaN(createdMs) && dueMs > createdMs
              ? dueMs - createdMs
              : targetHours * 3600000;
          const remainingMs = Math.max(0, (Number.isNaN(dueMs) ? nowMs : dueMs) - nowMs);
          elapsedPercent = Math.min(
            100,
            Math.max(4, Math.round(((totalWindowMs - remainingMs) / totalWindowMs) * 100))
          );
          if (hoursDelta < 0) elapsedPercent = 100;
        }

        return {
          proposal,
          bucket,
          hoursDelta,
          elapsedPercent,
          slaTargetHours: targetHours,
          isClosed,
        };
      })
      .sort((a, b) => {
        const rank: Record<EnrichedProposalSla['bucket'], number> = {
          overdue: 0,
          approaching: 1,
          on_track: 2,
          closed: 3,
        };
        if (rank[a.bucket] !== rank[b.bucket]) return rank[a.bucket] - rank[b.bucket];
        return a.hoursDelta - b.hoursDelta;
      });
  }, [proposals, nowMs]);

  const counts = useMemo(() => {
    let overdue = 0;
    let approaching = 0;
    let onTrack = 0;
    let closed = 0;
    for (const item of enriched) {
      if (item.bucket === 'overdue') overdue += 1;
      else if (item.bucket === 'approaching') approaching += 1;
      else if (item.bucket === 'on_track') onTrack += 1;
      else closed += 1;
    }
    const total = enriched.length;
    const complianceRate = total > 0 ? Math.round(((total - overdue) / total) * 100) : 100;
    return { total, overdue, approaching, onTrack, closed, complianceRate };
  }, [enriched]);

  const tierStats = useMemo(() => {
    const tiers: ProposalPriority[] = ['P1', 'P2', 'P3'];
    return tiers.map((tier) => {
      const items = enriched.filter((e) => e.proposal.priority === tier);
      const overdue = items.filter((e) => e.bucket === 'overdue').length;
      const approaching = items.filter((e) => e.bucket === 'approaching').length;
      const closed = items.filter((e) => e.bucket === 'closed').length;
      const compliance =
        items.length > 0 ? Math.round(((items.length - overdue) / items.length) * 100) : 100;
      return {
        tier,
        slaHours: PRIORITY_SLA_HOURS[tier],
        total: items.length,
        overdue,
        approaching,
        closed,
        compliance,
      };
    });
  }, [enriched]);

  const urgentSpotlight = useMemo(
    () => enriched.find((e) => e.bucket === 'overdue' || e.bucket === 'approaching') ?? null,
    [enriched]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enriched.filter((item) => {
      if (bucketFilter !== 'all' && item.bucket !== bucketFilter) return false;
      if (priorityFilter !== 'all' && item.proposal.priority !== priorityFilter) return false;
      if (!q) return true;
      const p = item.proposal;
      return `${p.proposalCode} ${p.title} ${p.assigneeName} ${p.submitterName} ${p.category}`
        .toLowerCase()
        .includes(q);
    });
  }, [enriched, bucketFilter, priorityFilter, searchQuery]);

  async function handleConfirmResolve(prop: KnowledgeProposalRecord) {
    await onQuickAction(
      prop,
      'resolve',
      resolveNote.trim() ||
        (lang === 'vi'
          ? 'Đã hoàn tất xử lý đề xuất theo định mức SLA.'
          : 'Resolved proposal within SLA workflow.')
    );
    setResolvingId(null);
    setResolveNote('');
  }

  return (
    <section className="space-y-6" aria-labelledby="sla-dashboard-heading">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {lang === 'vi'
              ? 'Giám sát tiến độ xử lý & Cảnh báo trễ hạn thời gian thực'
              : 'Real-Time Proposal SLA Progress & Escalation Monitor'}
          </p>
          <h2 id="sla-dashboard-heading" className="text-xl font-bold text-[#0B192C] mt-0.5">
            {lang === 'vi'
              ? '04. Bảng điều khiển SLA xử lý đề xuất'
              : '04. Proposal SLA Control Dashboard'}
          </h2>
        </div>

        <button
          type="button"
          onClick={onGoCreateProposal}
          className="min-h-[40px] px-4 rounded-lg bg-[#0B192C] hover:bg-[#132844] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start"
        >
          <Inbox className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{lang === 'vi' ? 'Gửi đề xuất mới' : 'Submit Proposal'}</span>
        </button>
      </div>

      {/* Empty Global State */}
      {proposals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
          <div className="w-11 h-11 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-center mx-auto text-[#0B192C]">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base font-bold text-[#0B192C]">
              {lang === 'vi'
                ? 'Chưa có đề xuất nào để theo dõi SLA'
                : 'No proposals to monitor yet'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'vi'
                ? 'Khi bất kỳ vai trò nào gửi đề xuất vào Kho Thông tin, hệ thống sẽ tự động gán mốc SLA (4h / 24h / 72h) và hiển thị cảnh báo quá hạn tại đây.'
                : 'Once any role submits a proposal to the Knowledge Hub, SLA deadlines (4h / 24h / 72h) and visual alerts appear here automatically.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onGoCreateProposal}
              className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold cursor-pointer"
            >
              {lang === 'vi' ? 'Tạo đề xuất đầu tiên' : 'Create First Proposal'}
            </button>
            {isAdmin && onSeedSample && (
              <button
                type="button"
                disabled={busyAction === 'seed'}
                onClick={onSeedSample}
                className="min-h-[40px] px-4 rounded-lg border border-slate-300 hover:border-[#0B192C] text-xs font-semibold text-[#0B192C] inline-flex items-center gap-2 cursor-pointer"
              >
                {busyAction === 'seed' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Database className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                )}
                <span>{lang === 'vi' ? 'Nạp dữ liệu mẫu' : 'Seed Sample Data'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* VISUAL SLA ESCALATION ALERT BANNER */}
          {counts.overdue > 0 ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <ShieldAlert className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-bold text-[#991B1B]">
                    {lang === 'vi'
                      ? `Cảnh báo nghiêm trọng: Có ${counts.overdue} đề xuất đã quá hạn SLA${
                          counts.approaching > 0 ? ` và ${counts.approaching} đề xuất sắp đến hạn` : ''
                        }`
                      : `Escalation Alert: ${counts.overdue} overdue proposal(s)${
                          counts.approaching > 0 ? ` and ${counts.approaching} approaching deadline` : ''
                        }`}
                  </p>
                  {urgentSpotlight && (
                    <p className="text-xs text-red-900 leading-relaxed">
                      <span className="font-mono font-semibold">{urgentSpotlight.proposal.proposalCode}</span>
                      {' · '}
                      <span className="font-semibold">{urgentSpotlight.proposal.title}</span>
                      {' — '}
                      <span>
                        {lang === 'vi' ? 'Phụ trách: ' : 'Owner: '}
                        {urgentSpotlight.proposal.assigneeName}
                      </span>
                      {' · '}
                      <span className="font-mono font-semibold tabular-nums">
                        {lang === 'vi'
                          ? `Trễ ${formatDurationCompact(Math.abs(urgentSpotlight.hoursDelta), lang)}`
                          : `Overdue ${formatDurationCompact(Math.abs(urgentSpotlight.hoursDelta), lang)}`}
                      </span>
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setBucketFilter('overdue')}
                  className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lang === 'vi' ? `Lọc ${counts.overdue} đề xuất quá hạn` : `Filter ${counts.overdue} Overdue`}
                </button>
                {urgentSpotlight && (
                  <button
                    type="button"
                    onClick={() => onOpenProposalInHub(urgentSpotlight.proposal)}
                    className="min-h-[40px] px-3.5 rounded-lg border border-red-300 bg-white hover:bg-red-100/50 text-[#991B1B] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {lang === 'vi' ? 'Xử lý ngay' : 'Open Now'}
                  </button>
                )}
              </div>
            </div>
          ) : counts.approaching > 0 ? (
            <div
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-amber-950">
                    {lang === 'vi'
                      ? `Cảnh báo sớm: ${counts.approaching} đề xuất sắp đến hạn SLA (còn ≤ 6 giờ)`
                      : `Early Warning: ${counts.approaching} proposal(s) approaching SLA deadline (≤ 6h left)`}
                  </p>
                  {urgentSpotlight && (
                    <p className="text-xs text-amber-900 mt-0.5">
                      <span className="font-mono font-semibold">{urgentSpotlight.proposal.proposalCode}</span>
                      {' · '}
                      {urgentSpotlight.proposal.title}
                      {' · '}
                      <span className="font-mono tabular-nums">
                        {lang === 'vi'
                          ? `Còn ${formatDurationCompact(urgentSpotlight.hoursDelta, lang)}`
                          : `${formatDurationCompact(urgentSpotlight.hoursDelta, lang)} left`}
                      </span>
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBucketFilter('approaching')}
                className="min-h-[40px] px-4 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
              >
                {lang === 'vi' ? 'Xem đề xuất sắp hạn' : 'View Approaching'}
              </button>
            </div>
          ) : (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-3 text-xs text-emerald-900"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
              <p className="font-medium">
                {lang === 'vi'
                  ? 'Trạng thái SLA ổn định: Không có đề xuất nào quá hạn hoặc sắp đến hạn khẩn cấp.'
                  : 'SLA Health Nominal: Zero overdue or urgently approaching proposals.'}
              </p>
            </div>
          )}

          {/* 4-COLUMN SLA HEALTH SUMMARY + SEGMENTED DISTRIBUTION BAR */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200">
              <button
                type="button"
                onClick={() => setBucketFilter('all')}
                className={`p-4 text-left transition-colors cursor-pointer ${
                  bucketFilter === 'all' ? 'bg-[#F8FAFC]' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <p className="text-xs text-slate-500">
                  {lang === 'vi' ? 'Tỷ lệ tuân thủ SLA' : 'SLA Compliance Rate'}
                </p>
                <p
                  className={`font-mono text-2xl font-bold mt-1 tabular-nums ${
                    counts.complianceRate >= 85
                      ? 'text-emerald-700'
                      : counts.complianceRate >= 65
                        ? 'text-amber-700'
                        : 'text-[#C8102E]'
                  }`}
                >
                  {counts.complianceRate}%
                </p>
                <p className="font-mono text-[11px] text-slate-500 mt-1 tabular-nums">
                  {counts.total - counts.overdue}/{counts.total}{' '}
                  {lang === 'vi' ? 'đề xuất đạt chuẩn' : 'within target'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setBucketFilter(bucketFilter === 'overdue' ? 'all' : 'overdue')}
                className={`p-4 text-left transition-colors cursor-pointer ${
                  bucketFilter === 'overdue' ? 'bg-red-50/70' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Quá hạn SLA' : 'Overdue SLA'}</span>
                </p>
                <p className="font-mono text-2xl font-bold text-[#C8102E] mt-1 tabular-nums">
                  {counts.overdue}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {lang === 'vi' ? 'Cần can thiệp ngay' : 'Immediate action needed'}
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setBucketFilter(bucketFilter === 'approaching' ? 'all' : 'approaching')
                }
                className={`p-4 text-left transition-colors cursor-pointer ${
                  bucketFilter === 'approaching' ? 'bg-amber-50/70' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Sắp đến hạn (≤ 6h)' : 'Approaching (≤ 6h)'}</span>
                </p>
                <p className="font-mono text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                  {counts.approaching}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {lang === 'vi' ? 'Ưu tiên xử lý sớm' : 'Prioritize turnaround'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setBucketFilter(bucketFilter === 'closed' ? 'all' : 'closed')}
                className={`p-4 text-left transition-colors cursor-pointer ${
                  bucketFilter === 'closed' ? 'bg-emerald-50/70' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Đã hoàn tất' : 'Resolved / Verified'}</span>
                </p>
                <p className="font-mono text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {counts.closed}
                </p>
                <p className="font-mono text-[11px] text-slate-500 mt-1 tabular-nums">
                  {counts.onTrack} {lang === 'vi' ? 'đang xử lý đúng hạn' : 'in progress on track'}
                </p>
              </button>
            </div>

            {/* Segmented Proportion Bar */}
            <div className="px-4 py-3 border-t border-slate-200 bg-[#F8FAFC] space-y-2">
              <div className="h-2.5 w-full rounded bg-slate-200 overflow-hidden flex">
                {counts.overdue > 0 && (
                  <div
                    style={{ width: `${(counts.overdue / counts.total) * 100}%` }}
                    className="bg-[#C8102E] h-full"
                    title={`Quá hạn: ${counts.overdue}`}
                  />
                )}
                {counts.approaching > 0 && (
                  <div
                    style={{ width: `${(counts.approaching / counts.total) * 100}%` }}
                    className="bg-amber-500 h-full"
                    title={`Sắp đến hạn: ${counts.approaching}`}
                  />
                )}
                {counts.onTrack > 0 && (
                  <div
                    style={{ width: `${(counts.onTrack / counts.total) * 100}%` }}
                    className="bg-[#0B192C] h-full"
                    title={`Trong hạn: ${counts.onTrack}`}
                  />
                )}
                {counts.closed > 0 && (
                  <div
                    style={{ width: `${(counts.closed / counts.total) * 100}%` }}
                    className="bg-emerald-600 h-full"
                    title={`Đã hoàn tất: ${counts.closed}`}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-600 tabular-nums">
                <span className="text-[#C8102E] font-semibold">
                  {lang === 'vi' ? 'Quá hạn' : 'Overdue'}: {counts.overdue}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-800 font-semibold">
                  {lang === 'vi' ? 'Sắp hạn' : 'Approaching'}: {counts.approaching}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#0B192C]">
                  {lang === 'vi' ? 'Trong hạn' : 'On Track'}: {counts.onTrack}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-800">
                  {lang === 'vi' ? 'Hoàn tất' : 'Closed'}: {counts.closed}
                </span>
              </div>
            </div>
          </div>

          {/* SLA TIER BREAKDOWN (P1 4H · P2 24H · P3 72H) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tierStats.map((tier) => (
              <button
                key={tier.tier}
                type="button"
                onClick={() =>
                  setPriorityFilter(priorityFilter === tier.tier ? 'all' : tier.tier)
                }
                className={`text-left bg-white border rounded-xl p-4 space-y-2.5 transition-colors cursor-pointer ${
                  priorityFilter === tier.tier
                    ? 'border-[#0B192C] bg-[#F8FAFC]'
                    : 'border-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-sm font-bold text-[#0B192C]">
                      {tier.tier}
                    </span>
                    <span className="text-xs text-slate-500">
                      {tier.tier === 'P1'
                        ? lang === 'vi'
                          ? 'Khẩn cấp'
                          : 'Critical'
                        : tier.tier === 'P2'
                          ? lang === 'vi'
                            ? 'Quan trọng'
                            : 'Standard'
                          : lang === 'vi'
                            ? 'Cải tiến'
                            : 'Improvement'}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    SLA {tier.slaHours}h
                  </span>
                </div>

                <div className="h-1.5 w-full rounded bg-slate-100 overflow-hidden">
                  <div
                    style={{ width: `${tier.compliance}%` }}
                    className={`h-full ${
                      tier.overdue > 0
                        ? 'bg-[#C8102E]'
                        : tier.approaching > 0
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                    }`}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 tabular-nums">
                  <span>
                    {tier.total} {lang === 'vi' ? 'đề xuất' : 'items'} · {tier.closed}{' '}
                    {lang === 'vi' ? 'xong' : 'done'}
                  </span>
                  <span
                    className={
                      tier.overdue > 0
                        ? 'text-[#C8102E] font-semibold'
                        : tier.approaching > 0
                          ? 'text-amber-700 font-semibold'
                          : 'text-emerald-700'
                    }
                  >
                    {tier.overdue > 0
                      ? lang === 'vi'
                        ? `${tier.overdue} quá hạn`
                        : `${tier.overdue} overdue`
                      : tier.approaching > 0
                        ? lang === 'vi'
                          ? `${tier.approaching} sắp hạn`
                          : `${tier.approaching} due soon`
                        : `${tier.compliance}% SLA`}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* INTERACTIVE FILTER & SEARCH BAR */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Segmented Filter Controls */}
              <div
                className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
                role="tablist"
                aria-label={lang === 'vi' ? 'Lọc theo trạng thái SLA' : 'Filter by SLA status'}
              >
                {(
                  [
                    { id: 'all', labelVi: `Tất cả (${counts.total})`, labelEn: `All (${counts.total})` },
                    {
                      id: 'overdue',
                      labelVi: `Quá hạn (${counts.overdue})`,
                      labelEn: `Overdue (${counts.overdue})`,
                    },
                    {
                      id: 'approaching',
                      labelVi: `Sắp hạn (${counts.approaching})`,
                      labelEn: `Approaching (${counts.approaching})`,
                    },
                    {
                      id: 'on_track',
                      labelVi: `Trong hạn (${counts.onTrack})`,
                      labelEn: `On Track (${counts.onTrack})`,
                    },
                    {
                      id: 'closed',
                      labelVi: `Hoàn tất (${counts.closed})`,
                      labelEn: `Closed (${counts.closed})`,
                    },
                  ] as Array<{ id: SlaFilterBucket; labelVi: string; labelEn: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={bucketFilter === tab.id}
                    onClick={() => setBucketFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      bucketFilter === tab.id
                        ? 'bg-white text-[#0B192C] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B192C]'
                    }`}
                  >
                    {lang === 'vi' ? tab.labelVi : tab.labelEn}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:flex-initial">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      lang === 'vi'
                        ? 'Tìm mã KB, tiêu đề, người xử lý...'
                        : 'Search code, title, assignee...'
                    }
                    className="h-9 pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-xs w-full sm:w-56 focus:border-[#0B192C] focus:outline-none"
                  />
                </div>
                {(bucketFilter !== 'all' || priorityFilter !== 'all' || searchQuery.trim()) && (
                  <button
                    type="button"
                    onClick={() => {
                      setBucketFilter('all');
                      setPriorityFilter('all');
                      setSearchQuery('');
                    }}
                    className="h-9 px-3 rounded-lg border border-slate-300 hover:border-[#0B192C] text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {lang === 'vi' ? 'Xóa bộ lọc' : 'Reset'}
                  </button>
                )}
              </div>
            </div>

            {/* PROPOSAL SLA PROGRESS TABLE */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] font-semibold text-slate-600">
                    <th className="py-3 px-4">
                      {lang === 'vi' ? 'Đề xuất & Phân luồng' : 'Proposal & Routing'}
                    </th>
                    <th className="py-3 px-4">
                      {lang === 'vi' ? 'Tiến trình xử lý' : 'Workflow Stage'}
                    </th>
                    <th className="py-3 px-4 w-56">
                      {lang === 'vi' ? 'Tiến độ & Cảnh báo SLA' : 'SLA Progress & Alert'}
                    </th>
                    <th className="py-3 px-4 text-right">
                      {lang === 'vi' ? 'Hạn SLA' : 'Deadline'}
                    </th>
                    <th className="py-3 px-4 text-right">
                      {lang === 'vi' ? 'Thao tác nhanh' : 'Quick Action'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 px-4 text-center text-slate-500">
                        {lang === 'vi'
                          ? 'Không có đề xuất nào khớp điều kiện lọc SLA hiện tại.'
                          : 'No proposals match the current SLA filters.'}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((item) => {
                      const p = item.proposal;
                      const stageIdx = STAGE_INDEX[p.status] ?? 1;
                      const canAct = isAdmin || p.assigneeUid === currentUserUid;
                      const rowBg =
                        item.bucket === 'overdue'
                          ? 'bg-red-50/40 hover:bg-red-50/70'
                          : item.bucket === 'approaching'
                            ? 'bg-amber-50/40 hover:bg-amber-50/70'
                            : 'hover:bg-[#F8FAFC]';

                      const barColor =
                        item.bucket === 'overdue'
                          ? 'bg-[#C8102E]'
                          : item.bucket === 'approaching'
                            ? 'bg-amber-500'
                            : item.bucket === 'closed'
                              ? 'bg-emerald-600'
                              : 'bg-[#0B192C]';

                      return (
                        <tr key={p.id} className={rowBg}>
                          {/* Proposal & Routing Metadata (Zero Static Pills) */}
                          <td className="py-3.5 px-4 align-top max-w-sm">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-slate-500">
                              <span className="font-bold text-[#C8102E]">{p.proposalCode}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#0B192C]">
                                {p.priority} ({item.slaTargetHours}h)
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-sans">
                                {lang === 'vi'
                                  ? CATEGORY_TEXT[p.category].vi
                                  : CATEGORY_TEXT[p.category].en}
                              </span>
                            </div>
                            <p className="font-semibold text-[#0B192C] mt-1 leading-snug">
                              {p.title}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-1">
                              {p.assigneeName} ({OWNER_ROLE_TEXT[p.ownerRole][lang]}) ·{' '}
                              {lang === 'vi' ? 'Từ: ' : 'By: '}
                              {p.submitterName}
                            </p>

                            {/* Inline Quick Resolve Input when triggered */}
                            {resolvingId === p.id && (
                              <div className="mt-2.5 flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={resolveNote}
                                  onChange={(e) => setResolveNote(e.target.value)}
                                  placeholder={
                                    lang === 'vi'
                                      ? 'Nhập kết quả xử lý...'
                                      : 'Enter resolution summary...'
                                  }
                                  className="flex-1 h-8 px-2.5 rounded border border-slate-300 bg-white text-xs"
                                />
                                <button
                                  type="button"
                                  disabled={busyAction === `prop-${p.id}-resolve`}
                                  onClick={() => void handleConfirmResolve(p)}
                                  className="h-8 px-2.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  {lang === 'vi' ? 'Lưu' : 'Save'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setResolvingId(null)}
                                  className="h-8 px-2 rounded border border-slate-300 bg-white text-[11px] text-slate-600 cursor-pointer"
                                >
                                  {lang === 'vi' ? 'Hủy' : 'Cancel'}
                                </button>
                              </div>
                            )}
                          </td>

                          {/* 4-Step Workflow Progress */}
                          <td className="py-3.5 px-4 align-top whitespace-nowrap">
                            <p className="font-medium text-[#0B192C]">
                              {p.status === 'verified'
                                ? lang === 'vi'
                                  ? 'Đã nghiệm thu (4/4)'
                                  : 'Verified (4/4)'
                                : p.status === 'resolved'
                                  ? lang === 'vi'
                                    ? 'Đã xử lý · Chờ đánh giá (3/4)'
                                    : 'Resolved (3/4)'
                                  : p.status === 'in_progress'
                                    ? lang === 'vi'
                                      ? 'Đang xử lý (2/4)'
                                      : 'In Progress (2/4)'
                                    : lang === 'vi'
                                      ? 'Đã phân luồng (1/4)'
                                      : 'Routed (1/4)'}
                            </p>
                            <div className="mt-2 flex items-center gap-1" aria-hidden="true">
                              {[1, 2, 3, 4].map((step) => (
                                <span
                                  key={step}
                                  className={`h-1.5 w-6 rounded-xs ${
                                    stageIdx >= step ? 'bg-[#0B192C]' : 'bg-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                          </td>

                          {/* Visual SLA Elapsed Progress Bar + Explicit Semantic Label */}
                          <td className="py-3.5 px-4 align-top">
                            <div className="space-y-1.5 min-w-[175px]">
                              <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                                <span
                                  className={`inline-flex items-center gap-1 font-semibold ${
                                    item.bucket === 'overdue'
                                      ? 'text-[#C8102E]'
                                      : item.bucket === 'approaching'
                                        ? 'text-amber-800'
                                        : item.bucket === 'closed'
                                          ? 'text-emerald-700'
                                          : 'text-[#0B192C]'
                                  }`}
                                >
                                  {item.bucket === 'overdue' ? (
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  ) : item.bucket === 'closed' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  )}
                                  <span>
                                    {item.bucket === 'closed'
                                      ? lang === 'vi'
                                        ? 'Đạt SLA'
                                        : 'Completed'
                                      : item.bucket === 'overdue'
                                        ? lang === 'vi'
                                          ? `Quá hạn ${formatDurationCompact(Math.abs(item.hoursDelta), lang)}`
                                          : `Overdue ${formatDurationCompact(Math.abs(item.hoursDelta), lang)}`
                                        : lang === 'vi'
                                          ? `Còn ${formatDurationCompact(item.hoursDelta, lang)}`
                                          : `${formatDurationCompact(item.hoursDelta, lang)} left`}
                                  </span>
                                </span>
                                <span className="text-slate-500">{item.elapsedPercent}%</span>
                              </div>
                              <div className="h-2 w-full rounded bg-slate-200 overflow-hidden">
                                <div
                                  style={{ width: `${item.elapsedPercent}%` }}
                                  className={`h-full ${barColor}`}
                                />
                              </div>
                            </div>
                          </td>

                          {/* Exact Deadline Timestamp */}
                          <td className="py-3.5 px-4 align-top text-right font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                            {formatDeadlineShort(p.slaDueAtIso, lang)}
                          </td>

                          {/* Direct Quick Actions */}
                          <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {canAct &&
                                (p.status === 'new' || p.status === 'triaged') && (
                                  <button
                                    type="button"
                                    disabled={busyAction === `prop-${p.id}-progress`}
                                    onClick={() => void onQuickAction(p, 'progress')}
                                    className="h-8 px-2.5 rounded-lg bg-[#0B192C] hover:bg-[#132844] text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Play className="w-3 h-3" aria-hidden="true" />
                                    <span>{lang === 'vi' ? 'Nhận xử lý' : 'Start'}</span>
                                  </button>
                                )}

                              {canAct && p.status === 'in_progress' && resolvingId !== p.id && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResolvingId(p.id);
                                    setResolveNote(p.resolutionNote || '');
                                  }}
                                  className="h-8 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                  <span>{lang === 'vi' ? 'Hoàn tất' : 'Resolve'}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => onOpenProposalInHub(p)}
                                className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#0B192C] text-[#0B192C] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <span>{lang === 'vi' ? 'Chi tiết' : 'Details'}</span>
                                <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
