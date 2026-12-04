import styles from './lesson.module.css';

/** "Why it matters": where Ethernet and MAC addresses show up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        MAC addresses and frames sit under almost everything you do on a local
        network. Knowing them helps you read the screens you meet.
      </p>
      <ul>
        <li>
          <strong>Your router&rsquo;s device list.</strong> It shows each
          connected device by its MAC address, sometimes with a name. Now you
          can tell a real address from a random one.
        </li>
        <li>
          <strong>Troubleshooting.</strong> Two devices with the same MAC
          address on one network cause odd drops. Knowing what a MAC address is,
          and where it is written, helps you find the clash.
        </li>
        <li>
          <strong>Reserved addresses.</strong> A router can hand the same IP
          address to the same device every time by matching its MAC address. A
          random address can break that match.
        </li>
        <li>
          <strong>Privacy.</strong> A fixed MAC address lets a network follow a
          device from place to place. That is why phones and laptops now use
          random ones on Wi-Fi.
        </li>
        <li>
          <strong>Streaming and discovery.</strong> Multicast is how a device
          finds a printer or a speaker on your network, without sending to
          everyone.
        </li>
        <li>
          <strong>The rest of this level.</strong> Switches learn MAC addresses.
          ARP asks for them. The check value at the end of the frame guards the
          whole thing.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'MAC address',
    what: '48 bits, six octets, written as 12 hex digits',
    example: '00-00-5E-00-53-01',
  },
  {
    term: 'Written as',
    what: 'The same address in different styles',
    example: 'Windows 00-00-5E-00-53-01, Linux 00:00:5e:00:53:01',
  },
  {
    term: 'OUI',
    what: 'The first three octets: the organisation that was given the block',
    example: '00-00-5E',
  },
  {
    term: 'Flag bits',
    what: 'In the first octet: last bit I/G (1 = group), next U/L (1 = set by software)',
    example: 'DA = 11011010: unicast, local',
  },
  {
    term: 'Broadcast',
    what: 'All ones: every adapter on the local network accepts',
    example: 'FF-FF-FF-FF-FF-FF',
  },
  {
    term: 'Multicast',
    what: 'A group address: only adapters that joined accept',
    example: '01-00-5E-00-00-FB',
  },
  {
    term: 'Frame fields',
    what: 'Destination 6, source 6, type 2, data, FCS 4',
    example: 'Header 14 + data + 4',
  },
  {
    term: 'Frame size',
    what: 'Data is 46 to 1500 bytes, so a frame is 64 to 1518 bytes',
    example: '14 + 46 + 4 = 64',
  },
  {
    term: 'Sharing the wire',
    what: 'Shared cable: half duplex, CSMA/CD. Switched: full duplex, no collisions',
    example: 'A switch port has one device',
  },
  {
    term: 'MAC and IP',
    what: 'MAC for one link, replaced at each router. IP for the whole trip',
    example: 'PC1 to server: new MACs at the router',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: Ethernet and MAC addresses</caption>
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
