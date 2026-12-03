import styles from './lesson.module.css';

/** "Why it matters": where switches show up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        Switches are the quiet boxes that hold most local networks together. You
        meet their rules in many places.
      </p>
      <ul>
        <li>
          <strong>At home.</strong> The numbered sockets on the back of your
          router are switch ports, and a small extra switch is a cheap way to
          add more wired devices.
        </li>
        <li>
          <strong>In schools and offices.</strong> A building has many switches,
          joined by cables between them. Network staff read their MAC tables to
          find which port a device is plugged into.
        </li>
        <li>
          <strong>Fault finding.</strong> If a computer cannot reach others, you
          can check the link light, the port and whether the switch has learned
          the computer at all.
        </li>
        <li>
          <strong>Performance.</strong> With a switch, two computers can use the
          full speed of their cables while two others do the same. A hub made
          them take turns.
        </li>
        <li>
          <strong>Privacy on the local network.</strong> A switch sends most
          frames only to their destination, so other computers do not hear them.
          This helps, but it is not encryption, and a flooded frame still
          reaches every port.
        </li>
        <li>
          <strong>The rest of this level and the next.</strong> The next lesson,
          ARP, works because the switch floods a question to everyone. Level 3
          adds routers, and Level 4 adds spanning tree and VLANs.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'MAC table',
    what: 'The port on which each MAC address was last heard',
    example: '00-00-5E-00-53-01 on port 1',
  },
  {
    term: 'Learning',
    what: 'The source address of every frame goes in the table, with its port',
    example: 'A frame from PC1 on port 1: PC1 is on port 1',
  },
  {
    term: 'Forward',
    what: 'Known destination on another port: send out of that port only',
    example: 'PC3 is on port 3: out of port 3',
  },
  {
    term: 'Flood',
    what: 'Unknown destination or broadcast: out of every port but the incoming one',
    example: 'PC2 unknown, frame in on port 1: out of 2, 3 and 4',
  },
  {
    term: 'Filter',
    what: 'Destination is on the port the frame came in on: drop it',
    example: 'Two computers behind a hub on one port',
  },
  {
    term: 'Forgetting',
    what: 'Rows age out after a quiet time, often 300 s, and go when a cable is pulled',
    example: 'Silent for 5 minutes: the row is gone',
  },
  {
    term: 'Hub or switch',
    what: 'A hub repeats to every port. A switch reads addresses',
    example: 'Hub: everyone hears. Switch: mostly one port',
  },
  {
    term: 'Domains',
    what: 'One collision domain per switch port. One broadcast domain per switch, until VLANs',
    example: 'A broadcast reaches every port',
  },
  {
    term: 'Loops',
    what: 'Cables in a ring make a broadcast storm. Spanning tree prevents it',
    example: 'Three switches in a triangle',
  },
  {
    term: 'Store-and-forward wait',
    what: 'Frame bits divided by the bit rate',
    example: '1518 bytes at 1 Gbps: about 12.1 microseconds',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: switches</caption>
        <thead>
          <tr>
            <th scope="col">Term</th>
            <th scope="col">What it is</th>
            <th scope="col">Example</th>
          </tr>
        </thead>
        <tbody>
          {ENTRIES.map((e) => (
            <tr key={e.term}>
              <th scope="row">{e.term}</th>
              <td data-label="What it is">{e.what}</td>
              <td data-label="Example">{e.example}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
