import styles from './lesson.module.css';
import { Ipv6Text } from './Ipv6Text';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'IPv6 has no private addresses.',
    fact: 'Unique local addresses (fc00::/7, in practice fd...) are meant for use inside one site and are not expected to be routed on the global internet. Link-local addresses stay on one link.',
  },
  {
    myth: 'The :: can appear as many times as you like.',
    fact: 'It may appear once. Two of them leave the number of zero groups unknown.',
  },
  {
    myth: 'You can write :: for a single group of zeros.',
    fact: 'RFC 5952 says :: must not be used for a single zero group. Write 0 instead.',
  },
  {
    myth: 'IPv6 is automatically faster.',
    fact: 'The fixed header is simpler, but the speed you get depends on the links, the routes and the servers. Moving to IPv6 does not raise your bandwidth.',
  },
  {
    myth: 'IPv6 removes the need for a firewall.',
    fact: 'Enough addresses for every device does not mean every device should be reachable. A firewall decides what may come in, in IPv6 as in IPv4.',
  },
  {
    myth: 'An address that starts with 2001:db8 works on the internet.',
    fact: 'It is the documentation prefix. It is kept for examples, so real traffic never uses it.',
  },
  {
    myth: 'Every IPv6 address shows the MAC address of the device.',
    fact: 'Only EUI-64 identifiers do. Many systems use random or stable-private identifiers instead.',
  },
];

/** Section 7: common mistakes and myths. */
export function CommonMistakes() {
  return (
    <>
      <p>
        These are the misunderstandings that come up most often when people
        learn IPv6.
      </p>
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

/** Go deeper: reading an address you have never seen. */
export function ReadingChecklistDeeper() {
  return (
    <>
      <p>When you meet an address, ask these questions in order.</p>
      <ol className={styles.steps}>
        <li>
          Is it valid? Eight groups of at most four hex digits, or fewer with
          one <span className={styles.command}>::</span>.
        </li>
        <li>
          What do the first bits say? <Ipv6Text text="fe80" /> means link-local,{' '}
          <span className={styles.command}>fd</span> unique local,{' '}
          <span className={styles.command}>ff</span> multicast, and 2 or 3 a
          global unicast address.
        </li>
        <li>
          Where does the subnet end? In an ordinary subnet the first 64 bits are
          the prefix.
        </li>
        <li>
          Does the last half look like a MAC address with{' '}
          <span className={styles.command}>ff:fe</span> in the middle? Then it
          probably came from EUI-64.
        </li>
      </ol>
    </>
  );
}
