-- =============================================================================
-- TOAN HOC KHAI SANG (toankhaisang.app)
-- CLOUDFLARE D1 EDGE SQLITE PRODUCTION SCHEMA (APAC OPTIMIZED)
-- Apply: npx wrangler d1 execute toankhaisang-edge-db --remote --file=cloudflare/d1-schema.sql
-- =============================================================================

CREATE TABLE IF NOT EXISTS tks_d1_collections (
  collection_key TEXT PRIMARY KEY,
  domain_tier TEXT NOT NULL,
  category TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  record_count INTEGER NOT NULL DEFAULT 0,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  sha256_hash TEXT NOT NULL,
  is_public_kv_safe INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_d1_collections_tier
  ON tks_d1_collections (domain_tier, updated_at DESC);

CREATE TABLE IF NOT EXISTS tks_kv_cache_index (
  kv_key TEXT PRIMARY KEY,
  namespace_name TEXT NOT NULL,
  source_collection TEXT NOT NULL,
  ttl_seconds INTEGER NOT NULL DEFAULT 300,
  is_public_safe INTEGER NOT NULL DEFAULT 1,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  last_warmed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tks_r2_media_objects (
  object_key TEXT PRIMARY KEY,
  bucket_name TEXT NOT NULL,
  source_collection TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  cache_control TEXT NOT NULL DEFAULT 'public, max-age=31536000, immutable',
  public_url TEXT NOT NULL,
  storage_tier TEXT NOT NULL DEFAULT 'cloudflare_r2',
  sha256_hash TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tks_r2_source
  ON tks_r2_media_objects (source_collection, created_at DESC);

CREATE TABLE IF NOT EXISTS tks_live_sessions (
  session_id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  transport_mode TEXT NOT NULL,
  share_policy TEXT NOT NULL DEFAULT 'locked',
  youtube_live_url TEXT,
  facebook_live_url TEXT,
  cloudflare_hls_url TEXT,
  updated_at TEXT NOT NULL
);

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
