import { parseCommands } from '../game/rover.js';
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
        <button
          type="button"
          className={styles.cmdButton}
          onClick={() => append('L')}
          disabled={isAnimating}
          aria-label="Turn Left"
        >
          ↺ L
        </button>
        <button
          type="button"
          className={styles.cmdButton}
          onClick={() => append('F')}
          disabled={isAnimating}
          aria-label="Move Forward"
        >
          ↑ F
        </button>
        <button
          type="button"
          className={styles.cmdButton}
          onClick={() => append('R')}
          disabled={isAnimating}
          aria-label="Turn Right"
        >
          ↻ R
        </button>
        <button
          type="button"
          className={styles.cmdButton}
          onClick={() => append('B')}
          disabled={isAnimating}
          aria-label="Move Backward"
        >
          ↓ B
        </button>
        <button
          type="button"
          className={styles.cmdButton}
          onClick={handleUndo}
          disabled={isAnimating || value.length === 0}
          aria-label="Undo"
        >
          ⌫
        </button>
        <button
          type="button"
          className={styles.cmdButton}
          onClick={() => onChange('')}
          disabled={isAnimating || value.length === 0}
          aria-label="Clear"
        >
          Clear
        </button>
      </div>

      <div className={styles.actions}>
        <button type="submit" className={styles.primaryButton} disabled={!canLaunch}>
          {isAnimating ? 'Transmitting…' : 'Launch Route'}
        </button>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={onReset}
          disabled={isAnimating}
        >
          Reset Rover
        </button>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={onNewBoard}
          disabled={isAnimating}
        >
          New Board
        </button>
        <button
          type="button"
          className={styles.dangerButton}
          onClick={onResetAll}
          disabled={isAnimating}
        >
          Reset All Levels
        </button>
      </div>
    </form>
  );
}
