import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = {
  message: string;
  frame: string;
  extra: string;
  overhead: string;
};

const ROWS: Row[] = [
  {
    message: '1 byte of UDP',
    frame: '64 bytes',
    extra: '17 bytes of padding',
    overhead: '98.4%',
  },
  {
    message: '100 bytes of TCP',
    frame: '158 bytes',
    extra: 'none',
    overhead: '36.7%',
  },
  {
    message: '1460 bytes of TCP',
    frame: '1518 bytes',
    extra: 'none',
    overhead: '3.8%',
  },
];

/** Section 5: overhead, the MTU and the smallest frame. */
export function OverheadAndMtu() {
  return (
    <>
      <p>
        All the bytes that are not your message are{' '}
        <Term id="overhead">overhead</Term>: the headers, the check value and
        any padding. Overhead is the price of a layered network. It is small for
        a big message and large for a tiny one.
      </p>

      <h3>The biggest message that fits: the MTU</h3>
      <p>
        A standard Ethernet link carries at most 1500 bytes of payload in one
        frame. That limit is the <Term id="mtu">MTU</Term>, the maximum
        transmission unit. The payload of the frame is the IPv4 packet, so the
        packet can be at most 1500 bytes, including its own header.
      </p>
      <p>
        Take away the 20-byte IPv4 header and the 20-byte TCP header and 1460
        bytes are left for your message. With UDP&rsquo;s 8-byte header, 1472
        bytes are left. Add the 14-byte Ethernet header and the 4-byte check
        value to the full 1500 and the largest frame is 1518 bytes.
      </p>
      <p>
        In this lesson one message always fits in one frame. Real programs often
        send more. TCP then cuts the data into several segments, each sized to
        fit.
      </p>

      <h3>The smallest frame: padding</h3>
      <p>
        An Ethernet frame must be at least 64 bytes, counting the header and the
        check value but not the preamble. That leaves at least 46 bytes for the
        payload. If the IPv4 packet is shorter than 46 bytes, the sender adds{' '}
        <Term id="padding">padding</Term> after it, to reach 46. The padding
        sits before the check value, and the receiver drops it.
      </p>
      <p>
        Worked example: a 10-byte message over UDP. The datagram is 10 + 8 = 18
        bytes, and the packet is 18 + 20 = 38 bytes. That is 8 bytes short of
        46, so Ethernet adds 8 bytes of padding. The frame is 14 + 46 + 4 = 64
        bytes.
      </p>

      <h3>Three messages, side by side</h3>
      <div data-prose="">
        <table className={styles.table}>
          <caption>How much of the frame is not your message</caption>
          <thead>
            <tr>
              <th scope="col">Message</th>
              <th scope="col">Frame</th>
              <th scope="col">Padding</th>
              <th scope="col">Not your message</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.message}>
                <th scope="row">{r.message}</th>
                <td data-label="Frame">{r.frame}</td>
                <td data-label="Padding">{r.extra}</td>
                <td data-label="Not your message">{r.overhead}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        The share is the frame minus the message, divided by the frame. For the
        full TCP frame that is 58 ÷ 1518, about 3.8 percent. Padding counts as
        overhead, which is why a 1-byte message is almost all overhead. The next
        part of the lesson lets you try any size.
      </p>
    </>
  );
}

/** Go deeper: bytes on the cable. */
export function WireBytesDeeper() {
  return (
    <>
      <p>
        The cable carries more than the frame. Counting the 8 bytes of preamble
        and start marker before it and the 12-byte gap after it, a full
        1518-byte frame uses 1538 bytes of cable time. Your 1460 bytes of
        message are 94.93 percent of that.
      </p>
      <p>
        So there are two fair figures. 3.8 percent of the frame is overhead, and
        the message gets about 94.9 percent of the cable time. The try-it shows
        both.
      </p>
    </>
  );
}

/** Go deeper: why real sizes can differ. */
export function RealSizesDeeper() {
  return (
    <>
      <ul>
        <li>
          <strong>VLAN tag.</strong> Some networks add a 4-byte tag, defined by
          IEEE 802.1Q, to the Ethernet header. A tagged frame can be up to 1522
          bytes.
        </li>
        <li>
          <strong>Jumbo frames.</strong> Some networks use a larger MTU, often
          9000 bytes, to cut overhead. It is not part of the standard, and every
          device on the path must agree to it.
        </li>
        <li>
          <strong>TCP options.</strong> Real TCP headers often carry options,
          such as timestamps. They make the header longer than 20 bytes, so the
          usable message in one segment is often 1448 bytes rather than 1460.
        </li>
        <li>
          <strong>Other links.</strong> Wi-Fi and other links have their own
          frame formats and limits. The numbers here are for standard Ethernet.
        </li>
      </ul>
    </>
  );
}
