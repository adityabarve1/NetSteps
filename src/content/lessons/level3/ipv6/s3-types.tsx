import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { Ipv6Text } from './Ipv6Text';
import { ADDRESS_TYPES } from './logic';

/** Section 3: address types and the prefixes that name them. */
export function AddressTypes() {
  return (
    <>
      <p>
        You can tell what kind of IPv6 address you have from its first bits, the
        same way you can tell a private IPv4 address from its first numbers. The
        first bits are the prefix, and each type has its own.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The main IPv6 address types</caption>
          <thead>
            <tr>
              <th scope="col">Type</th>
              <th scope="col">Prefix</th>
              <th scope="col">Example</th>
              <th scope="col">Used for</th>
              <th scope="col">Defined in</th>
            </tr>
          </thead>
          <tbody>
            {ADDRESS_TYPES.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td data-label="Prefix">
                  <Ipv6Text text={r.range} />
                </td>
                <td data-label="Example">
                  {r.shown === r.example ? (
                    <Ipv6Text text={r.shown} />
                  ) : (
                    r.shown
                  )}
                </td>
                <td data-label="Used for">{r.use}</td>
                <td data-label="Defined in">{r.rfc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>The three you meet first</h3>
      <p>
        A <Term id="global-unicast-address">global unicast address</Term> is a
        normal address that is unique worldwide and can be routed on the
        internet. It comes from <Ipv6Text text="2000::/3" />, so it starts with
        2 or 3.
      </p>
      <p>
        A <Term id="link-local-address">link-local address</Term> starts with{' '}
        <Ipv6Text text="fe80::/10" />. It works on one link only and is not
        routed. RFC 4291 says every IPv6 interface has at least one, so a device
        can talk to its neighbours before it has any other address.
      </p>
      <p>
        A <Term id="unique-local-address">unique local address</Term> starts
        with <Ipv6Text text="fc00::/7" />. It is the IPv6 counterpart to a
        private IPv4 range, for use inside one site. So the idea that IPv6 has
        no private addresses is a myth. In practice these addresses start with
        fd, because RFC 4193 sets the L bit to 1 for a prefix that is chosen
        locally.
      </p>
      <p>
        The documentation prefix <Ipv6Text text="2001:db8::/32" /> is kept for
        examples (RFC 3849). Every example address in this course comes from it,
        so you never see someone&rsquo;s real address.
      </p>
      <h3>No broadcast</h3>
      <p>
        IPv6 has no broadcast address. RFC 4291 says multicast takes over the
        job. A <Term id="multicast">multicast</Term> address names a group, and
        only devices that joined the group listen. For example,{' '}
        <Ipv6Text text="ff02::1" /> reaches every device on the link.
      </p>
    </>
  );
}

/** Go deeper: where the fd comes from, and the 40-bit random part. */
export function UniqueLocalDeeper() {
  return (
    <>
      <p>
        RFC 4193 builds a unique local prefix from the pieces: the 7-bit prefix{' '}
        <Ipv6Text text="fc00::/7" />, one bit called L that is set to 1 when the
        prefix is chosen locally, a 40-bit Global ID, and a 16-bit Subnet ID.
        With L set to 1 the first byte is{' '}
        <span className={styles.command}>fd</span>. The RFC says the L bit set
        to 0 may be defined in the future, which is why people write unique
        local addresses with fd.
      </p>
      <p>
        The 40-bit Global ID is meant to be random, so two sites that later join
        their networks are unlikely to have chosen the same prefix. The 16-bit
        Subnet ID leaves room for 65,536 subnets of 64 bits each inside one site
        prefix.
      </p>
    </>
  );
}
