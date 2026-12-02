import express from 'express';
import { ValidationError } from './scoreService.js';
import { AuthError } from './authService.js';

function extractBearerToken(req) {
  const header = req.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export function createApp({ scoreService, authService, checkDb }) {
  const app = express();
  app.use(express.json());

  app.get('/api/health', async (_req, res) => {
    try {
      const ok = await checkDb();
      if (!ok) {
        return res.status(503).json({ status: 'degraded', database: 'disconnected' });
      }
      return res.status(200).json({ status: 'ok', database: 'connected' });
    } catch {
      return res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
  });

  app.post('/api/auth/claim', async (req, res, next) => {
    try {
      const result = await authService.claimOrUnlock(req.body);
      res.status(result.created ? 201 : 200).json(result);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/players/:playerName', async (req, res, next) => {
    try {
      const { playerName } = req.params;
      if (authService) {
        await authService.deletePlayer(playerName, extractBearerToken(req));
      }
      await scoreService.resetAllLevels(playerName);
      res.json({ deleted: true, playerName });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/progress', async (req, res, next) => {
    try {
      const progress = await scoreService.getPlayerProgress(req.query.player);
      res.json(progress);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/progress/:level', async (req, res, next) => {
    try {
      if (authService) {
        await authService.assertAuthorized(req.query.player, extractBearerToken(req));
      }
      const result = await scoreService.resetLevel(req.query.player, req.params.level);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/progress', async (req, res, next) => {
    try {
      if (authService) {
        await authService.assertAuthorized(req.query.player, extractBearerToken(req));
      }
      const result = await scoreService.resetAllLevels(req.query.player);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/attempts', async (req, res, next) => {
    try {
      if (authService) {
        await authService.assertAuthorized(req.body?.playerName, extractBearerToken(req));
      }
      const record = await scoreService.recordAttempt(req.body);
      res.status(201).json({ record });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/leaderboard', async (req, res, next) => {
    try {
      const leaderboard = await scoreService.getLeaderboard(req.query.limit);
      res.json({ leaderboard });
    } catch (err) {
      next(err);
    }
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message });
    }
    if (err instanceof AuthError) {
      return res.status(401).json({ error: err.message });
    }
    console.error('[API Error]', err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
