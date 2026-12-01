import { describe, it, expect, beforeEach } from 'vitest';
import { createScoreService, createInMemoryRepository } from './scoreService.js';

describe('scoreService (unit)', () => {
  let service;

  beforeEach(() => {
    service = createScoreService(createInMemoryRepository());
  });

  it('rejects invalid levels outside 1..10', async () => {
    await expect(
      service.recordAttempt({
        playerName: 'Ada',
        level: 11,
        moveCount: 6,
        parMoves: 5,
        commands: 'FFRFFF',
      })
    ).rejects.toThrow(/level/i);
  });

  it('rejects non-positive move counts or invalid commands', async () => {
    await expect(
      service.recordAttempt({
        playerName: 'Ada',
        level: 1,
        moveCount: 0,
        parMoves: 4,
        commands: '',
      })
    ).rejects.toThrow(/move/i);

    await expect(
      service.recordAttempt({
        playerName: 'Ada',
        level: 1,
        moveCount: 4,
        parMoves: 4,
        commands: 'FFXZ',
      })
    ).rejects.toThrow(/commands/i);
  });

  it('stores a completed level and keeps the fewest moves as personal best', async () => {
    const first = await service.recordAttempt({
      playerName: 'Ada',
      level: 1,
      moveCount: 9,
      parMoves: 6,
      commands: 'FFFRFFFFF',
    });
    expect(first.bestMoves).toBe(9);
    expect(first.isNewBest).toBe(true);

    // Slower run should NOT overwrite bestMoves
    const slower = await service.recordAttempt({
      playerName: 'Ada',
      level: 1,
      moveCount: 12,
      parMoves: 6,
      commands: 'FFFRFFFFFRLF',
    });
    expect(slower.bestMoves).toBe(9);
    expect(slower.isNewBest).toBe(false);
    expect(slower.completions).toBe(2);

    // Faster run SHOULD overwrite bestMoves
    const faster = await service.recordAttempt({
      playerName: 'Ada',
      level: 1,
      moveCount: 6,
      parMoves: 6,
      commands: 'FFRFFF',
    });
    expect(faster.bestMoves).toBe(6);
    expect(faster.isNewBest).toBe(true);
    expect(faster.completions).toBe(3);
  });

  it('computes player progress summary accurately', async () => {
    await service.recordAttempt({
      playerName: 'Ada',
      level: 1,
      moveCount: 6,
      parMoves: 5,
      commands: 'FFRFFF',
    });
    await service.recordAttempt({
      playerName: 'Ada',
      level: 3,
      moveCount: 10,
      parMoves: 8,
      commands: 'FFFFRFFFFF',
    });

    const progress = await service.getPlayerProgress('Ada');
    expect(progress.playerName).toBe('Ada');
    expect(progress.highestLevel).toBe(3);
    expect(progress.completedCount).toBe(2);
    expect(progress.levels).toHaveLength(2);
  });

  it('resets a single level for a player without affecting other levels or players', async () => {
    await service.recordAttempt({
      playerName: 'Ada',
      level: 1,
      moveCount: 6,
      parMoves: 5,
      commands: 'FFRFFF',
    });
    await service.recordAttempt({
      playerName: 'Ada',
      level: 2,
      moveCount: 8,
      parMoves: 7,
      commands: 'FFFRFFFF',
    });
    await service.recordAttempt({
      playerName: 'Grace',
      level: 1,
      moveCount: 7,
      parMoves: 5,
      commands: 'FFRFFFF',
    });

    await service.resetLevel('Ada', 1);

    const adaProgress = await service.getPlayerProgress('Ada');
    expect(adaProgress.completedCount).toBe(1);
    expect(adaProgress.levels.map((l) => l.level)).toEqual([2]);

    const graceProgress = await service.getPlayerProgress('Grace');
    expect(graceProgress.completedCount).toBe(1);
  });

  it('rejects resetting an invalid level outside 1..10', async () => {
    await expect(service.resetLevel('Ada', 0)).rejects.toThrow(/level/i);
    await expect(service.resetLevel('Ada', 15)).rejects.toThrow(/level/i);
  });

  it('resets all levels for a player while leaving other players intact', async () => {
    await service.recordAttempt({
      playerName: 'Ada',
      level: 1,
      moveCount: 6,
      parMoves: 5,
      commands: 'FFRFFF',
    });
    await service.recordAttempt({
      playerName: 'Ada',
      level: 2,
      moveCount: 8,
      parMoves: 7,
      commands: 'FFFRFFFF',
    });
    await service.recordAttempt({
      playerName: 'Grace',
      level: 1,
      moveCount: 7,
      parMoves: 5,
      commands: 'FFRFFFF',
    });

    await service.resetAllLevels('Ada');

    const adaProgress = await service.getPlayerProgress('Ada');
    expect(adaProgress.completedCount).toBe(0);
    expect(adaProgress.highestLevel).toBe(0);

    const graceProgress = await service.getPlayerProgress('Grace');
    expect(graceProgress.completedCount).toBe(1);
  });
});
