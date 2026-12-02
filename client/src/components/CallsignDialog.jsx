import { useRef, useState } from 'react';
import Tooltip from './Tooltip.jsx';
import styles from './CallsignDialog.module.scss';

const PIN_LENGTH = 4;

export default function CallsignDialog({
  onClaim,
  onGuest,
  onCancel,
  canCancel = false,
}) {
  const [name, setName] = useState('');
  const [pinDigits, setPinDigits] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const pinRefs = useRef([]);

  const trimmedName = name.trim();
  const pin = pinDigits.join('');
  const canSubmit = trimmedName.length > 0 && /^\d{4}$/.test(pin) && !submitting;

  function handleDigitChange(index, rawValue) {
    const digitsOnly = rawValue.replace(/\D/g, '');
    if (!digitsOnly) {
      const next = [...pinDigits];
      next[index] = '';
      setPinDigits(next);
      return;
    }

    const next = [...pinDigits];
    const chars = digitsOnly.slice(0, PIN_LENGTH - index).split('');
    chars.forEach((ch, offset) => {
      next[index + offset] = ch;
    });
    setPinDigits(next);

    const nextFocus = Math.min(PIN_LENGTH - 1, index + chars.length);
    pinRefs.current[nextFocus]?.focus();
  }

  function handleDigitKeyDown(index, event) {
    if (event.key === 'Backspace' && !pinDigits[index] && index > 0) {
      const next = [...pinDigits];
      next[index - 1] = '';
      setPinDigits(next);
      pinRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      pinRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < PIN_LENGTH - 1) {
      pinRefs.current[index + 1]?.focus();
    }
  }

  function handleDigitPaste(event) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, PIN_LENGTH);
    if (!pasted) return;
    event.preventDefault();

    const next = ['', '', '', ''];
    pasted.split('').forEach((ch, idx) => {
      next[idx] = ch;
    });
    setPinDigits(next);
    pinRefs.current[Math.min(PIN_LENGTH - 1, pasted.length)]?.focus();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canSubmit) return;

    setError('');
    setSubmitting(true);
    try {
      await onClaim({ playerName: trimmedName, pin });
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
          Claim a pilot callsign with a 4-digit PIN so your completed levels and best scores
          stay protected from being overwritten by other players.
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
          <span className={styles.label}>4-Digit PIN</span>
          <div className={styles.pinRow} role="group" aria-label="4-Digit PIN">
            {pinDigits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  pinRefs.current[index] = el;
                }}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={1}
                aria-label={`PIN digit ${index + 1}`}
                className={styles.pinDigit}
                value={digit}
                disabled={submitting}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleDigitKeyDown(index, e)}
                onPaste={handleDigitPaste}
              />
            ))}
          </div>
          <p className={styles.hint}>
            New callsign? This PIN locks it for you. Returning? Enter your existing PIN.
          </p>
        </div>

        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}

        <button type="submit" className={styles.primaryButton} disabled={!canSubmit}>
          {submitting ? 'Checking…' : 'Start Mission'}
        </button>

        <div className={styles.guestRow}>
          <Tooltip
            text="Shared guest account that anyone can use. Your scores may be overwritten or reset by other players."
            align="right"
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
        </div>
      </form>
    </div>
  );
}
