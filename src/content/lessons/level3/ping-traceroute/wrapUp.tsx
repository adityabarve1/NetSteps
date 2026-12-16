import styles from './lesson.module.css';

/** "Why it matters": where ping and traceroute show up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        Ping and traceroute are the first two tools almost every person who
        looks after a network reaches for, and you can use them today.
      </p>
      <ul>
        <li>
          <strong>&ldquo;The internet is down.&rdquo;</strong> Ping your router,
          then a far address. The first step that fails tells you whether the
          fault is your computer, your router or your provider.
        </li>
        <li>
          <strong>Telling your provider.</strong> A traceroute that stops at the
          same router every time is a precise report that a support person can
          act on.
        </li>
        <li>
          <strong>Slow connections.</strong> A trace shows where the time is
          spent, with the warning that middle rows are not the delay to the end.
        </li>
        <li>
          <strong>Building a network.</strong> After you add a router, a gateway
          or a route, a ping through it is the quickest test that the change
          works in both directions.
        </li>
        <li>
          <strong>Level 4 and later.</strong> You will meet the same messages
          again when routers learn their own tables, and when firewalls decide
          which ICMP to allow.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'ping',
    what: 'Sends an ICMP echo request and waits for an echo reply',
    example: 'ping 192.168.2.10',
  },
  {
    term: 'Echo request and reply',
    what: 'The two ICMP messages ping uses',
    example: 'type 8 code 0, type 0 code 0',
  },
  {
    term: 'Round-trip time',
    what: 'From sending the request to receiving the reply',
    example: 'time=3ms',
  },
  {
    term: 'TTL',
    what: 'Lowered by one at each router; at zero the packet is dropped',
    example: '64, 63, 62',
  },
  {
    term: 'Time exceeded',
    what: 'The ICMP message a router sends when it drops a packet for TTL',
    example: 'type 11, code 0',
  },
  {
    term: 'Destination unreachable',
    what: 'The ICMP message for a network, host or port that cannot be reached',
    example: 'type 3, code 0, 1 or 3',
  },
  {
    term: 'traceroute',
    what: 'Probes with TTL 1, 2, 3 and so on; each router that drops one reports itself',
    example: 'tracert 192.168.2.10',
  },
  {
    term: 'Set the TTL',
    what: 'Windows -i, Linux -t, macOS -m',
    example: 'ping -i 1 address',
  },
  {
    term: 'Row of stars',
    what: 'No answer came back; the cause is not shown',
    example: '* * *',
  },
  {
    term: 'Who sent the line',
    what: 'The address in the line: the target, a router or your own computer',
    example: 'Reply from 192.168.1.1',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: ping and traceroute</caption>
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
