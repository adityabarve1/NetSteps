import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { layer: string; field: string; value: string; means: string };

const ROWS: Row[] = [
  {
    layer: 'Link, on PC2',
    field: 'Destination MAC address',
    value: 'PC2’s own address',
    means: 'The frame is for this adapter, so keep it',
  },
  {
    layer: 'Link, on PC2',
    field: 'EtherType',
    value: '0x0800',
    means: 'An IPv4 packet is inside, so hand it to the IPv4 code',
  },
  {
    layer: 'Internet, on PC2',
    field: 'Protocol number',
    value: '6 (or 17)',
    means: 'A TCP segment (or a UDP datagram) is inside',
  },
  {
    layer: 'Transport, on PC2',
    field: 'Destination port',
    value: 'For example 443',
    means: 'Give the data to the program using that port',
  },
];

/** Section 4: how each layer knows who comes next. */
export function Unwrapping() {
  return (
    <>
      <p>
        The receiver cannot guess what is inside a frame. Each header carries a
        small label that says what comes next. This is how the right code gets
        each part. The process of taking the headers off, in reverse order, is
        called <Term id="decapsulation">decapsulation</Term>.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The labels that tell the receiver what comes next</caption>
          <thead>
            <tr>
              <th scope="col">Where</th>
              <th scope="col">Field</th>
              <th scope="col">Example value</th>
              <th scope="col">What PC2 does</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.field}>
                <th scope="row">{r.layer}</th>
                <td data-label="Field">{r.field}</td>
                <td data-label="Example value">{r.value}</td>
                <td data-label="What PC2 does">{r.means}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Three labels, three jobs</h3>
      <p>
        The <Term id="ethertype">EtherType</Term> is a 2-byte number in the
        Ethernet header. The number 0x0800 is written in{' '}
        <Term id="hexadecimal">hexadecimal</Term>, where the prefix 0x means
        &ldquo;this is a hex number&rdquo;. In ordinary numbers it is 2048. It
        says an IPv4 packet is inside. The value 0x0806 means ARP, and 0x86DD
        means IPv6.
      </p>
      <p>
        The <Term id="protocol-number">protocol number</Term> is one byte in the
        IPv4 header. The value 6 means TCP and 17 means UDP. The destination
        port in the TCP or UDP header then chooses the program. Level 4 explains
        ports in full.
      </p>
      <p>
        Read together, the three labels form a chain: the frame says IPv4, the
        packet says TCP, and the segment says which program. Each layer reads
        its own label and only that one.
      </p>

      <h3>What if the frame is damaged or for someone else?</h3>
      <p>
        The adapter checks the destination MAC address first. A frame for
        another adapter is ignored. It also checks the 4-byte check value. If it
        does not match, the adapter throws the frame away and the higher layers
        never see it. TCP notices the gap later and the sender tries again.
      </p>
    </>
  );
}

/** Go deeper: the type field and the length field. */
export function TypeOrLengthDeeper() {
  return (
    <>
      <p>
        The 2 bytes after the two MAC addresses have had two meanings. In the
        original Ethernet design, called Ethernet II, they hold a type, such as
        0x0800. In the IEEE 802.3 standard they can hold a length instead.
      </p>
      <p>
        The two do not clash. A length can be at most 1500, and the smallest
        type value in use is 0x0600, which is 1536. So a receiver looks at the
        number: 1536 or more is a type, and 1500 or less is a length. Most
        traffic on a normal network uses the type.
      </p>
    </>
  );
}

/** Go deeper: padding is dropped by the IP layer. */
export function PaddingDroppedDeeper() {
  return (
    <>
      <p>
        When a small packet is padded to fill the frame, the Ethernet header has
        no length of its own to say where the real data stops. The IPv4 header
        does. Its total length field gives the packet size, so the IP layer
        reads that many bytes and ignores the padding after them.
      </p>
      <p>
        The try-it later in this lesson shows the padding for a very small
        message. The receiver drops those bytes at the internet layer, before
        the transport layer sees anything.
      </p>
    </>
  );
}
