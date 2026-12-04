/**
 * Zero-Node.js Edge-to-AI Bridge Client (`gemini-2.5-flash` REST API via Web Standard `fetch`)
 * - Strictly enforces `TIMEOUT_GUARD_MS = 3000` with `AbortController`
 * - Respects `AiGovernancePolicy` (`deterministic_only` vs `selective_ai`)
 * - KV SHA-256 Prompt Caching before external LLM calls
 * - Mandatory Graceful Fallback (`degradedMode: true`) on 429/5xx, timeout, missing key, or invalid JSON
 * - Group C Multi-Step Function Calling loop with Row-Level Authorized Tools
 * - SSE Streaming via Web Standard `TransformStream`
 * - Optional R2 large artifact storage & non-blocking `ctx.waitUntil` telemetry logging
 */

import {
  createDefaultAiGovernancePolicy,
  evaluateAiPolicyDecision,
  type AiGovernancePolicy,
} from '../../core/policy/aiGovernancePolicy';
import { runDeterministicAgentFallback } from './fallback';
import {
  computePromptCacheKey,
  sanitizeAgentInput,
  sanitizeOutputRecursive,
} from './sanitizer';
import {
  AGENT_TASK_DESCRIPTORS,
  validateAgentOutput,
  type AgentOutputByTask,
  type AgentTaskType,
} from './schemas';
import {
  TIMEOUT_GUARD_MS,
  estimateGeminiCostUsd,
  recordAiUsageLog,
  type AiUsageLogRecord,
} from './telemetry';
import {
  AGENT_FUNCTION_DECLARATIONS,
  executeAuthorizedAgentTool,
  type AgentActorContext,
  type AgentD1Like,
  type AgentToolDataAdapter,
} from './tools';

export const DEFAULT_AGENT_MODEL = 'gemini-2.5-flash';
const GEMINI_REST_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAX_AGENT_TOOL_TURNS = 3;
const R2_ARTIFACT_THRESHOLD_BYTES = 1600;

export interface AgentKvLike {
  get<T = string>(key: string, type?: 'text' | 'json'): Promise<T | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface AgentR2Like {
  put(
    key: string,
    value: string,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<unknown>;
}

export interface AgentExecutionEnv {
  geminiApiKey?: string;
  modelName?: string;
  policy?: AiGovernancePolicy;
  db?: AgentD1Like;
  kv?: AgentKvLike;
  r2?: AgentR2Like;
  waitUntil?: (promise: Promise<unknown>) => void;
  toolAdapter?: AgentToolDataAdapter;
  onLocalUsageLog?: (record: AiUsageLogRecord) => void;
  /** Test-only hook to simulate upstream timeout / 503 for self-test verification */
  simulateUpstreamFailure?: 'timeout' | 'http_503' | 'invalid_json';
}

export interface AgentExecuteRequest<T extends AgentTaskType = AgentTaskType> {
  taskType: T;
  prompt: string;
  context?: Record<string, unknown>;
  actor: AgentActorContext;
  timeoutMs?: number;
}

export interface AgentExecuteResponse<T extends AgentTaskType = AgentTaskType> {
  ok: boolean;
  taskType: T;
  taskGroup: 'group_b_single_call' | 'group_c_agent';
  engine: 'ai_enhanced' | 'deterministic_core' | 'kv_cache';
  model: string;
  degradedMode: boolean;
  fallbackReason?: string;
  cacheHit: boolean;
  latencyMs: number;
  usage: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
    estimatedCostUsd: number;
  };
  toolTrace: Array<{ toolName: string; ok: boolean; permissionDenied?: boolean }>;
  r2ArtifactKey?: string;
  data?: AgentOutputByTask[T];
  error?: string;
  blockedRule?: string;
}

interface GeminiSafetySetting {
  category: string;
  threshold: string;
}

const DEFAULT_SAFETY_SETTINGS: GeminiSafetySetting[] = [
  { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
  { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
  { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
  { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
];

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      role?: string;
      parts?: Array<{
        text?: string;
        functionCall?: { name?: string; args?: Record<string, unknown> };
      }>;
    };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

function generateLogId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `ailog_${Date.now()}_${rand}`;
}

async function fetchGeminiWithTimeout(
  url: string,
  payload: Record<string, unknown>,
  timeoutMs: number
): Promise<{ status: number; ok: boolean; json?: GeminiRestResponse; timedOut?: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(250, timeoutMs));
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'aistudio-build/toankhaisang-edge-agent',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { status: res.status, ok: false };
    }
    const json = (await res.json()) as GeminiRestResponse;
    return { status: res.status, ok: true, json };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return { status: isAbort ? 504 : 502, ok: false, timedOut: isAbort };
  } finally {
    clearTimeout(timer);
  }
}

function extractTextFromGeminiResponse(resp?: GeminiRestResponse): string {
  const parts = resp?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((p) => (typeof p.text === 'string' ? p.text : ''))
    .join('')
    .trim();
}

function extractFunctionCallsFromGeminiResponse(
  resp?: GeminiRestResponse
): Array<{ name: string; args: Record<string, unknown> }> {
  const parts = resp?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return [];
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
  for (const part of parts) {
    if (part.functionCall && typeof part.functionCall.name === 'string') {
      calls.push({
        name: part.functionCall.name,
        args:
          part.functionCall.args && typeof part.functionCall.args === 'object'
            ? part.functionCall.args
            : {},
      });
    }
  }
  return calls;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

function dispatchWaitUntil(
  env: AgentExecutionEnv,
  task: Promise<unknown>
): void {
  if (typeof env.waitUntil === 'function') {
    env.waitUntil(task);
  } else {
    void task.catch(() => undefined);
  }
}

async function archiveLargeArtifactIfEnabled(
  env: AgentExecutionEnv,
  logId: string,
  taskType: AgentTaskType,
  payload: unknown
): Promise<string> {
  if (!env.r2) return '';
  try {
    const serialized = JSON.stringify(payload);
    if (serialized.length < R2_ARTIFACT_THRESHOLD_BYTES) return '';
    const key = `agent-artifacts/${taskType}/${logId}.json`;
    await env.r2.put(key, serialized, {
      httpMetadata: { contentType: 'application/json; charset=utf-8' },
    });
    return key;
  } catch {
    return '';
  }
}

export async function executeEdgeAgent<T extends AgentTaskType>(
  req: AgentExecuteRequest<T>,
  env: AgentExecutionEnv
): Promise<AgentExecuteResponse<T>> {
  const startedAt = Date.now();
  const descriptor = AGENT_TASK_DESCRIPTORS[req.taskType];
  const modelName = (env.modelName || DEFAULT_AGENT_MODEL).trim() || DEFAULT_AGENT_MODEL;
  const timeoutGuardMs = Math.min(TIMEOUT_GUARD_MS, Math.max(300, req.timeoutMs ?? TIMEOUT_GUARD_MS));
  const policy = env.policy || createDefaultAiGovernancePolicy();
  const logId = generateLogId();

  // 1. Input Sanitization & Prompt Injection Guard
  const sanitized = sanitizeAgentInput(req.prompt);
  if (!sanitized.ok) {
    const latencyMs = Date.now() - startedAt;
    dispatchWaitUntil(
      env,
      recordAiUsageLog(
        {
          logId,
          taskType: req.taskType,
          taskGroup: descriptor.taskGroup,
          modelName,
          engineSource: 'deterministic_core',
          promptTokenCount: 0,
          candidatesTokenCount: 0,
          totalTokenCount: 0,
          estimatedCostUsd: 0,
          latencyMs,
          degradedMode: false,
          fallbackReason: `blocked:${sanitized.matchedRule || 'invalid'}`,
          cacheHit: false,
          toolCallsCount: 0,
          r2ArtifactKey: '',
          actorEmail: req.actor.email,
          actorRole: req.actor.role,
          statusCode: 400,
          createdAt: Date.now(),
        },
        { db: env.db, onLocalRecord: env.onLocalUsageLog }
      )
    );
    return {
      ok: false,
      taskType: req.taskType,
      taskGroup: descriptor.taskGroup,
      engine: 'deterministic_core',
      model: modelName,
      degradedMode: false,
      cacheHit: false,
      latencyMs,
      usage: { promptTokenCount: 0, candidatesTokenCount: 0, totalTokenCount: 0, estimatedCostUsd: 0 },
      toolTrace: [],
      error: sanitized.blockedReason || 'Yêu cầu đầu vào không hợp lệ.',
      blockedRule: sanitized.matchedRule,
    };
  }

  // 2. Role Check for staff-only tasks (e.g. essay rubric grading draft)
  if (
    descriptor.requiresStaffRole &&
    req.actor.role !== 'teacher' &&
    req.actor.role !== 'admin' &&
    req.actor.role !== 'superadmin'
  ) {
    return {
      ok: false,
      taskType: req.taskType,
      taskGroup: descriptor.taskGroup,
      engine: 'deterministic_core',
      model: modelName,
      degradedMode: false,
      cacheHit: false,
      latencyMs: Date.now() - startedAt,
      usage: { promptTokenCount: 0, candidatesTokenCount: 0, totalTokenCount: 0, estimatedCostUsd: 0 },
      toolTrace: [],
      error: 'Tác vụ này yêu cầu quyền Giáo viên hoặc Quản trị viên.',
      blockedRule: 'role_forbidden',
    };
  }

  // 3. Helper to finalize Graceful Fallback cleanly
  const finalizeFallback = async (
    fallbackReason: string,
    degradedMode: boolean,
    toolTrace: Array<{ toolName: string; ok: boolean; permissionDenied?: boolean }> = [],
    toolMasteryScore?: number,
    toolResources?: Array<{ title: string; grade: string; topic?: string }>
  ): Promise<AgentExecuteResponse<T>> => {
    const data = runDeterministicAgentFallback({
      taskType: req.taskType,
      prompt: sanitized.sanitizedText,
      context: req.context,
      audienceRole: req.actor.role,
      toolsUsed: toolTrace.filter((t) => t.ok).map((t) => t.toolName),
      toolMasteryScore,
      toolResources,
    });
    const latencyMs = Date.now() - startedAt;
    const r2ArtifactKey = await archiveLargeArtifactIfEnabled(env, logId, req.taskType, data);

    dispatchWaitUntil(
      env,
      recordAiUsageLog(
        {
          logId,
          taskType: req.taskType,
          taskGroup: descriptor.taskGroup,
          modelName,
          engineSource: 'deterministic_core',
          promptTokenCount: 0,
          candidatesTokenCount: 0,
          totalTokenCount: 0,
          estimatedCostUsd: 0,
          latencyMs,
          degradedMode,
          fallbackReason,
          cacheHit: false,
          toolCallsCount: toolTrace.length,
          r2ArtifactKey,
          actorEmail: req.actor.email,
          actorRole: req.actor.role,
          statusCode: 200,
          createdAt: Date.now(),
        },
        { db: env.db, onLocalRecord: env.onLocalUsageLog }
      )
    );

    return {
      ok: true,
      taskType: req.taskType,
      taskGroup: descriptor.taskGroup,
      engine: 'deterministic_core',
      model: 'deterministic-pure-code-v2',
      degradedMode,
      fallbackReason,
      cacheHit: false,
      latencyMs,
      usage: { promptTokenCount: 0, candidatesTokenCount: 0, totalTokenCount: 0, estimatedCostUsd: 0 },
      toolTrace,
      r2ArtifactKey: r2ArtifactKey || undefined,
      data,
    };
  };

  // 4. Test-mode simulated upstream fault (verifies Graceful Fallback determinism without live network)
  if (env.simulateUpstreamFailure) {
    const reasonMap: Record<NonNullable<AgentExecutionEnv['simulateUpstreamFailure']>, string> = {
      timeout: `Simulated Timeout Guard (> ${timeoutGuardMs}ms) — tự động hạ cấp về Code Thuần.`,
      http_503: 'Simulated Gemini HTTP 503 Overload — tự động hạ cấp về Code Thuần.',
      invalid_json: 'Simulated Malformed JSON Output — tự động hạ cấp về Code Thuần.',
    };
    return finalizeFallback(reasonMap[env.simulateUpstreamFailure], true);
  }

  // 5. Governance Policy Check (Default = 100% deterministic_only -> 0 external LLM call)
  const apiKey = (env.geminiApiKey || '').trim();
  const policyDecision = evaluateAiPolicyDecision(
    policy,
    descriptor.mappedPolicyModule,
    Boolean(apiKey)
  );
  if (!policyDecision.useAi) {
    // For Group C agent in deterministic mode, still run local authorized tools transparently
    const toolTrace: Array<{ toolName: string; ok: boolean; permissionDenied?: boolean }> = [];
    let toolMasteryScore: number | undefined;
    let toolResources: Array<{ title: string; grade: string; topic?: string }> | undefined;

    if (req.taskType === 'zpd_study_planner_agent') {
      const adapter: AgentToolDataAdapter = env.toolAdapter || { db: env.db };
      const studentEmail =
        typeof req.context?.studentEmail === 'string' && req.context.studentEmail.trim()
          ? req.context.studentEmail.trim()
          : req.actor.email;
      if (studentEmail) {
        const masteryRes = await executeAuthorizedAgentTool(
          'get_student_zpd_mastery',
          { studentEmail },
          req.actor,
          adapter
        );
        toolTrace.push({
          toolName: masteryRes.toolName,
          ok: masteryRes.ok,
          permissionDenied: masteryRes.permissionDenied,
        });
        const recs = masteryRes.data.records as Array<{ masteryScore?: number }> | undefined;
        if (masteryRes.ok && Array.isArray(recs) && recs.length > 0 && typeof recs[0].masteryScore === 'number') {
          toolMasteryScore = recs[0].masteryScore;
        }
      }
      const resSearch = await executeAuthorizedAgentTool(
        'search_library_resources',
        {
          grade: typeof req.context?.grade === 'string' ? req.context.grade : 'all',
          topicKeyword:
            typeof req.context?.topicLabel === 'string'
              ? req.context.topicLabel
              : sanitized.sanitizedText.slice(0, 40),
        },
        req.actor,
        adapter
      );
      toolTrace.push({ toolName: resSearch.toolName, ok: resSearch.ok });
      if (resSearch.ok && Array.isArray(resSearch.data.resources)) {
        toolResources = resSearch.data.resources as Array<{ title: string; grade: string; topic?: string }>;
      }
    }

    const isMissingKey = policyDecision.reason === 'server_ai_key_missing';
    return finalizeFallback(
      isMissingKey
        ? 'Chưa nạp GEMINI_API_KEY trên Worker/Server Secrets — tự động chạy Code Thuần.'
        : 'Chính sách hệ thống đang ở chế độ 100% Code Thuần cho module này.',
      isMissingKey,
      toolTrace,
      toolMasteryScore,
      toolResources
    );
  }

  // 7. KV Prompt Cache Lookup (SHA-256 key, skip cache for private multi-step student tool queries)
  const canCache = descriptor.taskGroup === 'group_b_single_call' && Boolean(env.kv);
  const cacheSeed = req.context ? JSON.stringify(req.context).slice(0, 200) : '';
  const cacheKey = canCache
    ? await computePromptCacheKey(req.taskType, sanitized.sanitizedText, req.actor.role, cacheSeed)
    : '';

  if (canCache && env.kv && cacheKey) {
    try {
      const cached = await env.kv.get<AgentOutputByTask[T]>(cacheKey, 'json');
      if (cached && validateAgentOutput(req.taskType, cached)) {
        const latencyMs = Date.now() - startedAt;
        dispatchWaitUntil(
          env,
          recordAiUsageLog(
            {
              logId,
              taskType: req.taskType,
              taskGroup: descriptor.taskGroup,
              modelName,
              engineSource: 'kv_cache',
              promptTokenCount: 0,
              candidatesTokenCount: 0,
              totalTokenCount: 0,
              estimatedCostUsd: 0,
              latencyMs,
              degradedMode: false,
              fallbackReason: '',
              cacheHit: true,
              toolCallsCount: 0,
              r2ArtifactKey: '',
              actorEmail: req.actor.email,
              actorRole: req.actor.role,
              statusCode: 200,
              createdAt: Date.now(),
            },
            { db: env.db, onLocalRecord: env.onLocalUsageLog }
          )
        );
        return {
          ok: true,
          taskType: req.taskType,
          taskGroup: descriptor.taskGroup,
          engine: 'kv_cache',
          model: modelName,
          degradedMode: false,
          cacheHit: true,
          latencyMs,
          usage: { promptTokenCount: 0, candidatesTokenCount: 0, totalTokenCount: 0, estimatedCostUsd: 0 },
          toolTrace: [],
          data: sanitizeOutputRecursive(cached, req.actor.role),
        };
      }
    } catch {
      // Cache read error should never break execution
    }
  }

  // 8. Call Gemini REST API (`gemini-2.5-flash`) with 3000ms Timeout Guard
  const endpoint = `${GEMINI_REST_BASE}/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
  const contextNote = req.context ? `\nNgữ cảnh đi kèm (JSON): ${JSON.stringify(req.context).slice(0, 800)}` : '';
  const userTurnText = `${sanitized.wrappedUntrustedPrompt}${contextNote}`;

  const contents: Array<Record<string, unknown>> = [
    { role: 'user', parts: [{ text: userTurnText }] },
  ];

  const toolTrace: Array<{ toolName: string; ok: boolean; permissionDenied?: boolean }> = [];
  let promptTokens = 0;
  let candidatesTokens = 0;
  let finalText = '';

  const maxTurns = descriptor.taskGroup === 'group_c_agent' ? MAX_AGENT_TOOL_TURNS : 1;
  const toolAdapter: AgentToolDataAdapter = env.toolAdapter || { db: env.db };

  for (let turn = 0; turn < maxTurns; turn += 1) {
    const remainingBudgetMs = timeoutGuardMs - (Date.now() - startedAt);
    if (remainingBudgetMs < 350) {
      return finalizeFallback(
        `Chạm ngưỡng Timeout Guard ${timeoutGuardMs}ms — tự động hạ cấp về Code Thuần.`,
        true,
        toolTrace
      );
    }

    const isFinalStructuredTurn = descriptor.taskGroup === 'group_b_single_call' || turn === maxTurns - 1;
    const requestBody: Record<string, unknown> = {
      systemInstruction: {
        parts: [{ text: descriptor.systemInstruction }],
      },
      contents,
      safetySettings: DEFAULT_SAFETY_SETTINGS,
      generationConfig: isFinalStructuredTurn
        ? {
            temperature: 0.2,
            responseMimeType: 'application/json',
            responseSchema: descriptor.responseSchema,
          }
        : {
            temperature: 0.2,
          },
    };

    if (descriptor.taskGroup === 'group_c_agent' && !isFinalStructuredTurn) {
      requestBody.tools = [{ functionDeclarations: AGENT_FUNCTION_DECLARATIONS }];
    }

    const res = await fetchGeminiWithTimeout(endpoint, requestBody, remainingBudgetMs);
    if (!res.ok || !res.json) {
      const reason = res.timedOut
        ? `Gemini API vượt quá ngưỡng ${timeoutGuardMs}ms Timeout Guard — tự động hạ cấp Code Thuần.`
        : `Gemini API trả mã HTTP ${res.status} — tự động hạ cấp Code Thuần.`;
      return finalizeFallback(reason, true, toolTrace);
    }

    promptTokens += res.json.usageMetadata?.promptTokenCount || 0;
    candidatesTokens += res.json.usageMetadata?.candidatesTokenCount || 0;

    const functionCalls = extractFunctionCallsFromGeminiResponse(res.json);
    if (descriptor.taskGroup === 'group_c_agent' && functionCalls.length > 0 && turn < maxTurns - 1) {
      const modelParts = res.json.candidates?.[0]?.content?.parts || [];
      contents.push({ role: 'model', parts: modelParts });

      const responseParts: Array<Record<string, unknown>> = [];
      for (const call of functionCalls) {
        const outcome = await executeAuthorizedAgentTool(call.name, call.args, req.actor, toolAdapter);
        toolTrace.push({
          toolName: outcome.toolName,
          ok: outcome.ok,
          permissionDenied: outcome.permissionDenied,
        });
        responseParts.push({
          functionResponse: {
            name: call.name,
            response: outcome.data,
          },
        });
      }
      contents.push({ role: 'user', parts: responseParts });
      continue;
    }

    finalText = extractTextFromGeminiResponse(res.json);
    break;
  }

  // 9. Parse & Validate Strict JSON Schema (Graceful Fallback if malformed)
  let parsedData: unknown = null;
  try {
    parsedData = JSON.parse(stripJsonCodeFences(finalText));
  } catch {
    return finalizeFallback(
      'Đầu ra Gemini không đúng cú pháp JSON Schema — tự động hạ cấp về Code Thuần.',
      true,
      toolTrace
    );
  }

  if (!validateAgentOutput(req.taskType, parsedData)) {
    return finalizeFallback(
      'Đầu ra Gemini thiếu trường bắt buộc theo Schema — tự động hạ cấp về Code Thuần.',
      true,
      toolTrace
    );
  }

  const sanitizedData = sanitizeOutputRecursive(parsedData as AgentOutputByTask[T], req.actor.role);
  const latencyMs = Date.now() - startedAt;
  const totalTokens = promptTokens + candidatesTokens;
  const estimatedCostUsd = estimateGeminiCostUsd(promptTokens, candidatesTokens);

  // Save to KV Cache & R2 artifact (non-blocking)
  if (canCache && env.kv && cacheKey) {
    dispatchWaitUntil(
      env,
      env.kv
        .put(cacheKey, JSON.stringify(sanitizedData), { expirationTtl: descriptor.cacheTtlSec })
        .catch(() => undefined)
    );
  }

  const r2ArtifactKey = await archiveLargeArtifactIfEnabled(env, logId, req.taskType, sanitizedData);

  dispatchWaitUntil(
    env,
    recordAiUsageLog(
      {
        logId,
        taskType: req.taskType,
        taskGroup: descriptor.taskGroup,
        modelName,
        engineSource: 'ai_enhanced',
        promptTokenCount: promptTokens,
        candidatesTokenCount: candidatesTokens,
        totalTokenCount: totalTokens,
        estimatedCostUsd,
        latencyMs,
        degradedMode: false,
        fallbackReason: '',
        cacheHit: false,
        toolCallsCount: toolTrace.length,
        r2ArtifactKey,
        actorEmail: req.actor.email,
        actorRole: req.actor.role,
        statusCode: 200,
        createdAt: Date.now(),
      },
      { db: env.db, onLocalRecord: env.onLocalUsageLog }
    )
  );

  return {
    ok: true,
    taskType: req.taskType,
    taskGroup: descriptor.taskGroup,
    engine: 'ai_enhanced',
    model: modelName,
    degradedMode: false,
    cacheHit: false,
    latencyMs,
    usage: {
      promptTokenCount: promptTokens,
      candidatesTokenCount: candidatesTokens,
      totalTokenCount: totalTokens,
      estimatedCostUsd,
    },
    toolTrace,
    r2ArtifactKey: r2ArtifactKey || undefined,
    data: sanitizedData,
  };
}

/**
 * Web-Standard SSE Streaming Bridge using `TransformStream`.
 * Streams structured progress events (`meta`, `tool`, `result`, `done`) over `text/event-stream`
 * so long-running Edge agent requests stay responsive without buffering timeouts.
 */
export function createEdgeAgentSseStream<T extends AgentTaskType>(
  req: AgentExecuteRequest<T>,
  env: AgentExecutionEnv
): ReadableStream<Uint8Array> {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();

  const emit = async (event: string, data: unknown) => {
    const chunk = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    await writer.write(encoder.encode(chunk));
  };

  const pipeline = (async () => {
    try {
      await emit('meta', {
        taskType: req.taskType,
        timeoutGuardMs: TIMEOUT_GUARD_MS,
        startedAt: Date.now(),
      });
      const result = await executeEdgeAgent(req, env);
      for (const tool of result.toolTrace) {
        await emit('tool', tool);
      }
      await emit('result', result);
      await emit('done', { ok: result.ok, latencyMs: result.latencyMs, degradedMode: result.degradedMode });
    } catch {
      await emit('error', { ok: false, error: 'Lỗi luồng SSE Edge Agent.' });
    } finally {
      await writer.close().catch(() => undefined);
    }
  })();

  dispatchWaitUntil(env, pipeline);
  return readable;
}
