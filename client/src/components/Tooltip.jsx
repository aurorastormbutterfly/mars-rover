import { cloneElement, isValidElement, useId } from 'react';
import styles from './Tooltip.module.scss';

const ALIGN_CLASS = {
  center: styles.alignCenter,
  left: styles.alignLeft,
  right: styles.alignRight,
};

export default function Tooltip({ text, align = 'center', fullWidth = false, children }) {
  const id = useId();

  const trigger = isValidElement(children)
    ? cloneElement(children, {
        'aria-describedby': children.props['aria-describedby']
          ? `${children.props['aria-describedby']} ${id}`
          : id,
      })
    : children;

  const wrapperClasses = [styles.wrapper, fullWidth ? styles.fullWidth : '']
    .filter(Boolean)
    .join(' ');

  return (
    <span className={wrapperClasses}>
      {trigger}
      <span
        id={id}
        role="tooltip"
        className={`${styles.bubble} ${ALIGN_CLASS[align] || styles.alignCenter}`}
      >
        {text}
      </span>
    </span>
  );
}
