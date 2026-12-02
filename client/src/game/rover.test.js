import { describe, it, expect } from 'vitest';
import {
  parseCommands,
  turnLeft,
  turnRight,
  simulateRoute,
} from './rover.js';

describe('Mars Rover Engine', () => {
  describe('parseCommands', () => {
    it('normalizes lowercase input and strips whitespace', () => {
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
    it('rotates counter-clockwise on turnLeft', () => {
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

    it('stops and reports hit_obstacle when colliding with a rock', () => {
      // Obstacle is at (2,1); from (2,4,N), 3rd F attempts (2,1)
      const result = simulateRoute({
        ...baseBoard,
        commands: ['F', 'F', 'F', 'R'],
      });

      expect(result.outcome).toBe('hit_obstacle');
      expect(result.finalPosition).toEqual({ x: 2, y: 2, dir: 'N' });
      expect(result.blockedAt).toEqual({ x: 2, y: 1 });
      expect(result.scanReport).toBeNull();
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
  });
});
