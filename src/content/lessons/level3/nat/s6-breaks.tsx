import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 6: what NAT breaks, and port forwarding. */
export function WhatBreaks() {
  return (
    <>
      <p>
        NAT works well for the most common case: a device inside starts a
        connection to a server outside. Other cases need help.
      </p>
      <h3>A server at home</h3>
      <p>
        Suppose you run a small web server on PC1, port 80, and want a friend to
        reach it. A packet from your friend arrives at 198.51.100.7 with no
        earlier row. The router drops it. The fix is a rule a person writes:{' '}
        <Term id="port-forwarding">port forwarding</Term>. A typical rule says
        &ldquo;packets for outside port 8080 go to 192.168.1.10 port 80&rdquo;.
        It is a fixed row that never times out. This simulation does not have
        port forwarding; it is explained here so you can read a real router
        page.
      </p>
      <p className={styles.note}>
        <strong>A forwarding rule opens a door on purpose.</strong> Anyone on
        the internet can then send packets to that device and port. Open only
        what you need, and keep that program updated.
      </p>
      <h3>Addresses hidden inside the data</h3>
      <p>
        NAT rewrites the address in the IP header. Some applications also write
        an address inside their own data. The old file transfer protocol FTP
        does this in its control messages. After NAT the data still names the
        private address, and the other side tries to use it. An{' '}
        <Term id="alg">ALG</Term> fixes this: a helper in the router that
        understands one application and rewrites the addresses inside its data
        as well (RFC 2663, section 2.9, defines it, and RFC 3022 describes an
        FTP one).
      </p>
      <h3>Two devices that both sit behind NAT</h3>
      <p>
        Video calls, games and file sharing between two homes are harder, since
        both routers drop packets that have no row. Real programs have
        workarounds, such as relays that both sides can reach. This lesson does
        not teach them.
      </p>
    </>
  );
}

/** Go deeper: hairpinning and static NAT. */
export function HairpinDeeper() {
  return (
    <>
      <p>
        <Term id="hairpin-nat">Hairpinning</Term> is a packet that goes from
        inside to the router&rsquo;s own outside address and is turned back to
        another inside device. For example, PC2 opens the home web server using
        the public address, which the router has to translate twice. RFC 4787
        says a NAT must support it for UDP, and also says what source address
        the receiver must see.
      </p>
      <p>
        <Term id="static-nat">Static NAT</Term> is a fixed one-to-one pairing of
        one inside address with one outside address, written by hand. It is used
        when a server needs its own public address. The router changes only the
        address; ports stay as they are. The home routers in this lesson use
        port-based NAT (NAPT) instead.
      </p>
    </>
  );
}
