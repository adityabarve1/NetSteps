import styles from './lesson.module.css';

/**
 * Bits written in groups of 8, for example 11000000 10101000. The line wraps
 * between groups and never inside one. Text that is not made of 0 and 1 is
 * shown as it is, in one group.
 */
export function BitGroups({ bits }: { bits: string }) {
  const groups = /^[01]+$/.test(bits)
    ? (bits.match(/.{1,8}/g) ?? [bits])
    : [bits];
  return (
    <span className={styles.bitGroups}>
      {groups.map((g, i) => (
        <span key={i} className={styles.bitGroup}>
          {g}
        </span>
      ))}
    </span>
  );
}
