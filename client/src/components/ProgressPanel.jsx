import { MAX_LEVEL } from '../game/boardGenerator.js';
import styles from './ProgressPanel.module.scss';

export default function ProgressPanel({
  playerName,
  isPinLocked,
  onSwitchPilot,
  currentLevel,
  onSelectLevel,
  progress,
  leaderboard,
  apiOffline,
}) {
  const bestByLevel = new Map(
    (progress?.levels ?? []).map((entry) => [entry.level, entry])
  );
  const isGuest = playerName.trim().toLowerCase() === 'explorer';

  return (
    <aside className={styles.panel}>
      <div>
        <h2 className={styles.sectionTitle}>Pilot Callsign</h2>
        <div className={styles.callsignRow}>
          <div className={styles.pilotInfo}>
            <span className={styles.pilotName}>{playerName}</span>
            <span
              className={`${styles.pilotBadge} ${
                isGuest || !isPinLocked ? styles.guestBadge : ''
              }`}
            >
              {isGuest ? 'Guest' : isPinLocked ? 'PIN locked' : 'Local'}
            </span>
          </div>
          <button
            type="button"
            className={styles.switchButton}
            onClick={onSwitchPilot}
          >
            Switch Pilot
          </button>
        </div>
      </div>

      {apiOffline && (
        <p className={styles.offlineNotice}>
          API unreachable — playing in local mode. Run via Docker Compose to save records to Postgres.
        </p>
      )}

      <div className={styles.summary}>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Highest Level</span>
          <span className={styles.statValue}>
            {progress?.highestLevel ?? 0} / {MAX_LEVEL}
          </span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Completed</span>
          <span className={styles.statValue}>
            {progress?.completedCount ?? 0} / {MAX_LEVEL}
          </span>
        </div>
      </div>

      <div>
        <h2 className={styles.sectionTitle}>Levels (1–{MAX_LEVEL})</h2>
        <div className={styles.levelGrid}>
          {Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map((lvl) => {
            const record = bestByLevel.get(lvl);
            const isActive = lvl === currentLevel;
            const classes = [
              styles.levelButton,
              isActive ? styles.levelActive : '',
              record ? styles.levelDone : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                key={lvl}
                type="button"
                className={classes}
                onClick={() => onSelectLevel(lvl)}
                title={
                  record
                    ? `Level ${lvl} — Best: ${record.bestMoves} moves`
                    : `Level ${lvl} — Not completed yet`
                }
              >
                <span className={styles.levelNum}>L{lvl}</span>
                {record ? (
                  <span className={styles.levelBest}>{record.bestMoves}m</span>
                ) : (
                  <span className={styles.levelEmpty}>—</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {leaderboard.length > 0 && (
        <div>
          <h2 className={styles.sectionTitle}>Mission Leaderboard</h2>
          <ul className={styles.leaderboard}>
            {leaderboard.slice(0, 5).map((entry) => (
              <li key={entry.playerName} className={styles.leaderItem}>
                <span>{entry.playerName}</span>
                <span className={styles.leaderMeta}>
                  Lvl {entry.highestLevel} · {entry.completedCount} cleared
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
