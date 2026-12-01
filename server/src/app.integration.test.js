import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { createScoreService, createInMemoryRepository } from './scoreService.js';

describe('Express API (integration)', () => {
  let app;

  beforeEach(() => {
    const scoreService = createScoreService(createInMemoryRepository());
    app = createApp({
      scoreService,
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
});
