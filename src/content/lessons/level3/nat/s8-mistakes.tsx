import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'NAT is a firewall.',
    fact: 'NAT drops unsolicited packets only because they have no row. It was built to share addresses, and RFC 4864 says the protection comes from stateful filtering, not from the translation.',
  },
  {
    myth: 'NAT makes devices impossible to reach from outside.',
    fact: 'A device is unreachable from outside only while no row exists. Port forwarding creates a fixed row on purpose, and any connection that the device starts has a row for the server it talks to.',
  },
  {
    myth: 'Every device at home has its own public address.',
    fact: 'All of them share the router’s outside address, and the router tells their connections apart by port number. Under CGNAT they may share one with other homes too.',
  },
  {
    myth: 'The router changes the destination address on the way out.',
    fact: 'On the way out it changes the source address and port. The destination changes only on the way back, when the router restores the inside address.',
  },
  {
    myth: 'A row stays until the device is switched off.',
    fact: 'Rows time out when they are idle. In this simulation that is 60 seconds for ping, 2 minutes for UDP and 2 hours 4 minutes for TCP. After that a packet from outside is dropped.',
  },
  {
    myth: 'A ping uses ports, so NAT must treat it like a web connection.',
    fact: 'A ping has no ports. The router uses the identifier number of the echo request as a stand-in for the port.',
  },
];

/** Section 8: common mistakes and myths about NAT. */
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

/** Go deeper: a checklist for a ping that fails through a NAT router. */
export function NatChecklistDeeper() {
  return (
    <>
      <p>
        When a ping from a home computer to a far server fails, check in this
        order. The lab walks through the same list.
      </p>
      <ol>
        <li>Does the computer have the right address, mask and gateway?</li>
        <li>Does the home router have a default route to the provider?</li>
        <li>
          Is NAT switched on, with the inside and the outside interface the
          right way round?
        </li>
        <li>
          Can the far side answer an address on the public internet? A private
          source address gets no answer, because the far routers have no way
          back to it.
        </li>
        <li>
          Did the row time out? A reply that comes after the row is gone is
          dropped.
        </li>
      </ol>
    </>
  );
}
