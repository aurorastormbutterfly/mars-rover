import styles from './ScanReport.module.scss';

export default function ScanReport({ report }) {
  if (!report) {
    return null;
  }

  const {
    coordinates,
    heading,
    beaconDetected,
    overshotTarget,
    distanceToTarget,
    nearbyObstacles,
    terrain,
    alienEncounter,
    obstacleCollision,
    hazardsCrossed = 0,
    hazardPenalty = 0,
    wormholesUsed = 0,
  } = report;

  const tileLabel = distanceToTarget === 1 ? 'tile' : 'tiles';
  const rockLabel = nearbyObstacles === 1 ? 'rock' : 'rocks';
  const patchLabel = hazardsCrossed === 1 ? 'patch' : 'patches';
  const warpLabel = wormholesUsed === 1 ? 'warp' : 'warps';

  const cardVariant = alienEncounter
    ? styles.cardAlien
    : obstacleCollision
      ? styles.cardCollision
      : beaconDetected
        ? styles.cardMatch
        : styles.cardMismatch;

  const badgeVariant = alienEncounter
    ? styles.badgeAlien
    : obstacleCollision
      ? styles.badgeCollision
      : beaconDetected
        ? styles.badgeMatch
        : styles.badgeMismatch;

  const badgeLabel = alienEncounter
    ? 'Alien Interference'
    : obstacleCollision
      ? 'Obstacle Collision'
      : beaconDetected
        ? 'Target Confirmed'
        : 'Target Mismatch';

  return (
    <section
      className={`${styles.card} ${cardVariant}`}
      aria-label="Rover Telemetry Scan Report"
    >
      <div className={styles.header}>
        <h2 className={styles.title}>Rover Telemetry Scan</h2>
        <span className={`${styles.badge} ${badgeVariant}`}>
          {badgeLabel}
        </span>
      </div>

      {alienEncounter && (
        <p className={styles.alienNote}>
          {alienEncounter.message} (Alien rock at ({alienEncounter.alienAt.x},{' '}
          {alienEncounter.alienAt.y}))
        </p>
      )}

      {obstacleCollision && (
        <p className={styles.collisionNote}>
          {obstacleCollision.message} (Rock at ({obstacleCollision.obstacleAt.x},{' '}
          {obstacleCollision.obstacleAt.y}))
        </p>
      )}

      <dl className={styles.grid}>
        <div className={styles.item}>
          <dt>Landing Position</dt>
          <dd>
            ({coordinates.x}, {coordinates.y}) facing {heading}
          </dd>
        </div>

        <div className={styles.item}>
          <dt>Beacon Check</dt>
          <dd>
            {beaconDetected
              ? 'Beacon B signal locked'
              : `${distanceToTarget} ${tileLabel} from Beacon B`}
          </dd>
        </div>

        <div className={styles.item}>
          <dt>Surface Scan</dt>
          <dd>{terrain}</dd>
        </div>

        <div className={styles.item}>
          <dt>Proximity Sensors</dt>
          <dd>
            {nearbyObstacles} adjacent {rockLabel}
          </dd>
        </div>
      </dl>

      {overshotTarget && (
        <p className={styles.overshootNote}>
          Rover overshot Beacon B and continued executing the remaining instructions.
        </p>
      )}

      {hazardsCrossed > 0 && (
        <p className={styles.hazardNote}>
          Crossed {hazardsCrossed} loose-stone {patchLabel} (+{hazardPenalty} extra moves from
          minor terrain slowdown).
        </p>
      )}

      {wormholesUsed > 0 && (
        <p className={styles.wormholeNote}>
          Used wormhole shortcut ({wormholesUsed} {warpLabel}).
        </p>
      )}
    </section>
  );
}
