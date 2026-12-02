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
  } = report;

  const tileLabel = distanceToTarget === 1 ? 'tile' : 'tiles';
  const rockLabel = nearbyObstacles === 1 ? 'rock' : 'rocks';

  return (
    <section
      className={`${styles.card} ${beaconDetected ? styles.cardMatch : styles.cardMismatch}`}
      aria-label="Rover Telemetry Scan Report"
    >
      <div className={styles.header}>
        <h2 className={styles.title}>Rover Telemetry Scan</h2>
        <span
          className={`${styles.badge} ${
            beaconDetected ? styles.badgeMatch : styles.badgeMismatch
          }`}
        >
          {beaconDetected ? 'Target Confirmed' : 'Target Mismatch'}
        </span>
      </div>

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
    </section>
  );
}
