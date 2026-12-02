import { generateBoard, getLevelConfig } from './boardGenerator.js';

export const BOARDS_STORAGE_KEY = 'mars_rover_boards';

function hasExpectedAliens(board, level) {
  const { alienCount } = getLevelConfig(level);
  if (alienCount === 0) return true;
  const currentAliens = Array.isArray(board?.obstacles)
    ? board.obstacles.filter((o) => o.hasAlien).length
    : 0;
  return currentAliens >= alienCount;
}

export function getBoardForLevel(cache, level, generator = generateBoard) {
  if (cache && cache[level] && hasExpectedAliens(cache[level], level)) {
    return { board: cache[level], cache };
  }

  const board = generator(level);
  return {
    board,
    cache: { ...(cache || {}), [level]: board },
  };
}

export function regenerateBoardForLevel(cache, level, generator = generateBoard) {
  const board = generator(level);
  return {
    board,
    cache: { ...(cache || {}), [level]: board },
  };
}

export function resetAllBoards(generator = generateBoard) {
  const board = generator(1);
  return {
    board,
    cache: { 1: board },
  };
}

export function loadBoardCache(storage) {
  try {
    if (!storage || typeof storage.getItem !== 'function') {
      return {};
    }
    const raw = storage.getItem(BOARDS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function saveBoardCache(storage, cache) {
  try {
    if (!storage || typeof storage.setItem !== 'function') {
      return;
    }
    storage.setItem(BOARDS_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage errors in restricted/private browser contexts
  }
}
