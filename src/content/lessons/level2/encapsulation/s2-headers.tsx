import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Part = { name: string; holds: string; size: string };

const PARTS: Part[] = [
  {
    name: 'Ethernet header',
    holds:
      'The destination and source MAC addresses, and a type that says what is inside',
    size: '14 bytes',
  },
  {
    name: 'IPv4 header',
    holds:
      'The source and destination IP addresses, the protocol number, a length and a header checksum',
    size: '20 bytes (more with options)',
  },
  {
    name: 'TCP header',
    holds:
      'The port numbers, a sequence number, flags and a checksum, among other fields',
    size: '20 bytes (more with options)',
  },
  {
    name: 'UDP header',
    holds: 'The port numbers, a length and a checksum',
    size: '8 bytes',
  },
  {
    name: 'Ethernet check value (FCS)',
    holds: 'A value worked out from the frame, so damage can be spotted',
    size: '4 bytes, at the end',
  },
];

/** Section 2: what a header holds and what a trailer is. */
export function WhatHeadersHold() {
  return (
    <>
      <p>
        Every header answers a few of the same questions: who is this for, who
        sent it, what is inside and how long is it. Each layer asks them about
        its own job. The transport layer cares which program should get the
        data, so its header holds port numbers. The internet layer cares which
        computer, so its header holds <Term id="ip-address">IP addresses</Term>.
        The link layer cares which adapter on this cable, so its header holds{' '}
        <Term id="mac-address">MAC addresses</Term>.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The headers in this lesson (without options)</caption>
          <thead>
            <tr>
              <th scope="col">Part</th>
              <th scope="col">What it holds</th>
              <th scope="col">Size</th>
            </tr>
          </thead>
          <tbody>
            {PARTS.map((h) => (
              <tr key={h.name}>
                <th scope="row">{h.name}</th>
                <td data-label="What it holds">{h.holds}</td>
                <td data-label="Size">{h.size}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>A trailer goes after the data</h3>
      <p>
        A <Term id="trailer">trailer</Term> works like a header, but it is added
        after the data instead of before it. In this lesson only one part is a
        trailer: the 4-byte <Term id="fcs">FCS</Term> at the end of an Ethernet
        frame. It is worked out from the rest of the frame, so the receiver can
        spot damage in transit. The last lesson of this level shows how.
      </p>
      <p>
        The IP, TCP and UDP checksums are different. They are fields inside
        their headers and add no trailer.
      </p>

      <h3>Why the sizes matter</h3>
      <p>
        Headers are not free. Each byte of header uses cable time that could
        have carried your data. The Ethernet, IPv4 and TCP headers and the check
        value add up to 58 bytes for every frame. A later section works out when
        that matters. For now, remember the four numbers 14, 20, 20 and 4. With
        UDP in place of TCP, the second 20 becomes 8.
      </p>
      <p>
        The IPv4 and TCP headers can be longer than 20 bytes when they carry
        options. In this lesson, and in the simulations, we use the 20-byte
        sizes.
      </p>
    </>
  );
}

type Field = { field: string; bytes: string; job: string };

const ETHERNET: Field[] = [
  {
    field: 'Destination MAC address',
    bytes: '6',
    job: 'Who the frame is for on this link',
  },
  { field: 'Source MAC address', bytes: '6', job: 'Who sent it' },
  { field: 'EtherType', bytes: '2', job: 'What is inside, such as IPv4' },
];

const IPV4: Field[] = [
  {
    field: 'Version and header length',
    bytes: '1',
    job: 'IPv4, and how long this header is',
  },
  {
    field: 'Type of service',
    bytes: '1',
    job: 'Priority hints for how to treat the packet',
  },
  {
    field: 'Total length',
    bytes: '2',
    job: 'Packet size in bytes, header included',
  },
  {
    field: 'Identification, flags and fragment offset',
    bytes: '4',
    job: 'Used to cut and rejoin packets',
  },
  {
    field: 'Time to live',
    bytes: '1',
    job: 'Counts down to stop endless loops',
  },
  {
    field: 'Protocol',
    bytes: '1',
    job: 'What is inside: 6 for TCP, 17 for UDP',
  },
  { field: 'Header checksum', bytes: '2', job: 'Checks this header only' },
  { field: 'Source IP address', bytes: '4', job: 'Who sent it' },
  { field: 'Destination IP address', bytes: '4', job: 'Who it is for' },
];

const TCP: Field[] = [
  { field: 'Source port', bytes: '2', job: 'Program that sent the data' },
  { field: 'Destination port', bytes: '2', job: 'Program that should get it' },
  {
    field: 'Sequence number',
    bytes: '4',
    job: 'Place of this data in the stream',
  },
  {
    field: 'Acknowledgment number',
    bytes: '4',
    job: 'What the sender has received',
  },
  {
    field: 'Header length and flags',
    bytes: '2',
    job: 'Size of this header, and control bits',
  },
  {
    field: 'Window size',
    bytes: '2',
    job: 'How much data the receiver can take',
  },
  { field: 'Checksum', bytes: '2', job: 'Checks header and data' },
  { field: 'Urgent pointer', bytes: '2', job: 'Rarely used' },
];

const UDP: Field[] = [
  { field: 'Source port', bytes: '2', job: 'Program that sent the data' },
  { field: 'Destination port', bytes: '2', job: 'Program that should get it' },
  { field: 'Length', bytes: '2', job: 'Header and data, in bytes' },
  { field: 'Checksum', bytes: '2', job: 'Checks header and data' },
];

function FieldTable({ title, rows }: { title: string; rows: Field[] }) {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Field</th>
            <th scope="col">Bytes</th>
            <th scope="col">Job</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.field}>
              <th scope="row">{r.field}</th>
              <td data-label="Bytes">{r.bytes}</td>
              <td data-label="Job">{r.job}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Go deeper: the fields of each header. */
export function FieldsDeeper() {
  return (
    <>
      <p>
        These are the fields behind the sizes above. You do not need to learn
        them. The point is that each size is the sum of a few small fields.
      </p>
      <FieldTable
        title="Ethernet header: 6 + 6 + 2 = 14 bytes"
        rows={ETHERNET}
      />
      <FieldTable
        title="IPv4 header: 1 + 1 + 2 + 4 + 1 + 1 + 2 + 4 + 4 = 20 bytes, without options"
        rows={IPV4}
      />
      <FieldTable
        title="TCP header: 2 + 2 + 4 + 4 + 2 + 2 + 2 + 2 = 20 bytes, without options"
        rows={TCP}
      />
      <FieldTable title="UDP header: 2 + 2 + 2 + 2 = 8 bytes" rows={UDP} />
      <p>
        The TCP header has more fields than UDP because TCP does more work: it
        keeps the data in order and re-sends what is lost. Level 4 covers it in
        full.
      </p>
    </>
  );
}

/** Go deeper: what is not part of the frame. */
export function PreambleDeeper() {
  return (
    <>
      <p>
        Before every frame the sender transmits 7 bytes of repeating bits, the
        preamble, and 1 byte called the start frame delimiter. They let the
        receiver&rsquo;s adapter lock on to the signal and find where the frame
        begins. After every frame there is a quiet gap of at least 12 bytes of
        time, the interframe gap.
      </p>
      <p>
        These 8 bytes and the gap are not part of the frame. The adapter handles
        them, your computer never sees them, and a frame&rsquo;s size is counted
        without them. They do use cable time, so a later section counts them as
        well.
      </p>
    </>
  );
}
