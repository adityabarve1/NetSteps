import styles from './lesson.module.css';

/** "Why it matters": where NAT shows up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        NAT is running in almost every home and office network you will use, and
        it explains many things that otherwise look strange.
      </p>
      <ul>
        <li>
          <strong>At home.</strong> Your phone, laptop and TV all share one
          public address, and your router keeps the table that sends each reply
          to the right one.
        </li>
        <li>
          <strong>Why two addresses.</strong> Your computer shows a private
          address and a &ldquo;what is my IP&rdquo; page shows another. The
          difference is NAT.
        </li>
        <li>
          <strong>Hosting and games.</strong> A server at home, or a game that
          asks for &ldquo;open NAT&rdquo;, depends on port forwarding or on a
          router that lets the right packets in.
        </li>
        <li>
          <strong>Providers.</strong> When addresses are scarce, a provider may
          put your whole home behind its own NAT (CGNAT), which is why a
          router&rsquo;s outside address can start with 100.64.
        </li>
        <li>
          <strong>Security thinking.</strong> NAT drops packets that have no
          row, but that is a side effect, not a firewall. Knowing the difference
          helps you judge what is really protecting a network.
        </li>
        <li>
          <strong>Troubleshooting.</strong> When a device works inside but not
          outside, you now know four places to look: gateway, default route, NAT
          and the table.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'NAT',
    what: 'A router rewrites addresses in packets that cross it',
    example: '192.168.1.10 becomes 198.51.100.7',
  },
  {
    term: 'NAPT (PAT)',
    what: 'NAT that also rewrites ports, so many devices share one address',
    example: '51000 becomes 49152',
  },
  {
    term: 'Inside address',
    what: 'The private address of a device behind the router',
    example: '192.168.1.10',
  },
  {
    term: 'Outside address',
    what: 'The router\u2019s address on the internet side',
    example: '198.51.100.7',
  },
  {
    term: 'Translation table',
    what: 'One row per connection: inside, outside and remote',
    example: '192.168.1.10:51000, 198.51.100.7:49152',
  },
  {
    term: 'Out and back',
    what: 'Outgoing: rewrite the source. Reply: rewrite the destination',
    example: 'The row is the link between them',
  },
  {
    term: 'No row, no entry',
    what: 'A packet with no row is dropped. It is not a firewall decision',
    example: 'Port 49200 with no row',
  },
  {
    term: 'Timeout',
    what: 'An idle row is removed (simulation values)',
    example: '60 s ping, 2 min UDP, 2 h 4 min TCP',
  },
  {
    term: 'Port forwarding',
    what: 'A fixed row a person writes so outsiders can reach one device',
    example: 'Outside 8080 to 192.168.1.10:80',
  },
  {
    term: 'CGNAT',
    what: 'A second NAT at the provider, using 100.64.0.0/10',
    example: 'Router outside address 100.64.12.9',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: NAT</caption>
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
