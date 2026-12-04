/**
 * Edge AI Agent Telemetry & Usage Cost Tracker (`ai_usage_logs`)
 * 100% Web Standard — designed to run non-blocking inside Cloudflare `ctx.waitUntil()`.
 */

import type { AgentTaskGroup, AgentTaskType } from './schemas';
import type { AgentD1Like } from './tools';

export const TIMEOUT_GUARD_MS = 3000;
export const P95_LATENCY_ALERT_MS = 2400;
export const DEFAULT_DAILY_BUDGET_USD = 5.0;

export interface AiUsageLogRecord {
  logId: string;
  taskType: AgentTaskType;
  taskGroup: AgentTaskGroup;
  modelName: string;
  engineSource: 'ai_enhanced' | 'deterministic_core' | 'kv_cache';
  promptTokenCount: number;
  candidatesTokenCount: number;
  totalTokenCount: number;
  estimatedCostUsd: number;
  latencyMs: number;
  degradedMode: boolean;
  fallbackReason: string;
  cacheHit: boolean;
  toolCallsCount: number;
  r2ArtifactKey: string;
  actorEmail: string;
  actorRole: string;
  statusCode: number;
  createdAt: number;
}

export interface AiTelemetryAlert {
  level: 'warning' | 'critical';
  code: 'p95_near_timeout' | 'daily_budget_exceeded' | 'high_fallback_rate';
  messageVi: string;
}

export interface AiTelemetrySummary {
  windowHours: number;
  timeoutGuardMs: number;
  totalCalls: number;
  aiEnhancedCalls: number;
  deterministicCalls: number;
  kvCacheHits: number;
  degradedCalls: number;
  fallbackRatePct: number;
  cacheHitRatePct: number;
  promptTokensTotal: number;
  candidatesTokensTotal: number;
  totalTokens: number;
  estimatedCostUsd: number;
  dailyBudgetUsd: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  alerts: AiTelemetryAlert[];
  recentLogs: AiUsageLogRecord[];
}

/**
 * Conservative USD cost estimation for `gemini-2.5-flash` ($0.15 / 1M input, $0.60 / 1M output).
 */
export function estimateGeminiCostUsd(promptTokens: number, candidatesTokens: number): number {
  const inputCost = (Math.max(0, promptTokens) / 1_000_000) * 0.15;
  const outputCost = (Math.max(0, candidatesTokens) / 1_000_000) * 0.6;
  return Math.round((inputCost + outputCost) * 1_000_000) / 1_000_000;
}

export async function recordAiUsageLog(
  record: AiUsageLogRecord,
  options: {
    db?: AgentD1Like;
    onLocalRecord?: (rec: AiUsageLogRecord) => void;
  }
): Promise<void> {
  if (options.onLocalRecord) {
    try {
      options.onLocalRecord(record);
    } catch {
      // Never throw from background telemetry callback
    }
  }

  if (!options.db) return;

  try {
    await options.db
      .prepare(
        `INSERT OR REPLACE INTO ai_usage_logs (
          log_id, task_type, task_group, model_name, engine_source,
          prompt_token_count, candidates_token_count, total_token_count,
          estimated_cost_usd, latency_ms, degraded_mode, fallback_reason,
          cache_hit, tool_calls_count, r2_artifact_key, actor_email, actor_role,
          status_code, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        record.logId,
        record.taskType,
        record.taskGroup,
        record.modelName,
        record.engineSource,
        record.promptTokenCount,
        record.candidatesTokenCount,
        record.totalTokenCount,
        record.estimatedCostUsd,
        record.latencyMs,
        record.degradedMode ? 1 : 0,
        record.fallbackReason.slice(0, 240),
        record.cacheHit ? 1 : 0,
        record.toolCallsCount,
        record.r2ArtifactKey.slice(0, 200),
        record.actorEmail.slice(0, 160),
        record.actorRole.slice(0, 32),
        record.statusCode,
        record.createdAt
      )
      .run();
  } catch {
    // Graceful degradation if migration 0005 has not been applied yet on remote D1
  }
}

export function mapD1RowToAiUsageLog(row: Record<string, unknown>): AiUsageLogRecord {
  return {
    logId: String(row.log_id || ''),
    taskType: String(row.task_type || 'classify_upgrade_proposal') as AgentTaskType,
    taskGroup:
      row.task_group === 'group_c_agent' ? 'group_c_agent' : 'group_b_single_call',
    modelName: String(row.model_name || 'gemini-2.5-flash'),
    engineSource:
      row.engine_source === 'ai_enhanced' || row.engine_source === 'kv_cache'
        ? row.engine_source
        : 'deterministic_core',
    promptTokenCount: Number(row.prompt_token_count || 0),
    candidatesTokenCount: Number(row.candidates_token_count || 0),
    totalTokenCount: Number(row.total_token_count || 0),
    estimatedCostUsd: Number(row.estimated_cost_usd || 0),
    latencyMs: Number(row.latency_ms || 0),
    degradedMode: Number(row.degraded_mode || 0) === 1,
    fallbackReason: String(row.fallback_reason || ''),
    cacheHit: Number(row.cache_hit || 0) === 1,
    toolCallsCount: Number(row.tool_calls_count || 0),
    r2ArtifactKey: String(row.r2_artifact_key || ''),
    actorEmail: String(row.actor_email || ''),
    actorRole: String(row.actor_role || 'guest'),
    statusCode: Number(row.status_code || 200),
    createdAt: Number(row.created_at || Date.now()),
  };
}

export function summarizeAiUsageTelemetry(
  logs: AiUsageLogRecord[],
  windowHours = 24,
  dailyBudgetUsd = DEFAULT_DAILY_BUDGET_USD
): AiTelemetrySummary {
  const cutoff = Date.now() - windowHours * 3600 * 1000;
  const scoped = logs
    .filter((l) => l.createdAt >= cutoff)
    .sort((a, b) => b.createdAt - a.createdAt);

  const totalCalls = scoped.length;
  let aiEnhancedCalls = 0;
  let deterministicCalls = 0;
  let kvCacheHits = 0;
  let degradedCalls = 0;
  let promptTokensTotal = 0;
  let candidatesTokensTotal = 0;
  let estimatedCostUsd = 0;
  const latencies: number[] = [];

  for (const rec of scoped) {
    if (rec.engineSource === 'ai_enhanced') aiEnhancedCalls += 1;
    else if (rec.engineSource === 'kv_cache') kvCacheHits += 1;
    else deterministicCalls += 1;

    if (rec.degradedMode) degradedCalls += 1;
    promptTokensTotal += rec.promptTokenCount;
    candidatesTokensTotal += rec.candidatesTokenCount;
    estimatedCostUsd += rec.estimatedCostUsd;
    latencies.push(Math.max(0, rec.latencyMs));
  }

  latencies.sort((a, b) => a - b);
  const avgLatencyMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((acc, v) => acc + v, 0) / latencies.length)
      : 0;
  const p95Index =
    latencies.length > 0 ? Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95)) : 0;
  const p95LatencyMs = latencies.length > 0 ? latencies[p95Index] : 0;

  const fallbackRatePct =
    totalCalls > 0 ? Math.round((degradedCalls / totalCalls) * 1000) / 10 : 0;
  const cacheHitRatePct =
    totalCalls > 0 ? Math.round((kvCacheHits / totalCalls) * 1000) / 10 : 0;

  const alerts: AiTelemetryAlert[] = [];
  if (p95LatencyMs >= P95_LATENCY_ALERT_MS) {
    alerts.push({
      level: p95LatencyMs >= TIMEOUT_GUARD_MS ? 'critical' : 'warning',
      code: 'p95_near_timeout',
      messageVi: `Độ trễ p95 hiện tại (${p95LatencyMs}ms) đang tiệm cận ngưỡng Timeout Guard ${TIMEOUT_GUARD_MS}ms. Nên kiểm tra KV Cache hoặc chuyển sang SSE Streaming.`,
    });
  }
  if (estimatedCostUsd >= dailyBudgetUsd) {
    alerts.push({
      level: 'critical',
      code: 'daily_budget_exceeded',
      messageVi: `Chi phí ước tính ($${estimatedCostUsd.toFixed(4)}) đã vượt ngưỡng ngân sách ngày ($${dailyBudgetUsd.toFixed(2)}).`,
    });
  }
  if (totalCalls >= 5 && fallbackRatePct >= 40) {
    alerts.push({
      level: 'warning',
      code: 'high_fallback_rate',
      messageVi: `Tỷ lệ kích hoạt Graceful Fallback đang ở mức ${fallbackRatePct}% (${degradedCalls}/${totalCalls} lượt). Kiểm tra trạng thái GEMINI_API_KEY hoặc chính sách AI.`,
    });
  }

  return {
    windowHours,
    timeoutGuardMs: TIMEOUT_GUARD_MS,
    totalCalls,
    aiEnhancedCalls,
    deterministicCalls,
    kvCacheHits,
    degradedCalls,
    fallbackRatePct,
    cacheHitRatePct,
    promptTokensTotal,
    candidatesTokensTotal,
    totalTokens: promptTokensTotal + candidatesTokensTotal,
    estimatedCostUsd: Math.round(estimatedCostUsd * 1_000_000) / 1_000_000,
    dailyBudgetUsd,
    avgLatencyMs,
    p95LatencyMs,
    alerts,
    recentLogs: scoped.slice(0, 20),
  };
}
