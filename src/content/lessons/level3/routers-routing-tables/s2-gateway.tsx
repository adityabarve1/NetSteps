import { Term } from '@/content/components/Term';
import { parseIPv4, parseMask, sameSubnet } from '@/netcore/ipv4';
import { HOP_NET } from './labNet';
import styles from './lesson.module.css';

const PC1 = HOP_NET.devices.find((d) => d.id === 'pc1');
const OWN_IP = parseIPv4(PC1?.ip ?? '') ?? 0;
const OWN_MASK = parseMask(PC1?.mask ?? '') ?? 0;

type Case = { destination: string; who: string };

const CASES: Case[] = [
  { destination: '192.168.1.20', who: 'the destination itself' },
  { destination: '192.168.2.10', who: 'the default gateway, 192.168.1.1' },
];

/** Section 2: the default gateway, revisited. */
export function GatewayRevisited() {
  return (
    <>
      <p>
        A computer does not know the way to every network. It knows one thing:
        is the destination on my own network, or not? It answers by comparing
        the destination with its own address and mask, the test from lesson 3.2.
        If the destination is on its own network, it sends the frame to the
        destination directly. If not, it hands the packet to its{' '}
        <Term id="default-gateway">default gateway</Term>: the address of a
        router on its own network.
      </p>
      <p>
        PC1 has the address {PC1?.ip}/24 and the gateway {PC1?.gateway}. Here is
        what it decides for two destinations.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>What PC1 decides, using its mask {PC1?.mask}</caption>
          <thead>
            <tr>
              <th scope="col">Destination IP</th>
              <th scope="col">On PC1&rsquo;s own network?</th>
              <th scope="col">PC1 sends the frame to</th>
            </tr>
          </thead>
          <tbody>
            {CASES.map((c) => (
              <tr key={c.destination}>
                <th scope="row">{c.destination}</th>
                <td data-label="On PC1’s own network?">
                  {sameSubnet(OWN_IP, parseIPv4(c.destination) ?? 0, OWN_MASK)
                    ? 'Yes'
                    : 'No'}
                </td>
                <td data-label="PC1 sends the frame to">{c.who}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Which MAC address goes on the frame?</h3>
      <p>
        This is the part that surprises people. When PC1 sends to the far
        computer, the frame is addressed to the <em>router&rsquo;s</em> MAC
        address, not the far computer&rsquo;s. The packet inside still carries
        the far computer&rsquo;s IP address as its destination. So the{' '}
        <Term id="arp">ARP</Term> you met in Level 2 asks for the
        gateway&rsquo;s MAC address ({PC1?.gateway}), never for a MAC address on
        the other network. PC1 could not get that one anyway, because an ARP
        request stays on its own network.
      </p>
      <p>
        So the frame has two destinations in a way: the MAC address says who
        should take the frame off this cable next, and the IP address says where
        the packet is going in the end.
      </p>
    </>
  );
}

/** Go deeper: proxy ARP. */
export function ProxyArpDeeper() {
  return (
    <>
      <p>
        Some routers can answer an ARP request for an address that is not on the
        local network, using their own MAC address. This is{' '}
        <Term id="proxy-arp">proxy ARP</Term>. A computer whose mask is too big
        then still gets its off-network traffic to the router, without knowing
        it. A computer with no gateway at all usually fails at once with
        &ldquo;network unreachable&rdquo;, because it has no row to use.
      </p>
      <p>
        In this simulation proxy ARP is off. A computer whose mask is too big
        decides that a far address is on its own network, sends an ARP request
        for it, and gets no answer. The practice terminal then shows
        &ldquo;Destination host unreachable&rdquo;. Fixing the mask fixes the
        problem. Real routers differ: some have it on and some have it off. It
        can hide a wrong mask or a missing gateway, so it is better to set both
        correctly.
      </p>
    </>
  );
}
