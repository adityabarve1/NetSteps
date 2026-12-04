import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

type Row = { where: string; check: string; covers: string };

const ROWS: Row[] = [
  {
    where: 'Ethernet frame',
    check: 'FCS: CRC-32 (32 bits)',
    covers:
      'From the destination address to the end of the data, padding included. Not the preamble.',
  },
  {
    where: 'Wi-Fi frame',
    check: 'FCS: CRC-32 (32 bits)',
    covers: 'The frame header and the data.',
  },
  {
    where: 'IPv4 header',
    check: 'Internet checksum (16 bits)',
    covers: 'The header only, not the data. Every router works it out again.',
  },
  {
    where: 'TCP segment',
    check: 'Internet checksum (16 bits)',
    covers:
      'The TCP header and data, plus a few fields copied from the IP header.',
  },
  {
    where: 'UDP datagram',
    check: 'Internet checksum (16 bits)',
    covers:
      'Header and data, plus the same IP fields. Optional in IPv4, required in IPv6.',
  },
  {
    where: 'IPv6 header',
    check: 'None',
    covers: 'IPv6 dropped the header checksum. See the Go deeper block.',
  },
  {
    where: 'Some serial links and memory',
    check: 'A parity bit',
    covers: 'One extra bit for each group of data bits.',
  },
];

/** Section 6: where each check is used. */
export function WhereUsed() {
  return (
    <>
      <p>
        You met a few of these names in the lessons on encapsulation and
        Ethernet. Now each one has a meaning. Real networks stack several
        checks, because each layer protects its own piece, and the pieces are
        different sizes.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Where each check is found</caption>
          <thead>
            <tr>
              <th scope="col">Where</th>
              <th scope="col">Check</th>
              <th scope="col">What it covers</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.where}>
                <th scope="row">{r.where}</th>
                <td data-label="Check">{r.check}</td>
                <td data-label="What it covers">{r.covers}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Why the checks pile up</h3>
      <p>
        The <Term id="fcs">FCS</Term> at the end of an{' '}
        <Term id="frame">Ethernet frame</Term> protects one link only. The frame
        is rebuilt at every router, and its FCS is worked out again each time.
        The TCP checksum travels with the data from one end to the other, so it
        can catch damage that happened inside a router, after the link check had
        already passed. A <Term id="tcp">TCP</Term> or <Term id="udp">UDP</Term>{' '}
        checksum is a last check before the data reaches an application.
      </p>
      <p>
        That is also why each check can use a different rule. The link check is
        a CRC, strong against noise on the wire and cheap to build into
        hardware. The Internet checksum is quick to work out in software, which
        suits the header of a packet that a router must process millions of
        times a second.
      </p>
    </>
  );
}

/** Go deeper: IPv6 and the checksum. */
export function Ipv6Deeper() {
  return (
    <>
      <p>
        IPv6 has no checksum in its header. Two reasons are usually given.
        First, the link layer already has a CRC and the transport layer has its
        own checksum, so a header check was a third layer of protection. Second,
        every router lowers the hop limit, the IPv6 counterpart of TTL, and in
        IPv4 each such change forced the router to work out the header checksum
        again.
      </p>
      <p>
        To make up for it, the UDP checksum is optional in IPv4, where a value
        of zero means &ldquo;not calculated&rdquo;, but it is required in IPv6.
        A narrow exception exists for some tunnel traffic (RFC 6935). The IPv6
        pseudo-header, the fields that the transport checksum borrows from the
        IP header, includes both addresses, so damage to an address is still
        caught by the transport checksum.
      </p>
    </>
  );
}
