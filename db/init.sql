CREATE TABLE IF NOT EXISTS players (
  player_name VARCHAR(50) PRIMARY KEY,
  player_name_lower VARCHAR(50) NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS level_records (
  id SERIAL PRIMARY KEY,
  player_name VARCHAR(50) NOT NULL,
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 10),
  best_moves INTEGER NOT NULL CHECK (best_moves > 0),
  par_moves INTEGER NOT NULL CHECK (par_moves > 0),
  best_commands TEXT NOT NULL,
  completions INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (player_name, level)
);

CREATE INDEX IF NOT EXISTS idx_level_records_player ON level_records (player_name);
