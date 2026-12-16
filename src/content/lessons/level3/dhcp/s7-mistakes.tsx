import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'DHCP gives you the internet.',
    fact: 'DHCP gives your computer its settings: an address, a mask, a gateway and a DNS server. Whether packets then get to the internet depends on the router and your provider.',
  },
  {
    myth: 'Every device uses the same lease length.',
    fact: 'The server chooses the length, and it can differ between networks and even between pools. This lesson uses 600 seconds only so that you can watch it end.',
  },
  {
    myth: 'A fixed address typed inside the pool is safe.',
    fact: 'The server may not know about it and may give the same address to another device. Choose a typed address outside the pool, or use a reservation.',
  },
  {
    myth: 'A 169.254.x.y address means the network is fine.',
    fact: 'It means no server answered. The computer can talk only on its own link and reach nothing beyond it.',
  },
  {
    myth: 'The address belongs to the device for ever once it has it.',
    fact: 'A lease is permission for a time. If it is not renewed, the address goes back to the pool and may be given to someone else.',
  },
  {
    myth: 'DHCP works across routers by itself.',
    fact: 'A broadcast stops at the router. A relay is needed to reach a server in another network.',
  },
];

/** Section 7: common mistakes and myths. */
export function CommonMistakes() {
  return (
    <>
      <p>These are the mistakes beginners meet most often with DHCP.</p>
      <ul className={styles.myths}>
        {MYTHS.map((m) => (
          <li key={m.myth}>
            <p>
              <span className={styles.label}>Myth: </span>
              {m.myth}
            </p>
            <p>
              <span className={styles.label}>Fact: </span>
              {m.fact}
            </p>
          </li>
        ))}
      </ul>
      <p>
        DHCP has no password and no check of who is asking or answering. On a
        shared network, a device that pretends to be a server can hand out wrong
        settings. That is a security topic and is left to Level 7.
      </p>
    </>
  );
}

/** Go deeper: a checklist for a computer with no address. */
export function NoAddressChecklist() {
  return (
    <>
      <p>When a computer has no working address, work through these steps:</p>
      <ol>
        <li>
          Is the computer set to obtain an address automatically? If a fixed
          address is typed in, DHCP is not used at all.
        </li>
        <li>
          Is the cable plugged in, or is Wi-Fi connected to the right network?
          Without a link there is no Discover.
        </li>
        <li>
          Does the address start with 169.254? Then no server answered: look at
          the server and the cable to it.
        </li>
        <li>
          Is the pool full? Compare the number of devices with the number of
          addresses in the pool and with the lease time.
        </li>
        <li>
          Does the address look right but nothing outside works? Read the
          gateway and DNS server in the lease: a wrong gateway is a different
          fault (lesson 3.5).
        </li>
      </ol>
    </>
  );
}
