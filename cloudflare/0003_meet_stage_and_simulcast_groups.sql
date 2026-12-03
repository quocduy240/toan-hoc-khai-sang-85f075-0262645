-- Migration 0003: Google Meet Clean Stage & Multi-Group Cloud Simulcast Channels
-- Append-only migration — preserves all existing D1 tables and rows.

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
