-- Barakat Merge and Lens Rush (D1). Members are stored only as HMAC(member id); no mobile numbers, no tokens.
CREATE TABLE IF NOT EXISTS games (
  id          TEXT PRIMARY KEY,
  member      TEXT NOT NULL,
  game        TEXT NOT NULL DEFAULT 'merge' CHECK (game IN ('merge','lens')),
  seed        INTEGER NOT NULL,
  created_at  INTEGER NOT NULL,            -- ms
  expires_at  INTEGER NOT NULL,            -- ms
  state       TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open','finishing','done','rejected','deleted')),
  finished_at INTEGER,
  week        TEXT,                        -- Sunday (Asia/Riyadh) of finished_at, YYYY-MM-DD
  score       INTEGER NOT NULL DEFAULT 0,
  best        INTEGER NOT NULL DEFAULT 0,  -- highest piece level
  flags       TEXT NOT NULL DEFAULT '',    -- why it was flagged (kept after clearing)
  flagged     INTEGER NOT NULL DEFAULT 0,  -- 1 = hidden until an admin clears it
  removed     INTEGER NOT NULL DEFAULT 0,
  prize       INTEGER NOT NULL DEFAULT 0   -- 1 = finished while prizes were on
);
CREATE INDEX IF NOT EXISTS games_member ON games (member, created_at);
CREATE INDEX IF NOT EXISTS games_week ON games (game, week, state, score);

CREATE TABLE IF NOT EXISTS players (
  member TEXT PRIMARY KEY,
  name   TEXT NOT NULL                     -- first name; a row exists only while show_name is on
);

CREATE TABLE IF NOT EXISTS excluded (
  member     TEXT PRIMARY KEY,             -- employees and others who cannot rank or win
  reason     TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS codes (
  code          TEXT PRIMARY KEY,          -- single-use Shopify code, pre-loaded
  tier          TEXT NOT NULL,
  percent       INTEGER NOT NULL,
  min_order_sar INTEGER NOT NULL,
  expires_at    TEXT NOT NULL,             -- ISO 8601 UTC
  member        TEXT,                      -- NULL = unclaimed
  week          TEXT,
  claimed_at    INTEGER,
  game_id       TEXT
);
-- one code per member, tier and week (NULL members are distinct in SQLite, so the pool is unaffected)
CREATE UNIQUE INDEX IF NOT EXISTS codes_once ON codes (member, tier, week);
CREATE INDEX IF NOT EXISTS codes_pool ON codes (tier, member, expires_at);
