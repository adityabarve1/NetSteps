import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { property: string; mac: string; ip: string };

const ROWS: Row[] = [
  {
    property: 'Length',
    mac: '48 bits',
    ip: '32 bits for IPv4',
  },
  {
    property: 'Written as',
    mac: 'Six pairs of hex digits',
    ip: 'Four decimal numbers',
  },
  {
    property: 'Names',
    mac: 'One network adapter',
    ip: 'A place on a network',
  },
  {
    property: 'Reaches',
    mac: 'The next device on this one link',
    ip: 'Across many networks',
  },
  {
    property: 'At each router',
    mac: 'Replaced with new ones',
    ip: 'Stays the same for the whole trip, apart from address translation',
  },
];

/** Section 7: why a device has both a MAC address and an IP address. */
export function MacAndIp() {
  return (
    <>
      <p>
        Your computer has a MAC address and an{' '}
        <Term id="ip-address">IP address</Term>. They do different jobs, so it
        needs both.
      </p>
      <p>
        The MAC address is for one hop. It tells the next device on the same
        link which frame is for it. The IP address is for the whole trip. It
        says which network and which computer the data is finally for.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>MAC address and IP address side by side</caption>
          <thead>
            <tr>
              <th scope="col">Property</th>
              <th scope="col">MAC address</th>
              <th scope="col">IP address</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.property}>
                <th scope="row">{r.property}</th>
                <td data-label="MAC address">{r.mac}</td>
                <td data-label="IP address">{r.ip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>One trip, three pairs of addresses</h3>
      <p>
        PC1, at 192.168.1.23, sends data to a web server at 192.0.2.10, through
        a <Term id="router">router</Term>. The IP packet carries 192.168.1.23
        and 192.0.2.10 from start to end. The frames around it are different on
        each link.
      </p>
      <ul>
        <li>
          On PC1&rsquo;s own network, the frame goes from PC1&rsquo;s MAC
          address to the router&rsquo;s MAC address.
        </li>
        <li>
          The router removes that frame, reads the IP address and builds a new
          frame for the next link, with the router&rsquo;s MAC address as the
          source.
        </li>
        <li>
          On the last link, the frame goes from the last router&rsquo;s MAC
          address to the server&rsquo;s MAC address.
        </li>
      </ul>
      <p>
        So the MAC address of PC1 is never seen beyond the first router. That is
        also why a website cannot read your MAC address from your traffic.
      </p>
      <p>
        One question is left. PC1 knows an IP address, but a frame needs a MAC
        address. How does it find the one that goes with the other? A later
        lesson in this level, on <Term id="arp">ARP</Term>, answers that.
      </p>
    </>
  );
}

/** Go deeper: IPv6 and the MAC address. */
export function Ipv6Deeper() {
  return (
    <>
      <p>
        IPv6, the newer version of IP, can build part of an address from the MAC
        address. The older method, called modified EUI-64, puts the bytes FF-FE
        in the middle of the MAC address and flips the U/L bit. The address
        00-00-5E-00-53-01 becomes 02-00-5E-FF-FE-00-53-01.
      </p>
      <p>
        This leaks the MAC address to every network you visit, so modern systems
        usually build a random or stable private value instead. IPv6 also finds
        MAC addresses with a different protocol, Neighbor Discovery, in place of
        ARP. A later level covers IPv6.
      </p>
    </>
  );
}
