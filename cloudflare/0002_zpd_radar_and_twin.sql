-- Migration 0002 (Cloudflare wrangler migrations_dir mirror): ZPD Live Radar & Twin Problem Mastery
-- Safe idempotent DDL.

CREATE TABLE IF NOT EXISTS zpd_events (
  event_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  problem_id TEXT NOT NULL,
  step_index INTEGER NOT NULL DEFAULT 0,
  event_type TEXT NOT NULL, -- STEP_PASS | STEP_FAIL | HINT_OPEN | TWIN_ASSIGN | TWIN_PASS | TEACHER_INTERVENE | PEER_PAIR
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
  autonomy_score INTEGER NOT NULL DEFAULT 0, -- 0..100
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (student_id, skill_id)
);
