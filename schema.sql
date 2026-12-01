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
