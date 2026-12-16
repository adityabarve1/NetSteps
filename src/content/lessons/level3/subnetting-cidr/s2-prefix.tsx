import { Term } from '@/content/components/Term';
import { subnetInfo } from '@/netcore/cidr';
import styles from './lesson.module.css';

// The prefixes of the table. Every number in it is worked out by cidr.ts.
const TABLE_PREFIXES = [8, 16, 24, 25, 26, 27, 28, 29, 30] as const;

const n = (v: number): string => v.toLocaleString('en-US');

/** Section 2: the prefix length and CIDR notation. */
export function PrefixAndCidr() {
  return (
    <>
      <p>
        A mask is always a run of 1s followed by a run of 0s. So instead of
        writing all four numbers, you can say how many 1s there are. That count
        is the <Term id="prefix-length">prefix length</Term>. A mask with 26
        ones is 255.255.255.192, and we write it as /26.
      </p>
      <p>
        Put the prefix length after the network address with a slash and you
        have <Term id="slash-notation">slash notation</Term>:{' '}
        <span className={styles.command}>192.168.10.64/26</span>. This way of
        writing a network is called <Term id="cidr">CIDR</Term> notation, after
        Classless Inter-Domain Routing. The standard that describes it, RFC
        4632, says a prefix is written as an address, a slash, and a decimal
        number from 0 to 32. It replaced the first CIDR standard, RFC 1519.
      </p>
      <p>
        CIDR means <Term id="classless-addressing">classless addressing</Term>:
        the prefix can be any length. Before it, the network part had one of
        three fixed sizes, the classes of lesson 3.1. Now a network can be as
        big or as small as it needs to be. The table shows the prefixes you will
        meet most often.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Common prefix lengths</caption>
          <thead>
            <tr>
              <th scope="col">Prefix</th>
              <th scope="col">Mask</th>
              <th scope="col">Host bits</th>
              <th scope="col">Addresses</th>
              <th scope="col">Usable hosts</th>
            </tr>
          </thead>
          <tbody>
            {TABLE_PREFIXES.map((p) => {
              const info = subnetInfo(`10.0.0.0/${String(p)}`);
              return (
                <tr key={p}>
                  <th scope="row">/{p}</th>
                  <td data-label="Mask">{info?.mask}</td>
                  <td data-label="Host bits">{info?.hostBits}</td>
                  <td data-label="Addresses">{n(info?.totalAddresses ?? 0)}</td>
                  <td data-label="Usable hosts">{n(info?.usableHosts ?? 0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>Reading a mask number</h3>
      <p>
        Only nine numbers can appear in a mask octet, because the 1s must come
        first: 0, 128, 192, 224, 240, 248, 252, 254 and 255. Each one has one
        more leading 1 than the one before. A prefix of /26 is three whole
        octets of 1s (24 bits) and then 2 more 1 bits: 255.255.255 and then
        11000000, which is 192.
      </p>
      <p>
        Each extra 1 bit halves the host part. So the usable hosts go down in
        steps: 254, 126, 62, 30, 14, 6, 2 for /24 to /30.
      </p>
    </>
  );
}

/** Go deeper: wildcard masks and masks that are not allowed. */
export function WildcardDeeper() {
  const info = subnetInfo('192.168.10.64/26');
  return (
    <>
      <p>
        A <Term id="wildcard-mask">wildcard mask</Term> is a mask turned inside
        out. Where the mask has a 1 the wildcard has a 0, and the other way
        round. For {info?.mask}, the wildcard mask is {info?.wildcard}. Some
        router configuration languages ask for a wildcard mask instead of a
        normal mask, so you may meet it again when you set up routers.
      </p>
      <p>
        A mask like 255.0.255.0 is not allowed. Its 1s are not in one run at the
        start, so it does not split an address into one network part and one
        host part. A valid mask is always one run of 1s and then one run of 0s.
      </p>
    </>
  );
}
