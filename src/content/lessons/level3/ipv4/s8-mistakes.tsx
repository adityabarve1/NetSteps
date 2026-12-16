import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'An IP address is a permanent name for a device.',
    fact: 'It belongs to a connection to one network. A DHCP address can change, and moving to another network gives a new one.',
  },
  {
    myth: 'Any number from 0 to 999 can appear in an address.',
    fact: 'Each number is one octet, so it is from 0 to 255. An address such as 192.168.1.256 does not exist.',
  },
  {
    myth: 'The private addresses run from 172.16 to 172.255.',
    fact: 'The private block ends at 172.31.255.255. The address 172.32.0.1 is public.',
  },
  {
    myth: 'A private address is secret, or cannot be used on a network connected to the internet.',
    fact: 'Private addresses are allowed on networks that reach the internet, and your home uses one. They are only not routed across the internet, so millions of networks reuse them.',
  },
  {
    myth: 'There are exactly 4 billion IPv4 addresses.',
    fact: 'There are 4,294,967,296, which is 2 to the power 32. About one address in seven is reserved or private.',
  },
  {
    myth: 'An IP address tells you exactly where a person lives.',
    fact: 'It names a network connection. Location lists are guesses, and with provider NAT one public address can serve many homes.',
  },
  {
    myth: 'Only 127.0.0.1 is the loopback address.',
    fact: 'The whole block 127.0.0.0/8 is loopback. 127.0.0.1 is only the one everyone uses.',
  },
];

/** Section 8: common mistakes and myths. */
export function CommonMistakes() {
  return (
    <>
      <p>These are mistakes that learners and even experienced people make.</p>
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
    </>
  );
}
