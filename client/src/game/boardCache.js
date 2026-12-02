import { generateBoard, getLevelConfig } from './boardGenerator.js';

export const BOARDS_STORAGE_KEY = 'mars_rover_boards';

function hasExpectedFeatures(board, level) {
  const { alienCount, hazardCount, wormholeCount } = getLevelConfig(level);
  if (alienCount > 0) {
    const currentAliens = Array.isArray(board?.obstacles)
      ? board.obstacles.filter((o) => o.hasAlien).length
      : 0;
    if (currentAliens < alienCount) return false;
  }
  if (hazardCount > 0) {
    const currentHazards = Array.isArray(board?.hazards) ? board.hazards.length : 0;
    if (currentHazards < hazardCount) return false;
  }
  if (wormholeCount > 0) {
    const currentWormholes = Array.isArray(board?.wormholes) ? board.wormholes.length : 0;
    if (currentWormholes < wormholeCount) return false;
  }
  return true;
}

export function getBoardForLevel(cache, level, generator = generateBoard) {
  if (cache && cache[level] && hasExpectedFeatures(cache[level], level)) {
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
