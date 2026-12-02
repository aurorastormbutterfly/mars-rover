import { useEffect } from 'react';
import styles from './BriefingDialog.module.scss';

export default function BriefingDialog({
  badge,
  title,
  message,
  buttonLabel = 'Got it',
  onClose,
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="briefing-dialog-title"
        className={styles.dialog}
        onClick={(e) => e.stopPropagation()}
      >
        {badge && <span className={styles.badge}>{badge}</span>}
        <h2 id="briefing-dialog-title" className={styles.title}>
          {title}
        </h2>
        <p className={styles.message}>{message}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.primaryButton} onClick={onClose}>
            {buttonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
