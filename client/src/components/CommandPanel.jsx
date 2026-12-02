import { parseCommands } from '../game/rover.js';
import Tooltip from './Tooltip.jsx';
import styles from './CommandPanel.module.scss';

export default function CommandPanel({
  value,
  onChange,
  onRun,
  onReset,
  onNewBoard,
  onResetAll,
  isAnimating,
}) {
  const parsed = parseCommands(value);
  const canLaunch = parsed.valid && parsed.commands.length > 0 && !isAnimating;

  function append(cmd) {
    onChange(`${value}${cmd}`);
  }

  function handleUndo() {
    onChange(value.slice(0, -1));
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (canLaunch) {
      onRun();
    }
  }

  return (
    <form className={styles.panel} onSubmit={handleSubmit}>
      <div className={styles.headerRow}>
        <label className={styles.label} htmlFor="route-input">
          Route Commands
        </label>
        <span className={styles.legend}>F: Forward · B: Back · L/R: Turn</span>
      </div>

      <input
        id="route-input"
        type="text"
        className={styles.input}
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        placeholder="e.g. FFRFFLFF"
        autoComplete="off"
        spellCheck="false"
        disabled={isAnimating}
      />

      {!parsed.valid && (
        <p role="alert" className={styles.error}>
          Invalid command(s): {parsed.invalidChars.join(', ')}. Use only F, B, L, or R.
        </p>
      )}

      <div className={styles.quickControls}>
        <Tooltip
          text="Rotate the rover 90° anti-clockwise in place."
          align="left"
          position="bottom"
          fullWidth
        >
          <button
            type="button"
            className={styles.cmdButton}
            onClick={() => append('L')}
            disabled={isAnimating}
            aria-label="Turn Left"
          >
            ↺ L
          </button>
        </Tooltip>

        <Tooltip
          text="Move forward one tile in the direction the orange nose arrow is pointing."
          position="bottom"
          fullWidth
        >
          <button
            type="button"
            className={styles.cmdButton}
            onClick={() => append('F')}
            disabled={isAnimating}
            aria-label="Move Forward"
          >
            ↑ F
          </button>
        </Tooltip>

        <Tooltip text="Rotate the rover 90° clockwise in place." position="bottom" fullWidth>
          <button
            type="button"
            className={styles.cmdButton}
            onClick={() => append('R')}
            disabled={isAnimating}
            aria-label="Turn Right"
          >
            ↻ R
          </button>
        </Tooltip>

        <Tooltip
          text="Reverse one tile opposite to the direction the orange nose arrow is pointing."
          position="bottom"
          fullWidth
        >
          <button
            type="button"
            className={styles.cmdButton}
            onClick={() => append('B')}
            disabled={isAnimating}
            aria-label="Move Backward"
          >
            ↓ B
          </button>
        </Tooltip>

        <Tooltip text="Remove the last command from your route." position="bottom" fullWidth>
          <button
            type="button"
            className={styles.cmdButton}
            onClick={handleUndo}
            disabled={isAnimating || value.length === 0}
            aria-label="Undo"
          >
            ⌫
          </button>
        </Tooltip>

        <Tooltip
          text="Clear all commands from the route input."
          align="right"
          position="bottom"
          fullWidth
        >
          <button
            type="button"
            className={styles.cmdButton}
            onClick={() => onChange('')}
            disabled={isAnimating || value.length === 0}
            aria-label="Clear"
          >
            Clear
          </button>
        </Tooltip>
      </div>

      <div className={styles.actions}>
        <div className={styles.primaryActions}>
          <button type="submit" className={styles.primaryButton} disabled={!canLaunch}>
            {isAnimating ? 'Transmitting…' : 'Launch Route'}
          </button>

          <Tooltip
            text="Return the rover to Pad A so you can tweak and rerun your route."
            align="right"
          >
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={onReset}
              disabled={isAnimating}
            >
              Reset Rover
              <span className={styles.infoIcon} aria-hidden="true">
                i
              </span>
            </button>
          </Tooltip>
        </div>

        <div className={styles.boardActions}>
          <Tooltip
            text="Generate a fresh layout for this level. Your saved best score for this level will be wiped."
            align="left"
            fullWidth
          >
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={onNewBoard}
              disabled={isAnimating}
            >
              New Board
              <span className={styles.infoIcon} aria-hidden="true">
                i
              </span>
            </button>
          </Tooltip>

          <Tooltip
            text="Wipe all saved scores and generate fresh boards for every level."
            align="right"
            fullWidth
          >
            <button
              type="button"
              className={styles.dangerButton}
              onClick={onResetAll}
              disabled={isAnimating}
            >
              Reset All Levels
              <span className={styles.infoIcon} aria-hidden="true">
                i
              </span>
            </button>
          </Tooltip>
        </div>
      </div>
    </form>
  );
}
