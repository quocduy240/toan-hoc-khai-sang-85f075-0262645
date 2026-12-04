-- =============================================================================
-- TOAN HOC KHAI SANG (toankhaisang.app)
-- CLOUDFLARE D1 EDGE SQLITE PRODUCTION SCHEMA (APAC OPTIMIZED)
-- Idempotent: Safe to execute repeatedly on D1 Console without losing data.
-- Apply: npx wrangler d1 execute toan-hoc-khai-sang-85f075-0262645-db --remote --file=schema.sql
-- =============================================================================

-- 1. Structured Domain Collections (CMS, Academy, ERP Bootstrap, Platform Config, Live Suite)
CREATE TABLE IF NOT EXISTS tks_d1_collections (
  collection_key TEXT PRIMARY KEY,
  domain_tier TEXT NOT NULL DEFAULT 'core',
  category TEXT NOT NULL DEFAULT 'general',
  payload_json TEXT NOT NULL,
  record_count INTEGER NOT NULL DEFAULT 0,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  sha256_hash TEXT NOT NULL DEFAULT '',
  is_public_kv_safe INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_d1_collections_tier
  ON tks_d1_collections (domain_tier, updated_at DESC);

-- 2. KV Hot-Cache Index & Warmup Metadata
CREATE TABLE IF NOT EXISTS tks_kv_cache_index (
  kv_key TEXT PRIMARY KEY,
  namespace_name TEXT NOT NULL DEFAULT 'toan-hoc-khai-sang-85f075-0262645-kv',
  source_collection TEXT NOT NULL,
  ttl_seconds INTEGER NOT NULL DEFAULT 300,
  is_public_safe INTEGER NOT NULL DEFAULT 1,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  last_warmed_at TEXT NOT NULL
);

-- 3. R2 Media & File Registry (paired with POST /api/upload & GET /api/files/*)
CREATE TABLE IF NOT EXISTS tks_r2_media_objects (
  object_key TEXT PRIMARY KEY,
  bucket_name TEXT NOT NULL DEFAULT 'toan-hoc-khai-sang-85f075-0262645-r2',
  source_collection TEXT NOT NULL DEFAULT 'uploads',
  original_name TEXT NOT NULL DEFAULT '',
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  cache_control TEXT NOT NULL DEFAULT 'public, max-age=86400',
  public_url TEXT NOT NULL,
  storage_tier TEXT NOT NULL DEFAULT 'cloudflare_r2',
  sha256_hash TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_r2_source
  ON tks_r2_media_objects (source_collection, created_at DESC);

-- 4. Library Folders & Study Resources
CREATE TABLE IF NOT EXISTS tks_library_folders (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  grade TEXT NOT NULL DEFAULT 'all',
  parent_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tks_library_resources (
  id TEXT PRIMARY KEY,
  folder_id TEXT,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'document',
  grade TEXT NOT NULL DEFAULT 'all',
  subject_topic TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL DEFAULT '',
  r2_object_key TEXT,
  payload_json TEXT NOT NULL DEFAULT '{}',
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_library_resources_folder
  ON tks_library_resources (folder_id, updated_at DESC);

-- 5. Student Trial Bookings & Consultation Tickets
CREATE TABLE IF NOT EXISTS tks_bookings (
  id TEXT PRIMARY KEY,
  ticket_code TEXT NOT NULL,
  student_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  grade TEXT NOT NULL DEFAULT '',
  package_name TEXT NOT NULL DEFAULT '',
  preferred_slot TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_bookings_status
  ON tks_bookings (status, created_at DESC);

-- 6. Class Recordings & AI Moderation Metadata
CREATE TABLE IF NOT EXISTS tks_recordings (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  class_name TEXT NOT NULL DEFAULT '',
  teacher_name TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  r2_object_key TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_recordings_status
  ON tks_recordings (status, updated_at DESC);

-- 7. Exam Studio Templates, Assignments & Submissions
CREATE TABLE IF NOT EXISTS tks_exam_templates (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  grade TEXT NOT NULL DEFAULT '',
  subject_topic TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 45,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tks_exam_assignments (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  class_name TEXT NOT NULL DEFAULT '',
  due_at TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tks_exam_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL DEFAULT '',
  student_name TEXT NOT NULL DEFAULT '',
  score REAL NOT NULL DEFAULT 0,
  max_score REAL NOT NULL DEFAULT 10,
  approval_status TEXT NOT NULL DEFAULT 'pending',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_exam_submissions_assignment
  ON tks_exam_submissions (assignment_id, created_at DESC);

-- 8. Upgrade Proposals & Community Feedback
CREATE TABLE IF NOT EXISTS tks_upgrade_proposals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'feature',
  priority TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'proposed',
  author_name TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_upgrade_proposals_status
  ON tks_upgrade_proposals (status, updated_at DESC);

-- 9. Live Classroom Sessions (Cloudflare Realtime / Stream / Simulcast)
CREATE TABLE IF NOT EXISTS tks_live_sessions (
  session_id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  transport_mode TEXT NOT NULL DEFAULT 'sfu',
  share_policy TEXT NOT NULL DEFAULT 'locked',
  youtube_live_url TEXT,
  facebook_live_url TEXT,
  cloudflare_hls_url TEXT,
  updated_at TEXT NOT NULL
);

-- 10. Migration & Edge Audit Runs
CREATE TABLE IF NOT EXISTS tks_migration_runs (
  run_id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  mode TEXT NOT NULL,
  targets_json TEXT NOT NULL,
  d1_rows_synced INTEGER NOT NULL DEFAULT 0,
  kv_keys_synced INTEGER NOT NULL DEFAULT 0,
  r2_objects_synced INTEGER NOT NULL DEFAULT 0,
  total_bytes INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_migration_runs_time
  ON tks_migration_runs (created_at DESC);

-- =============================================================================
-- FULLSTACK UPGRADE LAYERS 1–6: RBAC, AUDIT, ORDERS/PAYMENTS, ZPD MASTERY, CRON
-- =============================================================================

-- 11. Unified 5-Role RBAC Directory (superadmin | admin | teacher | student | parent)
CREATE TABLE IF NOT EXISTS tks_users_rbac (
  uid TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student',
  status TEXT NOT NULL DEFAULT 'active',
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_users_rbac_role
  ON tks_users_rbac (role, status);

-- 12. Immutable Security & Business Audit Trail
CREATE TABLE IF NOT EXISTS tks_audit_logs (
  id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  diff_json TEXT NOT NULL DEFAULT '{}',
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_audit_logs_time
  ON tks_audit_logs (created_at DESC);

-- 13. Normalized Storefront Orders & Automated VietQR Payment Ledger
CREATE TABLE IF NOT EXISTS tks_orders (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  buyer_name TEXT NOT NULL,
  buyer_email TEXT NOT NULL DEFAULT '',
  buyer_phone TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL DEFAULT '[]',
  subtotal_vnd INTEGER NOT NULL DEFAULT 0,
  discount_vnd INTEGER NOT NULL DEFAULT 0,
  total_vnd INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'vietqr',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  affiliate_code TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  paid_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_orders_status
  ON tks_orders (payment_status, created_at DESC);

CREATE TABLE IF NOT EXISTS tks_payments (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'vietqr',
  external_tx_id TEXT NOT NULL UNIQUE,
  amount_vnd INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  raw_payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_payments_order
  ON tks_payments (order_code, created_at DESC);

-- 14. Closed-Loop ZPD Student Knowledge Mastery Graph
CREATE TABLE IF NOT EXISTS tks_zpd_mastery (
  id TEXT PRIMARY KEY,
  student_email TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT '',
  grade TEXT NOT NULL DEFAULT '',
  topic_key TEXT NOT NULL,
  topic_label TEXT NOT NULL,
  mastery_score INTEGER NOT NULL DEFAULT 0,
  zpd_zone TEXT NOT NULL DEFAULT 'zpd',
  attempts_count INTEGER NOT NULL DEFAULT 1,
  last_source TEXT NOT NULL DEFAULT 'assessment',
  last_note TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tks_zpd_mastery_student_topic
  ON tks_zpd_mastery (student_email, topic_key);

-- 15. Automated Cloudflare Cron Job Execution History
CREATE TABLE IF NOT EXISTS tks_scheduled_jobs_log (
  id TEXT PRIMARY KEY,
  cron_expr TEXT NOT NULL,
  job_name TEXT NOT NULL,
  processed_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ok',
  detail_json TEXT NOT NULL DEFAULT '{}',
  executed_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_scheduled_jobs_time
  ON tks_scheduled_jobs_log (executed_at DESC);

-- 16. ZPD v2.0 Pedagogical Event Ledger & 3-State Autonomy Mastery
CREATE TABLE IF NOT EXISTS zpd_events (
  event_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  problem_id TEXT NOT NULL,
  step_index INTEGER NOT NULL DEFAULT 0,
  event_type TEXT NOT NULL,
  scaffold_level INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_zpd_events_session_student
  ON zpd_events (session_id, student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS student_skill_mastery (
  student_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  mastery_state TEXT NOT NULL CHECK (mastery_state IN ('LOCKED', 'ASSISTED_YELLOW', 'MASTERED_BLUE')),
  last_scaffold_used INTEGER NOT NULL DEFAULT 0,
  twin_pass_count INTEGER NOT NULL DEFAULT 0,
  autonomy_score INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (student_id, skill_id)
);

-- 17. Multi-Group Cloud Simulcast Channels (Teacher Personal vs Center Toan Khai Sang)
CREATE TABLE IF NOT EXISTS live_simulcast_channels (
  id TEXT PRIMARY KEY,
  channel_group TEXT NOT NULL CHECK (channel_group IN ('teacher_personal', 'center_toankhaisang')),
  platform TEXT NOT NULL CHECK (platform IN ('youtube', 'facebook', 'tiktok', 'custom_rtmp')),
  channel_name TEXT NOT NULL,
  cf_output_id TEXT NOT NULL,
  public_watch_url TEXT NOT NULL DEFAULT '',
  is_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_simulcast_group
  ON live_simulcast_channels (channel_group, is_enabled);

-- 18. Personalized Print Templates for Exam Studio (#exam-studio)
CREATE TABLE IF NOT EXISTS exam_print_templates (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  name TEXT NOT NULL,
  paper_size TEXT NOT NULL DEFAULT 'A4' CHECK (paper_size IN ('A4', 'A5')),
  orientation TEXT NOT NULL DEFAULT 'portrait' CHECK (orientation IN ('portrait', 'landscape')),
  columns_count INTEGER NOT NULL DEFAULT 1,
  payload_json TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_exam_print_templates_owner
  ON exam_print_templates (owner_email, updated_at DESC);

-- 19. AI Agent Usage, 3000ms Timeout Guard & Graceful Fallback Telemetry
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


