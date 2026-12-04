-- =============================================================================
-- Migration 0005: AI Agent Usage & Telemetry Ledger (Append-Only)
-- Tracks token counts, 3000ms Timeout Guard latency, Graceful Fallback events,
-- KV cache hit ratios, and R2 artifact keys for Cloudflare Workers & Express.
-- =============================================================================

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  log_id TEXT PRIMARY KEY,
  task_type TEXT NOT NULL,
  task_group TEXT NOT NULL CHECK (task_group IN ('group_b_single_call', 'group_c_agent')),
  model_name TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
  engine_source TEXT NOT NULL CHECK (engine_source IN ('ai_enhanced', 'deterministic_core', 'kv_cache')),
  prompt_token_count INTEGER NOT NULL DEFAULT 0,
  candidates_token_count INTEGER NOT NULL DEFAULT 0,
  total_token_count INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd REAL NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  degraded_mode INTEGER NOT NULL DEFAULT 0,
  fallback_reason TEXT NOT NULL DEFAULT '',
  cache_hit INTEGER NOT NULL DEFAULT 0,
  tool_calls_count INTEGER NOT NULL DEFAULT 0,
  r2_artifact_key TEXT NOT NULL DEFAULT '',
  actor_email TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT 'guest',
  status_code INTEGER NOT NULL DEFAULT 200,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_created_at
  ON ai_usage_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_task_time
  ON ai_usage_logs (task_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_degraded
  ON ai_usage_logs (degraded_mode, created_at DESC);
