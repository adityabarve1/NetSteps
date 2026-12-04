import styles from './lesson.module.css';

/** "Why it matters": where ARP shows up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        You will almost never type an ARP command, and you rely on ARP all day.
        Every first message to a device on your own network starts with it.
      </p>
      <ul>
        <li>
          <strong>Every local connection.</strong> Printing, casting to a
          screen, opening a file on a home server, pinging the router: each one
          needs a MAC address first, and ARP finds it.
        </li>
        <li>
          <strong>Fault finding.</strong> &ldquo;Destination host
          unreachable&rdquo; for a local address points to an ARP problem, and a
          &ldquo;Request timed out&rdquo; points to something after it. Reading
          the ARP cache tells you which one you have.
        </li>
        <li>
          <strong>Address clashes.</strong> Two devices with the same address
          show up as a MAC address that keeps changing in the cache.
        </li>
        <li>
          <strong>Security.</strong> Because ARP trusts every answer, it is a
          classic example of a protocol built for a friendlier time. The
          security level comes back to it.
        </li>
        <li>
          <strong>The next lessons.</strong> Level 3 adds routers, which are why
          a computer asks for its gateway&rsquo;s MAC address. The next lesson
          in this level looks at how a damaged frame is noticed.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'ARP',
    what: 'Turns an IP address on the local network into a MAC address',
    example: 'Who has 192.168.1.20?',
  },
  {
    term: 'ARP request',
    what: 'A broadcast question. Sender fields filled in, target MAC all zeros',
    example: 'Frame to FF-FF-FF-FF-FF-FF, EtherType 0x0806',
  },
  {
    term: 'ARP reply',
    what: 'The answer, sent to the asker only',
    example: '192.168.1.20 is at 00-00-5E-00-53-02',
  },
  {
    term: 'ARP cache',
    what: 'Answers kept for a while, so the question is not repeated',
    example: 'Windows: arp -a. Linux: ip neigh',
  },
  {
    term: 'Who learns',
    what: 'The asker from the reply, the target from the request. Others only refresh entries they have',
    example: 'PC3 hears the question and keeps nothing',
  },
  {
    term: 'Far address',
    what: 'ARP asks for the default gateway, not the far computer',
    example: 'Ping 203.0.113.5: ask for 192.168.1.1',
  },
  {
    term: 'Two failures',
    what: 'No ARP answer: Destination host unreachable. Frame sent, no reply: Request timed out',
    example: 'An unused address, and a stale entry',
  },
  {
    term: 'Gratuitous ARP and probe',
    what: 'An announcement of my own address, and a check that an address is free',
    example: 'Sender 0.0.0.0 is a probe',
  },
  {
    term: 'IPv6',
    what: 'Does the same job with the Neighbor Discovery Protocol, not ARP',
    example: 'NDP runs on ICMPv6',
  },
  {
    term: 'Trust',
    what: 'ARP has no check, so a false reply can work. This is ARP spoofing',
    example: 'Covered in the security level',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: ARP</caption>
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
