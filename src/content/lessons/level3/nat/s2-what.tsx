import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { moment: string; from: string; to: string };

// These strings are checked against the NAT engine in index.numbers.test.tsx.
const ROWS: Row[] = [
  {
    moment: 'PC1 sends (inside)',
    from: '192.168.1.10:51000',
    to: '203.0.113.50:443',
  },
  {
    moment: 'After the router rewrites the source (outside)',
    from: '198.51.100.7:49152',
    to: '203.0.113.50:443',
  },
  {
    moment: 'The server replies (outside)',
    from: '203.0.113.50:443',
    to: '198.51.100.7:49152',
  },
  {
    moment: 'After the router rewrites the destination (inside)',
    from: '203.0.113.50:443',
    to: '192.168.1.10:51000',
  },
];

/** Section 2: what NAT does, step by step. */
export function WhatNatDoes() {
  return (
    <>
      <p>
        The kind of NAT in a home router has a long name:{' '}
        <Term id="napt">network address and port translation</Term>, NAPT. RFC
        3022 (January 2001) calls it Traditional NAT, and RFC 2663 (August 1999)
        explains the words around it. It changes two things in a packet: the IP
        address and the <Term id="port-number">port number</Term>. A port number
        says which connection on a computer a packet belongs to. For a ping,
        which has no ports, the router uses the ping&rsquo;s identifier number
        in the same way.
      </p>
      <p>
        Two names are useful. The{' '}
        <Term id="inside-address">inside address</Term> is the one a device has
        in the home network. The{' '}
        <Term id="outside-address">outside address</Term> is the one the router
        has on the side that faces the internet. The router works in four steps:
      </p>
      <ol>
        <li>
          A device on the inside sends a packet to a server. The router receives
          it.
        </li>
        <li>
          The router replaces the <strong>source</strong> address and port with
          its own outside address and a free port. It writes a row that says
          which inside device and port that outside port stands for.
        </li>
        <li>
          The server answers to the outside address and that port. The server
          never sees the private address.
        </li>
        <li>
          The router finds the row for that port, replaces the{' '}
          <strong>destination</strong> with the inside address and port, and
          sends the packet in.
        </li>
      </ol>
      <div data-prose="">
        <table className={styles.table}>
          <caption>
            One web connection from PC1, before and after each rewrite
          </caption>
          <thead>
            <tr>
              <th scope="col">Moment</th>
              <th scope="col">From (source)</th>
              <th scope="col">To (destination)</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.moment}>
                <th scope="row">{r.moment}</th>
                <td data-label="From" className={styles.mono}>
                  {r.from}
                </td>
                <td data-label="To" className={styles.mono}>
                  {r.to}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        On the way out only the source changes. On the way back only the
        destination changes. The other end of the connection stays the same in
        every row. That is why the server can answer without knowing anything
        about the home network.
      </p>
    </>
  );
}

/** Go deeper: checksums change too. */
export function ChecksumDeeper() {
  return (
    <>
      <p>
        When the router changes an address or a port, the{' '}
        <Term id="checksum">checksum</Term> of the packet is no longer right.
        The IP header checksum covers the addresses, and the TCP or UDP checksum
        covers the addresses and ports too. A NAT router must correct them, or
        the next device would think the packet was damaged.
      </p>
      <p>
        RFC 3022 section 4.2 explains that these headers use a one&rsquo;s
        complement sum, so the router only needs the arithmetic difference
        between the old and the new value. It does not add up the whole packet
        again. Level 2 showed a checksum worked out from scratch; this is the
        shortcut routers use.
      </p>
    </>
  );
}
