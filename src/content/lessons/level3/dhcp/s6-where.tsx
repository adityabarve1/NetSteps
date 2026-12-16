import { Term } from '@/content/components/Term';

/** Section 6: where the server lives. */
export function WhereTheServerLives() {
  return (
    <>
      <p>
        Because Discover is a broadcast, the server must be on the same network
        as the client, or someone must carry the message over.
      </p>
      <ul>
        <li>
          <strong>In the router.</strong> This is the usual home and small
          office setup, and the one in the lab: R1 has an address on the network
          and hands out addresses on that interface.
        </li>
        <li>
          <strong>In a server.</strong> A computer with a fixed address runs a
          DHCP service. This is common in larger networks. The simulation lets a
          server device act as one too.
        </li>
        <li>
          <strong>Far away, with a relay.</strong> A large organisation may keep
          one DHCP server for many networks. A router in each network is set up
          as a <Term id="dhcp-relay">DHCP relay</Term>: it takes the broadcast,
          adds its own address so the server knows which network the client is
          on, and sends it on as a unicast message. The simulation has no
          relays.
        </li>
      </ul>
      <h3>A router is both a router and a server</h3>
      <p>
        R1 in the lab does two jobs on the same interface. As a router it
        forwards packets between networks (lesson 3.5). As a DHCP server it only
        answers the clients on its own network. It never forwards the
        clients&rsquo; Discover messages, because routers do not forward
        broadcasts.
      </p>
    </>
  );
}

/** Go deeper: relays and IPv6. */
export function RelayDeeper() {
  return (
    <>
      <p>
        A relay puts its own address in the <em>giaddr</em> field of the
        message. The server uses that address to choose the right pool and sends
        its answer back to the relay, which passes it on to the client.
      </p>
      <p>
        IPv6 has its own DHCP, called DHCPv6, with different messages, and many
        IPv6 devices build an address from a router advertisement without any
        server (lesson 3.4). This lesson is about DHCP for IPv4.
      </p>
    </>
  );
}
