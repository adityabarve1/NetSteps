import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { sampleTrace } from './logic';

const HEALTHY_WINDOWS = sampleTrace('healthy', 'windows').join('\n');
const HEALTHY_LINUX = sampleTrace('healthy', 'unix').join('\n');
const SILENT_WINDOWS = sampleTrace('silent', 'windows').join('\n');
const NO_RETURN_WINDOWS = sampleTrace('no-return', 'windows')
  .slice(0, 7)
  .join('\n');
const LOOP_WINDOWS = sampleTrace('loop', 'windows').slice(0, 11).join('\n');
const NO_ROUTE_WINDOWS = sampleTrace('no-route', 'windows').join('\n');
const NO_ROUTE_LINUX = sampleTrace('no-route', 'unix').join('\n');

/** Section 5: reading a traceroute. */
export function ReadingTraceroute() {
  return (
    <>
      <p>
        A traceroute prints one row for each TTL. Each row has the row number,
        the times of the probes and the address that answered. These are the
        simulator&rsquo;s own lines for the healthy lesson network, on Windows
        and then on Linux.
      </p>
      <pre className={styles.output}>{HEALTHY_WINDOWS}</pre>
      <pre className={styles.output}>{HEALTHY_LINUX}</pre>
      <ul>
        <li>
          <strong>Row number</strong>: the TTL of the probes in that row, which
          is also the number of the <Term id="hop">hop</Term>.
        </li>
        <li>
          <strong>The address</strong>: the interface that sent the answer. On
          Linux it is printed twice, as <em>address (address)</em>, because a
          real tool prints a name there and this simulation has no names.
        </li>
        <li>
          <strong>The three times</strong>: the round trip to that router for
          each probe, in milliseconds. Windows writes <em>&lt;1 ms</em> for
          anything below one millisecond. These times are the simulation&rsquo;s
          own: 1 ms for each cable.
        </li>
        <li>
          <strong>The last row</strong> is the destination. The trace stops
          there.
        </li>
      </ul>
      <h3>When the rows look wrong</h3>
      <p>
        Every kind of failure leaves its own pattern. Each block below is
        printed by the practice terminal on a lesson network with one thing
        changed.
      </p>
      <h4>A silent router: a row of stars, and the trace goes on</h4>
      <p>R2 forwards packets but sends no ICMP messages.</p>
      <pre className={styles.output}>{SILENT_WINDOWS}</pre>
      <p>
        Row 2 has no address, but row 3 answers, so the path works. A silent
        router is common and is not a fault.
      </p>
      <h4>No way back: one answer, then stars all the way down</h4>
      <p>
        R2 has no row for 192.168.1.0/24, so nothing it sends can reach PC1. The
        probes arrive. The answers do not. Only the first 4 of 30 rows are
        shown.
      </p>
      <pre className={styles.output}>{NO_RETURN_WINDOWS}</pre>
      <p>
        The stars begin where the way back breaks, not where the way forward
        breaks. A traceroute only shows the forward path, and the answers need a
        way home as well.
      </p>
      <h4>A router with no route: it says so itself</h4>
      <p>
        R1 has no row for 172.16.0.9. On Windows the row names the router and
        says that the destination network is unreachable. Linux marks the same
        row with <strong>!N</strong>.
      </p>
      <pre className={styles.output}>{NO_ROUTE_WINDOWS}</pre>
      <pre className={styles.output}>{NO_ROUTE_LINUX}</pre>
      <p>
        The address on that row is the router that has the problem. The trace
        ends there, because the router told PC1 that it cannot continue.
      </p>
      <h4>A loop: two addresses taking turns</h4>
      <p>
        R1 and R2 each point a network at the other. The packet goes back and
        forth, and each probe dies one hop further along the circle. The first
        rows:
      </p>
      <pre className={styles.output}>{LOOP_WINDOWS}</pre>
      <p>
        The same two addresses repeat. The trace never reaches the destination
        and stops at row 30. A <Term id="routing-loop">routing loop</Term> shows
        up exactly like this.
      </p>
    </>
  );
}

/** Go deeper: why the loop ends at row 30. */
export function ThirtyRowsDeeper() {
  return (
    <>
      <p>
        The limit of 30 rows is the default of both tools: Windows says
        &ldquo;over a maximum of 30 hops&rdquo; and Linux says &ldquo;30 hops
        max&rdquo; in its first line. A trace to a very distant place can need
        more. Windows has the option /h to change the limit, and Linux has a
        similar one. A loop would never end by itself. With the limit, the tool
        gives up after 30 rows, and the routers also stop each loop, because
        each probe has a TTL.
      </p>
      <p>
        The practice terminal stops in the same way. Its engine also has a hard
        limit on how many frames one probe may cause, so a very long loop can
        never hang the page.
      </p>
    </>
  );
}
