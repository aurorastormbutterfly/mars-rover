import { describe, it, expect } from 'vitest';
import {
  ALIEN_REPORTS,
  OBSTACLE_REPORTS,
  ROUGH_TERRAIN_COST,
  parseCommands,
  turnLeft,
  turnRight,
  findTriggeredAlien,
  findWormholeExit,
  simulateRoute,
} from './rover.js';

describe('Mars Rover Engine', () => {
  describe('parseCommands', () => {
    it('normalises lowercase input and strips whitespace', () => {
      const result = parseCommands(' f f r l b ');
      expect(result).toEqual({
        valid: true,
        commands: ['F', 'F', 'R', 'L', 'B'],
        invalidChars: [],
      });
    });

    it('rejects unknown command characters', () => {
      const result = parseCommands('FFXLRZ');
      expect(result.valid).toBe(false);
      expect(result.invalidChars).toEqual(['X', 'Z']);
    });

    it('treats empty input as valid with zero commands', () => {
      const result = parseCommands('   ');
      expect(result).toEqual({ valid: true, commands: [], invalidChars: [] });
    });
  });

  describe('turning', () => {
    it('rotates anti-clockwise on turnLeft', () => {
      expect(turnLeft('N')).toBe('W');
      expect(turnLeft('W')).toBe('S');
      expect(turnLeft('S')).toBe('E');
      expect(turnLeft('E')).toBe('N');
    });

    it('rotates clockwise on turnRight', () => {
      expect(turnRight('N')).toBe('E');
      expect(turnRight('E')).toBe('S');
      expect(turnRight('S')).toBe('W');
      expect(turnRight('W')).toBe('N');
    });
  });

  describe('simulateRoute', () => {
    const baseBoard = {
      gridSize: 6,
      start: { x: 2, y: 4, dir: 'N' },
      goal: { x: 4, y: 2 },
      obstacles: [{ x: 2, y: 1 }],
    };

    it('reaches the goal and records every animated step', () => {
      // From (2,4,N): F->(2,3), F->(2,2), R->E, F->(3,2), F->(4,2)
      const result = simulateRoute({
        ...baseBoard,
        commands: ['F', 'F', 'R', 'F', 'F'],
      });

      expect(result.outcome).toBe('reached_goal');
      expect(result.finalPosition).toEqual({ x: 4, y: 2, dir: 'E' });
      expect(result.moveCount).toBe(5);
      // Initial state + 5 command steps
      expect(result.steps).toHaveLength(6);
      expect(result.steps[0]).toMatchObject({ x: 2, y: 4, dir: 'N' });
      expect(result.steps[5]).toMatchObject({ x: 4, y: 2, dir: 'E' });
      expect(result.scanReport).toMatchObject({
        coordinates: { x: 4, y: 2 },
        heading: 'E',
        beaconDetected: true,
        overshotTarget: false,
        distanceToTarget: 0,
        nearbyObstacles: 0,
      });
    });

    it('completes all instructions and fails when overshooting the target', () => {
      // Passes over goal (4,2) on 5th command and keeps going to (5,2)
      const result = simulateRoute({
        ...baseBoard,
        commands: ['F', 'F', 'R', 'F', 'F', 'F'],
      });

      expect(result.outcome).toBe('incomplete');
      expect(result.finalPosition).toEqual({ x: 5, y: 2, dir: 'E' });
      expect(result.moveCount).toBe(6);
      expect(result.steps).toHaveLength(7);
      expect(result.scanReport).toMatchObject({
        coordinates: { x: 5, y: 2 },
        heading: 'E',
        beaconDetected: false,
        overshotTarget: true,
        distanceToTarget: 1,
        nearbyObstacles: 0,
      });
    });

    it('counts remaining turns after reaching the goal and still succeeds if final square is the goal', () => {
      const result = simulateRoute({
        ...baseBoard,
        commands: ['F', 'F', 'R', 'F', 'F', 'L'],
      });

      expect(result.outcome).toBe('reached_goal');
      expect(result.finalPosition).toEqual({ x: 4, y: 2, dir: 'N' });
      expect(result.moveCount).toBe(6);
      expect(result.steps).toHaveLength(7);
      expect(result.scanReport.beaconDetected).toBe(true);
    });

    it('supports moving backward with B', () => {
      const result = simulateRoute({
        gridSize: 6,
        start: { x: 2, y: 2, dir: 'N' },
        goal: { x: 2, y: 4 },
        obstacles: [],
        commands: ['B', 'B'],
      });

      expect(result.outcome).toBe('reached_goal');
      expect(result.finalPosition).toEqual({ x: 2, y: 4, dir: 'N' });
    });

    it('stops and returns a varied crash report when colliding with a rock', () => {
      // Obstacle is at (2,1); from (2,4,N), 3rd F attempts (2,1)
      const first = simulateRoute({
        ...baseBoard,
        commands: ['F', 'F', 'F', 'R'],
        rng: () => 0.0,
      });
      const second = simulateRoute({
        ...baseBoard,
        commands: ['F', 'F', 'F', 'R'],
        rng: () => 0.99,
      });

      expect(first.outcome).toBe('hit_obstacle');
      expect(first.finalPosition).toEqual({ x: 2, y: 2, dir: 'N' });
      expect(first.blockedAt).toEqual({ x: 2, y: 1 });
      expect(first.steps.at(-1)).toMatchObject({
        status: 'hit_obstacle',
        obstacleAt: { x: 2, y: 1 },
      });
      expect(first.scanReport).toMatchObject({
        coordinates: { x: 2, y: 2 },
        beaconDetected: false,
        obstacleCollision: {
          obstacleAt: { x: 2, y: 1 },
        },
      });
      expect(OBSTACLE_REPORTS.length).toBeGreaterThanOrEqual(4);
      expect(OBSTACLE_REPORTS).toContain(first.scanReport.obstacleCollision.message);
      expect(first.scanReport.obstacleCollision.message).not.toBe(
        second.scanReport.obstacleCollision.message
      );
    });

    it('stops and reports out_of_bounds when leaving the grid', () => {
      const result = simulateRoute({
        gridSize: 6,
        start: { x: 0, y: 0, dir: 'N' },
        goal: { x: 4, y: 4 },
        obstacles: [],
        commands: ['F'],
      });

      expect(result.outcome).toBe('out_of_bounds');
      expect(result.finalPosition).toEqual({ x: 0, y: 0, dir: 'N' });
      expect(result.blockedAt).toEqual({ x: 0, y: -1 });
      expect(result.scanReport).toBeNull();
    });

    it('reports incomplete with a scan report including nearby obstacles when stopping short', () => {
      // Stops at (2,2,E) right next to obstacle at (2,1)
      const result = simulateRoute({
        ...baseBoard,
        commands: ['F', 'F', 'R'],
      });

      expect(result.outcome).toBe('incomplete');
      expect(result.finalPosition).toEqual({ x: 2, y: 2, dir: 'E' });
      expect(result.blockedAt).toBeNull();
      expect(result.scanReport).toMatchObject({
        coordinates: { x: 2, y: 2 },
        heading: 'E',
        beaconDetected: false,
        overshotTarget: false,
        distanceToTarget: 2,
        nearbyObstacles: 1,
      });
    });

    it('detects alien danger zones across all 8 surrounding squares including diagonals', () => {
      const obstacles = [
        { x: 3, y: 3, hasAlien: true },
        { x: 0, y: 0, hasAlien: false },
      ];

      // Directly adjacent and diagonal squares around (3,3) trigger the alien
      expect(findTriggeredAlien(3, 2, obstacles)).toEqual({ x: 3, y: 3, hasAlien: true });
      expect(findTriggeredAlien(2, 2, obstacles)).toEqual({ x: 3, y: 3, hasAlien: true });
      expect(findTriggeredAlien(4, 4, obstacles)).toEqual({ x: 3, y: 3, hasAlien: true });

      // Two squares away from the alien rock is safe
      expect(findTriggeredAlien(1, 3, obstacles)).toBeNull();
      expect(findTriggeredAlien(5, 5, obstacles)).toBeNull();

      // Next to a regular rock without an alien is safe
      expect(findTriggeredAlien(1, 0, obstacles)).toBeNull();
    });

    it('stops with alien_encounter and a varied report when entering a square adjacent to an alien rock', () => {
      const result = simulateRoute({
        gridSize: 7,
        start: { x: 1, y: 5, dir: 'N' },
        goal: { x: 6, y: 0 },
        obstacles: [{ x: 3, y: 3, hasAlien: true }],
        // From (1,5,N): F->(1,4), F->(1,3), R->E, F->(2,3) [1 tile west of alien rock (3,3)]
        commands: ['F', 'F', 'R', 'F', 'F'],
        rng: () => 0.1,
      });

      expect(result.outcome).toBe('alien_encounter');
      expect(result.finalPosition).toEqual({ x: 2, y: 3, dir: 'E' });
      expect(result.blockedAt).toEqual({ x: 3, y: 3 });
      expect(result.moveCount).toBe(4);
      expect(result.steps.at(-1)).toMatchObject({
        x: 2,
        y: 3,
        dir: 'E',
        status: 'alien_encounter',
        alienAt: { x: 3, y: 3 },
      });
      expect(result.scanReport).toMatchObject({
        coordinates: { x: 2, y: 3 },
        beaconDetected: false,
        alienEncounter: {
          alienAt: { x: 3, y: 3 },
        },
      });
      expect(ALIEN_REPORTS).toContain(result.scanReport.alienEncounter.message);
    });

    it('also triggers alien_encounter when stepping diagonally next to an alien rock and varies messages', () => {
      const boardWithAlien = {
        gridSize: 7,
        start: { x: 2, y: 5, dir: 'N' },
        goal: { x: 6, y: 0 },
        obstacles: [{ x: 3, y: 3, hasAlien: true }],
        // F->(2,4) is diagonally adjacent to (3,3)
        commands: ['F', 'F'],
      };

      const first = simulateRoute({ ...boardWithAlien, rng: () => 0.0 });
      const second = simulateRoute({ ...boardWithAlien, rng: () => 0.99 });

      expect(first.outcome).toBe('alien_encounter');
      expect(first.finalPosition).toEqual({ x: 2, y: 4, dir: 'N' });
      expect(ALIEN_REPORTS.length).toBeGreaterThanOrEqual(4);
      expect(first.scanReport.alienEncounter.message).not.toBe(
        second.scanReport.alienEncounter.message
      );
    });

    it('lets the rover cross loose stones without crashing, counting each entry as 3 moves', () => {
      // From (0,0,E) -> F onto stones at (1,0) [3 moves], F onto goal at (2,0) [1 move] = 4 moves total
      const result = simulateRoute({
        gridSize: 6,
        start: { x: 0, y: 0, dir: 'E' },
        goal: { x: 2, y: 0 },
        obstacles: [],
        hazards: [{ x: 1, y: 0 }],
        commands: ['F', 'F'],
      });

      expect(ROUGH_TERRAIN_COST).toBe(3);
      expect(result.outcome).toBe('reached_goal');
      expect(result.moveCount).toBe(4);
      expect(result.hazardsCrossed).toBe(1);
      expect(result.hazardPenalty).toBe(2);
      expect(result.steps[1]).toMatchObject({ x: 1, y: 0, onHazard: true, moveCost: 3 });
      expect(result.steps[2]).toMatchObject({ x: 2, y: 0, onHazard: false, moveCost: 1 });
      expect(result.scanReport).toMatchObject({
        beaconDetected: true,
        hazardsCrossed: 1,
        hazardPenalty: 2,
      });
    });

    it('only applies the loose-stone penalty on entry, not when turning in place on stones', () => {
      // F onto stones at (1,0) [3 moves], R in place [1 move], F off to (1,1) [1 move] = 5 moves
      const result = simulateRoute({
        gridSize: 6,
        start: { x: 0, y: 0, dir: 'E' },
        goal: { x: 1, y: 1 },
        obstacles: [],
        hazards: [{ x: 1, y: 0 }],
        commands: ['F', 'R', 'F'],
      });

      expect(result.outcome).toBe('reached_goal');
      expect(result.moveCount).toBe(5);
      expect(result.hazardsCrossed).toBe(1);
      expect(result.hazardPenalty).toBe(2);
    });

    it('teleports between paired wormholes in either direction in 1 move while preserving heading', () => {
      const wormholes = [{ a: { x: 1, y: 0 }, b: { x: 4, y: 4 } }];
      expect(findWormholeExit(1, 0, wormholes)).toEqual({ x: 4, y: 4 });
      expect(findWormholeExit(4, 4, wormholes)).toEqual({ x: 1, y: 0 });
      expect(findWormholeExit(2, 2, wormholes)).toBeNull();

      // From (0,0,E): F enters portal a(1,0) -> teleports to b(4,4,E) [1 move], then F moves to (5,4,E) [1 move]
      const result = simulateRoute({
        gridSize: 6,
        start: { x: 0, y: 0, dir: 'E' },
        goal: { x: 5, y: 4 },
        obstacles: [],
        wormholes,
        commands: ['F', 'F'],
      });

      expect(result.outcome).toBe('reached_goal');
      expect(result.moveCount).toBe(2);
      expect(result.wormholesUsed).toBe(1);
      expect(result.steps[1]).toMatchObject({
        x: 4,
        y: 4,
        dir: 'E',
        warpedFrom: { x: 1, y: 0 },
      });
      expect(result.steps[2]).toMatchObject({ x: 5, y: 4, dir: 'E' });
      expect(result.scanReport).toMatchObject({
        beaconDetected: true,
        wormholesUsed: 1,
      });
    });

    it('triggers an alien encounter if a wormhole drops the rover inside an alien danger zone', () => {
      // Entering a(1,0) warps to b(4,4), which is diagonally adjacent to alien rock at (5,5)
      const result = simulateRoute({
        gridSize: 7,
        start: { x: 0, y: 0, dir: 'E' },
        goal: { x: 6, y: 0 },
        obstacles: [{ x: 5, y: 5, hasAlien: true }],
        wormholes: [{ a: { x: 1, y: 0 }, b: { x: 4, y: 4 } }],
        commands: ['F', 'F'],
        rng: () => 0.2,
      });

      expect(result.outcome).toBe('alien_encounter');
      expect(result.finalPosition).toEqual({ x: 4, y: 4, dir: 'E' });
      expect(result.blockedAt).toEqual({ x: 5, y: 5 });
      expect(result.steps.at(-1)).toMatchObject({
        x: 4,
        y: 4,
        status: 'alien_encounter',
        warpedFrom: { x: 1, y: 0 },
        alienAt: { x: 5, y: 5 },
      });
      expect(result.scanReport.alienEncounter.message).toMatch(/wormhole/i);
    });
  });
});
