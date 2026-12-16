import { NAT_TIMEOUT_SECONDS } from '@/netcore/nat';
import { PORT_MATH } from './portMath';
import styles from './lesson.module.css';

type Row = { kind: string; seconds: number; shown: string; rule: string };

// The seconds come from the engine; the wording and the sources are written
// by hand and pinned in index.numbers.test.tsx.
const ROWS: Row[] = [
  {
    kind: 'Ping (ICMP echo)',
    seconds: NAT_TIMEOUT_SECONDS.icmp,
    shown: '60 seconds',
    rule: 'RFC 5508 (April 2009): an ICMP query row must not expire in less than 60 seconds.',
  },
  {
    kind: 'UDP',
    seconds: NAT_TIMEOUT_SECONDS.udp,
    shown: '2 minutes',
    rule: 'RFC 4787 (January 2007): a UDP row must not expire in less than 2 minutes. It recommends a default of 5 minutes or more.',
  },
  {
    kind: 'TCP, established',
    seconds: NAT_TIMEOUT_SECONDS.tcp,
    shown: '2 hours 4 minutes',
    rule: 'RFC 5382 (October 2008): the idle timeout of an established connection must not be less than 2 hours 4 minutes.',
  },
];

/** Section 5: timeouts and how many connections one address can hold. */
export function Timeouts() {
  return (
    <>
      <p>
        A NAT router cannot keep a row for ever. Nothing tells it when a UDP
        exchange or a ping is over, and a computer may be switched off without
        closing its connections. So the router restarts a timer each time a
        packet uses the row, and removes the row when the timer runs out. The
        outside port goes back into use.
      </p>
      <p>
        These are the idle times of this simulation. Each is the smallest value
        its standard allows, so the table shows the floor, not what a real
        device does. Real devices differ, and many keep rows longer.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>How long this simulation keeps an idle row</caption>
          <thead>
            <tr>
              <th scope="col">Traffic</th>
              <th scope="col">Simulation value</th>
              <th scope="col">What the standard says</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.kind}>
                <th scope="row">{r.kind}</th>
                <td data-label="Simulation value">{r.shown}</td>
                <td data-label="Standard">{r.rule}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>How many connections can one outside address hold?</h3>
      <p>
        Every connection needs its own outside port. This simulation uses the
        ports {PORT_MATH.first} to {PORT_MATH.last} for each outside address and
        protocol. That is {PORT_MATH.last} &minus; {PORT_MATH.first} + 1 ={' '}
        {PORT_MATH.count} connections. When all of them are in use, a new
        connection is dropped until a row times out.
      </p>
      <p>
        That number belongs to this simulation. A real limit depends on how the
        device chooses ports, and this lesson does not state one. A home with a
        few devices never comes near it. A provider that shares one address
        among many customers is a different case (section 7).
      </p>
    </>
  );
}

/** Go deeper: keep-alive and why long idle connections break. */
export function KeepAliveDeeper() {
  return (
    <>
      <p>
        A connection that stays quiet for longer than the timeout loses its row.
        The next packet from outside finds no row and is dropped, and the next
        packet from inside gets a new row with a different outside port. The
        other end sees a connection from an address and port it has never seen.
      </p>
      <p>
        This is why some programs send a small message now and then even when
        they have nothing to say, so the row stays fresh. It is also why the
        first packet after a long silence can seem to fail.
      </p>
    </>
  );
}
