import styles from './lesson.module.css';

/** Section 4: why unsolicited packets are dropped, and why NAT is not a firewall. */
export function Unsolicited() {
  return (
    <>
      <p>
        A packet that arrives from outside for the router&rsquo;s outside
        address needs a row. If the router has a row for that port and that
        remote, it translates the packet and passes it in. If it has no row, it
        has no inside device to give the packet to. It drops the packet. That is
        what the simulation showed for port 49200.
      </p>
      <p className={styles.note}>
        <strong>Dropped because there is no row.</strong> The router did not
        look at the sender and decide the packet was dangerous. It only had
        nowhere to send it.
      </p>
      <h3>Why this is not a firewall</h3>
      <p>
        The side effect looks like protection: strangers cannot start a
        conversation with your computer. But NAT was built to share addresses,
        not to filter. RFC 4864, section 2.2, says that translating the address
        bits in a header does not provide security in itself. What gives the
        perceived protection is the stateful filtering that usually comes with
        it: the router lets traffic in only when a row from an earlier outgoing
        packet exists.
      </p>
      <p>
        A basic firewall can do the same filtering, and RFC 4864 describes that
        level of protection as only a &ldquo;better than nothing&rdquo; one. It
        does nothing about a program on your computer that opens a connection
        outward, because outgoing connections get rows. Firewalls proper are a
        Level 7 topic.
      </p>
      <p>
        Two more reasons not to trust NAT as protection. Port forwarding (in
        section 6) deliberately gives an outside port a destination. And rows
        can exist for anyone the inside device talks to, including a website
        that sends back something harmful.
      </p>
    </>
  );
}

/** Go deeper: mapping and filtering behaviours. */
export function FilteringDeeper() {
  return (
    <>
      <p>
        RFC 4787 (January 2007, written for UDP) names the choices a NAT makes.
        With endpoint-independent mapping, the router reuses the same outside
        port for packets from one inside address and port to any remote (section
        4.1). Filtering says which outside senders may use a row: with
        address-dependent filtering, only an address the inside host already
        sent to; with address and port-dependent filtering, only that exact
        address and port (section 5).
      </p>
      <p>
        In this simulation a row belongs to one remote only, and a packet is
        accepted only from that exact remote address and port. That is the
        strictest of the choices. Real routers are often more relaxed, and that
        difference decides whether some applications work through them. RFC 4787
        and its companion for TCP, RFC 5382, are the places to read more.
      </p>
    </>
  );
}
