import { createDbPool, ensureSchema } from './db.js';
import { createPostgresRepository } from './scoreRepository.js';
import { createPostgresPlayerRepository } from './playerRepository.js';
import { createScoreService } from './scoreService.js';
import { createAuthService } from './authService.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3001);
const pool = createDbPool();

async function checkDb() {
  await pool.query('SELECT 1');
  return true;
}

async function start() {
  // Retry briefly on startup while Postgres container finishes initialising
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    try {
      await ensureSchema(pool);
      break;
    } catch (err) {
      console.log(`[Server] Waiting for Postgres (attempt ${attempt}/10)...`);
      if (attempt === 10) {
        console.error('[Server] Could not connect to Postgres:', err.message);
        process.exit(1);
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }

  const repository = createPostgresRepository(pool);
  const playerRepository = createPostgresPlayerRepository(pool);
  const scoreService = createScoreService(repository);
  const authService = createAuthService(playerRepository, {
    secret: process.env.SESSION_SECRET || process.env.PGPASSWORD || 'dev-session-secret',
  });
  const app = createApp({ scoreService, authService, checkDb });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Mars Rover API listening on port ${PORT}`);
  });
}

start();
