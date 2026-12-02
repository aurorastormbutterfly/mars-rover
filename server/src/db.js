import pg from 'pg';

const { Pool } = pg;

export function createDbPool() {
  if (process.env.DATABASE_URL) {
    return new Pool({ connectionString: process.env.DATABASE_URL });
  }

  return new Pool({
    host: process.env.PGHOST || 'db',
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'mars_rover',
    user: process.env.PGUSER || 'rover',
    password: process.env.PGPASSWORD || 'rover_secret',
  });
}

export async function ensureSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS players (
      player_name VARCHAR(50) PRIMARY KEY,
      player_name_lower VARCHAR(50) NOT NULL UNIQUE,
      pin_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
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
  `);
}
