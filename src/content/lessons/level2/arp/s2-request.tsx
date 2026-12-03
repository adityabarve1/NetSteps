import { Term } from '@/content/components/Term';
import { ARP_FIELDS, arpFrameLayout } from './logic';
import styles from './lesson.module.css';

/** Section 2: the ARP request. */
export function TheRequest() {
  return (
    <>
      <p>
        When PC1 needs a MAC address, it asks everybody. It sends an{' '}
        <Term id="arp-request">ARP request</Term>, which means in plain words:{' '}
        <strong>&ldquo;Who has 192.168.1.20? Tell 192.168.1.10.&rdquo;</strong>
      </p>
      <p>
        PC1 cannot send this question to one computer, because finding that
        computer is the whole problem. So the frame is a{' '}
        <Term id="broadcast">broadcast</Term>: its destination MAC address is{' '}
        <code className={styles.command}>FF-FF-FF-FF-FF-FF</code>. A switch
        floods a broadcast out of every port, so every computer on the local
        network receives the question.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>What an ARP request says</caption>
          <thead>
            <tr>
              <th scope="col">Where</th>
              <th scope="col">Field</th>
              <th scope="col">Value in our example</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Frame header</th>
              <td data-label="Field">Destination MAC</td>
              <td data-label="Value in our example">
                FF-FF-FF-FF-FF-FF (everyone)
              </td>
            </tr>
            <tr>
              <th scope="row">Frame header</th>
              <td data-label="Field">Source MAC</td>
              <td data-label="Value in our example">00-00-5E-00-53-01 (PC1)</td>
            </tr>
            <tr>
              <th scope="row">Frame header</th>
              <td data-label="Field">
                <Term id="ethertype">EtherType</Term>
              </td>
              <td data-label="Value in our example">0x0806, which means ARP</td>
            </tr>
            <tr>
              <th scope="row">ARP message</th>
              <td data-label="Field">Operation</td>
              <td data-label="Value in our example">1, a request</td>
            </tr>
            <tr>
              <th scope="row">ARP message</th>
              <td data-label="Field">Sender MAC and IP</td>
              <td data-label="Value in our example">
                00-00-5E-00-53-01 and 192.168.1.10
              </td>
            </tr>
            <tr>
              <th scope="row">ARP message</th>
              <td data-label="Field">Target MAC</td>
              <td data-label="Value in our example">
                00-00-00-00-00-00 (all zeros: that is the question)
              </td>
            </tr>
            <tr>
              <th scope="row">ARP message</th>
              <td data-label="Field">Target IP</td>
              <td data-label="Value in our example">192.168.1.20</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        Notice that PC1 puts its own addresses in the request. That is
        deliberate. The computer that owns 192.168.1.20 needs to know where to
        send its answer, and the request tells it.
      </p>
      <p>
        ARP stays on the local network. A router does not pass a broadcast on to
        another network, so the question never leaves. Only computers on the
        same local network, the same broadcast domain, can hear it.
      </p>
    </>
  );
}

/** Go deeper: the ARP packet, field by field. */
export function PacketDeeper() {
  const layout = arpFrameLayout();
  return (
    <>
      <p>
        An ARP message for IPv4 over Ethernet is {layout.arp} bytes long. It is
        defined in RFC 826 from 1982, and its layout has not changed. These are
        its fields, in order.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The 28-byte ARP message</caption>
          <thead>
            <tr>
              <th scope="col">Field</th>
              <th scope="col">Bytes</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            {ARP_FIELDS.map((f) => (
              <tr key={f.name}>
                <th scope="row">{f.name}</th>
                <td data-label="Bytes">{f.bytes}</td>
                <td data-label="Value">{f.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        The hardware type and the two lengths let ARP work for other kinds of
        network too, but Ethernet and IPv4 are by far the most common use.
      </p>
      <p>
        An Ethernet frame has a smallest size of {layout.total} bytes, counting
        the {layout.header}-byte header and the {layout.fcs}-byte{' '}
        <Term id="fcs">FCS</Term>. The ARP message is only {layout.arp} bytes,
        so the sender adds {layout.padding} bytes of{' '}
        <Term id="padding">padding</Term> to reach it: {layout.header} +{' '}
        {layout.arp} + {layout.padding} + {layout.fcs} = {layout.total}.
      </p>
    </>
  );
}
