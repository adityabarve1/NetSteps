import styles from './lesson.module.css';

/** "Why it matters": where error detection shows up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        You will rarely see a check value, and that is the point: they work in
        the background on every link. Knowing them explains several things you
        do meet.
      </p>
      <ul>
        <li>
          <strong>Downloads that arrive intact.</strong> Every frame of a
          download carries a CRC, and TCP adds a checksum, so damage on the way
          is found and the data is sent again before you notice.
        </li>
        <li>
          <strong>Files with their own check.</strong> ZIP and PNG files carry a
          CRC-32 too, so a program can tell that a file was damaged on a disk or
          in a copy.
        </li>
        <li>
          <strong>Troubleshooting a slow or flaky link.</strong> A rising count
          of frames dropped for a bad FCS is a classic sign of a bad cable or
          connector.
        </li>
        <li>
          <strong>Reading other lessons.</strong> The FCS at the end of the
          Ethernet frame and the checksum field in the IP header are now fields
          you know how to work out.
        </li>
        <li>
          <strong>Knowing what a check is not.</strong> It does not repair, and
          it does not stop an attacker. Security tools and correcting codes
          exist for those jobs.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'Bit error',
    what: 'A bit that arrived flipped, usually because of noise',
    example: '0 sent, 1 received',
  },
  {
    term: 'Parity bit',
    what: 'One extra bit that makes the count of 1s even (or odd)',
    example: '1011001 gets 0 (even)',
  },
  {
    term: 'Parity catches',
    what: 'Any odd number of flipped bits; misses every even number',
    example: 'Two flips go unseen',
  },
  {
    term: 'Internet checksum',
    what: '16-bit words added with the carry folded in, then flipped',
    example: '00 01 f2 03 f4 f5 f6 f7 gives 0x220D',
  },
  {
    term: 'Checksum weakness',
    what: 'A sum ignores order, so swapped words look fine',
    example: '0001 f203 and f203 0001 both give 0x0DFB',
  },
  {
    term: 'CRC',
    what: 'Divide the data by a generator with XOR; the remainder is the check',
    example: '11010011101100 / 1011 gives 100',
  },
  {
    term: 'Receiver rule',
    what: 'Divide the whole codeword; a remainder of 0 means no error found',
    example: '000 good, 101 damaged',
  },
  {
    term: 'CRC catches',
    what: 'Every single flip and every burst up to the check length',
    example: 'A 3-bit CRC: bursts up to 3 bits',
  },
  {
    term: 'CRC misses',
    what: 'Error patterns that the generator divides exactly',
    example: 'Flips 7 apart with 1011',
  },
  {
    term: 'Where used',
    what: 'Ethernet and Wi-Fi FCS: CRC-32. IPv4, TCP and UDP: Internet checksum',
    example: 'CRC-32 of 123456789 is 0xCBF43926',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: error detection</caption>
        <thead>
          <tr>
            <th scope="col">Term</th>
            <th scope="col">What it is</th>
            <th scope="col">Example</th>
          </tr>
        </thead>
        <tbody>
          {ENTRIES.map((e) => (
            <tr key={e.term}>
              <th scope="row">{e.term}</th>
              <td data-label="What it is">{e.what}</td>
              <td data-label="Example">{e.example}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
