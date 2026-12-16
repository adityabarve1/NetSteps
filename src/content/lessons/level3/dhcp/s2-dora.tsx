import { Term } from '@/content/components/Term';
import { DoraSim } from './sim';

/** Section 2: the four messages, with the primary simulation. */
export function TheFourMessages() {
  return (
    <>
      <p>
        A new computer has no address, and it does not know who the server is.
        So the first message cannot be sent to any one device. The exchange has
        four messages, which people remember as <Term id="dora">DORA</Term>:{' '}
        <strong>D</strong>iscover, <strong>O</strong>ffer, <strong>R</strong>
        equest, <strong>A</strong>
        cknowledge. They are sent in <Term id="udp">UDP</Term>: the client uses
        port 68 and the server uses port 67.
      </p>
      <DoraSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          Discover and Request go to the <Term id="broadcast">broadcast</Term>{' '}
          MAC address ff:ff:ff:ff:ff:ff, and the IP source is 0.0.0.0. The
          client has no address yet, so it says &ldquo;everyone&rdquo; and uses
          a placeholder.
        </li>
        <li>
          Offer and ACK are sent to the client&rsquo;s{' '}
          <Term id="mac-address">MAC address</Term> as a unicast frame. The
          client&rsquo;s new IP address is not confirmed until the ACK, so the
          MAC address is what finds the client.
        </li>
        <li>
          The client does not use the offered address until the ACK arrives. The
          Request exists so that the client says which offer it picks.
        </li>
      </ul>
      <h3>Why Discover and Request are broadcasts</h3>
      <p>
        Discover is a broadcast because the client does not know any server.
        Request is a broadcast too, with the server&rsquo;s address inside it
        (the server identifier). If two servers each made an offer, the client
        picks one, and the broadcast tells the other server that its offer was
        not taken, so it can keep that address free. A broadcast does not cross
        a router, so DHCP finds only servers on the same network unless a relay
        helps (section 6).
      </p>
      <h3>What each message carries</h3>
      <ul>
        <li>
          <strong>Discover:</strong> the client&rsquo;s MAC address, as a
          question: &ldquo;is there a server?&rdquo;
        </li>
        <li>
          <strong>Offer:</strong> the address on offer, the mask, the gateway,
          the DNS server and the lease time.
        </li>
        <li>
          <strong>Request:</strong> the address wanted and which server it is
          from.
        </li>
        <li>
          <strong>Acknowledge:</strong> the same settings again, now final.
        </li>
      </ul>
    </>
  );
}

/** Go deeper: the message layout and the simulation's simplifications. */
export function MessageDeeper() {
  return (
    <>
      <p>
        A DHCP message is a fixed header followed by a list of{' '}
        <Term id="dhcp-option">options</Term>. The header holds a transaction id
        (<em>xid</em>) that lets a client match an answer to its own question,
        the client&rsquo;s own address if it has one (<em>ciaddr</em>), the
        address being given (<em>yiaddr</em>), the address of a relay if there
        is one (<em>giaddr</em>) and the client&rsquo;s hardware address. The
        options come after a fixed four-byte marker (99.130.83.99, called the
        magic cookie) and each has a number. Some of them:
      </p>
      <ul>
        <li>3: the router (gateway) address.</li>
        <li>6: the DNS server addresses.</li>
        <li>51: the lease time, in seconds.</li>
        <li>
          53: the message type (1 Discover, 2 Offer, 3 Request, 5 ACK, 6 NAK, 7
          Release).
        </li>
        <li>54: the server identifier.</li>
        <li>58 and 59: the renewal time (T1) and rebinding time (T2).</li>
      </ul>
      <p>
        Two simplifications in the simulation above. First, it sends the Offer
        and the ACK to the client&rsquo;s MAC address. A real client can set a
        broadcast flag in its Discover, and then the server broadcasts those two
        messages instead. Second, a real client usually checks that the address
        is free before it uses it (section 5).
      </p>
    </>
  );
}
