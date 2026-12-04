import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 3: checksums and the Internet checksum. */
export function Checksums() {
  return (
    <>
      <p>
        A <Term id="checksum">checksum</Term> is the next idea: treat the data
        as numbers, add them up and send the total. If any number changes on the
        way, the total the receiver works out will almost always differ from the
        one that was sent.
      </p>
      <p>
        The Internet checksum is the one used by IPv4, TCP and UDP. It is
        described in RFC 1071. It works in four steps:
      </p>
      <ol className={styles.steps}>
        <li>
          <strong>Cut the data into 16-bit words</strong> (two{' '}
          <Term id="byte">bytes</Term> each). If the last word has only one
          byte, add a zero byte to fill it.
        </li>
        <li>
          <strong>Add all the words.</strong> The sum may be longer than 16
          bits.
        </li>
        <li>
          <strong>Fold the carry back in.</strong> Whatever sticks out above 16
          bits is added to the lowest bits. Repeat until the sum fits in 16
          bits.
        </li>
        <li>
          <strong>Flip every bit of the result.</strong> That is the{' '}
          <Term id="ones-complement">one&rsquo;s complement</Term>, and it is
          the checksum.
        </li>
      </ol>

      <h3>A worked example from RFC 1071</h3>
      <p>
        The data is the eight bytes{' '}
        <span className={styles.bits}>00 01 f2 03 f4 f5 f6 f7</span>, written in{' '}
        <Term id="hexadecimal">hexadecimal</Term>. Hex digits run 0 to 9 and a
        to f, and the prefix 0x only says that a number is in hex. The four
        16-bit words are 0001, f203, f4f5 and f6f7.
      </p>
      <pre className={styles.work}>{`  0001
+ f203
+ f4f5
+ f6f7
------
 2ddf0   the sum is 17 bits long
 ddf0 + 2 = ddf2   fold the carry back in
 220d    flip every bit of ddf2`}</pre>
      <p>
        The checksum is <span className={styles.bits}>0x220D</span>. The sender
        sends it together with the data.
      </p>

      <h3>How the receiver checks</h3>
      <p>
        The receiver adds up every word it received, the checksum included, and
        folds the carry back in the same way. If nothing was damaged, the result
        is ffff, all ones. Flipping every bit gives 0000. So a total of zero
        after the last step means the check passed. The Go deeper block below
        shows this with a real IPv4 header.
      </p>

      <h3>What a checksum cannot see</h3>
      <p>
        Addition does not care about order. 0001 plus f203 is f204, and so is
        f203 plus 0001. If two words swap places on the way, the sum is the same
        and the check passes, although the data is wrong. Two changes that
        cancel each other, one word going up by 1 and another going down by 1,
        also leave the sum unchanged.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Two orders of the same words give the same checksum</caption>
          <thead>
            <tr>
              <th scope="col">Words, in order</th>
              <th scope="col">Sum</th>
              <th scope="col">Checksum</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">0001 then f203</th>
              <td data-label="Sum">f204</td>
              <td data-label="Checksum">0x0DFB</td>
            </tr>
            <tr>
              <th scope="row">f203 then 0001</th>
              <td data-label="Sum">f204</td>
              <td data-label="Checksum">0x0DFB</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        A checksum is quick to work out, which is why it is used where speed
        matters. Its weakness with order is why Ethernet uses something
        stronger, which is the next section.
      </p>
    </>
  );
}

/** Go deeper: the one's-complement sum and the IPv4 header. */
export function Ipv4HeaderDeeper() {
  return (
    <>
      <p>
        Here is a real IPv4 header, in hex, with its checksum field set to 0000:{' '}
        <span className={styles.bits}>4500 0073 0000 4000 4011 0000</span>{' '}
        <span className={styles.bits}>c0a8 0001 c0a8 00c7</span>. These ten
        16-bit words add up to 2479c. Folding the carry gives 479c + 2 = 479e,
        and flipping every bit gives <strong>0xB861</strong>. That value goes
        into the checksum field.
      </p>
      <p>
        When the packet arrives, the receiver adds all ten words again, with
        b861 in place. The sum is 2fffd, which folds to ffff, and flipping every
        bit gives 0000. The header passes.
      </p>
      <p>
        The IPv4 checksum covers only the header, not the data. Every router
        that forwards the packet lowers the TTL field by one, so it must work
        out a new checksum for the header before sending the packet on.
      </p>
    </>
  );
}

/** Go deeper: why one's complement. */
export function CarryDeeper() {
  return (
    <>
      <p>
        Why fold the carry back in, instead of dropping it? The sum is done in
        one&rsquo;s complement arithmetic, where a carry out of the top place is
        added back at the bottom. The RFC calls it an end-around carry.
      </p>
      <p>
        RFC 1071 lists two properties that made this choice useful. A computer
        that handles bytes in the opposite order gets the same answer with its
        two bytes swapped, so different kinds of computer can cooperate. And
        when one field of a packet changes, the checksum can be updated from the
        old one instead of adding everything again, which RFC 1624 describes. A
        router can use this idea after it lowers the TTL.
      </p>
    </>
  );
}
