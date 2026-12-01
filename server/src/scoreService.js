const MAX_LEVEL = 10;
const COMMAND_PATTERN = /^[FBLR]+$/;

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

export function sanitizePlayerName(raw) {
  const name = String(raw ?? '').trim();
  return name.length > 0 ? name.slice(0, 50) : 'Explorer';
}

export function validateLevel(rawLevel) {
  const level = Number(rawLevel);
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) {
    throw new ValidationError(`Level must be an integer between 1 and ${MAX_LEVEL}.`);
  }
  return level;
}

export function validateAttemptInput(input) {
  const playerName = sanitizePlayerName(input?.playerName);
  const level = validateLevel(input?.level);
  const moveCount = Number(input?.moveCount);
  const parMoves = Number(input?.parMoves);
  const commands = String(input?.commands ?? '')
    .toUpperCase()
    .replace(/\s+/g, '');

  if (!Number.isInteger(moveCount) || moveCount <= 0) {
    throw new ValidationError('Move count must be a positive integer.');
  }
  if (!Number.isInteger(parMoves) || parMoves <= 0) {
    throw new ValidationError('Par moves must be a positive integer.');
  }
  if (!commands || !COMMAND_PATTERN.test(commands)) {
    throw new ValidationError('Commands must contain only F, B, L, or R.');
  }

  return { playerName, level, moveCount, parMoves, commands };
}

export function createScoreService(repository) {
  return {
    async recordAttempt(input) {
      const validated = validateAttemptInput(input);
      return repository.upsertLevelRecord(validated);
    },

    async getPlayerProgress(rawPlayerName) {
      const playerName = sanitizePlayerName(rawPlayerName);
      const levels = await repository.findRecordsByPlayer(playerName);
      const sorted = [...levels].sort((a, b) => a.level - b.level);
      const highestLevel = sorted.length > 0 ? sorted[sorted.length - 1].level : 0;

      return {
        playerName,
        highestLevel,
        completedCount: sorted.length,
        maxLevel: MAX_LEVEL,
        levels: sorted,
      };
    },

    async resetLevel(rawPlayerName, rawLevel) {
      const playerName = sanitizePlayerName(rawPlayerName);
      const level = validateLevel(rawLevel);
      await repository.deleteLevelRecord(playerName, level);
      return { deleted: true, playerName, level };
    },

    async resetAllLevels(rawPlayerName) {
      const playerName = sanitizePlayerName(rawPlayerName);
      await repository.deleteAllRecordsByPlayer(playerName);
      return { deleted: true, playerName };
    },

    async getLeaderboard(limit = 10) {
      const safeLimit = Math.max(1, Math.min(50, Number(limit) || 10));
      return repository.getLeaderboard(safeLimit);
    },
  };
}

/**
 * Lightweight in-memory repository used in fast unit and HTTP integration tests.
 */
export function createInMemoryRepository() {
  const store = new Map();

  return {
    async upsertLevelRecord({ playerName, level, moveCount, parMoves, commands }) {
      const key = `${playerName}::${level}`;
      const existing = store.get(key);

      if (!existing) {
        const record = {
          playerName,
          level,
          bestMoves: moveCount,
          parMoves,
          bestCommands: commands,
          completions: 1,
          updatedAt: new Date().toISOString(),
        };
        store.set(key, record);
        return { ...record, isNewBest: true };
      }

      const isNewBest = moveCount < existing.bestMoves;
      const updated = {
        ...existing,
        bestMoves: isNewBest ? moveCount : existing.bestMoves,
        parMoves: isNewBest ? parMoves : existing.parMoves,
        bestCommands: isNewBest ? commands : existing.bestCommands,
        completions: existing.completions + 1,
        updatedAt: new Date().toISOString(),
      };
      store.set(key, updated);
      return { ...updated, isNewBest };
    },

    async findRecordsByPlayer(playerName) {
      return [...store.values()].filter((r) => r.playerName === playerName);
    },

    async deleteLevelRecord(playerName, level) {
      store.delete(`${playerName}::${level}`);
    },

    async deleteAllRecordsByPlayer(playerName) {
      for (const [key, rec] of store.entries()) {
        if (rec.playerName === playerName) {
          store.delete(key);
        }
      }
    },

    async getLeaderboard(limit) {
      const byPlayer = new Map();
      for (const rec of store.values()) {
        const entry = byPlayer.get(rec.playerName) ?? {
          playerName: rec.playerName,
          highestLevel: 0,
          completedCount: 0,
          totalBestMoves: 0,
        };
        entry.highestLevel = Math.max(entry.highestLevel, rec.level);
        entry.completedCount += 1;
        entry.totalBestMoves += rec.bestMoves;
        byPlayer.set(rec.playerName, entry);
      }

      return [...byPlayer.values()]
        .sort(
          (a, b) =>
            b.highestLevel - a.highestLevel ||
            b.completedCount - a.completedCount ||
            a.totalBestMoves - b.totalBestMoves
        )
        .slice(0, limit);
    },
  };
}
