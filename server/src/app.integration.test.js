import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { createScoreService, createInMemoryRepository } from './scoreService.js';
import { createAuthService, createInMemoryPlayerRepository } from './authService.js';

describe('Express API (integration)', () => {
  let app;

  beforeEach(() => {
    const scoreService = createScoreService(createInMemoryRepository());
    const authService = createAuthService(createInMemoryPlayerRepository(), {
      secret: 'test-secret',
    });
    app = createApp({
      scoreService,
      authService,
      checkDb: async () => true,
    });
  });

  it('GET /api/health returns 200 when database is reachable', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
  });

  it('GET /api/health returns 503 when database check fails', async () => {
    const unhealthyApp = createApp({
      scoreService: createScoreService(createInMemoryRepository()),
      checkDb: async () => false,
    });
    const res = await request(unhealthyApp).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.database).toBe('disconnected');
  });

  it('POST /api/attempts validates input and returns 400 on bad payloads', async () => {
    const res = await request(app).post('/api/attempts').send({
      playerName: 'Explorer',
      level: 99,
      moveCount: 5,
      parMoves: 5,
      commands: 'FFFFF',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/level/i);
  });

  it('POST /api/attempts + GET /api/progress persists best attempts and highest level', async () => {
    const post1 = await request(app).post('/api/attempts').send({
      playerName: 'RoverAce',
      level: 1,
      moveCount: 8,
      parMoves: 5,
      commands: 'FFFRFFFF',
    });
    expect(post1.status).toBe(201);
    expect(post1.body.record.bestMoves).toBe(8);
    expect(post1.body.record.isNewBest).toBe(true);

    const post2 = await request(app).post('/api/attempts').send({
      playerName: 'RoverAce',
      level: 1,
      moveCount: 6,
      parMoves: 5,
      commands: 'FFRFFF',
    });
    expect(post2.status).toBe(201);
    expect(post2.body.record.bestMoves).toBe(6);

    const progress = await request(app).get('/api/progress?player=RoverAce');
    expect(progress.status).toBe(200);
    expect(progress.body.highestLevel).toBe(1);
    expect(progress.body.completedCount).toBe(1);
    expect(progress.body.levels[0].bestMoves).toBe(6);
  });

  it('GET /api/leaderboard ranks players by highest level then completed count', async () => {
    await request(app).post('/api/attempts').send({
      playerName: 'Alice',
      level: 1,
      moveCount: 6,
      parMoves: 5,
      commands: 'FFRFFF',
    });
    await request(app).post('/api/attempts').send({
      playerName: 'Bob',
      level: 4,
      moveCount: 11,
      parMoves: 9,
      commands: 'FFFFRFFFFFF',
    });

    const res = await request(app).get('/api/leaderboard');
    expect(res.status).toBe(200);
    expect(res.body.leaderboard[0].playerName).toBe('Bob');
    expect(res.body.leaderboard[1].playerName).toBe('Alice');
  });

  it('DELETE /api/progress/:level clears only that level for the player', async () => {
    await request(app).post('/api/attempts').send({
      playerName: 'RoverAce',
      level: 1,
      moveCount: 6,
      parMoves: 5,
      commands: 'FFRFFF',
    });
    await request(app).post('/api/attempts').send({
      playerName: 'RoverAce',
      level: 2,
      moveCount: 8,
      parMoves: 7,
      commands: 'FFFRFFFF',
    });

    const del = await request(app).delete('/api/progress/1?player=RoverAce');
    expect(del.status).toBe(200);
    expect(del.body).toEqual({ deleted: true, playerName: 'RoverAce', level: 1 });

    const progress = await request(app).get('/api/progress?player=RoverAce');
    expect(progress.body.completedCount).toBe(1);
    expect(progress.body.levels.map((l) => l.level)).toEqual([2]);
  });

  it('DELETE /api/progress/:level returns 400 for an invalid level', async () => {
    const res = await request(app).delete('/api/progress/99?player=RoverAce');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/level/i);
  });

  it('DELETE /api/progress clears all levels for the player', async () => {
    await request(app).post('/api/attempts').send({
      playerName: 'RoverAce',
      level: 1,
      moveCount: 6,
      parMoves: 5,
      commands: 'FFRFFF',
    });
    await request(app).post('/api/attempts').send({
      playerName: 'RoverAce',
      level: 3,
      moveCount: 9,
      parMoves: 8,
      commands: 'FFFRFFFFF',
    });

    const del = await request(app).delete('/api/progress?player=RoverAce');
    expect(del.status).toBe(200);
    expect(del.body).toEqual({ deleted: true, playerName: 'RoverAce' });

    const progress = await request(app).get('/api/progress?player=RoverAce');
    expect(progress.body.completedCount).toBe(0);
    expect(progress.body.highestLevel).toBe(0);
  });

  it('locks a claimed callsign behind its PIN and blocks unauthorized writes or resets', async () => {
    // Claim callsign with a PIN
    const claim = await request(app)
      .post('/api/auth/claim')
      .send({ playerName: 'CommanderFern', pin: '4321' });
    expect(claim.status).toBe(201);
    expect(claim.body.playerName).toBe('CommanderFern');
    expect(claim.body.token).toBeTruthy();

    // Someone else trying the same callsign with a wrong PIN gets 401
    const badUnlock = await request(app)
      .post('/api/auth/claim')
      .send({ playerName: 'CommanderFern', pin: '0000' });
    expect(badUnlock.status).toBe(401);

    // Writing an attempt without the token gets 401
    const unauthAttempt = await request(app).post('/api/attempts').send({
      playerName: 'CommanderFern',
      level: 1,
      moveCount: 6,
      parMoves: 5,
      commands: 'FFRFFF',
    });
    expect(unauthAttempt.status).toBe(401);

    // Writing with the valid Bearer token succeeds
    const authAttempt = await request(app)
      .post('/api/attempts')
      .set('Authorization', `Bearer ${claim.body.token}`)
      .send({
        playerName: 'CommanderFern',
        level: 1,
        moveCount: 6,
        parMoves: 5,
        commands: 'FFRFFF',
      });
    expect(authAttempt.status).toBe(201);

    // Resetting without the token gets 401
    const unauthReset = await request(app).delete('/api/progress?player=CommanderFern');
    expect(unauthReset.status).toBe(401);

    // Resetting with the token succeeds
    const authReset = await request(app)
      .delete('/api/progress?player=CommanderFern')
      .set('Authorization', `Bearer ${claim.body.token}`);
    expect(authReset.status).toBe(200);

    // Deleting the player without the token gets 401
    const unauthDelete = await request(app).delete('/api/players/CommanderFern');
    expect(unauthDelete.status).toBe(401);

    // Deleting the player with the token removes both player lock and scores
    await request(app)
      .post('/api/attempts')
      .set('Authorization', `Bearer ${claim.body.token}`)
      .send({
        playerName: 'CommanderFern',
        level: 1,
        moveCount: 6,
        parMoves: 5,
        commands: 'FFRFFF',
      });

    const authDelete = await request(app)
      .delete('/api/players/CommanderFern')
      .set('Authorization', `Bearer ${claim.body.token}`);
    expect(authDelete.status).toBe(200);
    expect(authDelete.body).toEqual({ deleted: true, playerName: 'CommanderFern' });

    const progressAfter = await request(app).get('/api/progress?player=CommanderFern');
    expect(progressAfter.body.completedCount).toBe(0);

    // Callsign can now be claimed fresh with a different PIN
    const reclaim = await request(app)
      .post('/api/auth/claim')
      .send({ playerName: 'CommanderFern', pin: '9876' });
    expect(reclaim.status).toBe(201);
  });
});
