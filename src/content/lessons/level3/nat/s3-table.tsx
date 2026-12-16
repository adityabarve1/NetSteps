import { Term } from '@/content/components/Term';
import { NatSim } from './sim';

/** Section 3: the translation table, with the primary simulation. */
export function TheTable() {
  return (
    <>
      <p>
        The router keeps its memory in a{' '}
        <Term id="translation-table">translation table</Term>: one row for each
        connection. Each row records the inside address and port, the outside
        address and port the router changed them to, and the remote end that the
        connection talks to. The simulation below follows the table as two
        computers use the same inside port and a stranger sends a packet.
      </p>
      <NatSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          PC1 and PC2 both use inside port 51000, but their rows have different
          outside ports (49152 and 49153). The outside port is what keeps the
          two connections apart.
        </li>
        <li>
          The reply is addressed to the outside address and port, and the router
          sends it only to the computer that the row names.
        </li>
        <li>
          The packet for port 49200 has no row, so the router drops it. Rows
          also disappear by themselves when nothing uses them.
        </li>
      </ul>
      <h3>How to read a row</h3>
      <p>
        Read a row from left to right as a promise: &ldquo;when a packet comes
        back from this remote to this outside port, send it to that inside
        address and port.&rdquo; The row is the only thing that links the two
        sides. Without it the router cannot guess where a packet belongs.
      </p>
    </>
  );
}

/** Go deeper: how this simulation chooses ports. */
export function PortChoiceDeeper() {
  return (
    <>
      <p>
        This simulation gives each connection the lowest free port from 49152 to
        65535 on the outside address. That range is the one IANA calls the
        Dynamic Ports, also known as the Private or Ephemeral Ports (RFC 6335,
        August 2011). It is a simplification: a real router may keep your inside
        port when it is free, choose a random one, or share one outside port
        between connections to different servers. Standards allow several
        behaviours.
      </p>
      <p>
        The table in the simulation above uses TCP connections, because ports
        are easiest to see there. In the builder lab, the only traffic is ping.
        A ping has no ports, so the lab router uses the echo identifier in the
        same way, as RFC 3022 describes for ICMP query identifiers. Only ping
        creates rows in the lab. The simulator has no TCP or UDP connection
        states.
      </p>
    </>
  );
}
