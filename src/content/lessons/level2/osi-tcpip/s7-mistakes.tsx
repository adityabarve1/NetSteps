import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'The internet runs on the OSI model.',
    fact: 'The internet runs on the TCP/IP protocols, which have four layers. OSI is a reference model that people use to describe and teach networks. Its seven layers are a vocabulary, not the design of the internet.',
  },
  {
    myth: 'Every protocol fits in exactly one layer.',
    fact: 'Most do, but ARP and TLS sit on an edge, and ICMP is carried inside IP. The model is a map, and a map leaves out detail.',
  },
  {
    myth: 'Layer 7 is the program you are using, such as your browser.',
    fact: 'The application layer is the set of protocols that programs use to talk over the network, such as HTTP. The browser is a program that uses it.',
  },
  {
    myth: 'A router only works at layer 3.',
    fact: 'A router uses the IP address at layer 3 to choose a path, but it also receives a frame at layer 2 and sends a new frame on the next link. It needs layers 1 and 2 to do that.',
  },
  {
    myth: 'A switch reads IP addresses.',
    fact: 'An ordinary switch forwards frames by MAC address only. Some larger switches can also route at layer 3, which is why the answer can depend on the device.',
  },
  {
    myth: 'Layer 4 on one computer sends its data straight to layer 4 on the other.',
    fact: 'The two layers act as peers, but the data goes down the stack, across the cable and up the other stack. Only layer 1 touches the wire.',
  },
  {
    myth: 'The layers are separate boxes you can point at.',
    fact: 'They are jobs, done by software and hardware together. One chip or one program often does the work of several layers.',
  },
];

/** Myth and Fact cards. */
export function Myths() {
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

type Symptom = { sign: string; layer: string; check: string };

const SYMPTOMS: Symptom[] = [
  {
    sign: 'No link light, or Wi-Fi shows as not connected',
    layer: 'Layer 1 or 2',
    check: 'Check the cable or the Wi-Fi connection first',
  },
  {
    sign: 'Connected, but no valid IP address, or no reply from the router',
    layer: 'Layer 3 (or 2)',
    check: 'Check the IP address, then try ping to your router',
  },
  {
    sign: 'Ping to an address works, but a website does not load',
    layer: 'Layer 4 to 7',
    check: 'Try another site, then check DNS and the service itself',
  },
  {
    sign: 'A name does not resolve, yet its IP address does answer',
    layer: 'Layer 7 (DNS)',
    check: 'Look at the DNS setting or try another DNS server',
  },
];

/** Section 7: common mistakes and myths. */
export function CommonMistakes() {
  return (
    <>
      <p>
        These seven mix-ups come up again and again. Each is shown with the fact
        beside it.
      </p>
      <Myths />
      <p className={styles.note}>
        If you remember one sentence from this lesson, make it this one:{' '}
        <strong>
          the layers are a map for thinking about jobs, and the internet itself
          runs on the four-layer TCP/IP protocols.
        </strong>
      </p>
    </>
  );
}

/** Go deeper: troubleshooting by layer. */
export function TroubleshootDeeper() {
  return (
    <>
      <p>
        Engineers use the layers to find a fault. Start at the bottom and work
        up, or start where the symptom is and work down. Each step rules out a
        whole layer. Here is a short checklist:
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Which layer to suspect first</caption>
          <thead>
            <tr>
              <th scope="col">What you see</th>
              <th scope="col">Suspect</th>
              <th scope="col">First check</th>
            </tr>
          </thead>
          <tbody>
            {SYMPTOMS.map((s) => (
              <tr key={s.sign}>
                <th scope="row">{s.sign}</th>
                <td data-label="Suspect">{s.layer}</td>
                <td data-label="First check">{s.check}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        These are first guesses, not certainties. A fault at a lower layer often
        shows up as a symptom higher up: a website that will not load can still
        be a loose cable. That is why checking from the bottom up works well.
      </p>
    </>
  );
}
