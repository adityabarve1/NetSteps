import { Term } from '@/content/components/Term';
import { ADDRESS_SPACE } from './logic';
import styles from './lesson.module.css';

const fmt = (n: number) => n.toLocaleString('en-US');

/** Section 4: the address space and why it ran out. */
export function AddressSpace() {
  return (
    <>
      <p>
        With 32 bits, every bit can be 0 or 1, and each extra bit doubles the
        number of patterns. So there are 2 to the power 32 ={' '}
        {fmt(ADDRESS_SPACE.total)} different IPv4 addresses: about 4.3 billion.
        It sounded like more than anyone would ever need when the design was
        made in the early 1980s. A network of a few hundred computers was big
        then.
      </p>

      <h3>Why 4.3 billion was not enough</h3>
      <ul>
        <li>
          <strong>More devices than people.</strong> Each person now owns
          several: a phone, a laptop, a television, a watch, a speaker. Add
          servers, cars and sensors, and the count passes the whole address
          space.
        </li>
        <li>
          <strong>Some addresses are not for general use.</strong> Blocks are
          set aside for private networks, for multicast and for other jobs. The
          next section lists them.
        </li>
        <li>
          <strong>Big blocks were handed out generously.</strong> In the early
          days some organisations received {fmt(2 ** 24)} addresses at once, and
          many of them were never used.
        </li>
      </ul>

      <h3>What happened when the free pool ran out</h3>
      <p>
        This is <Term id="address-exhaustion">address exhaustion</Term>. The{' '}
        <Term id="iana">IANA</Term> keeps the master list. On 3 February 2011 it
        announced that its free pool was empty: it had handed its last blocks to
        the five <Term id="rir">regional internet registries</Term>. The
        registries then ran their own supply down one after another. APNIC, the
        registry for the Asia Pacific region, reached its last block in April
        2011, RIPE NCC (Europe and the Middle East) in September 2012, LACNIC
        (Latin America) in June 2014 and ARIN (North America) in September 2015.
        The fifth registry, AFRINIC (Africa), followed later. These dates come
        from the announcements of IANA and the registries.
      </p>
      <p>
        Exhaustion did not switch the internet off. Existing addresses kept
        working. New customers had to share addresses, buy unused blocks from
        other organisations or wait for addresses that someone returned. Three
        ideas stretched the supply:
      </p>
      <ol className={styles.steps}>
        <li>
          <strong>CIDR</strong> hands out blocks of the right size and not only
          fixed big ones (lesson 3.2).
        </li>
        <li>
          <strong>NAT</strong> lets a whole home or office share one public
          address (lesson 3.6).
        </li>
        <li>
          <strong>IPv6</strong> has 128 bits and so many more addresses that
          running out is no longer a worry (lesson 3.4).
        </li>
      </ol>

      <div data-prose="">
        <table className={styles.table}>
          <caption>Some blocks that are not handed to ordinary devices</caption>
          <thead>
            <tr>
              <th scope="col">Block</th>
              <th scope="col">Addresses</th>
              <th scope="col">Used for</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16</th>
              <td data-label="Addresses">
                {fmt(ADDRESS_SPACE.privateTotal)} in all
              </td>
              <td data-label="Used for">Private networks</td>
            </tr>
            <tr>
              <th scope="row">224.0.0.0/4</th>
              <td data-label="Addresses">{fmt(2 ** 28)}</td>
              <td data-label="Used for">Multicast</td>
            </tr>
            <tr>
              <th scope="row">240.0.0.0/4</th>
              <td data-label="Addresses">{fmt(2 ** 28)}</td>
              <td data-label="Used for">Reserved for the future</td>
            </tr>
            <tr>
              <th scope="row">127.0.0.0/8</th>
              <td data-label="Addresses">{fmt(2 ** 24)}</td>
              <td data-label="Used for">Loopback</td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Go deeper: who hands out the addresses. */
export function OwnershipDeeper() {
  return (
    <>
      <p>
        Addresses are handed down in a chain. IANA holds the whole space and
        gives large blocks to the five regional registries. A registry gives
        smaller blocks to internet providers and to large organisations. A
        provider gives one address, or a small block, to each customer.
      </p>
      <p>
        The word &ldquo;owner&rdquo; is a little loose. A holder is given the
        right to use a block and must follow the registry&rsquo;s rules. That is
        why a block can be traded or returned. It is also why a provider can
        change the public address of a home when it wishes to.
      </p>
    </>
  );
}
