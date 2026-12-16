import { Term } from '@/content/components/Term';

/** Section 5: when DHCP fails. */
export function WhenItFails() {
  return (
    <>
      <p>
        DHCP depends on a server that answers. When none does, a computer does
        not stay without an address for ever. After it has asked and heard
        nothing, it gives itself a{' '}
        <Term id="link-local-address">link-local address</Term> in the range
        169.254.0.0/16. Windows calls this <Term id="apipa">APIPA</Term>; the
        standard behind it is RFC 3927.
      </p>
      <h3>What a 169.254.x.y address means</h3>
      <p>
        If you see 169.254.x.y on a computer, it means &ldquo;I asked for an
        address and nobody answered&rdquo;. It is a clue, not a working
        configuration:
      </p>
      <ul>
        <li>
          It works only on the same cable or switch. Other computers there that
          also have 169.254 addresses can talk to it.
        </li>
        <li>
          Routers do not carry it, and it has no default gateway, so nothing
          outside the local link can be reached.
        </li>
        <li>
          The other computers on a working network have 192.168.1.x addresses. A
          computer in a different range cannot reach them, which is why one
          computer can look &ldquo;connected&rdquo; but reach nothing.
        </li>
      </ul>
      <p>
        The simulation chooses the last two numbers from the computer&rsquo;s
        MAC address, for example 169.254.83.3 for the computer whose MAC address
        ends in 53:03, so the same computer always gets the same one. Real
        computers pick a pseudo-random number. The standard keeps the first 256
        and the last 256 addresses of the 169.254 block unused.
      </p>
      <h3>Other things that go wrong</h3>
      <ul>
        <li>
          <strong>The pool is full.</strong> The server hears the Discover but
          has no address left, so it makes no offer. The client ends up with a
          link-local address. You see this in the lab when PC3 asks.
        </li>
        <li>
          <strong>The server is unreachable.</strong> A cable is out, the server
          is off, or it is on another network. Leases already held keep working
          until they run out.
        </li>
        <li>
          <strong>Two servers.</strong> If someone plugs a second router into
          the network and leaves its DHCP server on, clients may take offers
          from either one and get a wrong gateway. In this simulation the first
          offer to arrive wins.
        </li>
        <li>
          <strong>Duplicate addresses.</strong> A device with a typed address
          inside the pool can clash with a lease, if the server does not know
          about it.
        </li>
      </ul>
    </>
  );
}

/** Go deeper: checking the address before using it. */
export function DeclineDeeper() {
  return (
    <>
      <p>
        After the ACK, the standard says a client should make a final check of
        the address before it uses it, for example by asking the network with{' '}
        <Term id="arp">ARP</Term> whether anyone already answers to it. If
        someone does, the client sends a message that declines the address to
        the server and starts again from Discover. This check is what catches
        most duplicates.
      </p>
      <p>
        The simulation does not do this check, because it already keeps typed
        addresses out of the pool. A server in real life may be told about no
        such address, so the check is the safety net.
      </p>
    </>
  );
}
