import { describe, it, expect, vi } from 'vitest';
import {
  getBoardForLevel,
  regenerateBoardForLevel,
  resetAllBoards,
  loadBoardCache,
  saveBoardCache,
} from './boardCache.js';

function makeFakeBoard(level, seed) {
  return {
    level,
    gridSize: 6,
    start: { x: seed, y: 5, dir: 'N' },
    goal: { x: 5, y: 0 },
    obstacles: [{ x: 2, y: 2 }],
    minSteps: 5,
    parMoves: 6,
  };
}

describe('boardCache', () => {
  it('generates and stores a board the first time a level is requested', () => {
    const generator = vi.fn((level) => makeFakeBoard(level, 1));
    const { board, cache } = getBoardForLevel({}, 1, generator);

    expect(generator).toHaveBeenCalledTimes(1);
    expect(generator).toHaveBeenCalledWith(1);
    expect(board.level).toBe(1);
    expect(cache[1]).toEqual(board);
  });

  it('returns the exact same board when revisiting a level without regenerating', () => {
    const generator = vi.fn((level) => makeFakeBoard(level, generator.mock.calls.length));

    const first = getBoardForLevel({}, 1, generator);
    const second = getBoardForLevel(first.cache, 2, generator);
    const revisited = getBoardForLevel(second.cache, 1, generator);

    expect(generator).toHaveBeenCalledTimes(2);
    expect(revisited.board).toBe(first.board);
    expect(revisited.cache).toBe(second.cache);
  });

  it('replaces only the requested level when regenerating a board', () => {
    let seq = 1;
    const generator = vi.fn((level) => makeFakeBoard(level, seq++));

    const s1 = getBoardForLevel({}, 1, generator);
    const s2 = getBoardForLevel(s1.cache, 2, generator);
    const regen1 = regenerateBoardForLevel(s2.cache, 1, generator);

    expect(regen1.board).not.toEqual(s1.board);
    expect(regen1.cache[1]).toBe(regen1.board);
    expect(regen1.cache[2]).toBe(s2.board);
  });

  it('persists and reloads cached boards from storage safely', () => {
    const store = new Map();
    const fakeStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v),
    };

    const sampleCache = { 1: makeFakeBoard(1, 0), 3: makeFakeBoard(3, 2) };
    saveBoardCache(fakeStorage, sampleCache);

    expect(loadBoardCache(fakeStorage)).toEqual(sampleCache);
  });

  it('falls back to an empty cache when storage is corrupt or unavailable', () => {
    const corruptStorage = { getItem: () => '{bad json' };
    expect(loadBoardCache(corruptStorage)).toEqual({});
    expect(loadBoardCache(null)).toEqual({});
  });

  it('regenerates stale cached boards on level 3+ that predate alien rocks', () => {
    const staleLevel3 = makeFakeBoard(3, 0); // has no alien rocks
    const freshLevel3 = {
      ...makeFakeBoard(3, 9),
      obstacles: [{ x: 2, y: 2, hasAlien: true }],
    };
    const generator = vi.fn(() => freshLevel3);

    const { board, cache } = getBoardForLevel({ 3: staleLevel3 }, 3, generator);
    expect(generator).toHaveBeenCalledTimes(1);
    expect(generator).toHaveBeenCalledWith(3);
    expect(board).toBe(freshLevel3);
    expect(cache[3]).toBe(freshLevel3);
  });

  it('regenerates stale cached boards on level 5+ that predate loose-stone hazards', () => {
    const staleLevel5 = {
      ...makeFakeBoard(5, 0),
      obstacles: [
        { x: 1, y: 1, hasAlien: true },
        { x: 4, y: 4, hasAlien: true },
      ],
    };
    const freshLevel5 = {
      ...staleLevel5,
      hazards: [{ x: 0, y: 3 }, { x: 2, y: 4 }, { x: 5, y: 2 }],
    };
    const generator = vi.fn(() => freshLevel5);

    const { board, cache } = getBoardForLevel({ 5: staleLevel5 }, 5, generator);
    expect(generator).toHaveBeenCalledTimes(1);
    expect(generator).toHaveBeenCalledWith(5);
    expect(board).toBe(freshLevel5);
    expect(cache[5]).toBe(freshLevel5);
  });

  it('regenerates stale cached boards on level 7+ that predate wormholes', () => {
    const staleLevel7 = {
      ...makeFakeBoard(7, 0),
      obstacles: [
        { x: 1, y: 1, hasAlien: true },
        { x: 5, y: 5, hasAlien: true },
      ],
      hazards: [{ x: 0, y: 3 }, { x: 2, y: 4 }, { x: 4, y: 2 }, { x: 6, y: 1 }],
    };
    const freshLevel7 = {
      ...staleLevel7,
      wormholes: [{ a: { x: 0, y: 4 }, b: { x: 6, y: 6 } }],
    };
    const generator = vi.fn(() => freshLevel7);

    const { board, cache } = getBoardForLevel({ 7: staleLevel7 }, 7, generator);
    expect(generator).toHaveBeenCalledTimes(1);
    expect(generator).toHaveBeenCalledWith(7);
    expect(board).toBe(freshLevel7);
    expect(cache[7]).toBe(freshLevel7);
  });

  it('clears all cached levels and generates a fresh level 1 board on resetAllBoards', () => {
    let seq = 1;
    const generator = vi.fn((level) => makeFakeBoard(level, seq++));

    const { board, cache } = resetAllBoards(generator);
    expect(generator).toHaveBeenCalledTimes(1);
    expect(generator).toHaveBeenCalledWith(1);
    expect(board.level).toBe(1);
    expect(Object.keys(cache)).toEqual(['1']);
    expect(cache[1]).toBe(board);
  });
});
