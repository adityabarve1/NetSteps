import styles from './lesson.module.css';

/** "Why it matters": where routers and routing tables show up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        Every packet that leaves your own network is forwarded by routers, and
        every one of them does what you watched in the simulation.
      </p>
      <ul>
        <li>
          <strong>At home.</strong> Your router has a default route that points
          at your provider. Everything that is not on your home network goes
          there.
        </li>
        <li>
          <strong>Fixing a connection.</strong> &ldquo;I can reach the printer
          but not the internet&rdquo; usually means a wrong or missing default
          gateway. You can now read the routing table and see why.
        </li>
        <li>
          <strong>Company networks.</strong> Offices, server rooms and branch
          sites are separate networks joined by routers, each with a table of
          routes.
        </li>
        <li>
          <strong>The internet.</strong> It is thousands of networks joined by
          routers. Each router only chooses the next hop, which is why no single
          machine has to know the whole map.
        </li>
        <li>
          <strong>Tools you will use.</strong> Ping and traceroute (lesson 3.8)
          show you the hops and the TTL values you saw here.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'Router',
    what: 'Joins networks; one interface per network',
    example: 'R1: 192.168.1.1 and 10.0.0.1',
  },
  {
    term: 'Default gateway',
    what: 'The router address a computer uses for anything off its network',
    example: '192.168.1.1',
  },
  {
    term: 'Routing table row',
    what: 'Destination network, next hop, exit interface, metric',
    example: '192.168.2.0/24 via 10.0.0.2',
  },
  {
    term: 'Connected route',
    what: 'Added by itself when an interface has an address and a cable',
    example: '192.168.1.0/24, no next hop',
  },
  {
    term: 'Static route',
    what: 'A row a person typed',
    example: '192.168.2.0/24 via 10.0.0.2',
  },
  {
    term: 'Default route',
    what: 'Matches every address; used when nothing else does',
    example: '0.0.0.0/0',
  },
  {
    term: 'Longest prefix wins',
    what: 'Among matching rows, the most specific one is used',
    example: '/24 beats /16 beats /8 beats /0',
  },
  {
    term: 'Each hop',
    what: 'A new frame: MAC addresses change, IP addresses stay',
    example: 'IPs 192.168.1.10 to 192.168.2.10 all the way',
  },
  {
    term: 'TTL',
    what: 'Lowered by one at each router; at zero the packet is dropped',
    example: '64, 63, 62',
  },
  {
    term: 'No matching row',
    what: 'The router drops the packet and usually sends an error back',
    example: 'Destination net unreachable',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: routers and routing tables</caption>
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
