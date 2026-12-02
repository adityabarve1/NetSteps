import styles from './lesson.module.css';

/** "Why it matters": where encapsulation shows up in real life. */
export function WhyItMatters() {
  return (
    <>
      <p>
        Headers and their sizes decide how fast and how reliably real networks
        work. Knowing the wrapping helps you read the numbers you meet.
      </p>
      <ul>
        <li>
          <strong>Real speed.</strong> A link rated at 1 Gbps never carries 1
          Gbps of your data. Headers, padding and the gaps between frames take a
          share, and small messages lose the most.
        </li>
        <li>
          <strong>Troubleshooting.</strong> A fault is often one layer&rsquo;s
          label going wrong: a wrong MAC address, a wrong IP address or a wrong
          port. Knowing which header holds which label tells you where to look.
        </li>
        <li>
          <strong>Slow or broken large transfers.</strong> When two devices
          disagree about the MTU, small messages work and big ones stall. That
          is a well-known puzzle, and now you know what the number is.
        </li>
        <li>
          <strong>Firewalls and network tools.</strong> Each reads certain
          headers. A rule on a port reads the TCP or UDP header, and a rule on
          an address reads the IP header.
        </li>
        <li>
          <strong>Network design.</strong> Choices such as jumbo frames and VLAN
          tags come from this arithmetic.
        </li>
        <li>
          <strong>The rest of this level.</strong> The next lessons zoom into
          the link layer: Ethernet and MAC addresses, switches, ARP and the
          check value.
        </li>
      </ul>
    </>
  );
}

type Entry = { term: string; what: string; example: string };

const ENTRIES: Entry[] = [
  {
    term: 'Encapsulation',
    what: 'Each layer wraps its data in its own header on the way down',
    example: 'Data, segment, packet, frame',
  },
  {
    term: 'Decapsulation',
    what: 'Each layer removes its own header on the way up, outermost first',
    example: 'Ethernet, then IPv4, then TCP',
  },
  {
    term: 'Header sizes',
    what: 'The bytes each layer adds in front (without options)',
    example: 'Ethernet 14, IPv4 20, TCP 20, UDP 8',
  },
  {
    term: 'Trailer',
    what: 'Bytes added after the data: only Ethernet’s check value here',
    example: 'FCS, 4 bytes',
  },
  {
    term: 'Frame size',
    what: 'Message + transport + IPv4 + 14 + 4 (padding if needed)',
    example: '100 bytes over TCP is 158 bytes',
  },
  {
    term: 'Next-header labels',
    what: 'Fields that tell the receiver what is inside',
    example: 'EtherType 0x0800; protocol 6 or 17',
  },
  {
    term: 'MTU',
    what: 'The largest payload of one frame on standard Ethernet',
    example: '1500 bytes, so a frame is up to 1518',
  },
  {
    term: 'Largest message',
    what: 'MTU minus the IPv4 and transport headers',
    example: '1460 bytes over TCP, 1472 over UDP',
  },
  {
    term: 'Smallest frame',
    what: '64 bytes; shorter packets get padding to 46 bytes',
    example: '10 bytes over UDP gets 8 bytes of padding',
  },
  {
    term: 'Overhead',
    what: 'Frame bytes that are not your message, as a share of the frame',
    example: '58 ÷ 1518 is about 3.8% for a full TCP frame',
  },
];

/** The cheat sheet: a table the learner can keep. */
export function CheatSheet() {
  return (
    <div data-prose="">
      <table className={styles.table}>
        <caption>Cheat sheet: encapsulation and headers</caption>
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
