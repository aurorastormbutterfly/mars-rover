import { useState } from 'react';
import Tooltip from './Tooltip.jsx';
import styles from './CallsignDialog.module.scss';

export default function CallsignDialog({
  onClaim,
  onGuest,
  onCancel,
  canCancel = false,
}) {
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const trimmedName = name.trim();
  const trimmedPin = pin.trim();
  const canSubmit = trimmedName.length > 0 && trimmedPin.length >= 4 && !submitting;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canSubmit) return;

    setError('');
    setSubmitting(true);
    try {
      await onClaim({ playerName: trimmedName, pin: trimmedPin });
    } catch (err) {
      setError(err.message || 'Could not claim or unlock that callsign.');
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.backdrop} onClick={canCancel ? onCancel : undefined}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="callsign-dialog-title"
        className={styles.dialog}
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <h2 id="callsign-dialog-title" className={styles.title}>
            {canCancel ? 'Switch Pilot Callsign' : 'Welcome to Mars Rover Control'}
          </h2>
          {canCancel && (
            <button
              type="button"
              className={styles.closeButton}
              onClick={onCancel}
              aria-label="Close"
            >
              ×
            </button>
          )}
        </div>

        <p className={styles.message}>
          Claim a pilot callsign with a PIN so your completed levels and best scores are
          protected from being overwritten by other players.
        </p>

        <div className={styles.field}>
          <label htmlFor="welcome-callsign" className={styles.label}>
            Pilot Callsign
          </label>
          <input
            id="welcome-callsign"
            type="text"
            className={styles.input}
            value={name}
            maxLength={32}
            autoFocus
            placeholder="e.g. CommanderAda"
            disabled={submitting}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="welcome-pin" className={styles.label}>
            PIN / Passcode
          </label>
          <input
            id="welcome-pin"
            type="password"
            className={styles.input}
            value={pin}
            maxLength={32}
            placeholder="At least 4 characters (e.g. 1234)"
            disabled={submitting}
            onChange={(e) => setPin(e.target.value)}
          />
          <p className={styles.hint}>
            New callsign? This PIN locks it for you. Returning? Enter your existing PIN.
          </p>
        </div>

        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}

        <div className={styles.actions}>
          <Tooltip
            text="Shared guest account that anyone can use. Your scores may be overwritten or reset by other players."
            align="left"
          >
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={submitting}
              onClick={onGuest}
            >
              Continue as Explorer
              <span className={styles.infoIcon} aria-hidden="true">
                i
              </span>
            </button>
          </Tooltip>

          <button type="submit" className={styles.primaryButton} disabled={!canSubmit}>
            {submitting ? 'Checking…' : 'Start Mission'}
          </button>
        </div>
      </form>
    </div>
  );
}
