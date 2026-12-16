import { Term } from '@/content/components/Term';
import { BitGroups } from './BitGroups';
import styles from './lesson.module.css';

const PLACES = [128, 64, 32, 16, 8, 4, 2, 1] as const;

type Row = { value: string; bits: string; sum: string };

// Worked by hand; logic.test.ts checks every row against octetWorking.
const ROWS: Row[] = [
  { value: '192', bits: '11000000', sum: '128 + 64 = 192' },
  { value: '168', bits: '10101000', sum: '128 + 32 + 8 = 168' },
  { value: '1', bits: '00000001', sum: 'only the 1 place is set, so 1' },
  { value: '10', bits: '00001010', sum: '8 + 2 = 10' },
];

/** Section 3: binary to decimal by hand, and back. */
export function BinaryByHand() {
  return (
    <>
      <p>
        <Term id="binary">Binary</Term> is counting with only two digits. In
        ordinary numbers each place is worth ten times the one to its right: 1,
        10, 100. In binary each place is worth two times the one to its right.
        An octet has eight places, and from the left they are worth these
        numbers.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The eight places of an octet</caption>
          <thead>
            <tr>
              <th scope="col">Place</th>
              {PLACES.map((p) => (
                <th key={p} scope="col">
                  {p}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Octet 10101000</th>
              {PLACES.map((p, i) => (
                <td key={p} data-label={`Place ${String(p)}`}>
                  {'10101000'.charAt(i)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Binary to decimal: add the places that are set</h3>
      <p>
        Write the places above the bits. Wherever there is a 1, add that
        place&rsquo;s value. Ignore the 0s. For 10101000 the 1s are in the 128,
        32 and 8 places, so the number is 128 + 32 + 8 = 168.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The four octets of 192.168.1.10</caption>
          <thead>
            <tr>
              <th scope="col">Number</th>
              <th scope="col">Octet</th>
              <th scope="col">Working</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.value}>
                <th scope="row">{r.value}</th>
                <td data-label="Octet">
                  <BitGroups bits={r.bits} />
                </td>
                <td data-label="Working">{r.sum}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Decimal to binary: take the biggest place that fits</h3>
      <p>
        Go from the left. If the place fits in what is left, write 1 and
        subtract it. If not, write 0. Here is 168.
      </p>
      <ol className={styles.steps}>
        <li>128 fits in 168: write 1. Left over: 168 − 128 = 40.</li>
        <li>64 does not fit in 40: write 0.</li>
        <li>32 fits in 40: write 1. Left over: 40 − 32 = 8.</li>
        <li>16 does not fit in 8: write 0.</li>
        <li>8 fits in 8: write 1. Left over: 0.</li>
        <li>4, 2 and 1 do not fit in 0: write 0, 0 and 0.</li>
      </ol>
      <p>
        The bits, read from the top, are 10101000, the same octet as in the
        table. The practice lab asks you to do this and the other direction.
      </p>
    </>
  );
}

/** Go deeper: the numbers that appear again and again. */
export function FamiliarNumbersDeeper() {
  return (
    <>
      <p>
        Some numbers appear all the time in addresses and masks: 128, 192, 224,
        240, 248, 252, 254 and 255. They are the octets that begin with a run of
        1s and end with 0s.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Octets made of 1s followed by 0s</caption>
          <thead>
            <tr>
              <th scope="col">Octet</th>
              <th scope="col">Number</th>
              <th scope="col">Leading 1s</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['10000000', '128', '1'],
              ['11000000', '192', '2'],
              ['11100000', '224', '3'],
              ['11110000', '240', '4'],
              ['11111000', '248', '5'],
              ['11111100', '252', '6'],
              ['11111110', '254', '7'],
              ['11111111', '255', '8'],
            ].map(([bits, n, ones]) => (
              <tr key={n}>
                <th scope="row">{bits}</th>
                <td data-label="Number">{n}</td>
                <td data-label="Leading 1s">{ones}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Lesson 3.2 uses them to write masks. Learning this short list now saves
        a lot of binary work later.
      </p>
    </>
  );
}
