import { Term } from '@/content/components/Term';
import styles from './lesson.module.css';
import { CrcSim } from './sim';

/** Section 4: CRC, with the primary simulation. */
export function CrcDivision() {
  return (
    <>
      <p>
        A <Term id="crc">CRC</Term>, a cyclic redundancy check, is the check
        that Ethernet and Wi-Fi use. It looks like long division from school,
        with one change: there is no borrowing and no carrying. The sender
        divides its data by a fixed bit pattern, and the leftover is the check
        value.
      </p>
      <p>
        The only operation is <Term id="xor">XOR</Term>. It compares two bits
        and gives 0 if they are the same and 1 if they differ: 0 XOR 0 = 0, 1
        XOR 1 = 0, and 0 XOR 1 = 1 XOR 0 = 1. It is addition with the carry
        thrown away.
      </p>

      <h3>The four steps of the sender</h3>
      <ol className={styles.steps}>
        <li>
          <strong>Agree on a generator.</strong> The{' '}
          <Term id="generator">generator</Term> is a short bit pattern that
          starts with 1, for example <span className={styles.bits}>1011</span>.
          Both ends use the same one. A generator of 4 bits gives a check value
          of 3 bits.
        </li>
        <li>
          <strong>Add zeros.</strong> Put as many zeros after the data as the
          check value will have: 3 zeros for the generator 1011.
        </li>
        <li>
          <strong>Divide, using XOR.</strong> Find the leftmost 1. Write the
          generator under it and XOR. Repeat on the next leftmost 1, until no 1
          is left except possibly in the last 3 places.
        </li>
        <li>
          <strong>Attach the remainder.</strong> The last 3 bits are the{' '}
          <Term id="remainder">remainder</Term>. The sender replaces the zeros
          with it. Data plus remainder is the{' '}
          <Term id="codeword">codeword</Term>, and it is what gets sent.
        </li>
      </ol>

      <h3>A small example by hand</h3>
      <p>
        Data <span className={styles.bits}>1001</span>, generator{' '}
        <span className={styles.bits}>1011</span>. Add 3 zeros to get{' '}
        <span className={styles.bits}>1001000</span>.
      </p>
      <pre className={styles.work}>{`1001000
1011        XOR at position 0
-------
0010000
  1011      XOR at position 2
-------
0000110     remainder: 110`}</pre>
      <p>
        The codeword is <span className={styles.bits}>1001110</span>: the data
        1001, then the remainder 110.
      </p>

      <h3>The receiver divides the whole codeword</h3>
      <p>
        The receiver does not need to know which bits are data. It divides
        everything that arrived by the same generator, without adding any zeros.
        A correct codeword always leaves a remainder of <strong>zero</strong>,
        because the sender made it exactly divisible. Divide{' '}
        <span className={styles.bits}>1001110</span> by 1011 and you will find
        000. Any other remainder means the bits were damaged.
      </p>

      <h3>Watch it: one division, a good frame and two damaged ones</h3>
      <p>
        The simulation uses a longer message,{' '}
        <span className={styles.bits}>11010011101100</span>. It divides it by
        1011 one XOR at a time, sends the codeword, and then lets noise damage
        it twice. Position 0 is the leftmost bit.
      </p>
      <CrcSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          The division is nine XORs. Each one clears the leftmost 1 that is
          left, and only what is outside the last 3 places has to be cleared.
        </li>
        <li>
          The same division on the receiver&rsquo;s side leaves 000 for the good
          codeword and 101 when bit 3 flips. A single flipped bit anywhere in
          the codeword changes the remainder.
        </li>
        <li>
          The last step is a surprise. Flipping bits 0 and 7 together leaves
          000, so the damage is not noticed. Section 5 explains why.
        </li>
      </ul>
    </>
  );
}

/** Go deeper: bits as a polynomial. */
export function PolynomialDeeper() {
  return (
    <>
      <p>
        Engineers write a CRC with algebra. A bit pattern is read as a
        polynomial, one term per 1, with the leftmost bit as the highest power
        of x. The generator 1011 becomes x³ + x + 1. The data 1001 becomes x³ +
        1.
      </p>
      <p>
        Dividing in this way is the same long division as above, because adding
        and subtracting coefficients is done modulo 2, and that is exactly XOR.
        The &ldquo;degree&rdquo; of the generator, here 3, is the length of the
        check value. This view makes it possible to prove what a given generator
        catches, as the next section uses.
      </p>
    </>
  );
}
