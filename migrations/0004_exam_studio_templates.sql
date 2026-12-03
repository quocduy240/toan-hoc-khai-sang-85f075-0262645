-- Migration 0004: Personalized Print Templates for Exam Studio (#exam-studio)
-- Append-only migration — preserves all existing D1 tables and rows.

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
