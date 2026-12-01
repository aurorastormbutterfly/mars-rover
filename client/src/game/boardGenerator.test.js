import { describe, it, expect } from 'vitest';
import {
  MAX_LEVEL,
  getLevelConfig,
  findShortestGridSteps,
  findOptimalCommands,
  generateBoard,
} from './boardGenerator.js';

describe('Board Generator', () => {
  it('scales difficulty progressively from level 1 to level 10', () => {
    const level1 = getLevelConfig(1);
    const level5 = getLevelConfig(5);
    const level10 = getLevelConfig(10);

    expect(MAX_LEVEL).toBe(10);
    expect(level1.minSteps).toBeGreaterThanOrEqual(4);
    expect(level10.gridSize).toBeGreaterThan(level1.gridSize);
    expect(level10.obstacleCount).toBeGreaterThan(level1.obstacleCount);
    expect(level5.gridSize).toBeGreaterThanOrEqual(level1.gridSize);
    expect(level5.gridSize).toBeLessThanOrEqual(level10.gridSize);
  });

  it('computes shortest grid steps around obstacles', () => {
    const steps = findShortestGridSteps({
      gridSize: 5,
      start: { x: 0, y: 0 },
      goal: { x: 2, y: 0 },
      obstacles: [{ x: 1, y: 0 }],
    });
    // Must detour around (1,0): (0,0)->(0,1)->(1,1)->(2,1)->(2,0) = 4 steps
    expect(steps).toBe(4);
  });

  it('returns null when goal is completely walled off', () => {
    const steps = findShortestGridSteps({
      gridSize: 3,
      start: { x: 0, y: 0 },
      goal: { x: 2, y: 2 },
      obstacles: [
        { x: 1, y: 0 },
        { x: 0, y: 1 },
      ],
    });
    expect(steps).toBeNull();
  });

  it('computes optimal rover commands including turns', () => {
    const par = findOptimalCommands({
      gridSize: 5,
      start: { x: 2, y: 4, dir: 'N' },
      goal: { x: 4, y: 2 },
      obstacles: [],
    });
    // F, F, R, F, F => 5 commands
    expect(par).toBe(5);
  });

  it('generates solvable boards for all 10 levels with start and goal at least 4 steps apart', () => {
    for (let level = 1; level <= MAX_LEVEL; level += 1) {
      const board = generateBoard(level);
      const obstacleSet = new Set(board.obstacles.map((o) => `${o.x},${o.y}`));

      expect(board.level).toBe(level);
      expect(obstacleSet.has(`${board.start.x},${board.start.y}`)).toBe(false);
      expect(obstacleSet.has(`${board.goal.x},${board.goal.y}`)).toBe(false);
      expect(board.minSteps).toBeGreaterThanOrEqual(4);
      expect(board.parMoves).toBeGreaterThanOrEqual(board.minSteps);
      expect(
        findShortestGridSteps({
          gridSize: board.gridSize,
          start: board.start,
          goal: board.goal,
          obstacles: board.obstacles,
        })
      ).toBe(board.minSteps);
    }
  });
});
