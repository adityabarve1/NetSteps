import { Term } from '@/content/components/Term';
import { solicitedNode, formatIPv6, parseIPv6 } from '@/netcore/ipv6';
import styles from './lesson.module.css';
import { Ipv6Text } from './Ipv6Text';
import { IPV4_VS_IPV6, IPV6_HEADER_FIELDS, SOLICITED_EXAMPLE } from './logic';

/** Section 5: what is different from IPv4. */
export function WhatChanges() {
  return (
    <>
      <p>
        If you know IPv4, the table shows what is different. The rest of this
        section explains each row in a sentence.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>IPv4 and IPv6 side by side</caption>
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th scope="col">IPv4</th>
              <th scope="col">IPv6</th>
            </tr>
          </thead>
          <tbody>
            {IPV4_VS_IPV6.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.feature}</th>
                <td data-label="IPv4">{r.ipv4}</td>
                <td data-label="IPv6">{r.ipv6}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul>
        <li>
          <strong>A simpler header.</strong> The IPv6 header is always 40 bytes.
          The IPv4 header is 20 to 60 bytes because it can carry options. IPv6
          has no header checksum, which saves each router the work of
          recomputing one. Errors are still caught by the link layer and the
          transport layer.
        </li>
        <li>
          <strong>No broadcast.</strong> The jobs of broadcast are done with
          multicast groups, so only devices that care receive the packet.
        </li>
        <li>
          <strong>NDP instead of ARP.</strong> <Term id="ndp">NDP</Term> finds a
          neighbour&rsquo;s MAC address. It runs on top of{' '}
          <Term id="icmpv6">ICMPv6</Term>, as described in RFC 4861. It also
          finds routers.
        </li>
        <li>
          <strong>Routers do not split packets.</strong> Only the sender may
          fragment a packet in IPv6 (RFC 8200). Every link must carry packets of
          at least 1,280 bytes, so a sender can always fall back to that size.
        </li>
        <li>
          <strong>Hop limit.</strong> The IPv4 TTL field is called the{' '}
          <Term id="hop-limit">hop limit</Term> in IPv6. Each router lowers it
          by 1.
        </li>
      </ul>
    </>
  );
}

/** Go deeper: the fixed header, field by field. */
export function HeaderDeeper() {
  const total = IPV6_HEADER_FIELDS.reduce((sum, f) => sum + f.bytes, 0);
  return (
    <>
      <p>
        The fixed IPv6 header has these fields, in order (RFC 8200, section 3).
        Extra information goes into extension headers placed after it, and Next
        Header says what comes next.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The IPv6 header, {total} bytes in total</caption>
          <thead>
            <tr>
              <th scope="col">Field</th>
              <th scope="col">Bytes</th>
              <th scope="col">What it does</th>
            </tr>
          </thead>
          <tbody>
            {IPV6_HEADER_FIELDS.map((f) => (
              <tr key={f.name}>
                <th scope="row">{f.name}</th>
                <td data-label="Bytes">{f.bytes}</td>
                <td data-label="What it does">{f.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Go deeper: the multicast address behind neighbour discovery. */
export function SolicitedNodeDeeper() {
  const group = formatIPv6(solicitedNode(parseIPv6(SOLICITED_EXAMPLE) ?? []));
  return (
    <>
      <p>
        To find the MAC address of a neighbour, a device does not broadcast. It
        sends the question to a{' '}
        <Term id="solicited-node-multicast">
          solicited-node multicast address
        </Term>
        . This address is <Ipv6Text text="ff02::1:ff" /> followed by the last 24
        bits of the address being asked about (RFC 4291, section 2.7.1).
      </p>
      <p>
        For <Ipv6Text text={SOLICITED_EXAMPLE} /> the last 24 bits are{' '}
        <span className={styles.command}>00:5301</span> written as hex, so the
        group is <Ipv6Text text={group} />. Only a device whose own address ends
        in the same 24 bits listens to that group, so most devices on the link
        are not disturbed.
      </p>
    </>
  );
}
