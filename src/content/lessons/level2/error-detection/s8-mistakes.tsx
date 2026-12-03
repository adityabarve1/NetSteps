import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'If the check passes, the data is certainly correct.',
    fact: 'A pass means no damage was found. Rare patterns of damage can slip past any check, because the check value is shorter than the data.',
  },
  {
    myth: 'Parity catches every error.',
    fact: 'Parity catches an odd number of flipped bits and misses an even number. Two flipped bits leave the count of 1s even.',
  },
  {
    myth: 'A CRC can repair the damage it finds.',
    fact: 'A CRC only detects. Repairing needs a correcting code, which uses many more extra bits.',
  },
  {
    myth: 'When Ethernet finds a damaged frame, it asks the sender to send it again.',
    fact: 'Ethernet drops the frame and says nothing. If the data still matters, a higher layer such as TCP notices the gap and asks again later.',
  },
  {
    myth: 'A CRC protects data from hackers.',
    fact: 'It does not. Anyone who changes the data can work out a new CRC and attach it. A CRC guards against accidents only.',
  },
  {
    myth: 'Every CRC catches every odd number of flipped bits.',
    fact: 'Only a generator with a special factor does that. The generator 1011 and the CRC-32 generator do not, so three flips can slip past.',
  },
  {
    myth: 'The IPv4 checksum protects the whole packet.',
    fact: 'It covers the header only. The data is protected by the TCP or UDP checksum, and each link adds its own CRC.',
  },
  {
    myth: 'Bit errors are common on modern networks.',
    fact: 'On a healthy link they are rare. Checks are cheap, so they are used everywhere, and the counters that record them are a hint when a cable or connector is failing.',
  },
];

/** Myth and Fact cards. */
export function CommonMistakes() {
  return (
    <ul className={styles.myths}>
      {MYTHS.map((m) => (
        <li key={m.myth}>
          <p>
            <span className={styles.label}>Myth:</span> {m.myth}
          </p>
          <p>
            <span className={styles.label}>Fact:</span> {m.fact}
          </p>
        </li>
      ))}
    </ul>
  );
}
