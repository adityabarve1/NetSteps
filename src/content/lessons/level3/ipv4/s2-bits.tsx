import { Term } from '@/content/components/Term';
import { BitGroups } from './BitGroups';
import { BitsSim } from './sim';

/** Section 2: 32 bits and the dotted quad (holds the primary simulation). */
export function BitsAndDottedQuad() {
  return (
    <>
      <p>
        A computer stores an IPv4 address as 32 <Term id="bit">bits</Term>:
        thirty-two 0s and 1s in a row. That is hard for people to read or
        remember, so we cut the row into four groups of 8 bits. Each group is an{' '}
        <Term id="octet">octet</Term>, and we write it as an ordinary number.
        The four numbers go side by side with dots between them. This is{' '}
        <Term id="dotted-decimal">dotted decimal</Term>.
      </p>
      <p>Watch one address, 192.168.1.10, go from 32 bits to four numbers.</p>

      <BitsSim />

      <p>Notice three things:</p>
      <ul>
        <li>
          The dots are only for people. On the wire there are no dots, only the
          32 bits.
        </li>
        <li>
          Each octet is converted on its own. The octet 00000001 is the number
          1, so a number can be small even when its group has seven leading
          zeros.
        </li>
        <li>
          The address is the same address in either form. Nothing is lost
          between 32 bits and four numbers.
        </li>
      </ul>

      <h3>Why a number is never above 255</h3>
      <p>
        An octet has 8 bits, and 8 bits can make 2 to the power 8 = 256
        different patterns. They stand for the numbers 0 up to 255. So 255 is
        the largest number in any position, and an address such as 192.168.1.256
        cannot exist. The smallest address is 0.0.0.0 and the largest is
        255.255.255.255.
      </p>
    </>
  );
}

/** Go deeper: the same address as one big number. */
export function OneNumberDeeper() {
  return (
    <>
      <p>
        The 32 bits are also one whole number. Place 192.168.1.10 in a row of
        bits: <BitGroups bits="11000000101010000000000100001010" />. As one
        number it is 192 × 16,777,216 + 168 × 65,536 + 1 × 256 + 10 =
        3,232,235,786. Programs often store addresses this way, because one
        number is quick to compare and to store.
      </p>
      <p>
        The multipliers are powers of 256, because each octet is worth 256 times
        the octet to its right. That is the same idea as the decimal number 305,
        where the 3 stands in a place worth 100 times the place of the 5.
      </p>
    </>
  );
}
