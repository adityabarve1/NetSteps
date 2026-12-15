import { Term } from '@/content/components/Term';
import { headerChecksumAtTtl, incrementalChecksum } from './header';
import { HOP_DESTINATION, hopSteps } from './logic';
import styles from './lesson.module.css';
import { HopSim } from './sim';

const FRAMES = hopSteps().flatMap((s, i) =>
  s.frame === null || s.link === null ? [] : [{ step: i + 1, frame: s.frame }],
);

/** Section 5: the trip of one packet, with the primary simulation. */
export function FollowingAPacket() {
  return (
    <>
      <p>
        Now follow one packet all the way. PC1 pings {HOP_DESTINATION}, which is
        PC2, on a network two routers away. A ping is an echo request (a small
        message that asks &ldquo;are you there?&rdquo;) carried by{' '}
        <Term id="icmp">ICMP</Term>. Each router makes its own decision, using
        only its own table. This is <Term id="hop-by-hop">hop-by-hop</Term>{' '}
        forwarding: no router knows the whole route, and each one only chooses
        the next hop.
      </p>
      <HopSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          The <strong>MAC addresses change at every router</strong>. Each router
          builds a new frame, with its own interface as the source and the next
          device as the destination. A frame never leaves its own cable.
        </li>
        <li>
          The <strong>IP addresses stay the same</strong>,{' '}
          {FRAMES[0]?.frame.srcIp} to {FRAMES[0]?.frame.dstIp}, on all three
          frames. Later, in the NAT lesson, you will see the one common case
          where a router changes them.
        </li>
        <li>
          The <Term id="ttl">TTL</Term> goes down by one at each router: 64,
          then 63, then 62. If it reaches 0 the packet is dropped, which stops a
          packet from circling forever.
        </li>
      </ul>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The frames of the request, read from the simulation</caption>
          <thead>
            <tr>
              <th scope="col">Frame</th>
              <th scope="col">Source MAC</th>
              <th scope="col">Destination MAC</th>
              <th scope="col">IP pair</th>
              <th scope="col">TTL</th>
            </tr>
          </thead>
          <tbody>
            {FRAMES.slice(0, 3).map((f, i) => (
              <tr key={f.step}>
                <th scope="row">{i + 1}</th>
                <td data-label="Source MAC" className={styles.mono}>
                  {f.frame.srcMac}
                </td>
                <td data-label="Destination MAC" className={styles.mono}>
                  {f.frame.dstMac}
                </td>
                <td data-label="IP pair" className={styles.mono}>
                  {f.frame.srcIp} to {f.frame.dstIp}
                </td>
                <td data-label="TTL">{f.frame.ttl}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        The simulation starts every packet at TTL 64. Real systems differ:
        Windows computers commonly start at 128, and the practice terminal in
        the lab does too, so you will see TTL=126 there after two routers. Also,
        the ARP steps repeat at every hop, because each router has to learn the
        MAC address of the next device. Real routers remember these answers for
        a while, so only the first packet pays for ARP.
      </p>
    </>
  );
}

const TTLS = [64, 63, 62] as const;

/** Go deeper: TTL and the IPv4 header checksum. */
export function TtlChecksumDeeper() {
  const first = headerChecksumAtTtl(64);
  const one = incrementalChecksum(first, 0x4011, 0x3f11);
  const hex = (n: number): string =>
    `0x${n.toString(16).toUpperCase().padStart(4, '0')}`;
  return (
    <>
      <p>
        Lowering the TTL changes the IPv4 header, so the router must fix the
        header <Term id="checksum">checksum</Term> too. Take the example header
        from lesson 2.5, with TTL 64. Its checksum is {hex(first)}. After one
        router, the TTL is 63. The 16-bit word that holds the TTL and the
        protocol number changes from 0x4011 to 0x3F11, which is 0x0100 less, so
        the checksum goes up by 0x0100.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>
            The checksum of the lesson 2.5 header as the TTL falls
          </caption>
          <thead>
            <tr>
              <th scope="col">Where</th>
              <th scope="col">TTL</th>
              <th scope="col">Header checksum</th>
            </tr>
          </thead>
          <tbody>
            {TTLS.map((ttl, i) => (
              <tr key={ttl}>
                <th scope="row">
                  {i === 0 ? 'Leaving the sender' : `After router ${String(i)}`}
                </th>
                <td data-label="TTL">{ttl}</td>
                <td data-label="Header checksum">
                  {hex(headerChecksumAtTtl(ttl))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        A router does not have to add up the whole header again. It can update
        the old checksum from the one word that changed: the new checksum is the
        complement of (the complement of the old checksum + the complement of
        the old word + the new word), all in the one&rsquo;s-complement
        arithmetic of lesson 2.5. That is equation 3 of RFC 1624. For our header
        it gives {hex(one)}, the same as adding everything up again.
      </p>
      <p>
        On the word TTL: the original IPv4 definition measured it in seconds.
        RFC 1812 requires every router to lower it by at least one, even if the
        packet waited less than a second, so in practice it counts hops. When it
        reaches zero the packet must be discarded and the router sends an ICMP
        &ldquo;time exceeded&rdquo; message back to the sender.
      </p>
    </>
  );
}
