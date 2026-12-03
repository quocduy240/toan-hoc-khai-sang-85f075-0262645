/**
 * Pure Web-Standard AI Governance Policy & Deterministic-First Gatekeeper
 * Runs identically on Cloudflare Workers Edge and Node/Express with zero external SDK dependencies.
 */

export type AiModuleKey =
  | 'tutor'
  | 'adaptiveWorksheet'
  | 'spatial3d'
  | 'handbook'
  | 'liveClipsDigest';

export type AiGovernanceMode = 'deterministic_only' | 'selective_ai';

export type ExecutionEngineKind = 'deterministic_core' | 'ai_enhanced';

export interface AiModuleToggleMap {
  tutor: boolean;
  adaptiveWorksheet: boolean;
  spatial3d: boolean;
  handbook: boolean;
  liveClipsDigest: boolean;
}

export interface AiGovernancePolicy {
  mode: AiGovernanceMode;
  fallbackToDeterministicOnAiError: boolean;
  modules: AiModuleToggleMap;
  updatedBy: string;
  updatedAt: string;
  version: number;
}

export interface EngineExecutionMeta {
  engine: ExecutionEngineKind;
  moduleKey: AiModuleKey;
  latencyMs: number;
  deterministicVerified: true;
  policyMode: AiGovernanceMode;
  modelUsed?: string;
  fallbackNotice?: string;
}

export interface AiModuleDescriptor {
  key: AiModuleKey;
  labelVi: string;
  deterministicEngineVi: string;
  apiEndpoint: string;
  descriptionVi: string;
}

export const AI_GOVERNANCE_COLLECTION_KEY = 'ai_governance_policy';

export const AI_MODULE_DESCRIPTORS: readonly AiModuleDescriptor[] = [
  {
    key: 'tutor',
    labelVi: 'Gia sư Toán & Gợi mở ZPD 3 bước',
    deterministicEngineVi: 'Bộ giải Đại số / Đạo hàm / Biểu thức + Trợ lực — Hạ trợ lực ZPD thuần',
    apiEndpoint: 'POST /api/tutor',
    descriptionVi:
      'Giải phương trình bậc 1–2, tính đạo hàm đa thức, kiểm chứng biểu thức & dẫn dắt ZPD 3 nấc < 5ms.',
  },
  {
    key: 'adaptiveWorksheet',
    labelVi: 'Sinh Phiếu bài tập ZPD thích ứng',
    deterministicEngineVi: 'Động cơ phân tầng GDPT 2018 (Lớp 6–12 × 3 vùng ZPD)',
    apiEndpoint: 'POST /api/ai/adaptive-worksheet',
    descriptionVi:
      'Sinh phiếu 3 câu phân hóa theo điểm làm chủ (Củng cố / ZPD Mục tiêu / Mở rộng) kèm đáp án chuẩn.',
  },
  {
    key: 'spatial3d',
    labelVi: 'Phân tích Hình học Không gian 3D',
    deterministicEngineVi: 'Parser Regex tiếng Việt + Toán tọa độ giải tích 8 khối',
    apiEndpoint: 'POST /api/spatial-geometry/parse-problem',
    descriptionVi:
      'Nhận diện hình chóp, lăng trụ, tứ diện, nón, trụ, cầu, thông số cạnh/góc/thiết diện k & tính thể tích.',
  },
  {
    key: 'handbook',
    labelVi: 'Giải thích Thuật ngữ Sổ tay 3 nấc',
    deterministicEngineVi: 'Từ điển Toán–ZPD–Hệ thống nội bộ + So khớp mờ không dấu',
    apiEndpoint: 'POST /api/handbook/explain-term',
    descriptionVi:
      'Tra cứu tức thì 3 tầng hiểu biết (Độc lập → ZPD → Làm chủ) kèm ví dụ thực tế tại Toán Học Khai Sáng.',
  },
  {
    key: 'liveClipsDigest',
    labelVi: 'Cắt kịch bản Clip 9:16 & Bản tin Zalo',
    deterministicEngineVi: 'Bộ tách mốc thời gian Timeline + Template Zalo 3 tầng',
    apiEndpoint: 'POST /api/live-suite/clips|zalo-digest/generate',
    descriptionVi:
      'Tạo 3 kịch bản video ngắn 9:16 có phụ đề LaTeX và bản tin Zalo Phụ huynh gắn link Cloudflare R2.',
  },
] as const;

export function createDefaultAiGovernancePolicy(): AiGovernancePolicy {
  return {
    mode: 'deterministic_only',
    fallbackToDeterministicOnAiError: true,
    modules: {
      tutor: false,
      adaptiveWorksheet: false,
      spatial3d: false,
      handbook: false,
      liveClipsDigest: false,
    },
    updatedBy: 'system:deterministic-default',
    updatedAt: new Date(0).toISOString(),
    version: 1,
  };
}

export function normalizeAiGovernancePolicy(
  raw: unknown,
  fallbackUpdatedBy = 'system:deterministic-default'
): AiGovernancePolicy {
  const base = createDefaultAiGovernancePolicy();
  if (!raw || typeof raw !== 'object') {
    return base;
  }
  const obj = raw as Record<string, unknown>;
  const rawModules =
    obj.modules && typeof obj.modules === 'object'
      ? (obj.modules as Record<string, unknown>)
      : {};

  const modules: AiModuleToggleMap = {
    tutor: Boolean(rawModules.tutor),
    adaptiveWorksheet: Boolean(rawModules.adaptiveWorksheet),
    spatial3d: Boolean(rawModules.spatial3d),
    handbook: Boolean(rawModules.handbook),
    liveClipsDigest: Boolean(rawModules.liveClipsDigest),
  };

  const requestedMode: AiGovernanceMode =
    obj.mode === 'selective_ai' ? 'selective_ai' : 'deterministic_only';

  // In deterministic_only mode, force all module flags off so the state is always unambiguous.
  const effectiveModules: AiModuleToggleMap =
    requestedMode === 'deterministic_only'
      ? {
          tutor: false,
          adaptiveWorksheet: false,
          spatial3d: false,
          handbook: false,
          liveClipsDigest: false,
        }
      : modules;

  const anyEnabled = Object.values(effectiveModules).some(Boolean);
  const mode: AiGovernanceMode =
    requestedMode === 'selective_ai' && anyEnabled ? 'selective_ai' : 'deterministic_only';

  return {
    mode,
    fallbackToDeterministicOnAiError:
      typeof obj.fallbackToDeterministicOnAiError === 'boolean'
        ? obj.fallbackToDeterministicOnAiError
        : true,
    modules: effectiveModules,
    updatedBy:
      typeof obj.updatedBy === 'string' && obj.updatedBy.trim()
        ? obj.updatedBy.trim().slice(0, 120)
        : fallbackUpdatedBy,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
        ? obj.updatedAt.trim().slice(0, 64)
        : new Date().toISOString(),
    version:
      typeof obj.version === 'number' && Number.isFinite(obj.version) && obj.version >= 1
        ? Math.round(obj.version)
        : 1,
  };
}

export function countEnabledAiModules(policy: AiGovernancePolicy): number {
  if (policy.mode === 'deterministic_only') return 0;
  return Object.values(policy.modules).filter(Boolean).length;
}

export interface PolicyEvaluationDecision {
  useAi: boolean;
  reason:
    | 'policy_deterministic_only'
    | 'module_disabled_in_policy'
    | 'server_ai_key_missing'
    | 'module_enabled_with_server_key';
  fallbackAllowed: boolean;
}

export function evaluateAiPolicyDecision(
  policy: AiGovernancePolicy,
  moduleKey: AiModuleKey,
  serverAiKeyConfigured: boolean
): PolicyEvaluationDecision {
  if (policy.mode !== 'selective_ai') {
    return {
      useAi: false,
      reason: 'policy_deterministic_only',
      fallbackAllowed: true,
    };
  }
  if (!policy.modules[moduleKey]) {
    return {
      useAi: false,
      reason: 'module_disabled_in_policy',
      fallbackAllowed: true,
    };
  }
  if (!serverAiKeyConfigured) {
    return {
      useAi: false,
      reason: 'server_ai_key_missing',
      fallbackAllowed: policy.fallbackToDeterministicOnAiError,
    };
  }
  return {
    useAi: true,
    reason: 'module_enabled_with_server_key',
    fallbackAllowed: policy.fallbackToDeterministicOnAiError,
  };
}
