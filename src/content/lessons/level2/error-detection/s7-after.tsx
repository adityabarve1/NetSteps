import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';

/** Section 7: detection is not correction and not security. */
export function AfterDetection() {
  return (
    <>
      <p>
        A check only answers one question: was this damaged? What happens next
        depends on the layer.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>What happens after a check fails</caption>
          <thead>
            <tr>
              <th scope="col">Layer</th>
              <th scope="col">What it does</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Ethernet</th>
              <td data-label="What it does">
                Drops the frame. It does not ask the sender to try again and it
                does not tell anyone.
              </td>
            </tr>
            <tr>
              <th scope="row">Wi-Fi</th>
              <td data-label="What it does">
                Different: the receiver sends a short acknowledgement for every
                frame it got intact, and the sender tries again if none comes.
              </td>
            </tr>
            <tr>
              <th scope="row">TCP</th>
              <td data-label="What it does">
                Drops the segment. The data is never acknowledged, so the sender
                notices later and sends it again.
              </td>
            </tr>
            <tr>
              <th scope="row">UDP</th>
              <td data-label="What it does">
                Drops the datagram. Nobody resends it unless the application has
                its own rule.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        So a damaged Ethernet frame is lost, and getting the data there reliably
        is TCP&rsquo;s job, which a later level covers. Detecting damage is
        cheap. Repairing it needs many more extra bits, as the Go deeper block
        shows, and on a link where asking again is cheap, that is a waste.
      </p>

      <h3>Where error counting shows up</h3>
      <p>
        Many switches, routers and operating systems count the frames they threw
        away because the FCS did not match. The counter is often named{' '}
        <em>CRC errors</em> or <em>FCS errors</em>. A count that keeps rising
        usually points to a poor cable, a loose or dirty connector or heavy
        interference. This lesson has no &ldquo;on your own computer&rdquo; step
        for it, because the commands and names differ from system to system.
      </p>

      <h3>A CRC is not a security check</h3>
      <p>
        A CRC and a checksum guard against accidents, such as noise. They do not
        guard against a person. The rule is public, so anyone who changes data
        can work out the new check value and attach it, and the receiver will
        find nothing wrong. Protection against tampering needs a different tool,
        built on secret keys. A later level on security covers it.
      </p>
    </>
  );
}

/** Go deeper: Hamming codes. */
export function HammingDeeper() {
  return (
    <>
      <p>
        How many extra bits does it take to repair damage? The idea is the{' '}
        <Term id="hamming-distance">Hamming distance</Term>: the number of
        positions where two bit strings differ. If every valid codeword is at
        least 3 apart from every other, a word with one flipped bit is still
        only 1 away from the right codeword, and at least 2 away from all the
        others, so the receiver can tell which was meant.
      </p>
      <p>
        The Hamming code for 4 data bits uses 3 check bits, 7 bits in all. Put
        the check bits at positions 1, 2 and 4, and the data bits at positions
        3, 5, 6 and 7. Each check bit gives even parity over the positions whose
        number has its own bit set: position 1 covers 1, 3, 5 and 7, position 2
        covers 2, 3, 6 and 7, and position 4 covers 4, 5, 6 and 7.
      </p>
      <p>
        Take the data <span className={styles.bits}>1011</span>. The codeword is{' '}
        <span className={styles.bits}>0110011</span>. If position 6 flips to
        give <span className={styles.bits}>0110001</span>, the checks of
        positions 2 and 4 fail and the check of position 1 passes. Add the
        failing numbers, 2 + 4 = 6, and the result names the damaged position.
        The receiver flips it back.
      </p>
      <p>
        Three extra bits for four data bits is a heavy price, and a single code
        like this corrects one flip only. Correction is used where asking again
        is slow or impossible: error-correcting (ECC) memory in servers, storage
        devices, and radio links to far away spacecraft. These systems use
        stronger codes in the same family of ideas.
      </p>
    </>
  );
}
