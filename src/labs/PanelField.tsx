import { useId } from 'react';
import { cx } from '@/lib/cx';
import styles from './BuilderLab.module.css';

type PanelFieldProps = {
  label: string;
  value: string;
  /** Shown as "For example ..." under the box. */
  example: string;
  /** Said when the box is not empty and `valid` says no. */
  invalidHint?: string;
  valid?: (value: string) => boolean;
  /** A message from somewhere else (a validator that needs several boxes). Wins over `invalidHint`. */
  error?: string | null;
  /** The id of a message elsewhere that also explains this box. */
  describedBy?: string;
  /** Greyed out and not editable; the value stays. */
  disabled?: boolean;
  onChange: (value: string) => void;
};

// Generous: the box never cuts off a real address, and a hostile paste stays small.
const MAX_FIELD = 64;

/** One labelled text box with an example line and an inline error tied to it by `aria-describedby`. */
export function PanelField({
  label,
  value,
  example,
  invalidHint = '',
  valid,
  error = null,
  describedBy,
  disabled = false,
  onChange,
}: PanelFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const exampleId = `${id}-example`;
  const message =
    error ??
    (value !== '' && valid !== undefined && !valid(value) ? invalidHint : null);
  const invalid = message !== null && message !== '';
  const describedIds = [exampleId, invalid ? hintId : '', describedBy ?? '']
    .filter((x) => x !== '')
    .join(' ');
  return (
    <div className={cx(styles.field, disabled && styles.fieldMuted)}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={MAX_FIELD}
        value={value}
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={describedIds}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      <p id={exampleId} className={styles.fieldNote}>
        For example {example}
      </p>
      {invalid ? (
        <p id={hintId} className={styles.fieldError}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
