export function createPostgresPlayerRepository(pool) {
  return {
    async findByNameLower(nameLower) {
      const { rows } = await pool.query(
        'SELECT player_name, player_name_lower, pin_hash FROM players WHERE player_name_lower = $1',
        [nameLower]
      );
      if (!rows[0]) return null;
      return {
        playerName: rows[0].player_name,
        playerNameLower: rows[0].player_name_lower,
        pinHash: rows[0].pin_hash,
      };
    },

    async createPlayer({ playerName, playerNameLower, pinHash }) {
      const { rows } = await pool.query(
        `
        INSERT INTO players (player_name, player_name_lower, pin_hash)
        VALUES ($1, $2, $3)
        RETURNING player_name, player_name_lower, pin_hash
        `,
        [playerName, playerNameLower, pinHash]
      );
      return {
        playerName: rows[0].player_name,
        playerNameLower: rows[0].player_name_lower,
        pinHash: rows[0].pin_hash,
      };
    },

    async deleteByNameLower(nameLower) {
      await pool.query('DELETE FROM players WHERE player_name_lower = $1', [nameLower]);
    },
  };
}
