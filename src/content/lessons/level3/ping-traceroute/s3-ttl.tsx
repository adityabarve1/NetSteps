import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { pingSteps } from './logic';

const TTLS = pingSteps().flatMap((s) => (s.ttl === null ? [] : [s.ttl]));

/** Section 3: TTL and the flags that set it. */
export function TtlSection() {
  return (
    <>
      <p>
        Every IP packet carries a counter called the <Term id="ttl">TTL</Term>{' '}
        (time to live). The sender sets it. Each router that forwards the packet
        lowers it by one. When the counter reaches zero the packet is dropped,
        and that stops a packet from travelling forever if the routers send it
        round in a circle. RFC 1812 says a router must lower the TTL by at least
        one and must discard a packet whose TTL has run out. It also says the
        router must then send an ICMP time exceeded message for ordinary unicast
        packets.
      </p>
      <h3>The numbers in the lesson network</h3>
      <p>
        In the simulation PC1 starts the request at TTL {TTLS[0]}. R1 lowers it
        to {TTLS[1]}, and R2 lowers it to {TTLS[2]}. PC2 is the destination, so
        it does not lower it further: it reads the packet and answers. PC2 then
        starts the reply at {TTLS[3]}, R2 and R1 lower it twice, and the reply
        reaches PC1 with TTL {TTLS[4]}. That is why the Windows line in section
        1 says TTL=126: the practice terminal starts at 128, and two routers
        lowered it.
      </p>
      <p>
        The TTL of a reply tells you roughly how many routers it crossed only if
        you know where the sender started. Common starting values are 64, 128
        and 255, but they are habits of each system, not rules, so treat the
        number as a hint.
      </p>
      <h3>Setting the TTL yourself</h3>
      <p>
        Ping lets you choose the starting TTL. This is how you make a router
        drop your packet on purpose and report itself. The flag is different on
        each system, and Windows and Linux use the same letter for two different
        things.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The ping flag that sets the TTL</caption>
          <thead>
            <tr>
              <th scope="col">System</th>
              <th scope="col">Set the TTL</th>
              <th scope="col">What the other letter does</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Windows</th>
              <td data-label="Set the TTL" className={styles.mono}>
                ping -i 3 address
              </td>
              <td data-label="What the other letter does">
                <span className={styles.mono}>-n</span> sets how many requests
                to send
              </td>
            </tr>
            <tr>
              <th scope="row">Linux</th>
              <td data-label="Set the TTL" className={styles.mono}>
                ping -t 3 address
              </td>
              <td data-label="What the other letter does">
                <span className={styles.mono}>-i</span> is the wait between
                packets, not the TTL
              </td>
            </tr>
            <tr>
              <th scope="row">macOS</th>
              <td data-label="Set the TTL" className={styles.mono}>
                ping -m 3 address
              </td>
              <td data-label="What the other letter does">
                <span className={styles.mono}>-i</span> is the wait between
                packets, <span className={styles.mono}>-c</span> sets the count
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Try it in the practice terminal of the lab:{' '}
        <span className={styles.command}>ping -i 1 192.168.2.10</span> in a
        Windows terminal or{' '}
        <span className={styles.command}>ping -t 1 192.168.2.10</span> in a
        Linux one. R1 answers. Raise the number to 2 and R2 answers. At 3 the
        target answers. Each time, the answer comes from a different address,
        and that is the whole idea of traceroute.
      </p>
      <p>
        One simplification: in this simulation the TTL you choose is also the
        starting TTL of PC2&rsquo;s reply. A real computer chooses the TTL of
        its replies on its own, so a TTL that only suffices for the request
        might not be enough for the reply on a real network.
      </p>
    </>
  );
}

/** Go deeper: where a packet with TTL 1 ends. */
export function TtlOneDeeper() {
  return (
    <>
      <p>
        A packet that arrives at a router with TTL 1 is dropped, because the
        router would have to lower it to 0. A packet that arrives at its{' '}
        <em>destination</em> with TTL 1 is delivered normally, because the
        destination is not forwarding it. That is why, in the lesson network, a
        ping with TTL 3 reaches PC2 (it arrives with TTL 1) but a ping with TTL
        2 dies at R2.
      </p>
      <p>
        The rule also decides which address you see in the answer. The router
        that drops the packet sends the message from the address of the
        interface the packet arrived on. This is a simplification. RFC 1812
        (section 4.3.2.4) says the source address of such a message must be an
        address of the interface the message is sent out of (the router&rsquo;s
        own ID if that interface has none). That is often, but not always, the
        interface the packet arrived on, so a real traceroute does not always
        show the arrival side of each router.
      </p>
    </>
  );
}
