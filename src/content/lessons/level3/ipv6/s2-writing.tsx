import { Term } from '@/content/components/Term';
import { formatIPv6, parseIPv6 } from '@/netcore/ipv6';
import styles from './lesson.module.css';
import { Ipv6Text } from './Ipv6Text';
import { FULL_EXAMPLE } from './logic';
import { Ipv6ShortenSim } from './sim';

const PAIRS = [
  FULL_EXAMPLE,
  '2001:0db8:0000:0000:0000:0000:0000:0001',
  '0000:0000:0000:0000:0000:0000:0000:0001',
  'fe80:0000:0000:0000:0000:0000:0000:0001',
  '2001:0db8:0000:0001:0000:0000:0000:0001',
];

/** Section 2: how to write a 128-bit address and shorten it. */
export function WritingAddresses() {
  return (
    <>
      <p>
        An IPv6 address has 128 bits. People do not write 128 ones and zeros.
        They write the address as eight groups of 16 bits, separated by colons,
        and each group as up to four <Term id="hexadecimal">hexadecimal</Term>{' '}
        digits. A group like this is sometimes called a{' '}
        <Term id="hextet">hextet</Term>. Eight groups of 16 bits make 128 bits.
      </p>
      <p>
        Here is the address from the simulation below, written in full. It has
        32 hex digits and 7 colons, which is 39 characters:
      </p>
      <p>
        <Ipv6Text text={FULL_EXAMPLE} />
      </p>
      <h3>Two rules make it shorter</h3>
      <p>
        RFC 5952 lists how to write an address so that everyone writes the same
        text for the same address.
      </p>
      <ol className={styles.steps}>
        <li>
          Drop the leading zeros of each group.{' '}
          <span className={styles.command}>0db8</span> becomes{' '}
          <span className={styles.command}>db8</span>. A group that is all zeros
          keeps a single <span className={styles.command}>0</span>. Write the
          letters a to f in lower case.
        </li>
        <li>
          Replace the longest run of groups that are all zeros with{' '}
          <span className={styles.command}>::</span>. If two runs are equally
          long, replace the first. Do not use{' '}
          <span className={styles.command}>::</span> for a single zero group.
        </li>
      </ol>
      <p>
        The <span className={styles.command}>::</span> can appear only once in
        an address. Two of them would make it impossible to know how many zero
        groups each stands for.
      </p>
      <h3>Watch it happen</h3>
      <Ipv6ShortenSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          The address is the same address at every step. Only the way it is
          written changes.
        </li>
        <li>
          The marked part is where the rule acts: first the run of zero groups,
          then the <span className={styles.command}>::</span> that replaces it.
        </li>
        <li>
          The character count falls from 39 to 25, but the address still stands
          for exactly 128 bits.
        </li>
      </ul>
      <h3>More examples</h3>
      <div data-prose="">
        <table className={styles.table}>
          <caption>
            Full form and RFC 5952 short form (documentation range)
          </caption>
          <thead>
            <tr>
              <th scope="col">Full form</th>
              <th scope="col">Short form</th>
            </tr>
          </thead>
          <tbody>
            {PAIRS.map((full) => (
              <tr key={full}>
                <th scope="row">
                  <Ipv6Text text={full} />
                </th>
                <td data-label="Short form">
                  <Ipv6Text text={formatIPv6(parseIPv6(full) ?? [])} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        In the last row, the single zero group in the third position stays as a
        lone <span className={styles.command}>0</span>. The longer run of three
        zero groups later is the one that becomes{' '}
        <span className={styles.command}>::</span>, which gives 2001:db8:0:1::1.
      </p>
    </>
  );
}

/** Go deeper: reading an address back, and IPv4 inside IPv6. */
export function ReadingBackDeeper() {
  const zeros = (parseIPv6('2001:db8::8:800:200c:417a') ?? []).filter(
    (g) => g === 0,
  ).length;
  return (
    <>
      <p>
        To read a short address, do the steps backward. Count the groups that
        are written, subtract from 8, and put that many zero groups where the{' '}
        <span className={styles.command}>::</span> is. In{' '}
        <Ipv6Text text="2001:db8::8:800:200c:417a" /> the written groups are{' '}
        {8 - zeros}, so <span className={styles.command}>::</span> stands for{' '}
        {zeros} groups of zeros.
      </p>
      <p>
        One more form exists. The last 32 bits may be written as an IPv4
        address. An <Term id="ipv4-mapped-address">IPv4-mapped address</Term>{' '}
        has 80 zero bits, then <span className={styles.command}>ffff</span>,
        then the IPv4 address, so <Ipv6Text text="::ffff:192.0.2.128" /> stands
        for the IPv4 address 192.0.2.128. RFC 4291 describes it as a way to show
        IPv4 nodes as IPv6 addresses.
      </p>
    </>
  );
}
