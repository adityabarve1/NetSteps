import { Fragment } from 'react';
import styles from './lesson.module.css';

// Text with a line-break chance after every colon, so a long address wraps at
// the separators and never in the middle of a group. <wbr> adds no character,
// so copying the text gives the plain address.
function Breakable({ text }: { text: string }) {
  return (
    <>
      {text.split(':').map((part, i) => (
        <Fragment key={`${String(i)}-${part}`}>
          {i > 0 ? (
            <>
              :<wbr />
            </>
          ) : null}
          {part}
        </Fragment>
      ))}
    </>
  );
}

/**
 * An IPv6 address (or any text with colons) that wraps at the colons.
 * `highlight` marks the characters [start, end) with a visible mark.
 */
export function Ipv6Text({
  text,
  highlight = null,
}: {
  text: string;
  highlight?: [number, number] | null;
}) {
  const range =
    highlight !== null && highlight[1] > highlight[0] ? highlight : null;
  if (range === null) {
    return (
      <span className={styles.addr}>
        <Breakable text={text} />
      </span>
    );
  }
  return (
    <span className={styles.addr}>
      <Breakable text={text.slice(0, range[0])} />
      <mark className={styles.mark}>
        <Breakable text={text.slice(range[0], range[1])} />
      </mark>
      <Breakable text={text.slice(range[1])} />
    </span>
  );
}
