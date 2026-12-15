import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'A router knows the route to every computer.',
    fact: 'A router knows only the rows in its own table. It does not know the whole path: it only picks the next hop, and the next router picks again. A router on the internet knows networks, not single computers.',
  },
  {
    myth: 'The first row that matches is the one used.',
    fact: 'The longest matching prefix is used, wherever its row sits in the table. The metric only breaks ties between rows of the same prefix length.',
  },
  {
    myth: 'The IP addresses change at every router.',
    fact: 'The MAC addresses change at every router, because each cable has its own frame. The IP addresses stay the same, unless the router translates them with NAT (lesson 3.6).',
  },
  {
    myth: 'A ping to a router tests the path beyond it.',
    fact: 'A ping to a router’s address only tests the way to that router. A reply from 192.168.1.1 says nothing about 192.168.2.10.',
  },
  {
    myth: 'A gateway and a router are different things.',
    fact: 'The words are used loosely. A default gateway is the address of a router interface on your own network, the one your computer sends off-network traffic to.',
  },
  {
    myth: 'A route in one direction is enough.',
    fact: 'The reply needs a way back. If R2 has no row for 192.168.1.0/24, the request arrives and PC1 still sees a timeout.',
  },
];

/** Section 7: common mistakes and myths. */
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

/** Go deeper: a checklist when a packet does not arrive. */
export function RoutingChecklistDeeper() {
  return (
    <>
      <p>When a ping across routers fails, check in this order:</p>
      <ol>
        <li>Does the sender have the right address, mask and gateway?</li>
        <li>
          Is the gateway address really a router interface on that network?
        </li>
        <li>Does each router on the way have a row for the destination?</li>
        <li>Does each router on the way have a row for the way back?</li>
        <li>Is any route sending the packet back where it came from?</li>
      </ol>
    </>
  );
}
