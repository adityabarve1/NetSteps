import { Term } from '@/content/components/Term';

/** Section 3: what the server hands out. */
export function WhatItHandsOut() {
  return (
    <>
      <p>
        A DHCP server is set up once by the person who runs the network. At home
        that is the router; its settings page has a DHCP section. The server
        needs these settings:
      </p>
      <ul>
        <li>
          <strong>
            The <Term id="address-pool">address pool</Term>.
          </strong>{' '}
          A start and an end, for example 192.168.1.100 to 192.168.1.199. Only
          addresses in the pool are handed out, and both ends are included.
        </li>
        <li>
          <strong>The mask.</strong> It comes from the server&rsquo;s own
          network: here 255.255.255.0.
        </li>
        <li>
          <strong>The gateway.</strong> The router address that clients should
          use: 192.168.1.1. It is sent as option 3.
        </li>
        <li>
          <strong>The DNS server.</strong> Often the router itself again. It is
          sent as option 6.
        </li>
        <li>
          <strong>The lease time.</strong> How long a client may keep the
          address, option 51. This lesson&rsquo;s simulation uses 600 seconds so
          that you can watch it; real servers choose their own length.
        </li>
      </ul>
      <h3>The pool and your own typed addresses</h3>
      <p>
        The pool is a part of the network, not all of it. In 192.168.1.0/24 the
        address 192.168.1.1 belongs to the router and is outside the pool. A
        printer you typed an address into, say 192.168.1.50, should be outside
        the pool too. If the pool is only two addresses long, only two computers
        can hold a lease at once (section 5).
      </p>
      <h3>How the server picks an address</h3>
      <p>
        If a client had an address from this server before and it is still free,
        a server usually offers that one. Otherwise it offers an address the
        client asked for, if that is free, or a new one from the pool. This
        simulation takes the lowest free address of the pool. Real servers may
        choose differently.
      </p>
    </>
  );
}

/** Go deeper: reservations. */
export function ReservationDeeper() {
  return (
    <>
      <p>
        A <Term id="dhcp-reservation">DHCP reservation</Term> ties one address
        to one device. The server recognises the device by its MAC address and
        always gives it the same address, so the device still asks for its
        settings like any other client. You change the address in one place, the
        server, and not on the device.
      </p>
      <p>
        A MAC address can be changed by software on many devices, so a
        reservation is a convenience and not a lock. The simulation has no
        reservations.
      </p>
    </>
  );
}
