import { useState } from 'react';
import { cx } from '@/lib/cx';
import { TRY_MESSAGE, compareChecks, type CheckResult } from './logic';
import styles from './try.module.css';

const EXAMPLES: { label: string; flips: number[] }[] = [
  { label: 'Flip one bit', flips: [3] },
  { label: 'Flip two bits, two apart', flips: [2, 4] },
  { label: 'Flip two bits, seven apart', flips: [0, 7] },
];

const BYTES = [0, 1] as const;

const WORD: Record<CheckResult, string> = {
  caught: 'caught',
  missed: 'not noticed',
};

function flipSummary(flips: number[]): string {
  if (flips.length === 0) {
    return 'No bit is flipped yet. Press a bit to flip it, or pick an example.';
  }
  if (flips.length === 1) return `1 bit flipped: bit ${String(flips[0])}.`;
  return `${String(flips.length)} bits flipped: bits ${flips.join(', ')}.`;
}

/**
 * Try it: "Flip a bit". Sixteen bits can each be flipped, and three verdict
 * lines come from `compareChecks`.
 */
export function BitFlipper() {
  const [flips, setFlips] = useState<number[]>([]);
  const result = compareChecks(TRY_MESSAGE, flips);
  const lines = [
    ['Parity (1 extra bit)', result.parity],
    ['Internet checksum (16 bits)', result.checksum],
    ['CRC with generator 1011 (3 bits)', result.crc],
  ] as const;
  const missed = lines.filter(([, r]) => r === 'missed').map(([n]) => n);

  function toggle(i: number) {
    setFlips((prev) =>
      prev.includes(i)
        ? prev.filter((x) => x !== i)
        : [...prev, i].sort((a, b) => a - b),
    );
  }

  return (
    <div className={styles.tryIt}>
      <h3 className={styles.title}>Flip a bit</h3>
      <p>
        The message is 16 bits, two bytes. Its parity bit, checksum and CRC were
        worked out before the damage. Press a bit to let noise flip it, and see
        which check notices. Bit 0 is the leftmost.
      </p>

      {BYTES.map((b) => (
        <div
          key={b}
          role="group"
          aria-label={`Byte ${String(b + 1)}, bits ${String(b * 8)} to ${String(b * 8 + 7)}`}
          className={styles.byte}
        >
          {Array.from({ length: 8 }, (_, k) => b * 8 + k).map((i) => {
            const flipped = flips.includes(i);
            const original = TRY_MESSAGE.charAt(i);
            const current = flipped ? (original === '1' ? '0' : '1') : original;
            return (
              <button
                key={i}
                type="button"
                className={cx(styles.bit, flipped && styles.flipped)}
                aria-label={`Bit ${String(i)}, currently ${current}`}
                onClick={() => {
                  toggle(i);
                }}
              >
                <span className={styles.index} aria-hidden="true">
                  {i}
                </span>
                <span aria-hidden="true">{current}</span>
              </button>
            );
          })}
        </div>
      ))}

      <div className={styles.presets}>
        {EXAMPLES.map((e) => (
          <button
            key={e.label}
            type="button"
            onClick={() => {
              setFlips(e.flips);
            }}
          >
            {e.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setFlips([]);
          }}
        >
          Reset
        </button>
      </div>

      <div role="status" className={styles.result}>
        <p className={styles.verdict}>{flipSummary(flips)}</p>
        {flips.length === 0 ? null : (
          <>
            <ul className={styles.facts}>
              {lines.map(([name, r]) => (
                <li key={name}>
                  {name}: <strong>{WORD[r]}</strong>
                </li>
              ))}
            </ul>
            <p>
              {missed.length === 0
                ? 'All three checks notice this damage.'
                : `Not noticed by: ${missed.join(', ')}.`}
            </p>
          </>
        )}
      </div>
      <p className={styles.caveat}>
        With one 16-bit word the checksum catches any change, so its blind spot
        does not show here: it needs two words that swap places, as in section
        3. A CRC with only 3 check bits is a teaching size. Ethernet uses 32.
      </p>
    </div>
  );
}
