import { Term } from '@/content/components/Term';
import { SPECIAL_BLOCKS } from './blocks';
import styles from './lesson.module.css';

/** Section 5: public, private and special addresses. */
export function PublicPrivateSpecial() {
  return (
    <>
      <p>
        Not every address is the same kind. A{' '}
        <Term id="public-address">public address</Term> is unique on the
        internet: only one device holds it, and packets from anywhere can be
        sent to it. A <Term id="private-address">private address</Term> comes
        from three blocks that standard RFC 1918 reserves for networks of your
        own.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The three private blocks (RFC 1918)</caption>
          <thead>
            <tr>
              <th scope="col">Block</th>
              <th scope="col">First address</th>
              <th scope="col">Last address</th>
              <th scope="col">Addresses</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">10.0.0.0/8</th>
              <td data-label="First address">10.0.0.0</td>
              <td data-label="Last address">10.255.255.255</td>
              <td data-label="Addresses">16,777,216</td>
            </tr>
            <tr>
              <th scope="row">172.16.0.0/12</th>
              <td data-label="First address">172.16.0.0</td>
              <td data-label="Last address">172.31.255.255</td>
              <td data-label="Addresses">1,048,576</td>
            </tr>
            <tr>
              <th scope="row">192.168.0.0/16</th>
              <td data-label="First address">192.168.0.0</td>
              <td data-label="Last address">192.168.255.255</td>
              <td data-label="Addresses">65,536</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        The number after the slash says how many bits at the start are fixed. In
        10.0.0.0/8 only the first octet is fixed, so the other three can be
        anything. Lesson 3.2 explains this notation, which is called{' '}
        <Term id="cidr">CIDR</Term>.
      </p>

      <h3>Private does not mean secret</h3>
      <p>
        Your home uses 192.168.1.0 and so does the home next door, and so do
        millions of others. That is allowed because private addresses are never
        sent across the internet. Internet providers do not route them across
        the public internet. A home router swaps your private address for its
        one public address when you go out, which is the job of{' '}
        <Term id="nat">NAT</Term> in lesson 3.6. Private is therefore about
        where an address can be used, not about hiding it.
      </p>
      <p>
        Take care at the edges of the blocks. 172.16.0.0/12 ends at
        172.31.255.255, so 172.32.0.1 is public. And 192.168.0.0/16 is only the
        addresses that start with 192.168. The address 192.169.1.1 is public.
      </p>

      <h3>Special addresses that are neither</h3>
      <ul>
        <li>
          <strong>127.0.0.0/8, loopback.</strong> The whole block means
          &ldquo;this computer&rdquo;, not only 127.0.0.1. A packet sent to a{' '}
          <Term id="loopback-address">loopback address</Term> never leaves the
          machine.
        </li>
        <li>
          <strong>169.254.0.0/16, link-local.</strong> A device that finds no
          DHCP server may choose a{' '}
          <Term id="link-local-address">link-local address</Term> for itself. It
          works only on the local network.
        </li>
        <li>
          <strong>100.64.0.0/10, shared address space.</strong> Internet
          providers use it for <Term id="cgnat">carrier-grade NAT</Term>. It is
          not one of the RFC 1918 blocks, and it is not public either.
        </li>
        <li>
          <strong>
            192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24, documentation.
          </strong>{' '}
          These are for examples, and this course uses them for that.
        </li>
        <li>
          <strong>224.0.0.0/4, multicast.</strong> One packet for a group of
          devices.
        </li>
      </ul>
      <p>
        Standards call a block set aside like this a{' '}
        <Term id="reserved-address">reserved address</Term> range. Every address
        outside these blocks is treated as public.
      </p>
    </>
  );
}

/** Go deeper: every special block. */
export function SpecialBlocksDeeper() {
  return (
    <>
      <p>
        The IANA keeps a registry of special-purpose blocks. These are the IPv4
        ones this course uses, in address order.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>IPv4 special-purpose blocks</caption>
          <thead>
            <tr>
              <th scope="col">Block</th>
              <th scope="col">Defined in</th>
              <th scope="col">Job</th>
            </tr>
          </thead>
          <tbody>
            {SPECIAL_BLOCKS.map((b) => (
              <tr key={b.range}>
                <th scope="row">{b.range}</th>
                <td data-label="Defined in">{b.rfc}</td>
                <td data-label="Job">{b.job}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        An address that a provider should never see as the source of traffic
        from the internet, such as a private or reserved one, is sometimes
        called a <Term id="bogon">bogon</Term>. Providers filter them out.
      </p>
    </>
  );
}

/** Go deeper: 0.0.0.0 and 255.255.255.255. */
export function SpecialTwoDeeper() {
  return (
    <>
      <p>
        <strong>0.0.0.0</strong> has several meanings, and the meaning depends
        on where you see it. As the source address of a packet it means &ldquo;I
        have no address yet&rdquo;: a device asking for an address from a DHCP
        server uses it. In a server&rsquo;s settings it can mean &ldquo;listen
        on every address I have&rdquo;. In a routing table, 0.0.0.0/0 is the
        default route, which matches every destination.
      </p>
      <p>
        <strong>255.255.255.255</strong> is the limited broadcast address. A
        packet sent to it goes to every device on the local network and no
        router passes it on. It is not the same as the broadcast address of a
        subnet, which is the last address of that subnet, such as 192.168.1.255.
        Lesson 3.2 shows how to find that one.
      </p>
    </>
  );
}
