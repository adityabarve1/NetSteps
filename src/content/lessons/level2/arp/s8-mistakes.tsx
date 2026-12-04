import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'ARP crosses routers, so a computer can ask about any address in the world.',
    fact: 'A router does not pass a broadcast on, so ARP stays inside one local network. For a far address, a computer asks for the MAC address of its default gateway.',
  },
  {
    myth: 'A computer sends an ARP request before every packet.',
    fact: 'It asks once, then keeps the answer in its cache. Later packets use the cache until the entry expires.',
  },
  {
    myth: 'ARP is part of IP, so it travels inside an IP packet.',
    fact: 'ARP has its own EtherType, 0x0806, and sits directly in an Ethernet frame. IPv4 packets use 0x0800.',
  },
  {
    myth: 'A server answers ARP for every address on the network.',
    fact: 'A computer answers only for its own address. The exception is proxy ARP, where a router answers for others on purpose.',
  },
  {
    myth: 'If an address is in the ARP cache, that device is on the network right now.',
    fact: 'The cache only says what the computer was told a short while ago. The device may have gone since, and the entry stays until it expires.',
  },
  {
    myth: 'IPv6 networks use ARP too.',
    fact: 'IPv6 uses the Neighbor Discovery Protocol, which has the same purpose and runs on different messages.',
  },
  {
    myth: 'ARP replies are checked, so a false answer is rejected.',
    fact: 'ARP has no check. A computer writes down what it is told, which is why ARP spoofing is a known problem.',
  },
];

/** Myth and Fact cards. */
export function CommonMistakes() {
  return (
    <ul className={styles.myths}>
      {MYTHS.map((m) => (
        <li key={m.myth}>
          <p>
            <span className={styles.label}>Myth:</span> {m.myth}
          </p>
          <p>
            <span className={styles.label}>Fact:</span> {m.fact}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Go deeper: a checklist for a ping that fails on the local network. */
export function TroubleshootingDeeper() {
  return (
    <>
      <p>
        A ping to a computer on your own network fails. Work through these in
        order.
      </p>
      <ol className={styles.steps}>
        <li>
          <strong>Is the target on your network?</strong> Compare its address
          with yours and your subnet mask. If it is not, you need the gateway.
        </li>
        <li>
          <strong>What does the message say?</strong> &ldquo;Destination host
          unreachable&rdquo; for a local address points at ARP: nobody answered
          the question. &ldquo;Request timed out&rdquo; means a frame was sent
          and no reply came back.
        </li>
        <li>
          <strong>Look at the cache.</strong> If the address has an entry, check
          that its MAC address is the one you expect. On Linux, an entry marked
          INCOMPLETE or FAILED means nobody answered.
        </li>
        <li>
          <strong>Check the link.</strong> Is the cable plugged in, and is the
          link light on? Is the other computer switched on?
        </li>
        <li>
          <strong>Check for a clash.</strong> Two devices with one address make
          the cache entry change from one MAC address to another.
        </li>
      </ol>
    </>
  );
}
