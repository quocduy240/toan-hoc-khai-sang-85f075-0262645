import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FlaskConical,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  AiGovernanceMode,
  AiGovernancePolicy,
  AiModuleDescriptor,
  AiModuleKey,
} from '../core/policy/aiGovernancePolicy';
import type { DeterministicSelfTestReport } from '../core/services/classroomIntelligenceOrchestrator';
import type {
  AgentVerificationSuiteReport,
  AiTelemetrySummary,
} from '../services/agent';
import { useToast } from './ToastProvider';

interface AgentTelemetryApiResponse {
  ok?: boolean;
  runtime?: string;
  summary?: AiTelemetrySummary;
  error?: string;
}

interface AdminAiPolicyResponse {
  ok?: boolean;
  policy: AiGovernancePolicy;
  modules: AiModuleDescriptor[];
  serverAiKeyConfigured: boolean;
  activeAiModulesCount: number;
  defaultMode?: AiGovernanceMode;
}

function formatUpdatedAt(iso?: string): string {
  if (!iso || iso.startsWith('1970-')) return 'Mặc định hệ thống';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', { hour12: false });
}

export function BackendAiPolicyPanel() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [draftPolicy, setDraftPolicy] = useState<AiGovernancePolicy | null>(null);
  const [selfTestReport, setSelfTestReport] = useState<DeterministicSelfTestReport | null>(null);
  const [agentVerifyReport, setAgentVerifyReport] = useState<AgentVerificationSuiteReport | null>(
    null
  );

  const policyQuery = useQuery<AdminAiPolicyResponse>({
    queryKey: ['edge-admin-ai-policy'],
    queryFn: async () => {
      const res = await fetch('/api/admin/ai-policy');
      const data = (await res.json().catch(() => ({}))) as AdminAiPolicyResponse & { error?: string };
      if (!res.ok || !data.policy) {
        throw new Error(data.error || `Không thể tải chính sách AI (${res.status}).`);
      }
      return data;
    },
  });

  useEffect(() => {
    if (policyQuery.data?.policy) {
      setDraftPolicy(policyQuery.data.policy);
    }
  }, [policyQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async (next: AiGovernancePolicy) => {
      const res = await fetch('/api/admin/ai-policy', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: next.mode,
          fallbackToDeterministicOnAiError: next.fallbackToDeterministicOnAiError,
          modules: next.modules,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as AdminAiPolicyResponse & { error?: string };
      if (!res.ok || !data.policy) {
        throw new Error(data.error || 'Không thể lưu chính sách AI.');
      }
      return data;
    },
    onSuccess: (data) => {
      setDraftPolicy(data.policy);
      void queryClient.invalidateQueries({ queryKey: ['edge-admin-ai-policy'] });
      void queryClient.invalidateQueries({ queryKey: ['edge-admin-audit'] });
      toast.success(
        data.policy.mode === 'deterministic_only'
          ? 'Đã kích hoạt chế độ 100% Code Thuần trên toàn hệ thống.'
          : `Đã lưu chính sách AI (${data.activeAiModulesCount} module bật AI tăng cường).`
      );
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Lỗi lưu chính sách AI.');
    },
  });

  const selfTestMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/ai-policy/self-test', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        report?: DeterministicSelfTestReport;
        error?: string;
      };
      if (!res.ok || !data.report) {
        throw new Error(data.error || 'Không thể chạy kiểm thử động cơ Code Thuần.');
      }
      return data.report;
    },
    onSuccess: (report) => {
      setSelfTestReport(report);
      if (report.allPassed) {
        toast.success(
          `Đạt 5/5 bài kiểm thử 100% Code Thuần trong ${report.totalLatencyMs.toFixed(2)} ms.`
        );
      } else {
        toast.error('Có động cơ chưa vượt qua kiểm thử. Vui lòng xem chi tiết bên dưới.');
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Lỗi kiểm thử động cơ thuần.');
    },
  });

  const agentTelemetryQuery = useQuery<AgentTelemetryApiResponse>({
    queryKey: ['edge-admin-agent-telemetry'],
    queryFn: async () => {
      const res = await fetch('/api/agent/telemetry?windowHours=24');
      const data = (await res.json().catch(() => ({}))) as AgentTelemetryApiResponse;
      if (!res.ok) {
        throw new Error(data.error || `Không thể tải telemetry AI Agent (${res.status}).`);
      }
      return data;
    },
    retry: false,
  });

  const agentSelfTestMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/agent/self-test', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        report?: AgentVerificationSuiteReport;
        error?: string;
      };
      if (!res.ok || !data.report) {
        throw new Error(data.error || 'Không thể chạy kiểm thử bảo mật Edge AI Agent.');
      }
      return data.report;
    },
    onSuccess: (report) => {
      setAgentVerifyReport(report);
      void queryClient.invalidateQueries({ queryKey: ['edge-admin-agent-telemetry'] });
      if (report.allPassed) {
        toast.success(
          `Đạt ${report.cases.length}/${report.cases.length} ca kiểm thử Edge AI Agent (${report.totalLatencyMs} ms).`
        );
      } else {
        toast.error('Một số ca kiểm thử Edge AI Agent chưa đạt.');
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Lỗi chạy kiểm thử Edge AI Agent.');
    },
  });

  const serverData = policyQuery.data;
  const activePolicy = draftPolicy || serverData?.policy;
  const modules = serverData?.modules || [];
  const serverAiKeyConfigured = Boolean(serverData?.serverAiKeyConfigured);

  const enabledCount = activePolicy
    ? activePolicy.mode === 'deterministic_only'
      ? 0
      : Object.values(activePolicy.modules).filter(Boolean).length
    : 0;
  const pureCodeCount = Math.max(0, modules.length - enabledCount);

  const isDirty = Boolean(
    activePolicy &&
      serverData?.policy &&
      (activePolicy.mode !== serverData.policy.mode ||
        activePolicy.fallbackToDeterministicOnAiError !==
          serverData.policy.fallbackToDeterministicOnAiError ||
        JSON.stringify(activePolicy.modules) !== JSON.stringify(serverData.policy.modules))
  );

  const handleSwitchMode = (nextMode: AiGovernanceMode) => {
    if (!activePolicy) return;
    if (nextMode === 'deterministic_only') {
      setDraftPolicy({
        ...activePolicy,
        mode: 'deterministic_only',
        modules: {
          tutor: false,
          adaptiveWorksheet: false,
          spatial3d: false,
          handbook: false,
          liveClipsDigest: false,
        },
      });
    } else {
      setDraftPolicy({
        ...activePolicy,
        mode: 'selective_ai',
      });
    }
  };

  const handleToggleModule = (key: AiModuleKey) => {
    if (!activePolicy) return;
    const nextVal = !activePolicy.modules[key];
    const nextModules = {
      ...activePolicy.modules,
      [key]: nextVal,
    };
    const anyOn = Object.values(nextModules).some(Boolean);
    setDraftPolicy({
      ...activePolicy,
      mode: anyOn ? 'selective_ai' : 'deterministic_only',
      modules: nextModules,
    });
  };

  const handleToggleFallback = () => {
    if (!activePolicy) return;
    setDraftPolicy({
      ...activePolicy,
      fallbackToDeterministicOnAiError: !activePolicy.fallbackToDeterministicOnAiError,
    });
  };

  if (policyQuery.isLoading && !activePolicy) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 flex items-center justify-center gap-3 text-sm text-[#475569]">
        <Loader2 className="w-4 h-4 animate-spin text-[#0F2D52]" />
        <span>Đang tải cấu hình Chính sách AI & Động cơ Code Thuần...</span>
      </div>
    );
  }

  if (policyQuery.isError && !activePolicy) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#C8102E]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{policyQuery.error instanceof Error ? policyQuery.error.message : 'Không thể tải cấu hình AI.'}</span>
        </div>
        <button
          type="button"
          onClick={() => void policyQuery.refetch()}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#0F2D52] hover:bg-slate-100 whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Tải lại
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
            Chế độ vận hành
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            {activePolicy?.mode === 'deterministic_only' ? (
              <>
                <Cpu className="w-4 h-4 text-[#059669] shrink-0" />
                <span className="text-sm font-bold text-[#0F2D52]">100% Code Thuần</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-[#0284C7] shrink-0" />
                <span className="text-sm font-bold text-[#0F2D52]">AI Chọn lọc theo Module</span>
              </>
            )}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Mặc định khi khởi tạo: <span className="font-medium text-[#0F2D52]">Code Thuần</span>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
            Tỷ lệ Độc lập LLM
          </div>
          <div className="mt-1.5 text-xl font-bold text-[#0F2D52] tabular-nums">
            {pureCodeCount} / {modules.length || 5}{' '}
            <span className="text-xs font-medium text-[#059669]">module thuần</span>
          </div>
          <div className="mt-1 text-xs text-[#64748B] tabular-nums">
            Đang bật AI tăng cường: {enabledCount} module
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
            Khóa GEMINI_API_KEY (Server)
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <KeyRound
              className={`w-4 h-4 shrink-0 ${serverAiKeyConfigured ? 'text-[#059669]' : 'text-[#D97706]'}`}
            />
            <span className="text-sm font-bold text-[#0F2D52]">
              {serverAiKeyConfigured ? 'Đã nạp trong Secrets' : 'Chưa cấu hình khóa'}
            </span>
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            Chỉ cấu hình phía máy chủ · Không nhập trên giao diện
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
            Kiểm toán Chính sách
          </div>
          <div className="mt-1.5 text-sm font-bold text-[#0F2D52] tabular-nums">
            Phiên bản v{activePolicy?.version ?? 1}
          </div>
          <div className="mt-1 text-xs text-[#64748B] truncate">
            {formatUpdatedAt(activePolicy?.updatedAt)}
          </div>
        </div>
      </div>

      {/* Master Mode Control Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#0F2D52]">
              Công tắc Tổng & Kiến trúc 100% Code Thuần
            </h3>
            <p className="text-xs text-[#475569] mt-0.5">
              Ở chế độ mặc định <strong>100% Code Thuần</strong>, toàn bộ 5 module học thuật chạy trực tiếp bằng thuật toán toán học, parser 3D và bộ sinh GDPT 2018 (0 token, phản hồi &lt;5ms).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSwitchMode('deterministic_only')}
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap ${
                activePolicy?.mode === 'deterministic_only'
                  ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                  : 'bg-white text-[#0F2D52] border-[#CBD5E1] hover:bg-[#F8FAFC]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              100% Code Thuần
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('selective_ai')}
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap ${
                activePolicy?.mode === 'selective_ai'
                  ? 'bg-[#0284C7] text-white border-[#0284C7]'
                  : 'bg-white text-[#0F2D52] border-[#CBD5E1] hover:bg-[#F8FAFC]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Bật AI từng Module
            </button>
          </div>
        </div>

        {/* Fallback Policy + Action Buttons */}
        <div className="pt-3 border-t border-[#E2E8F0] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <label className="inline-flex items-center gap-2.5 text-xs text-[#334155] cursor-pointer select-none min-h-[44px]">
            <input
              type="checkbox"
              checked={Boolean(activePolicy?.fallbackToDeterministicOnAiError)}
              onChange={handleToggleFallback}
              className="w-4 h-4 rounded border-[#CBD5E1] text-[#0F2D52] focus:ring-[#0F2D52]"
            />
            <span>
              Tự động chuyển minh bạch về <strong>Động cơ Code Thuần</strong> nếu AI bên ngoài bị quá tải hoặc thiếu khóa (không làm gián đoạn lớp học).
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => selfTestMutation.mutate()}
              disabled={selfTestMutation.isPending}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold text-[#0F2D52] hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap"
            >
              {selfTestMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FlaskConical className="w-3.5 h-3.5 text-[#059669]" />
              )}
              Chạy kiểm thử 100% Code Thuần
            </button>

            <button
              type="button"
              onClick={() => activePolicy && saveMutation.mutate(activePolicy)}
              disabled={!isDirty || saveMutation.isPending}
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                isDirty
                  ? 'bg-[#C8102E] text-white hover:bg-[#A60D26]'
                  : 'bg-slate-100 text-slate-400 border border-[#E2E8F0] cursor-not-allowed'
              }`}
            >
              {saveMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Lưu chính sách
            </button>
          </div>
        </div>

        {!serverAiKeyConfigured && enabledCount > 0 && (
          <div className="p-3 rounded-md border border-amber-300 bg-amber-50 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              Máy chủ hiện chưa nạp <code className="font-mono font-semibold">GEMINI_API_KEY</code> trong Cloudflare Secrets / môi trường. Các module đang bật AI sẽ{' '}
              {activePolicy?.fallbackToDeterministicOnAiError
                ? 'tự động chạy bằng Động cơ Code Thuần kèm thông báo minh bạch cho tới khi khóa được nạp.'
                : 'trả lỗi 503 cho tới khi khóa được nạp hoặc Thầy tắt công tắc AI.'}
            </div>
          </div>
        )}
      </div>

      {/* 5-Module Governance Matrix Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0F2D52]" />
            <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F2D52]">
              Ma trận Công tắc 5 Module Học thuật & Vận hành
            </h4>
          </div>
          <span className="text-[11px] font-medium text-[#64748B] whitespace-nowrap">
            Model AI tùy chọn: <code className="font-mono text-[#0F2D52]">gemini-2.5-flash</code> (3000ms Guard)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-white text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                <th className="py-2.5 px-4">Module</th>
                <th className="py-2.5 px-4">Động cơ Code Thuần (Mặc định)</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Trạng thái hiện tại</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Bật AI tăng cường</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {modules.map((mod) => {
                const isAiOn =
                  activePolicy?.mode === 'selective_ai' && Boolean(activePolicy.modules[mod.key]);
                return (
                  <tr key={mod.key} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-[#0F2D52]">{mod.labelVi}</div>
                      <div className="text-[11px] font-mono text-[#64748B] mt-0.5">
                        {mod.apiEndpoint}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-md">
                      <div className="font-medium text-[#1E293B]">{mod.deterministicEngineVi}</div>
                      <div className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">
                        {mod.descriptionVi}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      {isAiOn ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0284C7]">
                          <Sparkles className="w-3.5 h-3.5" />
                          AI tăng cường
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#059669]">
                          <Cpu className="w-3.5 h-3.5" />
                          100% Code Thuần
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isAiOn}
                        aria-label={`Bật hoặc tắt AI tăng cường cho ${mod.labelVi}`}
                        onClick={() => handleToggleModule(mod.key)}
                        className="inline-flex items-center justify-end gap-2.5 min-h-[44px] px-2 cursor-pointer"
                      >
                        <span className="text-[11px] font-semibold text-[#475569] whitespace-nowrap">
                          {isAiOn ? 'Đang bật' : 'Tắt (Thuần)'}
                        </span>
                        <span
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                            isAiOn
                              ? 'bg-[#0284C7] border-[#0284C7]'
                              : 'bg-slate-200 border-slate-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              isAiOn ? 'translate-x-5' : 'translate-x-1'
                            }`}
                          />
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Deterministic Self-Test Results */}
      {selfTestReport && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {selfTestReport.allPassed ? (
                <CheckCircle2 className="w-4 h-4 text-[#059669]" />
              ) : (
                <XCircle className="w-4 h-4 text-[#C8102E]" />
              )}
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F2D52]">
                Kết quả Kiểm thử 100% Code Thuần (0 LLM Calls)
              </h4>
            </div>
            <div className="text-xs font-semibold text-[#0F2D52] tabular-nums">
              Tổng độ trễ: {selfTestReport.totalLatencyMs.toFixed(2)} ms
            </div>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {selfTestReport.checks.map((chk) => (
              <div
                key={chk.moduleKey}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  {chk.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-[#0F2D52]">{chk.labelVi}</div>
                    <div className="text-[#475569] mt-0.5">{chk.summaryVi}</div>
                  </div>
                </div>
                <div className="text-[11px] font-mono font-semibold text-[#0F2D52] tabular-nums whitespace-nowrap pl-6 sm:pl-0">
                  {chk.latencyMs.toFixed(2)} ms · {chk.passed ? 'ĐẠT' : 'LỖI'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edge AI Agent Telemetry (3000ms Guard, Token Budget, Graceful Fallback & 4-Case Security Test) */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wide text-[#0F2D52]">
              Cầu nối Edge AI Agent · Giám sát 3000ms Guard & Kiểm thử Bảo mật
            </h4>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Tỷ lệ AI kiến trúc: 19.0% (&lt;40%) · Zero-Node.js REST · KV SHA-256 Cache · Graceful Fallback tự động.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void agentTelemetryQuery.refetch()}
              disabled={agentTelemetryQuery.isFetching}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-md border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F2D52] hover:bg-slate-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${agentTelemetryQuery.isFetching ? 'animate-spin' : ''}`} />
              Làm mới Telemetry
            </button>
            <button
              type="button"
              onClick={() => agentSelfTestMutation.mutate()}
              disabled={agentSelfTestMutation.isPending}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-md bg-[#0F2D52] text-white text-xs font-semibold hover:bg-[#163B6B] disabled:opacity-60"
            >
              {agentSelfTestMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              Chạy Kiểm thử Edge Agent (4 Ca)
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {agentTelemetryQuery.data?.summary ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                  <div className="text-[11px] font-semibold text-[#64748B]">Tổng lượt (24h)</div>
                  <div className="mt-1 text-base font-bold text-[#0F2D52] tabular-nums">
                    {agentTelemetryQuery.data.summary.totalCalls} lượt
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                    KV Cache: {agentTelemetryQuery.data.summary.cacheHitRatePct}%
                  </div>
                </div>
                <div className="p-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                  <div className="text-[11px] font-semibold text-[#64748B]">Độ trễ p95 / Ngưỡng</div>
                  <div className="mt-1 text-base font-bold text-[#0F2D52] tabular-nums">
                    {agentTelemetryQuery.data.summary.p95LatencyMs} ms
                  </div>
                  <div className="text-[11px] text-[#059669] mt-0.5 tabular-nums">
                    Guard: {agentTelemetryQuery.data.summary.timeoutGuardMs} ms
                  </div>
                </div>
                <div className="p-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                  <div className="text-[11px] font-semibold text-[#64748B]">Token & Chi phí 24h</div>
                  <div className="mt-1 text-base font-bold text-[#0F2D52] tabular-nums">
                    {agentTelemetryQuery.data.summary.totalTokens.toLocaleString('vi-VN')} tok
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                    ~${agentTelemetryQuery.data.summary.estimatedCostUsd.toFixed(4)} / $
                    {agentTelemetryQuery.data.summary.dailyBudgetUsd.toFixed(2)}
                  </div>
                </div>
                <div className="p-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                  <div className="text-[11px] font-semibold text-[#64748B]">Graceful Fallback</div>
                  <div className="mt-1 text-base font-bold text-[#0F2D52] tabular-nums">
                    {agentTelemetryQuery.data.summary.fallbackRatePct}%
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                    Thuần: {agentTelemetryQuery.data.summary.deterministicCalls} · AI:{' '}
                    {agentTelemetryQuery.data.summary.aiEnhancedCalls}
                  </div>
                </div>
              </div>

              {agentTelemetryQuery.data.summary.alerts.length > 0 && (
                <div className="space-y-2">
                  {agentTelemetryQuery.data.summary.alerts.map((alert) => (
                    <div
                      key={alert.code}
                      className={`p-3 rounded-md border text-xs flex items-start gap-2 ${
                        alert.level === 'critical'
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{alert.messageVi}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="text-xs text-[#64748B]">
              {agentTelemetryQuery.isLoading
                ? 'Đang tải nhật ký sử dụng AI Agent...'
                : 'Chưa có lượt thực thi AI Agent nào trong 24 giờ qua.'}
            </div>
          )}

          {agentVerifyReport && (
            <div className="border border-[#E2E8F0] rounded-md overflow-hidden">
              <div className="px-3 py-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between text-xs">
                <span className="font-bold text-[#0F2D52]">
                  Kết quả 4 Ca Kiểm thử Cầu nối Edge AI Agent
                </span>
                <span className="font-mono text-[#0F2D52] tabular-nums">
                  {agentVerifyReport.totalLatencyMs} ms ·{' '}
                  {agentVerifyReport.allPassed ? '4/4 ĐẠT' : 'CÓ LỖI'}
                </span>
              </div>
              <div className="divide-y divide-[#E2E8F0]">
                {agentVerifyReport.cases.map((tc) => (
                  <div
                    key={tc.id}
                    className="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div className="flex items-start gap-2">
                      {tc.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold text-[#0F2D52]">{tc.labelVi}</div>
                        <div className="text-[#475569] mt-0.5">{tc.summaryVi}</div>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#0F2D52] whitespace-nowrap">
                      {tc.latencyMs} ms · {tc.passed ? 'ĐẠT' : 'LỖI'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
