function mapRow(row) {
  return {
    playerName: row.player_name,
    level: Number(row.level),
    bestMoves: Number(row.best_moves),
    parMoves: Number(row.par_moves),
    bestCommands: row.best_commands,
    completions: Number(row.completions),
    updatedAt: row.updated_at,
  };
}

export function createPostgresRepository(pool) {
  return {
    async upsertLevelRecord({ playerName, level, moveCount, parMoves, commands }) {
      const existingResult = await pool.query(
        'SELECT best_moves FROM level_records WHERE player_name = $1 AND level = $2',
        [playerName, level]
      );
      const previousBest = existingResult.rows[0]?.best_moves;
      const isNewBest = previousBest === undefined || moveCount < Number(previousBest);

      const { rows } = await pool.query(
        `
        INSERT INTO level_records (player_name, level, best_moves, par_moves, best_commands)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (player_name, level)
        DO UPDATE SET
          best_moves = CASE
            WHEN EXCLUDED.best_moves < level_records.best_moves THEN EXCLUDED.best_moves
            ELSE level_records.best_moves
          END,
          par_moves = CASE
            WHEN EXCLUDED.best_moves < level_records.best_moves THEN EXCLUDED.par_moves
            ELSE level_records.par_moves
          END,
          best_commands = CASE
            WHEN EXCLUDED.best_moves < level_records.best_moves THEN EXCLUDED.best_commands
            ELSE level_records.best_commands
          END,
          completions = level_records.completions + 1,
          updated_at = NOW()
        RETURNING player_name, level, best_moves, par_moves, best_commands, completions, updated_at
        `,
        [playerName, level, moveCount, parMoves, commands]
      );

      return { ...mapRow(rows[0]), isNewBest };
    },

    async findRecordsByPlayer(playerName) {
      const { rows } = await pool.query(
        `
        SELECT player_name, level, best_moves, par_moves, best_commands, completions, updated_at
        FROM level_records
        WHERE player_name = $1
        ORDER BY level ASC
        `,
        [playerName]
      );
      return rows.map(mapRow);
    },

    async deleteLevelRecord(playerName, level) {
      await pool.query(
        'DELETE FROM level_records WHERE player_name = $1 AND level = $2',
        [playerName, level]
      );
    },

    async deleteAllRecordsByPlayer(playerName) {
      await pool.query(
        'DELETE FROM level_records WHERE player_name = $1',
        [playerName]
      );
    },

    async getLeaderboard(limit) {
      const { rows } = await pool.query(
        `
        SELECT
          player_name,
          MAX(level) AS highest_level,
          COUNT(*)::int AS completed_count,
          SUM(best_moves)::int AS total_best_moves
        FROM level_records
        GROUP BY player_name
        ORDER BY highest_level DESC, completed_count DESC, total_best_moves ASC
        LIMIT $1
        `,
        [limit]
      );

      return rows.map((row) => ({
        playerName: row.player_name,
        highestLevel: Number(row.highest_level),
        completedCount: Number(row.completed_count),
        totalBestMoves: Number(row.total_best_moves),
      }));
    },
  };
}
