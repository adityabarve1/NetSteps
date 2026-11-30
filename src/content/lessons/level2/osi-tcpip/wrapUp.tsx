import styles from './lesson.module.css';

/** "Why it matters": where the layers show up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        The layers are the shared language of networking. People use them every
        day to find faults, to describe products and to split up work.
      </p>
      <ul>
        <li>
          <strong>Finding faults.</strong> &ldquo;Is it plugged in? Do I have an
          address? Does the site answer?&rdquo; is a walk up the layers. Each
          answer rules out a whole layer.
        </li>
        <li>
          <strong>Reading product names.</strong> A &ldquo;layer 2
          switch&rdquo;, a &ldquo;layer 3 switch&rdquo; and a &ldquo;layer 7
          load balancer&rdquo; tell you at once how far into each message the
          device looks.
        </li>
        <li>
          <strong>Building software.</strong> A web developer works at the top.
          A driver writer works near the bottom. Layers let each ignore the
          other.
        </li>
        <li>
          <strong>Security.</strong> A firewall rule on ports works at the
          transport layer, and a rule about web addresses works at the
          application layer. Knowing the layer tells you what a rule can and
          cannot see.
        </li>
        <li>
          <strong>Jobs and exams.</strong> Network engineers, support staff and
          security analysts all use layer numbers, and many certification exams
          ask about them.
        </li>
        <li>
          <strong>The rest of this level.</strong> The next lessons zoom into
          the bottom layers: the headers added on the way down, Ethernet and MAC
          addresses, switches, ARP and error detection.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'OSI model',
    what: 'A reference model with seven layers, used to describe networks',
    example: '7 Application down to 1 Physical',
  },
  {
    term: 'TCP/IP model',
    what: 'The four layers the internet really runs on (RFC 1122)',
    example: 'Application, Transport, Internet, Link',
  },
  {
    term: 'Layer 7, Application',
    what: 'Protocols that programs use to talk over the network',
    example: 'HTTP, SMTP, DNS',
  },
  {
    term: 'Layers 6 and 5',
    what: 'How data is written, and keeping track of a conversation',
    example: 'Text coding; done inside the program in TCP/IP',
  },
  {
    term: 'Layer 4, Transport',
    what: 'Gets data to the right program, using port numbers',
    example: 'TCP, UDP: a segment or datagram',
  },
  {
    term: 'Layer 3, Network',
    what: 'IP addresses, and moving packets across networks',
    example: 'IP, a router: a packet',
  },
  {
    term: 'Layer 2, Data link',
    what: 'Moves a frame across one link, using MAC addresses',
    example: 'Ethernet, Wi-Fi, a switch: a frame',
  },
  {
    term: 'Layer 1, Physical',
    what: 'Sends bits as signals',
    example: 'Copper, fibre, radio, a hub: bits',
  },
  {
    term: 'OSI to TCP/IP',
    what: 'Layers 7 to 5 are Application, 4 is Transport, 3 is Internet',
    example: 'Layers 2 and 1 together are Link',
  },
  {
    term: 'Device layers',
    what: 'The highest layer a device reads to decide what to do',
    example: 'Hub 1, switch 2, router 3, computer 1 to 7',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: OSI and TCP/IP</caption>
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
