import { Term } from '@/content/components/Term';

/** Section 6: what changes on the way (switches, routers). */
export function OnTheWay() {
  return (
    <>
      <p>
        So far PC1 and PC2 shared one cable. Real messages often pass through
        other devices. What happens to the wrapping at each one depends on the
        layer the device works at, as you saw in the last lesson.
      </p>

      <h3>A switch passes the frame on unchanged</h3>
      <p>
        An ordinary <Term id="switch">switch</Term> reads the Ethernet header to
        choose a port. It does not open the packet and it does not rewrite the
        frame. The frame that leaves is the frame that arrived. Some switches
        can add a VLAN tag, as the Go deeper in the last section mentions, but
        they do not touch your packet.
      </p>

      <h3>A router builds a new frame for each link</h3>
      <p>
        A <Term id="router">router</Term> receives a frame, removes the Ethernet
        header and check value, and reads the IP header to choose the next
        network. It then wraps the packet in a new frame for the next link, with
        new MAC addresses. The packet inside carries on to the destination with
        the same IP addresses, except for small changes such as a countdown
        counter in its header. Level 3 covers this.
      </p>

      <h3>What stays and what changes</h3>
      <ul>
        <li>
          <strong>Your message and the transport header</strong> are the same
          from PC1 to the final destination.
        </li>
        <li>
          <strong>The IP addresses</strong> stay the same on the whole trip, in
          the ordinary case.
        </li>
        <li>
          <strong>The MAC addresses and the check value</strong> are rebuilt for
          every link, because they describe one cable only.
        </li>
      </ul>
      <p>
        That last point is why a MAC address only matters on your local network.
        The next lessons in this level look at it closely.
      </p>
    </>
  );
}

/** Go deeper: why a router cannot reuse the old frame. */
export function NewFrameDeeper() {
  return (
    <>
      <p>
        The old frame&rsquo;s destination MAC address names the router&rsquo;s
        own adapter, since the router is the next stop on that cable. It means
        nothing on the next cable. The router has to write the MAC address of
        the next device, so it needs a new header, and the check value changes
        with it.
      </p>
      <p>
        The router also lowers a counter in the IP header called time to live,
        so it must update the IP header checksum. The rest of the packet is left
        alone.
      </p>
    </>
  );
}
