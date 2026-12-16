import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { leaseTimeline } from './logic';

const SIM_LEASE = 600;
const EXAMPLES = [SIM_LEASE, 28800] as const;

function timeText(seconds: number): string {
  if (seconds >= 3600) {
    return `${String(seconds / 3600)} hours (${String(seconds)} seconds)`;
  }
  return `${String(seconds / 60)} minutes (${String(seconds)} seconds)`;
}

/** Section 4: leases, renewal and expiry. */
export function Leases() {
  return (
    <>
      <p>
        An address from DHCP is not given for ever. It is a{' '}
        <Term id="lease">lease</Term>: permission to use the address for a set
        time. The ACK states the time. Before it runs out, the client must ask
        for more. If it does not, the server may give the address to someone
        else.
      </p>
      <h3>Renewing before the end</h3>
      <p>
        A client does not wait for the last second. By default it starts{' '}
        <Term id="renewal">renewing</Term> at half of the lease time. This first
        moment is called T1. It sends a request straight to the server that gave
        the address. If the server agrees, the lease starts again with its full
        length.
      </p>
      <p>
        If that server does not answer, the client waits. At 87.5 percent of the
        lease (T2) it broadcasts the request to any server. If the lease ends
        before anyone answers, the client must stop using the address. The two
        percentages are the standard defaults, and a server can set other times
        in options 58 and 59.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The timers of two example leases</caption>
          <thead>
            <tr>
              <th scope="col">Lease</th>
              <th scope="col">T1: first renewal</th>
              <th scope="col">T2: broadcast</th>
              <th scope="col">Ends</th>
            </tr>
          </thead>
          <tbody>
            {EXAMPLES.map((n) => {
              const t = leaseTimeline(n);
              return (
                <tr key={n}>
                  <th scope="row">{timeText(n)}</th>
                  <td data-label="T1: first renewal">{timeText(t.t1)}</td>
                  <td data-label="T2: broadcast">{timeText(t.t2)}</td>
                  <td data-label="Ends">{timeText(t.expiresAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h3>What the simulation does</h3>
      <p>
        The lab and the try-it use a 600-second lease, so that ten minutes are
        enough to watch a whole life. Waiting 5 minutes (300 seconds) reaches T1
        and the client renews. If the server is unplugged, the renewal gets no
        answer and the lease keeps counting down; at 600 seconds it ends and the
        computer falls back to a link-local address (section 5).
      </p>
      <p>
        The simulation does not do the second step: it never broadcasts at T2. A
        real client would try any server then, which is how a client can move to
        a second server when the first one has gone.
      </p>
      <h3>Giving an address back</h3>
      <p>
        A client that is shutting down can send a release message to tell the
        server it no longer needs the address. The standard does not rely on
        this: a computer may disappear without sending anything, and the server
        finds out when the lease runs out.
      </p>
    </>
  );
}

/** Go deeper: why the lease length matters. */
export function LeaseLengthDeeper() {
  return (
    <>
      <p>
        A short lease frees addresses quickly when devices come and go, as in a
        cafe where hundreds of phones pass through a pool of a few hundred
        addresses. A long lease means fewer renewals and survives a failure of
        the server better: if the server disappears right after a renewal, a
        client with an 8-hour lease still has its address for the next 8 hours.
      </p>
      <p>
        There is no single right number: lease lengths vary widely between
        networks. The real value on your own network is on the line &ldquo;Lease
        Expires&rdquo; (Windows) or <em>valid_lft</em> (Linux) that you can read
        in the &ldquo;On your own computer&rdquo; part.
      </p>
    </>
  );
}
