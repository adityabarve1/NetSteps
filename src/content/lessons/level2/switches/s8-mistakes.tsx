import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'A switch reads IP addresses to decide where to send data.',
    fact: 'A plain switch reads only the MAC addresses in the frame header. It never opens the packet inside. Switches that also route, called layer 3 switches, are a different thing.',
  },
  {
    myth: 'A switch sends every frame out of every port.',
    fact: 'That describes a hub. A switch sends a frame out of one port when it knows the destination. It floods only unknown destinations and broadcasts.',
  },
  {
    myth: 'You have to tell a switch which computer is on which port.',
    fact: 'An unmanaged switch learns by itself from the source address of each frame. Nobody enters the table by hand.',
  },
  {
    myth: 'A switch remembers a device for ever once it has learned it.',
    fact: 'Rows age out, often after 300 seconds without a frame, and they are removed when a cable is unplugged. A forgotten device is learned again.',
  },
  {
    myth: 'A switch changes the MAC addresses in a frame.',
    fact: 'A normal switch passes the frame on unchanged. A router is the device that builds a new frame with new MAC addresses.',
  },
  {
    myth: 'The box my internet provider gave me is only a router.',
    fact: 'Home routers usually contain a switch for the numbered sockets on the back, often a Wi-Fi access point as well, and sometimes a modem. One case holds several devices.',
  },
  {
    myth: 'A faster switch makes my internet connection faster.',
    fact: 'A switch helps devices on your own network talk to each other without getting in each other’s way. The speed of your connection to the internet is set by the link from your provider.',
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

/** Go deeper: a troubleshooting checklist. */
export function TroubleshootingDeeper() {
  return (
    <>
      <p>
        When two computers on one switch cannot reach each other, a short
        checklist covers most causes.
      </p>
      <ol className={styles.steps}>
        <li>
          Is each cable in a port, and does the port show a link light? Without
          a link, nothing is learned.
        </li>
        <li>
          Are both computers cabled to the same switch, or to switches that are
          joined to each other?
        </li>
        <li>
          Do both computers have addresses in the same subnet, and are the
          addresses different? A clash looks like a switch problem and is not.
        </li>
        <li>
          If you can see the switch&rsquo;s table, is each computer on the port
          you expect? A device on an unexpected port points to a wrong cable.
        </li>
        <li>
          Did the table forget a quiet device? That fixes itself with the next
          frame.
        </li>
      </ol>
    </>
  );
}
