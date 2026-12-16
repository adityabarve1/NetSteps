import { Term } from '@/content/components/Term';

/** Section 6: living with IPv4 and IPv6 together. */
export function LivingWithBoth() {
  return (
    <>
      <p>
        The internet did not switch from IPv4 to IPv6 on one day. Both are in
        use at once, and they are separate: an IPv4 device and an IPv6 device
        cannot talk to each other directly.
      </p>
      <h3>Dual stack</h3>
      <p>
        The usual answer is <Term id="dual-stack">dual stack</Term>. A device or
        a network runs both versions at the same time. It has an IPv4 address
        and an IPv6 address, and it uses whichever the other side supports. If
        your network has no IPv6 yet, that is fine: your devices still work over
        IPv4.
      </p>
      <h3>Tunnels and translation</h3>
      <p>
        Two other techniques are used when a network supports only one version.
        A tunnel carries IPv6 packets inside IPv4 packets across a part of the
        network that does not understand IPv6. Translation changes packets from
        one version into the other. This lesson only names them and does not
        cover how they work.
      </p>
      <h3>What this means for you</h3>
      <p>
        Many web sites and operating systems support both versions. A home
        network may give your devices IPv6 addresses, or not, depending on the
        internet provider. The try-it panel and the real-computer exercise below
        let you look at the addresses on your own device.
      </p>
    </>
  );
}
