import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Field = { name: string; bytes: string; holds: string };

const FIELDS: Field[] = [
  {
    name: 'Destination MAC',
    bytes: '6 bytes',
    holds:
      'Who the frame is for. It comes first so the adapter can decide early.',
  },
  {
    name: 'Source MAC',
    bytes: '6 bytes',
    holds:
      'Who sent it. This is always the address of one adapter, never a group.',
  },
  {
    name: 'Type',
    bytes: '2 bytes',
    holds:
      'What is inside. The value 0x0800 means an IPv4 packet and 0x0806 means ARP.',
  },
  {
    name: 'Data (the payload)',
    bytes: '46 to 1500 bytes',
    holds:
      'The packet from the layer above. Shorter data is padded to 46 bytes.',
  },
  {
    name: 'FCS',
    bytes: '4 bytes',
    holds: 'A check value over everything from the destination to the data.',
  },
];

/** Section 5: the Ethernet frame, field by field. */
export function TheFrame() {
  return (
    <>
      <p>
        Now we can read a whole <Term id="frame">frame</Term>. The last lesson
        gave the sizes. Here is what each field is for, in the order it is sent.
      </p>
      <ol
        className={styles.fields}
        aria-label="The fields of an Ethernet frame, in order"
      >
        {FIELDS.map((f) => (
          <li key={f.name}>
            <strong>{f.name}</strong>
            {f.bytes}
          </li>
        ))}
      </ol>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The fields of an Ethernet frame</caption>
          <thead>
            <tr>
              <th scope="col">Field</th>
              <th scope="col">Size</th>
              <th scope="col">What it holds</th>
            </tr>
          </thead>
          <tbody>
            {FIELDS.map((f) => (
              <tr key={f.name}>
                <th scope="row">{f.name}</th>
                <td data-label="Size">{f.bytes}</td>
                <td data-label="What it holds">{f.holds}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Sizes you can add up</h3>
      <p>
        The header is 6 + 6 + 2 = 14 bytes, and the check value adds 4. A frame
        with the smallest allowed data, 46 bytes, is 14 + 46 + 4 = 64 bytes. A
        frame with the largest, 1500 bytes, is 14 + 1500 + 4 = 1518 bytes. A
        frame carrying 100 bytes of data is 14 + 100 + 4 = 118 bytes. (A VLAN
        tag, a 4-byte label that a later level explains, lets a frame grow to
        1522 bytes.)
      </p>

      <h3>The check value</h3>
      <p>
        The sender works out a <Term id="fcs">FCS</Term> from the bytes of the
        frame, using a <Term id="crc">CRC</Term>, and puts it at the end. The
        receiver repeats the sum. If its answer differs, the frame was damaged
        on the way. The receiver throws it away and does not repair it. The last
        lesson in this level shows how a CRC works.
      </p>
      <p>
        You met <Term id="padding">padding</Term> in the last lesson. If the
        data is under 46 bytes, the sender adds filler bytes to reach the
        64-byte minimum, and the receiver removes them.
      </p>
    </>
  );
}

/** Go deeper: the type or length field. */
export function TypeOrLengthDeeper() {
  return (
    <>
      <p>
        The 2-byte field after the addresses has two meanings, from the two
        families of the standard. In the IEEE 802.3 version it is a{' '}
        <strong>length</strong>: how many bytes of data follow. In the DIX
        version, now called Ethernet II, it is an{' '}
        <Term id="ethertype">EtherType</Term>: what kind of packet is inside.
      </p>
      <p>
        A receiver can tell them apart by size. A value of 1500 or less is a
        length. A value of 1536 (0x0600) or more is an EtherType. The values
        from 1501 to 1535 are not used. EtherType values you will meet are
        0x0800 (2048) for IPv4, 0x0806 (2054) for ARP, 0x86DD (34525) for IPv6
        and 0x8100 for a VLAN tag. On most networks today, frames use the
        EtherType form.
      </p>
    </>
  );
}

/** Go deeper: preamble, start marker and gap. */
export function PreambleGapDeeper() {
  return (
    <>
      <p>
        Before every frame, the sender transmits a{' '}
        <Term id="preamble">preamble</Term>: seven bytes of 10101010, then one
        byte, 10101011, that marks the start of the frame. The alternating bits
        let the receiver lock onto the timing of the signal.
      </p>
      <p>
        After the frame, the sender stays quiet for the time of 12 bytes before
        the next one. The preamble, the start marker and this gap are not part
        of the frame, so they are not counted in the 64 to 1518 bytes. They do
        use time on the cable, which is why the last lesson counted 178 wire
        bytes for a 158-byte frame.
      </p>
    </>
  );
}
