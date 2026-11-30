import { Term } from '@/content/components/Term';
import { OSI_LAYERS } from './logic';
import styles from './lesson.module.css';

// The table is built from the same list the quiz, the lab and the simulation
// use, so the lesson cannot disagree with them.
function LayerTable() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>The seven OSI layers, top to bottom</caption>
        <thead>
          <tr>
            <th scope="col">Layer</th>
            <th scope="col">Its job</th>
            <th scope="col">Chunk of data</th>
            <th scope="col">Examples</th>
          </tr>
        </thead>
        <tbody>
          {OSI_LAYERS.map((l) => (
            <tr key={l.number}>
              <th scope="row">
                <span className={styles.nowrap}>
                  {l.number}. {l.name}
                </span>
              </th>
              <td data-label="Its job">To {l.job}</td>
              <td data-label="Chunk of data">{l.pdu}</td>
              <td data-label="Examples">{l.examples.join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Section 2: the seven OSI layers. */
export function OsiLayers() {
  return (
    <>
      <p>
        The <Term id="osi-model">OSI model</Term> was written by the
        International Organization for Standardization (ISO). OSI stands for
        Open Systems Interconnection. It is a{' '}
        <Term id="reference-model">reference model</Term>: a map that names
        seven layers, numbered from 7 at the top to 1 at the bottom. Here they
        all are. The sections below explain them in three groups.
      </p>
      <LayerTable />
      <p>
        The last column names the chunk of data at each layer. A chunk like this
        is called a <Term id="pdu">PDU</Term>, short for protocol data unit. You
        will meet the names segment, packet and frame again in the next lesson.
      </p>

      <h3>Layers 7, 6 and 5: what the programs need</h3>
      <p>
        The <Term id="application-layer">application layer</Term> (7) is where a
        program meets the network. It holds protocols such as{' '}
        <Term id="http">HTTP</Term>, which browsers and web servers speak. The{' '}
        <Term id="presentation-layer">presentation layer</Term> (6) settles how
        the data is written, so both ends read it the same way. The{' '}
        <Term id="session-layer">session layer</Term> (5) keeps track of one
        conversation between two programs.
      </p>
      <p>
        An example for all three: you load a chat page. The browser asks for the
        page with HTTP (layer 7). The text arrives in an agreed coding (layer
        6). In OSI terms, keeping track of that conversation is the job of layer
        5. Real software often does these three jobs in one place, and Go deeper
        explains why that makes layers 5 and 6 hard to point at.
      </p>

      <h3>Layers 4 and 3: getting data to the right place</h3>
      <p>
        The <Term id="transport-layer">transport layer</Term> (4) carries data
        between the right programs on the two end computers. A port number says
        which program should get it: port 443 is the usual number for secure web
        traffic. <Term id="tcp">TCP</Term> and <Term id="udp">UDP</Term> work
        here. TCP delivers reliably, and UDP does not.
      </p>
      <p>
        The <Term id="network-layer">network layer</Term> (3) names devices with
        addresses, such as <Term id="ip-address">IP addresses</Term>, and moves{' '}
        <Term id="packet">packets</Term> across many networks. A{' '}
        <Term id="router">router</Term> works here. Layer 4 gets data to the
        right program, and layer 3 gets it to the right computer.
      </p>

      <h3>Layers 2 and 1: crossing one link</h3>
      <p>
        The <Term id="data-link-layer">data link layer</Term> (2) moves a{' '}
        <Term id="frame">frame</Term> across one link, from a device to its
        neighbour. It uses <Term id="mac-address">MAC addresses</Term>, which
        name network adapters on that link. Ethernet and Wi-Fi work here, and so
        does a <Term id="switch">switch</Term>.
      </p>
      <p>
        The <Term id="physical-layer">physical layer</Term> (1) sends raw bits
        as signals: voltage on copper, light in fibre or radio waves. Cables,
        connectors and radio frequencies belong here. Layer 1 knows nothing
        about meaning. It moves ones and zeros.
      </p>
    </>
  );
}

/** Go deeper: a phrase to remember the order. */
export function MnemonicDeeper() {
  return (
    <>
      <p>
        People use sentences to remember the order. From the bottom up, the
        first letters of &ldquo;Please Do Not Throw Sausage Pizza Away&rdquo;
        give Physical, Data link, Network, Transport, Session, Presentation,
        Application. From the top down, &ldquo;All People Seem To Need Data
        Processing&rdquo; does the same job.
      </p>
      <p>
        A phrase helps you recall the order for an exam. Understanding what each
        layer does is what helps you fix a real network.
      </p>
    </>
  );
}

/** Go deeper: the two halves of layer 2. */
export function SublayersDeeper() {
  return (
    <>
      <p>
        The IEEE, the body that writes the Ethernet and Wi-Fi standards, splits
        layer 2 into two sub-parts. The lower part, medium access control (MAC),
        decides when a device may send on a shared medium and holds the MAC
        address. The upper part, logical link control (LLC), lets different
        higher protocols share one link.
      </p>
      <p>
        Most everyday Ethernet frames use a type field instead of an LLC header,
        so people usually say &ldquo;layer 2&rdquo;. The name MAC address comes
        from the lower part.
      </p>
    </>
  );
}

/** Go deeper: why layers 5 and 6 are hard to point at. */
export function HardToPointAtDeeper() {
  return (
    <>
      <p>
        On the internet, the jobs of layers 5, 6 and 7 are done by the program
        itself. A browser opens its own conversations, chooses how to write the
        text and speaks HTTP, all inside one piece of software. There is no
        separate &ldquo;session program&rdquo; or &ldquo;presentation
        program&rdquo; for a network engineer to find.
      </p>
      <p>
        That is why the TCP/IP model, which you meet next, has no layers 5 and
        6. The jobs still exist. They are not separate layers.
      </p>
    </>
  );
}
