import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { TraceSim } from './sim';

/** Section 4: traceroute, with the primary simulation. */
export function TracerouteTrick() {
  return (
    <>
      <p>
        You cannot ask a router &ldquo;which routers are between us?&rdquo;
        There is no such message. A <Term id="traceroute">traceroute</Term> gets
        the answer with a trick built from the TTL. It sends probes, each with a
        TTL one larger than the last. The probe with TTL 1 dies at the first
        router, which reports itself. The probe with TTL 2 dies at the second
        router, and so on. When a probe finally reaches the destination, the
        destination answers and the trace is finished. The answers, in order,
        are the routers of the path.
      </p>
      <p>
        The message a router sends when it drops a probe is the ICMP{' '}
        <Term id="time-exceeded">time exceeded</Term> message (type 11, code 0).
        The row in the table is the address that message came from. Watch three
        probes cross the lesson network. The player uses the same engine as the
        practice terminal, so the rows are the rows <code>tracert</code> would
        print.
      </p>
      <TraceSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          Every probe starts from PC1 and travels the same road. Only the TTL
          differs, so only the place where the probe dies differs.
        </li>
        <li>
          A router never says &ldquo;I am the second router&rdquo;. PC1 knows
          that because the answer belongs to the probe with TTL 2.
        </li>
        <li>
          The last row is different: it is an echo reply from the destination,
          not an error from a router.
        </li>
      </ul>
      <h3>Which probes does a real tool send?</h3>
      <p>
        The idea is the same everywhere, but the probe is not. Windows{' '}
        <code>tracert</code> sends ICMP echo requests, the same messages as ping
        (Microsoft&rsquo;s documentation says so). Linux <code>traceroute</code>{' '}
        sends UDP packets by default, to port numbers it expects nothing to be
        listening on. Its option <span className={styles.command}>-I</span> uses
        ICMP echo instead, and <span className={styles.command}>-T</span> uses
        TCP. The practice terminal sends echo requests for both commands and
        does not tell them apart. That is a simplification.
      </p>
      <p>
        Each row normally holds three probes, so you see three times. The
        simulation sends three as well. The default limit is 30 rows, and a
        trace that has not reached the destination by then gives up.
      </p>
    </>
  );
}

/** Go deeper: why the end of a Linux trace looks different. */
export function HowATraceEndsDeeper() {
  return (
    <>
      <p>
        An ICMP echo request that reaches its destination gets an echo reply, so
        a Windows trace ends on a reply. A UDP probe that reaches a computer
        with nothing listening on that port is answered differently: the
        computer sends back an ICMP{' '}
        <strong>destination port unreachable</strong> message (type 3, code 3).
        That message is how a Linux trace knows that it has arrived. This is why
        &ldquo;port unreachable&rdquo; is in the list of messages in section 1.
        In the simulation, which sends echo requests, you will meet the echo
        reply instead.
      </p>
      <p>
        On a real Linux trace you may also see flags after a time:{' '}
        <strong>!H</strong> (host unreachable), <strong>!N</strong> (network
        unreachable) and <strong>!X</strong> (communication administratively
        prohibited). They are copied from the ICMP error that came back. The
        practice terminal prints <strong>!H</strong> and <strong>!N</strong>.
      </p>
    </>
  );
}
