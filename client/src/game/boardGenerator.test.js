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

  it('scales alien counts from 0 on levels 1-2, 1 on levels 3-4, 2 on levels 5-7, up to 3 on levels 8-10', () => {
    expect(getLevelConfig(1).alienCount).toBe(0);
    expect(getLevelConfig(2).alienCount).toBe(0);
    expect(getLevelConfig(3).alienCount).toBe(1);
    expect(getLevelConfig(4).alienCount).toBe(1);
    expect(getLevelConfig(5).alienCount).toBe(2);
    expect(getLevelConfig(7).alienCount).toBe(2);
    expect(getLevelConfig(8).alienCount).toBe(3);
    expect(getLevelConfig(10).alienCount).toBe(3);
  });

  it('introduces loose-stone hazards from level 5 onwards', () => {
    expect(getLevelConfig(1).hazardCount).toBe(0);
    expect(getLevelConfig(4).hazardCount).toBe(0);
    expect(getLevelConfig(5).hazardCount).toBeGreaterThanOrEqual(3);
    expect(getLevelConfig(10).hazardCount).toBeGreaterThanOrEqual(getLevelConfig(5).hazardCount);
  });

  it('introduces a paired wormhole from level 7 onwards', () => {
    expect(getLevelConfig(1).wormholeCount).toBe(0);
    expect(getLevelConfig(6).wormholeCount).toBe(0);
    expect(getLevelConfig(7).wormholeCount).toBe(1);
    expect(getLevelConfig(10).wormholeCount).toBe(1);
  });

  it('uses wormhole shortcuts in Optimal when safe and avoids wormholes whose exit is in an alien zone', () => {
    // Safe wormhole: (0,0,E) -> F into a(1,0) -> b(4,4,E) -> F to goal(5,4) = 2 moves!
    const safeShortcut = findOptimalCommands({
      gridSize: 6,
      start: { x: 0, y: 0, dir: 'E' },
      goal: { x: 5, y: 4 },
      obstacles: [],
      wormholes: [{ a: { x: 1, y: 0 }, b: { x: 4, y: 4 } }],
    });
    expect(safeShortcut).toBe(2);

    // Trapped wormhole: b(4,4) is next to alien at (5,5), so solver must NOT use it and walk instead
    const trappedPath = findOptimalCommands({
      gridSize: 7,
      start: { x: 0, y: 0, dir: 'E' },
      goal: { x: 3, y: 0 },
      obstacles: [{ x: 5, y: 5, hasAlien: true }],
      wormholes: [{ a: { x: 1, y: 0 }, b: { x: 4, y: 4 } }],
    });
    // Must step around portal a(1,0) since stepping on it warps into alien trap at (4,4)
    expect(trappedPath).toBeGreaterThan(3);
  });

  it('uses weighted shortest path (Dijkstra) so Optimal chooses whether to cross or detour around loose stones', () => {
    // Corner scenario: start (0,0,E), goal (2,1), loose stones at (1,0)
    // Through stones: F(3), F(1), R(1), F(1) = 6 moves
    // Around via (0,1): R(1), F(1), L(1), F(1), F(1) = 5 moves -> detour wins!
    const detourOptimal = findOptimalCommands({
      gridSize: 5,
      start: { x: 0, y: 0, dir: 'E' },
      goal: { x: 2, y: 1 },
      obstacles: [],
      hazards: [{ x: 1, y: 0 }],
    });
    expect(detourOptimal).toBe(5);

    // Straight-line scenario: start (0,0,E), goal (2,0), loose stones at (1,0)
    // Straight over stones: F(3), F(1) = 4 moves
    // Sidestepping around: R, F, L, F, F, L, F = 7 moves -> powering through wins!
    const throughOptimal = findOptimalCommands({
      gridSize: 5,
      start: { x: 0, y: 0, dir: 'E' },
      goal: { x: 2, y: 0 },
      obstacles: [],
      hazards: [{ x: 1, y: 0 }],
    });
    expect(throughOptimal).toBe(4);
  });

  it('routes shortest steps and optimal commands at least 2 squares away from alien rocks', () => {
    // Alien rock at (2, 1) blocks its 3x3 zone: x in [1..3], y in [0..2]
    // From (0, 0) to (4, 0), rover must detour down to y=3:
    // (0,0)->(0,1)->(0,2)->(0,3)->(1,3)->(2,3)->(3,3)->(4,3)->(4,2)->(4,1)->(4,0) = 10 steps
    const steps = findShortestGridSteps({
      gridSize: 5,
      start: { x: 0, y: 0 },
      goal: { x: 4, y: 0 },
      obstacles: [{ x: 2, y: 1, hasAlien: true }],
    });
    expect(steps).toBe(10);

    const optimal = findOptimalCommands({
      gridSize: 5,
      start: { x: 0, y: 0, dir: 'S' },
      goal: { x: 4, y: 0 },
      obstacles: [{ x: 2, y: 1, hasAlien: true }],
    });
    expect(optimal).toBeGreaterThanOrEqual(10);
  });

  it('generates solvable boards for all 10 levels with valid aliens, loose stones, and wormholes', () => {
    for (let level = 1; level <= MAX_LEVEL; level += 1) {
      const board = generateBoard(level);
      const { alienCount, hazardCount, wormholeCount } = getLevelConfig(level);
      const obstacleSet = new Set(board.obstacles.map((o) => `${o.x},${o.y}`));
      const hazardSet = new Set(board.hazards.map((h) => `${h.x},${h.y}`));
      const alienRocks = board.obstacles.filter((o) => o.hasAlien);

      expect(board.level).toBe(level);
      expect(alienRocks).toHaveLength(alienCount);
      expect(board.hazards).toHaveLength(hazardCount);
      expect(board.wormholes).toHaveLength(wormholeCount);
      expect(obstacleSet.has(`${board.start.x},${board.start.y}`)).toBe(false);
      expect(obstacleSet.has(`${board.goal.x},${board.goal.y}`)).toBe(false);
      for (const alien of alienRocks) {
        expect(Math.max(Math.abs(board.start.x - alien.x), Math.abs(board.start.y - alien.y))).toBeGreaterThanOrEqual(2);
        expect(Math.max(Math.abs(board.goal.x - alien.x), Math.abs(board.goal.y - alien.y))).toBeGreaterThanOrEqual(2);
      }
      for (const hazard of board.hazards) {
        expect(obstacleSet.has(`${hazard.x},${hazard.y}`)).toBe(false);
        expect(`${hazard.x},${hazard.y}`).not.toBe(`${board.start.x},${board.start.y}`);
        expect(`${hazard.x},${hazard.y}`).not.toBe(`${board.goal.x},${board.goal.y}`);
        for (const alien of alienRocks) {
          expect(Math.max(Math.abs(hazard.x - alien.x), Math.abs(hazard.y - alien.y))).toBeGreaterThanOrEqual(2);
        }
      }
      for (const portal of board.wormholes) {
        for (const end of [portal.a, portal.b]) {
          const key = `${end.x},${end.y}`;
          expect(obstacleSet.has(key)).toBe(false);
          expect(hazardSet.has(key)).toBe(false);
          expect(key).not.toBe(`${board.start.x},${board.start.y}`);
          expect(key).not.toBe(`${board.goal.x},${board.goal.y}`);
        }
        const sep = Math.abs(portal.a.x - portal.b.x) + Math.abs(portal.a.y - portal.b.y);
        expect(sep).toBeGreaterThanOrEqual(3);
      }
      expect(board.minSteps).toBeGreaterThanOrEqual(4);
      expect(board.parMoves).toBeGreaterThanOrEqual(4);
      expect(
        findOptimalCommands({
          gridSize: board.gridSize,
          start: board.start,
          goal: board.goal,
          obstacles: board.obstacles,
          hazards: board.hazards,
          wormholes: board.wormholes,
        })
      ).toBe(board.parMoves);
    }
  });
});
