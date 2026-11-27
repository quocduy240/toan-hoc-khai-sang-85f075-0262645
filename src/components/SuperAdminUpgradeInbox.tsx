import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCode2,
  Layers,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  DECLINE_REASON_PRESETS,
  PROPOSAL_REACTION_EMOJIS,
  type ProposalReactionEmoji,
  type UpgradeProposalRecord,
  type UpgradeProposalStatus,
} from '../types/handbookAndUpgrades';
import {
  downloadTextFile,
  fetchUpgradeProposals,
  generateBatchReleaseMarkdown,
  postProposalReply,
  regenerateProposalMarkdown,
  toggleProposalReaction,
  updateUpgradeProposalStatus,
} from '../services/handbookAndUpgradesService';

export interface SuperAdminUpgradeInboxProps {
  actorName: string;
  actorEmail: string;
  actorRole: 'superadmin' | 'admin' | 'teacher' | 'parent' | 'student';
  isSuperAdmin: boolean;
  onOpenNewProposal: () => void;
  refreshTrigger?: number;
}

const STATUS_META: Record<
  UpgradeProposalStatus,
  { label: string; colorClass: string; textClass: string }
> = {
  submitted: {
    label: 'Mới gửi',
    colorClass: 'bg-blue-50 border-blue-200',
    textClass: 'text-blue-800',
  },
  accepted: {
    label: 'Đã tiếp nhận',
    colorClass: 'bg-amber-50 border-amber-200',
    textClass: 'text-amber-800',
  },
  in_progress: {
    label: 'Đang phát triển',
    colorClass: 'bg-indigo-50 border-indigo-200',
    textClass: 'text-indigo-800',
  },
  upgraded: {
    label: 'Đã nâng cấp',
    colorClass: 'bg-emerald-50 border-emerald-200',
    textClass: 'text-emerald-800',
  },
  declined: {
    label: 'Chưa thực hiện (Có giải thích)',
    colorClass: 'bg-rose-50 border-rose-200',
    textClass: 'text-rose-800',
  },
};

export const SuperAdminUpgradeInbox: React.FC<SuperAdminUpgradeInboxProps> = ({
  actorName,
  actorEmail,
  actorRole,
  isSuperAdmin,
  onOpenNewProposal,
  refreshTrigger = 0,
}) => {
  const [proposals, setProposals] = useState<UpgradeProposalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'mine' | UpgradeProposalStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [batchExporting, setBatchExporting] = useState(false);

  // Action states on active proposal
  const [copiedId, setCopiedId] = useState<string>('');
  const [regenerating, setRegenerating] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // SuperAdmin status editor draft
  const [draftStatus, setDraftStatus] = useState<UpgradeProposalStatus>('accepted');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftReleaseNote, setDraftReleaseNote] = useState('');
  const [draftDeclineReason, setDraftDeclineReason] = useState('');
  const [draftAlternative, setDraftAlternative] = useState('');

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const list = await fetchUpgradeProposals();
      setProposals(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch {
      showToast('err', 'Không thể tải danh sách đề xuất nâng cấp.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return proposals.filter((p) => {
      if (statusFilter === 'mine') {
        if (p.submitterEmail.toLowerCase() !== actorEmail.toLowerCase()) return false;
      } else if (statusFilter !== 'all' && p.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.proposalCode.toLowerCase().includes(q) ||
        p.originalIdea.toLowerCase().includes(q) ||
        p.contextModule.toLowerCase().includes(q) ||
        p.submitterName.toLowerCase().includes(q)
      );
    });
  }, [proposals, statusFilter, searchQuery, actorEmail]);

  const activeProposal = useMemo(() => {
    return (
      filtered.find((p) => p.id === selectedId) ||
      proposals.find((p) => p.id === selectedId) ||
      filtered[0] ||
      null
    );
  }, [filtered, proposals, selectedId]);

  useEffect(() => {
    if (!activeProposal) return;
    setDraftStatus(activeProposal.status);
    setDraftSummary(activeProposal.superAdminSummary || '');
    setDraftReleaseNote(activeProposal.releaseNote || '');
    setDraftDeclineReason(activeProposal.declineReason || '');
    setDraftAlternative(activeProposal.alternativeGuidance || '');
  }, [activeProposal]);

  const replaceInList = (updated: UpgradeProposalRecord) => {
    setProposals((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleSaveStatus = async () => {
    if (!activeProposal) return;
    if (draftStatus === 'declined' && draftDeclineReason.trim().length < 6) {
      showToast(
        'err',
        'Vui lòng nhập lý do rõ ràng khi chọn Chưa thực hiện để người góp ý hiểu và đồng thuận.'
      );
      return;
    }
    setSavingStatus(true);
    try {
      const updated = await updateUpgradeProposalStatus(activeProposal.id, {
        status: draftStatus,
        superAdminSummary: draftSummary,
        releaseNote: draftReleaseNote,
        declineReason: draftDeclineReason,
        alternativeGuidance: draftAlternative,
        actorName,
        actorEmail,
      });
      replaceInList(updated);
      showToast('ok', `Đã cập nhật tiến trình ${updated.proposalCode} → ${STATUS_META[updated.status].label}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái.');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleRegenerateMd = async () => {
    if (!activeProposal) return;
    setRegenerating(true);
    try {
      const updated = await regenerateProposalMarkdown(activeProposal.id);
      replaceInList(updated);
      showToast('ok', 'AI đã tạo lại bản đặc tả .md chống xung đột mới nhất.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Không thể tái tạo .md bằng AI.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleCopyMd = async (p: UpgradeProposalRecord) => {
    try {
      await navigator.clipboard.writeText(p.aiMarkdownSpec);
      setCopiedId(p.id);
      window.setTimeout(() => setCopiedId(''), 2000);
    } catch {
      showToast('err', 'Không thể sao chép tự động, vui lòng bôi đen nội dung .md.');
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProposal || replyDraft.trim().length < 2) return;
    setSendingReply(true);
    try {
      const updated = await postProposalReply(activeProposal.id, {
        authorName: actorName,
        authorEmail: actorEmail,
        authorRole: isSuperAdmin ? 'superadmin' : actorRole,
        message: replyDraft.trim(),
      });
      replaceInList(updated);
      setReplyDraft('');
      showToast('ok', 'Đã gửi phản hồi trao đổi thành công.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Không thể gửi phản hồi.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleReact = async (emoji: ProposalReactionEmoji) => {
    if (!activeProposal) return;
    try {
      const updated = await toggleProposalReaction(activeProposal.id, {
        emoji,
        actorKey: actorEmail || actorName,
      });
      replaceInList(updated);
    } catch {
      // Ignore transient error
    }
  };

  const handleToggleBatch = (id: string) => {
    setBatchIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExportBatchMd = async () => {
    if (batchIds.length === 0) return;
    setBatchExporting(true);
    try {
      const res = await generateBatchReleaseMarkdown(batchIds);
      downloadTextFile(res.filename, res.markdown);
      showToast('ok', `Đã xuất file tổng hợp ${res.filename} gồm ${res.count} đề xuất cho AI Studio!`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Không thể xuất file tổng hợp.');
    } finally {
      setBatchExporting(false);
    }
  };

  const counts = useMemo(() => {
    return {
      total: proposals.length,
      submitted: proposals.filter((p) => p.status === 'submitted').length,
      accepted: proposals.filter((p) => p.status === 'accepted' || p.status === 'in_progress').length,
      upgraded: proposals.filter((p) => p.status === 'upgraded').length,
      declined: proposals.filter((p) => p.status === 'declined').length,
    };
  }, [proposals]);

  return (
    <div className="space-y-5">
      {/* Top Executive Summary Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FileCode2 className="w-5 h-5 text-[#0F2D52]" />
            <span>Hộp Thư Đề Xuất Nâng Cấp & Đặc Tả .md Cho AI Studio</span>
          </h2>
          <p className="text-xs text-slate-600">
            Trình bày song song Ý kiến gốc và Đặc tả .md chống xung đột do AI miễn phí biên dịch ·
            Minh bạch tiến độ, phản hồi và biểu cảm hai chiều.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {batchIds.length > 0 && (
            <button
              type="button"
              onClick={handleExportBatchMd}
              disabled={batchExporting}
              className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {batchExporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Layers className="w-4 h-4" />
              )}
              <span>Xuất Batch .md ({batchIds.length} mục)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewProposal}
            className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#173e70] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Gửi Đề xuất mới</span>
          </button>
        </div>
      </div>

      {/* Numeric KPI Strip (tabular numerals, unboxed clean dividers) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Tổng đề xuất', value: counts.total, tone: 'text-slate-900' },
          { label: 'Mới gửi', value: counts.submitted, tone: 'text-blue-700' },
          { label: 'Đã tiếp nhận / Đang làm', value: counts.accepted, tone: 'text-amber-700' },
          { label: 'Đã nâng cấp xong', value: counts.upgraded, tone: 'text-emerald-700' },
          { label: 'Chưa thực hiện (Có lý do)', value: counts.declined, tone: 'text-rose-700' },
        ].map((item) => (
          <div key={item.label} className="bg-white rounded-xl border border-slate-200 px-4 py-3">
            <div className="text-xs text-slate-500">{item.label}</div>
            <div className={`text-2xl font-bold font-mono tabular-nums mt-0.5 ${item.tone}`}>
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {toast && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold border flex items-center gap-2 ${
            toast.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {toast.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              ['all', 'Tất cả'],
              ['mine', 'Đề xuất của tôi'],
              ['submitted', 'Mới gửi'],
              ['accepted', 'Đã tiếp nhận'],
              ['in_progress', 'Đang phát triển'],
              ['upgraded', 'Đã nâng cấp'],
              ['declined', 'Chưa thực hiện'],
            ] as Array<['all' | 'mine' | UpgradeProposalStatus, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                statusFilter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm mã UPG, tiêu đề, người gửi..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]"
          />
        </div>
      </div>

      {/* Main Master-Detail Split Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left List (4 cols) */}
        <div className="xl:col-span-4 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-800">
              Danh sách tiếp nhận ({filtered.length})
            </span>
            <span>Tick để gộp Batch .md</span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang tải đề xuất...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-xs text-slate-500">Chưa có đề xuất nào trong bộ lọc này.</p>
              <button
                type="button"
                onClick={onOpenNewProposal}
                className="h-8 px-3 rounded-lg bg-[#0F2D52] text-white text-xs font-semibold cursor-pointer"
              >
                Tạo đề xuất đầu tiên
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
              {filtered.map((item) => {
                const isSelected = activeProposal?.id === item.id;
                const meta = STATUS_META[item.status];
                const checked = batchIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`p-3.5 transition-colors flex items-start gap-2.5 ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleBatch(item.id)}
                      aria-label={`Chọn gộp ${item.proposalCode}`}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0F2D52] cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-mono font-bold text-[#0F2D52]">
                          {item.proposalCode}
                        </span>
                        <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5 line-clamp-2">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
                        <span>{item.submitterName}</span>
                        <span>·</span>
                        <span>{item.contextModule}</span>
                        <span>·</span>
                        <span
                          className={
                            item.conflictRisk === 'high'
                              ? 'text-red-700 font-semibold'
                              : item.conflictRisk === 'medium'
                                ? 'text-amber-700 font-semibold'
                                : 'text-emerald-700 font-semibold'
                          }
                        >
                          Xung đột: {item.conflictRisk === 'high' ? 'Cao' : item.conflictRisk === 'medium' ? 'TB' : 'Thấp'}
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Split Detail: Original Feedback + AI .md Spec + SuperAdmin Controls (8 cols) */}
        <div className="xl:col-span-8 space-y-4">
          {!activeProposal ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Chọn một đề xuất bên trái để xem chi tiết song song Ý kiến gốc và Đặc tả .md cho AI Studio.
            </div>
          ) : (
            <>
              {/* Proposal Header & Progress Timeline */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#0F2D52]">
                        {activeProposal.proposalCode}
                      </span>
                      <span>·</span>
                      <span>
                        {activeProposal.contextSurface === 'backend' ? 'Backend CMS' : 'Frontend'} /{' '}
                        {activeProposal.contextModule}
                      </span>
                      <span>·</span>
                      <span>
                        {activeProposal.submitterName} ({activeProposal.submitterRole})
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">{activeProposal.title}</h3>
                  </div>

                  <div
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold shrink-0 ${STATUS_META[activeProposal.status].colorClass} ${STATUS_META[activeProposal.status].textClass}`}
                  >
                    {STATUS_META[activeProposal.status].label}
                  </div>
                </div>

                {/* Progress Stepper for Transparency */}
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {(
                    [
                      ['submitted', '1. Mới gửi', Clock],
                      ['accepted', '2. Đã tiếp nhận', CheckCircle2],
                      ['in_progress', '3. Đang phát triển', Sparkles],
                      [
                        activeProposal.status === 'declined' ? 'declined' : 'upgraded',
                        activeProposal.status === 'declined' ? '4. Chưa thực hiện' : '4. Đã nâng cấp',
                        activeProposal.status === 'declined' ? XCircle : Check,
                      ],
                    ] as const
                  ).map(([stepKey, stepLabel, IconComp], idx) => {
                    const orderMap: Record<UpgradeProposalStatus, number> = {
                      submitted: 0,
                      accepted: 1,
                      in_progress: 2,
                      upgraded: 3,
                      declined: 3,
                    };
                    const currentOrder = orderMap[activeProposal.status];
                    const reached =
                      activeProposal.status === 'declined'
                        ? idx === 0 || idx === 3
                        : idx <= currentOrder;
                    const isDeclinedStep = stepKey === 'declined';
                    return (
                      <div
                        key={stepLabel}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold flex items-center gap-1.5 ${
                          isDeclinedStep && reached
                            ? 'bg-rose-50 border-rose-300 text-rose-800'
                            : reached
                              ? 'bg-[#0F2D52] border-[#0F2D52] text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        <IconComp className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{stepLabel}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Emoji Reactions Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PROPOSAL_REACTION_EMOJIS.map((emoji) => {
                      const list = activeProposal.reactions[emoji] || [];
                      const reactedByMe = list.includes(actorEmail || actorName);
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleReact(emoji)}
                          className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            reactedByMe
                              ? 'bg-amber-50 border-amber-400 text-amber-900'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{emoji}</span>
                          <span className="font-mono tabular-nums">{list.length}</span>
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    Cập nhật: {new Date(activeProposal.updatedAt).toLocaleString('vi-VN')}
                  </span>
                </div>
              </div>

              {/* Side-by-Side Presentation: Original Idea vs AI Studio .md Spec */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Left: Original Idea + Conflict Radar + SuperAdmin Reason */}
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3.5 flex flex-col">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                      Ý kiến gốc của người góp ý
                    </h4>
                    <span className="text-[11px] text-slate-500">
                      {activeProposal.urgency === 'high' ? 'Ưu tiên cao' : 'Định kỳ'}
                    </span>
                  </div>

                  <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {activeProposal.originalIdea}
                  </p>

                  {/* AI Conflict Radar */}
                  <div
                    className={`rounded-lg border p-3 text-xs space-y-1.5 ${
                      activeProposal.conflictRisk === 'high'
                        ? 'bg-red-50 border-red-200 text-red-900'
                        : activeProposal.conflictRisk === 'medium'
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    <div className="font-bold flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>
                        Đánh giá Rủi ro Xung đột:{' '}
                        {activeProposal.conflictRisk === 'high'
                          ? 'CAO (Cần kiểm tra kỹ lõi)'
                          : activeProposal.conflictRisk === 'medium'
                            ? 'TRUNG BÌNH'
                            : 'THẤP (An toàn triển khai)'}
                      </span>
                    </div>
                    <div className="text-[11px]">
                      Phân hệ liên quan: <strong>{activeProposal.affectedModules.join(', ')}</strong>
                    </div>
                    {activeProposal.conflictNotes.length > 0 && (
                      <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                        {activeProposal.conflictNotes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Transparent Decline Explanation / Release Summary visible to everyone */}
                  {activeProposal.status === 'declined' && activeProposal.declineReason && (
                    <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900 space-y-1">
                      <div className="font-bold">Lý do SuperAdmin chưa thực hiện:</div>
                      <p className="leading-relaxed">{activeProposal.declineReason}</p>
                      {activeProposal.alternativeGuidance && (
                        <p className="pt-1 text-rose-800">
                          <strong>Phương án thay thế:</strong> {activeProposal.alternativeGuidance}
                        </p>
                      )}
                    </div>
                  )}

                  {activeProposal.status === 'upgraded' && activeProposal.releaseNote && (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 space-y-1">
                      <div className="font-bold">Ghi chú đã nâng cấp:</div>
                      <p>{activeProposal.releaseNote}</p>
                    </div>
                  )}

                  {activeProposal.superAdminSummary && (
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                      <strong className="text-slate-900">Tóm tắt tiếp nhận từ SuperAdmin:</strong>{' '}
                      {activeProposal.superAdminSummary}
                    </div>
                  )}
                </div>

                {/* Right: AI-Translated AI Studio .md Spec */}
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
                  <div className="bg-slate-900 text-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono flex items-center gap-1.5">
                      <FileCode2 className="w-4 h-4 text-amber-300" />
                      <span>Đặc tả .md cho AI Studio</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleRegenerateMd}
                        disabled={regenerating}
                        className="h-7 px-2 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        title="Gọi Gemini miễn phí dịch lại file .md"
                      >
                        <RefreshCw className={`w-3 h-3 ${regenerating ? 'animate-spin' : ''}`} />
                        <span>Dịch lại AI</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyMd(activeProposal)}
                        className="h-7 px-2 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === activeProposal.id ? (
                          <Check className="w-3 h-3 text-emerald-300" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === activeProposal.id ? 'Đã copy' : 'Copy .md'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            `${activeProposal.proposalCode.toLowerCase()}-aistudio.md`,
                            activeProposal.aiMarkdownSpec
                          )
                        }
                        className="h-7 px-2.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>Tải .md</span>
                      </button>
                    </div>
                  </div>
                  <pre className="p-3.5 text-xs font-mono text-slate-800 bg-slate-50 whitespace-pre-wrap overflow-y-auto max-h-[380px] leading-relaxed flex-1">
                    {activeProposal.aiMarkdownSpec}
                  </pre>
                </div>
              </div>

              {/* SuperAdmin Governance & Status Transition Panel */}
              {(isSuperAdmin || actorRole === 'admin') && (
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-[#0F2D52] uppercase tracking-wide">
                      Bảng Điều Hành Tiến Trình (SuperAdmin / Quản trị)
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          ['submitted', 'Mới gửi'],
                          ['accepted', 'Đã tiếp nhận'],
                          ['in_progress', 'Đang phát triển'],
                          ['upgraded', 'Đã nâng cấp'],
                          ['declined', 'Chưa thực hiện'],
                        ] as Array<[UpgradeProposalStatus, string]>
                      ).map(([st, lbl]) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setDraftStatus(st)}
                          className={`h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                            draftStatus === st
                              ? st === 'declined'
                                ? 'bg-[#C8102E] text-white border-[#C8102E]'
                                : 'bg-[#0F2D52] text-white border-[#0F2D52]'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Tóm tắt tiếp nhận của SuperAdmin (hiển thị cho người góp ý)
                      </label>
                      <input
                        type="text"
                        value={draftSummary}
                        onChange={(e) => setDraftSummary(e.target.value)}
                        placeholder="Ví dụ: Đã đưa vào đợt nâng cấp cuối tuần, cảm ơn thầy/cô đã góp ý rất trúng!"
                        className="w-full h-9 rounded-lg border border-slate-300 px-3 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Ghi chú hoàn tất / Phiên bản (khi chọn Đã nâng cấp)
                      </label>
                      <input
                        type="text"
                        value={draftReleaseNote}
                        onChange={(e) => setDraftReleaseNote(e.target.value)}
                        placeholder="Ví dụ: Đã nâng cấp lên v2.4 — thầy cô tải lại trang để trải nghiệm."
                        className="w-full h-9 rounded-lg border border-slate-300 px-3 text-xs text-slate-900"
                      />
                    </div>
                  </div>

                  {draftStatus === 'declined' && (
                    <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-3.5 space-y-2.5">
                      <div className="text-xs font-bold text-rose-900">
                        Giải thích rõ lý do chưa thực hiện (bắt buộc để người góp ý hiểu và tôn trọng quyết định):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {DECLINE_REASON_PRESETS.map((preset, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setDraftDeclineReason(preset)}
                            className="text-[11px] px-2.5 py-1 rounded-md bg-white border border-rose-200 text-rose-800 hover:bg-rose-100 cursor-pointer text-left"
                          >
                            Mẫu {idx + 1}: {preset.slice(0, 52)}...
                          </button>
                        ))}
                      </div>
                      <textarea
                        value={draftDeclineReason}
                        onChange={(e) => setDraftDeclineReason(e.target.value)}
                        rows={2}
                        placeholder="Nhập lý do cụ thể tại sao chưa triển khai mục này..."
                        className="w-full rounded-lg border border-rose-300 bg-white p-2.5 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        value={draftAlternative}
                        onChange={(e) => setDraftAlternative(e.target.value)}
                        placeholder="Gợi ý phương án thay thế tạm thời (không bắt buộc)..."
                        className="w-full h-9 rounded-lg border border-rose-200 bg-white px-3 text-xs text-slate-900"
                      />
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveStatus}
                      disabled={savingStatus}
                      className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#173e70] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {savingStatus ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Lưu cập nhật tiến trình</span>
                    </button>
                  </div>
                </div>
              )}

              {/* 2-Way Reply Thread */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-[#0F2D52]" />
                  <span>Trao đổi & Phản hồi hai chiều ({activeProposal.replies.length})</span>
                </h4>

                {activeProposal.replies.length > 0 && (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {activeProposal.replies.map((rep) => (
                      <div
                        key={rep.id}
                        className={`rounded-lg p-3 text-xs border ${
                          rep.authorRole === 'superadmin' || rep.authorRole === 'admin'
                            ? 'bg-blue-50/60 border-blue-200'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 mb-1">
                          <span className="font-bold text-slate-900">
                            {rep.authorName} · {rep.authorRole}
                          </span>
                          <span>{new Date(rep.createdAt).toLocaleString('vi-VN')}</span>
                        </div>
                        <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                          {rep.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSendReply} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    placeholder="Viết phản hồi, làm rõ thêm chi tiết hoặc cảm ơn người góp ý..."
                    className="flex-1 h-9 rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || replyDraft.trim().length < 2}
                    className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#173e70] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {sendingReply ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Trả lời</span>
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
