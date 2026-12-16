import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'If ping gets no reply, the computer is down.',
    fact: 'Many devices ignore echo requests on purpose, and a firewall on the way can drop them. A missing reply is a weak clue. A reply is a strong one.',
  },
  {
    myth: 'Stars in a traceroute mean packets are being lost.',
    fact: 'A star means no answer came back in time. A router that sends no ICMP messages, or sends only a few, shows stars while forwarding perfectly. Stars with answers after them are usually harmless.',
  },
  {
    myth: 'The time on a middle row is the delay to the destination.',
    fact: 'It is the round trip to that router only. The delay to the destination is the time on the last row.',
  },
  {
    myth: 'Ping uses TCP or UDP.',
    fact: 'Ping uses ICMP echo messages, with no port number. Linux traceroute uses UDP by default, and Windows tracert uses ICMP echo.',
  },
  {
    myth: '"Destination host unreachable" always comes from the target.',
    fact: 'It comes from whoever gave up: a router on the way, or your own computer. The address in the line says which. A message from your own address means nothing left your computer.',
  },
  {
    myth: 'Traceroute shows the road the replies take.',
    fact: 'It shows only the way out. The replies may come back by a different road.',
  },
  {
    myth: 'Windows and Linux use the same flag for the TTL.',
    fact: 'Windows uses -i, Linux uses -t, macOS uses -m. On Linux and macOS, -i is the wait between packets, so copying the Windows flag changes something else.',
  },
];

/** Section 8: common mistakes and myths. */
export function CommonMistakes() {
  return (
    <>
      <p>These are mistakes learners make again and again.</p>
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
    </>
  );
}

/** Go deeper: reading a failed trace in order. */
export function ReadingOrderDeeper() {
  return (
    <>
      <p>When a trace does not reach its destination, read it in this order:</p>
      <ol>
        <li>
          Is there a row that says <em>unreachable</em> (or ends in !N or !H)?
          Then that router told you the problem. Go and look at its table.
        </li>
        <li>
          Otherwise, where do the answers stop? The problem is at or right after
          the last router that answered. Remember that the way back can be the
          broken part.
        </li>
        <li>
          Do the same two addresses repeat? That is a loop: two routers point
          the network at each other.
        </li>
        <li>
          Are there only a few stars with answers after them? Ignore them. A
          silent router is not a fault.
        </li>
      </ol>
    </>
  );
}
