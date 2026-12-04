import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 1: why bits go wrong, and the three ways to answer. */
export function WhyBitsGoWrong() {
  return (
    <>
      <p>
        Everything a network carries is <Term id="bit">bits</Term>: 0s and 1s.
        On a copper cable a bit is a small change in voltage. On fibre it is a
        flash of light, and on Wi-Fi it is a change in a radio wave. All of
        these signals share the world with <Term id="noise">noise</Term>: the
        hum of a nearby motor, a lightning strike, a loose connector, or another
        radio signal. Noise can push a signal far enough that the receiver reads
        a 0 as a 1. That wrong bit is a <Term id="bit-error">bit error</Term>.
      </p>
      <p>
        Bit errors are rare on a healthy cable. They are not impossible, and
        over billions of bits a day, rare still happens. The receiver cannot
        look at the data and see that a bit is wrong, because a flipped bit is
        still a perfectly good 0 or 1. So the sender adds some extra bits that
        let the receiver check.
      </p>

      <h3>The idea behind every check</h3>
      <ol className={styles.steps}>
        <li>
          <strong>The sender works out a small check value</strong> from the
          data, using a rule that both sides know.
        </li>
        <li>
          <strong>It sends the data and the check value together.</strong>
        </li>
        <li>
          <strong>The receiver works out the check value again</strong> from the
          data it received and compares it with the one that arrived.
        </li>
        <li>
          <strong>If the two differ, something was damaged.</strong> If they
          match, the data is probably fine.
        </li>
      </ol>
      <p>
        The word &ldquo;probably&rdquo; matters. A check value is far shorter
        than the data, so many different damaged messages share the same check
        value. A better rule makes that unlikely. No short rule makes it
        impossible. This lesson shows three rules, from the simplest to the one
        Ethernet uses.
      </p>

      <h3>Detecting is not repairing</h3>
      <p>
        Finding out that data is damaged is <strong>error detection</strong>.
        Repairing it is <Term id="error-correction">error correction</Term>, and
        it needs many more extra bits. Most networks choose to detect and then
        deal with the problem somewhere else: a bad frame is thrown away, and a
        higher layer asks for the data again if it still matters. Section 7
        comes back to this.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Three kinds of check in this lesson</caption>
          <thead>
            <tr>
              <th scope="col">Check</th>
              <th scope="col">Extra size</th>
              <th scope="col">Strength</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Parity</th>
              <td data-label="Extra size">1 bit</td>
              <td data-label="Strength">
                Catches an odd number of flipped bits
              </td>
            </tr>
            <tr>
              <th scope="row">Checksum</th>
              <td data-label="Extra size">16 bits for the Internet checksum</td>
              <td data-label="Strength">
                Catches most damage, but cannot see words that swap places
              </td>
            </tr>
            <tr>
              <th scope="row">CRC</th>
              <td data-label="Extra size">32 bits for Ethernet</td>
              <td data-label="Strength">
                Catches every short burst and nearly all other damage
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Go deeper: burst errors. */
export function BurstDeeper() {
  return (
    <>
      <p>
        Noise rarely flips a single bit on its own. A burst of interference that
        lasts a short while can damage several bits in a row. That is a{' '}
        <Term id="burst-error">burst error</Term>. Its length runs from the
        first damaged bit to the last, and the bits in between may or may not
        have changed. A burst from the first to the fifth bit, where only the
        first and fifth flipped, has length 5.
      </p>
      <p>
        This is why the checks in this lesson are judged on bursts as well as on
        single flips. Parity is weak against a burst, because a burst can flip
        an even number of bits. A CRC is designed to catch every burst up to a
        known length.
      </p>
    </>
  );
}
