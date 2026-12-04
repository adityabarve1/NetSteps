import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { what: string; received: string; ones: string; verdict: string };

// All rows are for the word 10110010: the data 1011001 and an even parity bit 0.
const ROWS: Row[] = [
  {
    what: 'Nothing flipped',
    received: '10110010',
    ones: '4 (even)',
    verdict: 'Looks fine. It is fine.',
  },
  {
    what: 'Bit 3 flipped',
    received: '10100010',
    ones: '3 (odd)',
    verdict: 'Error found',
  },
  {
    what: 'Bits 0 and 1 flipped',
    received: '01110010',
    ones: '4 (even)',
    verdict: 'Looks fine, but it is damaged',
  },
  {
    what: 'Bits 0, 1 and 2 flipped',
    received: '01010010',
    ones: '3 (odd)',
    verdict: 'Error found',
  },
];

/** Section 2: parity. */
export function ParityBit() {
  return (
    <>
      <p>
        The simplest check adds one bit. A{' '}
        <Term id="parity-bit">parity bit</Term> is chosen so that the number of
        1s in the whole word, parity bit included, always comes out even or
        always comes out odd. With <Term id="even-parity">even parity</Term> the
        total must be even. With <Term id="odd-parity">odd parity</Term> it must
        be odd.
      </p>

      <h3>A worked example</h3>
      <p>
        The sender wants to send the 7 data bits{' '}
        <span className={styles.bits}>1011001</span> with even parity.
      </p>
      <ol className={styles.steps}>
        <li>
          Count the 1s in <span className={styles.bits}>1011001</span>. There
          are four.
        </li>
        <li>Four is already even, so the parity bit is 0.</li>
        <li>
          The sender transmits <span className={styles.bits}>10110010</span>:
          the data, then the parity bit.
        </li>
      </ol>
      <p>
        With odd parity the same data would need a parity bit of 1, because four
        is even and one more 1 makes five, which is odd. The sender would send{' '}
        <span className={styles.bits}>10110011</span>.
      </p>
      <p>
        The receiver counts the 1s in what arrived. If the count is even, the
        word passes. If it is odd, at least one bit was flipped.
      </p>

      <h3>What parity catches and what it misses</h3>
      <p>
        One flipped bit changes the count of 1s by exactly one, so the count
        turns odd, and the receiver sees it. Two flipped bits change the count
        by two, or by zero, so the count stays even and parity sees nothing.
        This is the rule to remember:
      </p>
      <p className={styles.note}>
        Parity catches every damage that flips an <strong>odd</strong> number of
        bits and misses every damage that flips an <strong>even</strong> number
        of bits.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>
            The word 10110010 (even parity) after different damage
          </caption>
          <thead>
            <tr>
              <th scope="col">Damage</th>
              <th scope="col">Received</th>
              <th scope="col">Count of 1s</th>
              <th scope="col">What the receiver decides</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.what}>
                <th scope="row">{r.what}</th>
                <td data-label="Received">
                  <span className={styles.bits}>{r.received}</span>
                </td>
                <td data-label="Count of 1s">{r.ones}</td>
                <td data-label="What the receiver decides">{r.verdict}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        The last row shows the other half of the rule: three flipped bits is an
        odd number, so parity catches it. Notice what parity does not say. It
        cannot tell which bit is wrong, or how many, only that the count of 1s
        is wrong. The receiver can detect the damage but cannot repair it.
      </p>
    </>
  );
}

/** Go deeper: parity in two directions. */
export function TwoDimensionalDeeper() {
  return (
    <>
      <p>
        Parity can do more when the bits are laid out in a grid. Give every row
        its own parity bit, and every column too. One flipped bit then breaks
        exactly one row and one column, and where they cross is the bit that
        changed. The receiver can flip it back. That is error correction, built
        from nothing but parity.
      </p>
      <p>
        The grid still has limits. Four flipped bits at the corners of a
        rectangle leave every row and column with an even count of changes, so
        nothing looks wrong. Real systems that need correction use stronger
        designs, such as the Hamming code in section 7.
      </p>
    </>
  );
}
