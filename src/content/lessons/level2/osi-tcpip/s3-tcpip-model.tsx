import { Term } from '@/content/components/Term';
import { OSI_LAYERS, TCPIP_LAYERS, osiToTcpIp } from './logic';
import styles from './lesson.module.css';

const NOTES: Record<string, string> = {
  application: 'One layer does the work of three OSI layers',
  transport: 'The same job as OSI layer 4',
  internet: 'The same job as OSI layer 3',
  link: 'One layer does the work of two OSI layers',
};

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

// Built from osiToTcpIp, so the table can never disagree with the code.
function MappingTable() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>How the OSI layers map onto the TCP/IP layers</caption>
        <thead>
          <tr>
            <th scope="col">OSI layer</th>
            <th scope="col">TCP/IP layer</th>
            <th scope="col">Note</th>
          </tr>
        </thead>
        <tbody>
          {OSI_LAYERS.map((l) => {
            const mapped = osiToTcpIp(l.number);
            return (
              <tr key={l.number}>
                <th scope="row">
                  <span className={styles.nowrap}>
                    {l.number}. {l.name}
                  </span>
                </th>
                <td data-label="TCP/IP layer">{cap(mapped)}</td>
                <td data-label="Note">{NOTES[mapped]}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Section 3: the TCP/IP model. */
export function TcpIpModel() {
  return (
    <>
      <p>
        The internet was built on a different, shorter map. The{' '}
        <Term id="tcp-ip-model">TCP/IP model</Term> is named after its two best
        known protocols. It is described in <Term id="rfc">RFC</Term> 1122, a
        public document from 1989 that sets out what an internet host must do.
        RFC 1123, a companion document, covers the application protocols.
      </p>

      <h3>The four layers of RFC 1122</h3>
      <p>RFC 1122 names four layers. From the top down they are:</p>
      <ul>
        {TCPIP_LAYERS.map((l) => (
          <li key={l.name}>
            <strong>{l.name}.</strong> Its job is to {l.job}.
          </li>
        ))}
      </ul>
      <p>
        The <Term id="internet-layer">internet layer</Term> is named after IP,
        the Internet Protocol, whose job is to join many networks into one
        internet. Do not confuse it with &ldquo;the internet&rdquo; as a whole.
        The <Term id="link-layer">link layer</Term> is not one protocol. It is
        whatever moves frames across one link, such as Ethernet or Wi-Fi.
      </p>

      <h3>The five-layer model in many textbooks</h3>
      <p>
        Many textbooks teach a five-layer model: application, transport,
        network, data link and physical. It keeps the TCP/IP idea of one
        application layer, but splits the link layer in two, so that frames and
        signals can be taught separately. It is a teaching model, not a
        standard. This course uses OSI&rsquo;s seven layers for names and the
        four of RFC 1122 for how the internet really works.
      </p>

      <h3>How the two models line up</h3>
      <p>
        Both models use the same ideas, so you can match them. In most
        descriptions, the mapping is as follows. Layers 7, 6 and 5 become the
        application layer, layer 4 is the transport layer, layer 3 is the
        internet layer, and layers 2 and 1 are the link layer.
      </p>
      <MappingTable />
      <p>
        When you read a networking book or a job advert, expect OSI numbers.
        When you read an RFC, you will mostly see the four TCP/IP names.
      </p>
    </>
  );
}

/** Go deeper: where the two models came from. */
export function HistoryDeeper() {
  return (
    <>
      <p>
        ISO published the OSI reference model as ISO 7498 in 1984, and revised
        it as ISO/IEC 7498-1 in 1994. TCP/IP is older in practice: the ARPANET,
        an early research network, set 1 January 1983 as the day to switch from
        its older protocol, NCP, to TCP/IP, and the protocols were already
        running while OSI was still being written.
      </p>
      <p>
        The internet spread on the protocols that were already working and free
        to use. OSI stayed as the common vocabulary.
      </p>
    </>
  );
}

/** Go deeper: OSI's own protocols. */
export function OsiProtocolsDeeper() {
  return (
    <>
      <p>
        OSI was not only a model. ISO and the standards body of the telephone
        industry, now called ITU-T, also wrote protocols for the layers, for
        example a connectionless network protocol (CLNP), a transport protocol
        called TP4, an email standard (X.400) and a directory standard (X.500).
        They were detailed and some were used, but the internet did not adopt
        them as its main protocols. A few pieces did survive.
      </p>
      <p>
        The certificates that HTTPS uses (X.509) come from the X.500 directory
        standard. Many large networks still route with IS-IS, an OSI routing
        protocol. The directory protocol LDAP, still used to look up people and
        devices in organisations, began as a lighter way to reach X.500
        directories.
      </p>
    </>
  );
}
