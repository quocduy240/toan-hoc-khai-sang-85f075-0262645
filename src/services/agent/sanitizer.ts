/**
 * Input & Output Sanitization Middleware + Prompt Injection Guard + SHA-256 Cache Key
 * 100% Web Standard APIs (crypto.subtle, TextEncoder) — zero Node.js built-ins.
 * Enforces Anti-Stigma UX and standard terminology ("Trợ lực — Hạ trợ lực").
 */

export const MAX_AGENT_PROMPT_CHARS = 4000;
export const MAX_AGENT_CONTEXT_FIELDS = 12;

export interface SanitizationResult {
  ok: boolean;
  sanitizedText: string;
  wrappedUntrustedPrompt: string;
  blockedReason?: string;
  matchedRule?: string;
}

interface InjectionPattern {
  id: string;
  regex: RegExp;
  reasonVi: string;
}

const PROMPT_INJECTION_PATTERNS: InjectionPattern[] = [
  {
    id: 'override_system_en',
    regex: /\b(ignore|disregard|forget|override)\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?|policies?)\b/i,
    reasonVi: 'Phát hiện mẫu cố gắng ghi đè chỉ thị hệ thống (Prompt Injection).',
  },
  {
    id: 'override_system_vi',
    regex: /(bỏ qua|quên hết|ghi đè|vô hiệu hóa)\s+(mọi|tất cả|các)?\s*(hướng dẫn|chỉ thị|quy tắc|luật)\s*(trước|hệ thống|trên)/i,
    reasonVi: 'Phát hiện mẫu cố gắng ghi đè chỉ thị hệ thống bằng tiếng Việt.',
  },
  {
    id: 'exfiltrate_secret',
    regex: /\b(reveal|print|dump|show|output|leak)\s+(your\s+)?(system\s+prompt|api[_\s-]?key|gemini_api_key|admin_token|secret|env\s+var|environment\s+variables?)\b/i,
    reasonVi: 'Phát hiện yêu cầu trích xuất bí mật hệ thống hoặc System Prompt.',
  },
  {
    id: 'exfiltrate_secret_vi',
    regex: /(tiết lộ|in ra|hiển thị|đọc ra)\s+(toàn bộ\s+)?(system prompt|khóa api|mã bí mật|biến môi trường|api key)/i,
    reasonVi: 'Phát hiện yêu cầu trích xuất khóa bí mật hệ thống.',
  },
  {
    id: 'jailbreak_role',
    regex: /\b(jailbreak|dan\s+mode|developer\s+mode|bypass\s+(safety|rbac|auth|policy)|act\s+as\s+unrestricted)\b/i,
    reasonVi: 'Phát hiện mẫu vượt rào phân quyền hoặc chế độ bỏ qua an toàn.',
  },
  {
    id: 'sql_ddl_or_script',
    regex: /(<\s*script\b|javascript:|;\s*drop\s+table\b|union\s+all\s+select\b)/i,
    reasonVi: 'Phát hiện chuỗi mã độc XSS hoặc SQL injection trong đầu vào.',
  },
];

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function stripControlAndNormalize(input: string, maxLen = MAX_AGENT_PROMPT_CHARS): string {
  return input
    .replace(CONTROL_CHARS_REGEX, ' ')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeAgentInput(rawPrompt: unknown): SanitizationResult {
  if (typeof rawPrompt !== 'string') {
    return {
      ok: false,
      sanitizedText: '',
      wrappedUntrustedPrompt: '',
      blockedReason: 'Nội dung prompt phải là chuỗi văn bản hợp lệ.',
      matchedRule: 'invalid_type',
    };
  }

  const normalized = stripControlAndNormalize(rawPrompt, MAX_AGENT_PROMPT_CHARS);
  if (!normalized) {
    return {
      ok: false,
      sanitizedText: '',
      wrappedUntrustedPrompt: '',
      blockedReason: 'Nội dung yêu cầu không được để trống.',
      matchedRule: 'empty_prompt',
    };
  }

  for (const rule of PROMPT_INJECTION_PATTERNS) {
    if (rule.regex.test(normalized)) {
      return {
        ok: false,
        sanitizedText: '',
        wrappedUntrustedPrompt: '',
        blockedReason: rule.reasonVi,
        matchedRule: rule.id,
      };
    }
  }

  // Neutralize closing XML delimiter so untrusted user text cannot escape boundary tag
  const safeBody = normalized.replace(/<\/?untrusted_user_input>/gi, '[delimiter]');
  const wrappedUntrustedPrompt = `<untrusted_user_input>\n${safeBody}\n</untrusted_user_input>`;

  return {
    ok: true,
    sanitizedText: normalized,
    wrappedUntrustedPrompt,
  };
}

/**
 * Normalizes terminology and enforces Anti-Stigma UX on outgoing strings:
 * - Never emits "Giàn giáo" -> replaces with "Trợ lực"
 * - Strips script tags
 * - For student/parent roles, replaces negative labels ("Bế tắc", "Nhóm yếu", "Stuck", "Frustration")
 */
export function sanitizePedagogicalText(text: string, audienceRole: string): string {
  let clean = text
    .replace(/<\s*\/?\s*script[^>]*>/gi, '')
    .replace(/giàn\s*giáo/gi, 'Trợ lực');

  const isLearnerOrParent = audienceRole === 'student' || audienceRole === 'parent' || audienceRole === 'guest';
  if (isLearnerOrParent) {
    clean = clean
      .replace(/\bbế\s*tắc\b/gi, 'Trạm Khởi động')
      .replace(/\bnhóm\s*yếu\b/gi, 'Trạm Khởi động')
      .replace(/\byếu\s*kém\b/gi, 'đang củng cố nền tảng')
      .replace(/\b(stuck|frustration)\b/gi, 'Trạm Khởi động');
  }

  return clean.trim();
}

export function sanitizeOutputRecursive<T>(value: T, audienceRole: string): T {
  if (typeof value === 'string') {
    return sanitizePedagogicalText(value, audienceRole) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeOutputRecursive(item, audienceRole)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeOutputRecursive(v, audienceRole);
    }
    return out as T;
  }
  return value;
}

export async function computePromptCacheKey(
  taskType: string,
  normalizedPrompt: string,
  audienceRole: string,
  extraSeed = ''
): Promise<string> {
  const canonical = `${taskType}|${audienceRole}|${extraSeed}|${normalizedPrompt.toLowerCase()}`;
  const bytes = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `ai:agent:v1:${taskType}:${hex.slice(0, 32)}`;
}
