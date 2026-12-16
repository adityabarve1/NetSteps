import styles from './lesson.module.css';

/** "Why it matters": where DHCP shows up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        DHCP runs every time a device joins a network, so you meet it far more
        often than you notice.
      </p>
      <ul>
        <li>
          <strong>At home.</strong> Your phone, laptop and TV get their
          addresses from the router when they join the Wi-Fi. When a device
          leaves, its lease usually runs out on its own.
        </li>
        <li>
          <strong>
            Why a device &ldquo;connects but has no internet&rdquo;.
          </strong>{' '}
          A 169.254.x.y address tells you at a glance that the DHCP exchange
          failed, before you look at anything else.
        </li>
        <li>
          <strong>Why addresses change.</strong> A device can get a different
          address after it has been away longer than its lease. That is why a
          fixed address or a reservation matters for printers and servers.
        </li>
        <li>
          <strong>In offices and schools.</strong> One server hands out
          addresses to thousands of devices across many networks through relays.
        </li>
        <li>
          <strong>Troubleshooting.</strong> You can now read an ipconfig or ip
          addr listing and say where the address came from, who gave it and when
          it ends.
        </li>
        <li>
          <strong>Security thinking.</strong> DHCP trusts whoever answers first.
          A second, unplanned server on a network can cause confusing faults,
          and attacks that abuse this are a topic for Level 7.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'DHCP',
    what: 'A server gives a device its settings automatically',
    example: 'Address, mask, gateway, DNS',
  },
  {
    term: 'DORA',
    what: 'The four messages, in order',
    example: 'Discover, Offer, Request, Acknowledge',
  },
  {
    term: 'Discover and Request',
    what: 'Broadcasts from the client, from 0.0.0.0',
    example: 'ff:ff:ff:ff:ff:ff, 255.255.255.255',
  },
  {
    term: 'Ports',
    what: 'DHCP travels in UDP',
    example: 'Client 68, server 67',
  },
  {
    term: 'Pool',
    what: 'The addresses the server may give out, both ends included',
    example: '192.168.1.100 to 192.168.1.101: 2 addresses',
  },
  {
    term: 'Lease',
    what: 'Permission to use an address for a set time',
    example: '600 s in the lab; the server chooses',
  },
  {
    term: 'T1',
    what: 'Renew with the server at 50 percent of the lease (default)',
    example: '8 h lease: 4 h',
  },
  {
    term: 'T2',
    what: 'Broadcast to any server at 87.5 percent (default)',
    example: '8 h lease: 7 h',
  },
  {
    term: 'Link-local',
    what: 'The address a client gives itself when nobody answers',
    example: '169.254.83.3',
  },
  {
    term: 'Relay',
    what: 'A router that carries DHCP to a server in another network',
    example: 'Broadcasts never cross a router alone',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: DHCP</caption>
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
