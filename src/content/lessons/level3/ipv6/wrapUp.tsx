import styles from './lesson.module.css';
import { Ipv6Text } from './Ipv6Text';

/** "Why it matters": where IPv6 shows up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        IPv6 is already part of everyday networking, whether or not you have
        noticed it.
      </p>
      <ul>
        <li>
          <strong>Your own devices.</strong> Many computers and phones have an
          IPv6 link-local address right now, even on a network with no IPv6
          internet. You can find it in the real-computer exercise below.
        </li>
        <li>
          <strong>Network settings and logs.</strong> Router pages, firewall
          rules and server logs show IPv6 addresses. Reading them takes the
          shortening rules from this lesson.
        </li>
        <li>
          <strong>Troubleshooting.</strong> A site that works over IPv4 and not
          over IPv6, or the reverse, is a real kind of fault. Knowing which
          version a connection used is the first step.
        </li>
        <li>
          <strong>Jobs and exams.</strong> Network courses and certification
          exams ask you to shorten, expand and classify IPv6 addresses.
        </li>
        <li>
          <strong>Growth.</strong> New devices keep arriving. IPv6 is how the
          address supply keeps up.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string; addr?: boolean };

const ENTRIES: Entry[] = [
  {
    term: 'Size',
    what: '128 bits: eight groups of 16 bits, up to four hex digits each',
    example: '2001:db8:0:0:8:800:200c:417a',
    addr: true,
  },
  {
    term: 'Rule 1',
    what: 'Drop leading zeros in each group; lower case',
    example: '0db8 becomes db8',
  },
  {
    term: 'Rule 2',
    what: 'Replace the longest run of zero groups with ::, once only',
    example: '2001:db8::8:800:200c:417a',
    addr: true,
  },
  {
    term: 'Ties',
    what: 'Equal runs: shorten the first. Never use :: for one group',
    example: '2001:db8::1:0:0:1',
    addr: true,
  },
  {
    term: 'Link-local',
    what: 'On every interface; one link only',
    example: 'fe80::/10',
  },
  {
    term: 'Unique local',
    what: 'Private-style, inside one site',
    example: 'fc00::/7 (fd...)',
  },
  {
    term: 'Global unicast',
    what: 'Routed on the internet',
    example: '2000::/3',
  },
  {
    term: 'Documentation',
    what: 'For examples only',
    example: '2001:db8::/32',
  },
  {
    term: 'Halves',
    what: 'First 64 bits: prefix. Last 64 bits: interface identifier',
    example: '2001:db8:0:1 | 200:5eff:fe00:5301',
    addr: true,
  },
  {
    term: 'Not in IPv6',
    what: 'No broadcast and no ARP: multicast and NDP do those jobs',
    example: 'ff02::1 is all devices on the link',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: IPv6</caption>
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
              <td data-label="Example">
                {e.addr === true ? <Ipv6Text text={e.example} /> : e.example}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
