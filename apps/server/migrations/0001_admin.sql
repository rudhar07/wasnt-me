-- Admin dashboard storage. Nothing personal: no player names, no tokens.

-- Errors are grouped by fingerprint (source + kind + message + path) and counted.
CREATE TABLE errors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fingerprint TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL,            -- 'server' | 'client'
  kind TEXT NOT NULL,              -- e.g. 'room.handler_failed', 'error', 'react'
  message TEXT NOT NULL,
  stack TEXT,
  path TEXT,
  room TEXT,
  ua TEXT,
  count INTEGER NOT NULL DEFAULT 1,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX errors_last_seen ON errors (last_seen DESC);

CREATE TABLE feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL,
  category TEXT NOT NULL,          -- 'bug' | 'idea' | 'other'
  rating INTEGER,                  -- 1..5, optional
  message TEXT NOT NULL,
  room TEXT,
  path TEXT,
  ua TEXT,
  status TEXT NOT NULL DEFAULT 'new',   -- 'new' | 'read' | 'done'
  note TEXT
);
CREATE INDEX feedback_created ON feedback (created_at DESC);

-- Usage events for stats.
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  type TEXT NOT NULL,              -- 'room_created' | 'game_started' | 'game_over'
  room TEXT,
  game_id TEXT,
  case_id TEXT,
  players INTEGER,
  bots INTEGER,
  leaker INTEGER,
  include_optional INTEGER,
  reason TEXT,                     -- game_over: 'solved' | 'cold' | 'abandoned'
  winner_bot INTEGER,              -- game_over: 1 if a bot won
  turns INTEGER,
  duration_ms INTEGER
);
CREATE INDEX events_type_at ON events (type, at);
