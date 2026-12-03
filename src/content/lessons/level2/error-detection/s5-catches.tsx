import styles from './lesson.module.css';

type Row = { damage: string; parity: string; checksum: string; crc: string };

const ROWS: Row[] = [
  {
    damage: 'One flipped bit',
    parity: 'Always caught',
    checksum: 'Always caught',
    crc: 'Always caught',
  },
  {
    damage: 'An odd number of flipped bits',
    parity: 'Always caught',
    checksum: 'Usually caught',
    crc: 'Usually caught, not always',
  },
  {
    damage: 'An even number of flipped bits',
    parity: 'Never caught',
    checksum: 'Usually caught',
    crc: 'Usually caught, not always',
  },
  {
    damage: 'A burst no longer than the check value',
    parity: 'Missed about half the time',
    checksum: 'Usually caught',
    crc: 'Always caught',
  },
  {
    damage: 'Words swapped around',
    parity: 'Never caught',
    checksum: 'Never caught',
    crc: 'Usually caught',
  },
];

/** Section 5: what a CRC catches and misses. */
export function CatchesAndMisses() {
  return (
    <>
      <p>
        The CRC check works on the <em>difference</em> between what was sent and
        what arrived. Write a 1 wherever a bit flipped and a 0 elsewhere. That
        is the error pattern. Because the sent codeword divides exactly, the
        receiver&rsquo;s remainder is the remainder of the error pattern alone.
        So the CRC notices every error pattern that does <em>not</em> divide
        exactly by the generator, and misses only the patterns that do.
      </p>

      <h3>What a CRC of r bits always catches</h3>
      <ul>
        <li>
          <strong>Every single flipped bit.</strong> A single 1 never divides
          exactly by a generator that ends in 1.
        </li>
        <li>
          <strong>Every burst of length r or less.</strong> A burst shorter than
          the generator cannot be a multiple of it. For the 3-bit check value of
          1011, that is every burst up to 3 bits long. A burst one bit longer is
          missed 1 time in 4 for this generator, and a longer random burst is
          missed about 1 time in 2<sup>3</sup>.
        </li>
        <li>
          <strong>Nearly everything else.</strong> A long, random-looking burst
          slips past with chance about 1 in 2<sup>r</sup>. With the 32-bit check
          of Ethernet that is about 1 in 4.3 billion.
        </li>
      </ul>

      <h3>What a CRC can miss: the two flipped bits that cancel</h3>
      <p>
        In the simulation, flipping bits 0 and 7 left a remainder of 000.
        Reading the error pattern as a polynomial, it is x<sup>16</sup> + x
        <sup>9</sup> = x<sup>9</sup>(x<sup>7</sup> + 1), and the generator x
        <sup>3</sup> + x + 1 divides x<sup>7</sup> + 1 exactly. So two flips
        that are 7 places apart, or 14, or any multiple of 7, are invisible to
        this generator. In the try-it you can find all of the 11 such pairs in a
        16-bit message.
      </p>
      <p>
        A bigger generator pushes these coincidences much further away: for 1011
        they repeat every 7 bits, and a 32-bit generator is chosen so that they
        are far longer than an Ethernet frame. That is why real systems use long
        generators that were picked on purpose.
      </p>

      <h3>The odd-number rule belongs to parity, not to every CRC</h3>
      <p>
        Parity catches <em>every</em> odd number of flips. A CRC does not
        promise that. Three flips at positions 2, 4 and 5 of the codeword in the
        simulation make the error pattern 1011, which is the generator itself.
        It divides exactly and passes unseen. A generator catches every odd
        number of flips only if it has a special factor, x + 1. Neither 1011 nor
        the generator of Ethernet has it.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>
            What each check catches, for a message that is a few words long
          </caption>
          <thead>
            <tr>
              <th scope="col">Damage</th>
              <th scope="col">Parity bit</th>
              <th scope="col">Internet checksum</th>
              <th scope="col">CRC</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.damage}>
                <th scope="row">{r.damage}</th>
                <td data-label="Parity bit">{r.parity}</td>
                <td data-label="Internet checksum">{r.checksum}</td>
                <td data-label="CRC">{r.crc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        &ldquo;Usually caught&rdquo; means missed only for rare patterns. None
        of the three can promise that every damage is caught, because the check
        value is shorter than the data.
      </p>
    </>
  );
}

/** Go deeper: the CRC-32 of Ethernet. */
export function Crc32Deeper() {
  return (
    <>
      <p>
        Ethernet, Wi-Fi, ZIP files and PNG images use the same 32-bit CRC. Its
        generator, written in hex, is 0x04C11DB7 (a 33-bit pattern whose leading
        1 is not written), and the standard also fixes the details: the bits of
        each byte go in lowest bit first, the working value starts as all ones,
        and the result is flipped at the end. Every device follows them, so
        every device agrees.
      </p>
      <p>
        There is a standard test: the CRC-32 of the nine ASCII characters{' '}
        <span className={styles.bits}>123456789</span> is{' '}
        <strong>0xCBF43926</strong>. Any correct implementation gives that
        value, and the code behind this lesson is checked against it. The CRC
        value of an empty message is 0.
      </p>
    </>
  );
}
