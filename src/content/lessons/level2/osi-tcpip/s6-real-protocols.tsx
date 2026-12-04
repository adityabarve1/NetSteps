import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { protocol: string; osi: string; tcpip: string; note: string };

const ROWS: Row[] = [
  {
    protocol: 'HTTP, SMTP, DNS',
    osi: '7',
    tcpip: 'Application',
    note: 'Browsers and web servers, mail, and name lookups',
  },
  {
    protocol: 'TCP and UDP',
    osi: '4',
    tcpip: 'Transport',
    note: 'TCP delivers reliably, UDP does not',
  },
  {
    protocol: 'IP (IPv4 and IPv6)',
    osi: '3',
    tcpip: 'Internet',
    note: 'IP addresses and routing',
  },
  {
    protocol: 'ICMP (used by ping)',
    osi: '3',
    tcpip: 'Internet',
    note: 'Travels inside IP packets and reports problems',
  },
  {
    protocol: 'Ethernet and Wi-Fi',
    osi: '1 and 2',
    tcpip: 'Link',
    note: 'Signals, frames and MAC addresses',
  },
  {
    protocol: 'ARP',
    osi: 'Between 2 and 3',
    tcpip: 'Link, by RFC 1122',
    note: 'Finds the MAC address that goes with an IP address',
  },
  {
    protocol: 'TLS (the “S” in HTTPS)',
    osi: 'No single layer',
    tcpip: 'Between transport and application',
    note: 'Encrypts a connection; books place it differently',
  },
];

/** Section 6: where real protocols fit, and where they do not. */
export function RealProtocols() {
  return (
    <>
      <p>
        The seven layers are a map, and real networks are the territory. Most
        protocols sit neatly on the map. A few do not, and knowing which ones is
        part of understanding the model.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Where some real protocols fit</caption>
          <thead>
            <tr>
              <th scope="col">Protocol</th>
              <th scope="col">OSI layer</th>
              <th scope="col">TCP/IP layer</th>
              <th scope="col">Note</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.protocol}>
                <th scope="row">{r.protocol}</th>
                <td data-label="OSI layer">{r.osi}</td>
                <td data-label="TCP/IP layer">{r.tcpip}</td>
                <td data-label="Note">{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Protocols that sit on the edge</h3>
      <p>
        <Term id="arp">ARP</Term> is the awkward one. IP works at layer 3 and
        talks in IP addresses, but a frame at layer 2 needs a MAC address. ARP
        is the go-between that finds the MAC address for an IP address on the
        same network. Some books draw it at layer 2, some at layer 3, and some
        between. RFC 1122 discusses it with the link layer. A whole lesson later
        in this level is about it.
      </p>
      <p>
        Encryption is the other one. A protocol called TLS protects the
        connection that carries HTTP. It sits above the transport layer and
        below the application&rsquo;s own messages, which fits no single OSI
        layer cleanly. Go deeper explains why people argue about it.
      </p>

      <h3>A map, not the territory</h3>
      <p>
        When a protocol does not fit one box, nothing is wrong with the
        protocol. The model is a tool for talking about networks, and a good
        tool still has limits. Use it to find the part of a network that
        matters, not to settle arguments about which box a protocol must sit in.
      </p>
    </>
  );
}

/** Go deeper: where TLS fits. */
export function TlsDeeper() {
  return (
    <>
      <p>
        TLS usually starts after the TCP connection is up (with HTTP/3, it is
        built into QUIC instead), and it protects the data that an application
        protocol such as HTTP then sends. By that description it could be layer
        5 (it manages a secure session), layer 6 (it encrypts and so changes how
        data is written) or layer 7 (it is part of the application&rsquo;s
        software).
      </p>
      <p>
        Textbooks and certification guides choose differently, and none of the
        choices is wrong. This course says only that TLS lies between transport
        and application.
      </p>
    </>
  );
}

/** Go deeper: where ICMP and ping fit. */
export function IcmpDeeper() {
  return (
    <>
      <p>
        ICMP, the protocol behind <code>ping</code>, is carried inside IP
        packets, like a transport protocol, but it is part of IP&rsquo;s own
        housekeeping: it reports errors and answers echo requests. It is
        normally drawn at the internet layer, next to IP.
      </p>
      <p>
        That is why a ping tests layers 1 to 3 and not the application. A reply
        proves that frames and packets can travel to the other device and back.
        It does not prove that a web server on that device is running.
      </p>
    </>
  );
}
