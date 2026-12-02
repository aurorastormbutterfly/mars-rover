import { cloneElement, isValidElement, useId } from 'react';
import styles from './Tooltip.module.scss';

const ALIGN_CLASS = {
  center: styles.alignCenter,
  left: styles.alignLeft,
  right: styles.alignRight,
};

const POSITION_CLASS = {
  top: styles.posTop,
  bottom: styles.posBottom,
};

export default function Tooltip({
  text,
  align = 'center',
  position = 'top',
  fullWidth = false,
  children,
}) {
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
        data-position={position}
        className={`${styles.bubble} ${POSITION_CLASS[position] || styles.posTop} ${
          ALIGN_CLASS[align] || styles.alignCenter
        }`}
      >
        {text}
      </span>
    </span>
  );
}
