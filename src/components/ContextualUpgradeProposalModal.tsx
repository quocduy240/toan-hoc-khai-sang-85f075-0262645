import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Loader2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  HandbookSurface,
  UpgradeProposalRecord,
} from '../types/handbookAndUpgrades';
import {
  createUpgradeProposal,
  downloadTextFile,
} from '../services/handbookAndUpgradesService';

export interface ContextualUpgradeProposalModalProps {
  isOpen: boolean;
  onClose: () => void;
  contextSurface: HandbookSurface;
  contextModule: string;
  submitterName: string;
  submitterEmail: string;
  submitterUid: string;
  submitterRole: 'superadmin' | 'admin' | 'teacher' | 'parent' | 'student';
  onProposalCreated?: (proposal: UpgradeProposalRecord) => void;
  onOpenInbox?: () => void;
}

export const ContextualUpgradeProposalModal: React.FC<ContextualUpgradeProposalModalProps> = ({
  isOpen,
  onClose,
  contextSurface,
  contextModule,
  submitterName,
  submitterEmail,
  submitterUid,
  submitterRole,
  onProposalCreated,
  onOpenInbox,
}) => {
  const [title, setTitle] = useState('');
  const [originalIdea, setOriginalIdea] = useState('');
  const [category, setCategory] = useState<
    'ux_ui' | 'pedagogy' | 'operations_crm' | 'security_calc' | 'viral_growth'
  >('ux_ui');
  const [urgency, setUrgency] = useState<'normal' | 'high'>('normal');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdProposal, setCreatedProposal] = useState<UpgradeProposalRecord | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (title.trim().length < 4 || originalIdea.trim().length < 8) {
      setErrorMsg('Vui lòng nhập tiêu đề ngắn gọn và mô tả rõ mong muốn cải tiến của bạn.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createUpgradeProposal({
        submitterUid,
        submitterName,
        submitterEmail,
        submitterRole,
        contextSurface,
        contextModule,
        category,
        urgency,
        title: title.trim(),
        originalIdea: originalIdea.trim(),
      });
      setCreatedProposal(created);
      onProposalCreated?.(created);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể gửi đề xuất lúc này.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetNew = () => {
    setTitle('');
    setOriginalIdea('');
    setErrorMsg('');
    setCreatedProposal(null);
  };

  const handleCopyMd = async () => {
    if (!createdProposal) return;
    try {
      await navigator.clipboard.writeText(createdProposal.aiMarkdownSpec);
      setCopiedMd(true);
      window.setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Đề xuất cải tiến nâng cấp theo ngữ cảnh"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#0F2D52] text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold truncate flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Đề xuất Cải tiến & Nâng cấp theo Ngữ cảnh</span>
            </h3>
            <p className="text-xs text-blue-200 truncate mt-0.5">
              Ngữ cảnh gắn sẵn: {contextSurface === 'backend' ? 'Backend CMS' : 'Frontend'} ·{' '}
              {contextModule} · AI miễn phí tự dịch sang đặc tả .md cho AI Studio
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#a60d26] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md shrink-0 cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span>Đóng</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!createdProposal ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Người gửi: <strong className="text-slate-900">{submitterName}</strong> · Vai trò:{' '}
                  <strong className="text-slate-900">{submitterRole}</strong>
                </span>
                <span className="text-slate-500">
                  Chuyển thẳng tới SuperAdmin · Có báo tiến độ minh bạch
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nhóm mục tiêu cải tiến
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(
                        e.target.value as
                          | 'ux_ui'
                          | 'pedagogy'
                          | 'operations_crm'
                          | 'security_calc'
                          | 'viral_growth'
                      )
                    }
                    className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2D52]"
                  >
                    <option value="ux_ui">Trải nghiệm & Giao diện trực quan</option>
                    <option value="pedagogy">Sư phạm ZPD · Lớp học · Thư viện</option>
                    <option value="operations_crm">Vận hành CRM · Lịch học · Học phí</option>
                    <option value="security_calc">Bảo mật lớp học · Máy tính GD&ĐT</option>
                    <option value="viral_growth">Lan tỏa Mạng xã hội · Giới thiệu</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mức độ ưu tiên
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setUrgency('normal')}
                      className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        urgency === 'normal'
                          ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Cải tiến định kỳ
                    </button>
                    <button
                      type="button"
                      onClick={() => setUrgency('high')}
                      className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        urgency === 'high'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      Cần ưu tiên sớm
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tiêu đề đề xuất (ngắn gọn, rõ trọng tâm)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Thêm nút lọc nhanh học sinh sắp hết học phí trong tháng ở tab Học sinh"
                  maxLength={160}
                  required
                  className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mô tả chi tiết bằng ngôn ngữ tự nhiên (vướng mắc hiện tại & mong muốn mới)
                </label>
                <textarea
                  value={originalIdea}
                  onChange={(e) => setOriginalIdea(e.target.value)}
                  rows={5}
                  maxLength={2500}
                  required
                  placeholder="Bạn cứ diễn đạt tự nhiên theo thực tế đứng lớp hoặc vận hành. AI miễn phí trên máy chủ sẽ tự phiên dịch sang bản đặc tả .md chuẩn kỹ thuật cho Google AI Studio và tự kiểm tra chống xung đột với các chức năng chung..."
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]"
                />
              </div>

              {errorMsg && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                <span className="text-xs text-slate-500">
                  Mọi đề xuất đều được SuperAdmin phản hồi rõ tiến độ hoặc giải thích lý do minh bạch.
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 px-5 rounded-lg bg-[#0F2D52] hover:bg-[#173e70] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang gửi & AI phiên dịch sang .md...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Gửi SuperAdmin & Dịch sang .md</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-emerald-900">
                    Đã gửi thành công đề xuất {createdProposal.proposalCode} tới SuperAdmin!
                  </div>
                  <p className="text-xs text-emerald-800 mt-1">{createdProposal.aiSummaryVi}</p>
                  <div className="text-xs text-emerald-700 mt-2 flex flex-wrap items-center gap-2">
                    <span>
                      Rủi ro xung đột:{' '}
                      <strong>
                        {createdProposal.conflictRisk === 'high'
                          ? 'Cao (Chạm lõi)'
                          : createdProposal.conflictRisk === 'medium'
                            ? 'Trung bình'
                            : 'Thấp (An toàn)'}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>Phân hệ: {createdProposal.affectedModules.join(', ')}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 text-slate-100 px-4 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-mono flex items-center gap-1.5">
                    <FileCode2 className="w-4 h-4 text-amber-300" />
                    <span>{createdProposal.proposalCode.toLowerCase()}-aistudio.md</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyMd}
                      className="h-7 px-2.5 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedMd ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedMd ? 'Đã sao chép' : 'Sao chép .md'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          `${createdProposal.proposalCode.toLowerCase()}-aistudio.md`,
                          createdProposal.aiMarkdownSpec
                        )
                      }
                      className="h-7 px-2.5 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Tải .md</span>
                    </button>
                  </div>
                </div>
                <pre className="p-4 text-xs font-mono text-slate-800 bg-slate-50 whitespace-pre-wrap max-h-72 overflow-y-auto leading-relaxed">
                  {createdProposal.aiMarkdownSpec}
                </pre>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleResetNew}
                  className="h-9 px-4 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Gửi thêm đề xuất khác
                </button>
                <div className="flex items-center gap-2">
                  {onOpenInbox && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenInbox();
                      }}
                      className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#173e70] text-white text-xs font-bold cursor-pointer"
                    >
                      Xem trong Hộp thư Đề xuất
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#a60d26] text-white text-xs font-bold cursor-pointer"
                  >
                    Đóng cửa sổ
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
