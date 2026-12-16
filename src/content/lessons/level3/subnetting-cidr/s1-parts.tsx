import { Term } from '@/content/components/Term';
import { BitGroups } from '../ipv4/BitGroups';
import styles from './lesson.module.css';
import {
  WORKED_ADDRESS as EXAMPLE_ADDRESS,
  WORKED_PREFIX as EXAMPLE_PREFIX,
  andWalk,
} from './logic';

/** Section 1: network part and host part. */
export function NetworkAndHostPart() {
  const walk = andWalk(EXAMPLE_ADDRESS, EXAMPLE_ADDRESS, EXAMPLE_PREFIX);
  return (
    <>
      <p>
        In lesson 3.1 you saw that an <Term id="ip-address">IP address</Term>{' '}
        has two parts: the first part names the network and the second part
        names the device on it. The address itself does not say where the line
        between the two parts falls. A second number does: the{' '}
        <Term id="subnet-mask">subnet mask</Term>.
      </p>
      <p>
        The mask is also 32 bits long. It has a 1 for every bit of the network
        part and a 0 for every bit of the host part. Think of a stencil: lay it
        on the address, and the 1s are holes that let the network bits show
        through while the 0s cover the host bits.
      </p>
      <p>
        Here is the address {EXAMPLE_ADDRESS} with the mask 255.255.255.192. The
        third row is the address ANDed with the mask. An AND of two bits is 1
        only when both bits are 1, so every host bit becomes 0 and the network
        bits stay.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>
            The address {EXAMPLE_ADDRESS} seen through the mask 255.255.255.192
          </caption>
          <thead>
            <tr>
              <th scope="col">Row</th>
              <th scope="col">In binary</th>
              <th scope="col">In decimal</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Address</th>
              <td data-label="In binary">
                <BitGroups bits={walk?.aBits ?? ''} />
              </td>
              <td data-label="In decimal">{EXAMPLE_ADDRESS}</td>
            </tr>
            <tr>
              <th scope="row">Mask</th>
              <td data-label="In binary">
                <BitGroups bits={walk?.maskBits ?? ''} />
              </td>
              <td data-label="In decimal">255.255.255.192</td>
            </tr>
            <tr>
              <th scope="row">Address AND mask</th>
              <td data-label="In binary">
                <BitGroups bits={walk?.aNetwork ?? ''} />
              </td>
              <td data-label="In decimal">{walk?.aNetworkText}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>
        The result, {walk?.aNetworkText}, is the{' '}
        <Term id="network-address">network address</Term>: the name of the
        network that {EXAMPLE_ADDRESS} belongs to. Every address that gives the
        same result under this mask is on the same network. Splitting a network
        into smaller ones by moving this line is called{' '}
        <Term id="subnetting">subnetting</Term>, and each smaller network is a{' '}
        <Term id="subnet">subnet</Term>.
      </p>

      <h3>Why the line is not always at a dot</h3>
      <p>
        Older networks put the line at a dot: after the first, second or third
        number. With a mask you can put it anywhere. Here the line falls inside
        the last number, after its second bit. That is why the last mask number
        is 192 and not 255 or 0.
      </p>
    </>
  );
}

/** Go deeper: the AND, one bit at a time. */
export function AndWalkDeeper() {
  return (
    <>
      <p>
        Only the last number of {EXAMPLE_ADDRESS} meets a mask number that is
        neither 255 nor 0, so only that octet needs work. The 255s keep their
        octet whole, and a 0 mask octet would clear it.
      </p>
      <p>
        The last octet is 77 = 01001101. The last octet of the mask is 192 =
        11000000. Go bit by bit from the left, keeping a 1 only where both rows
        have a 1:
      </p>
      <div className={styles.work}>{`  01001101   (77)
  11000000   (192)
  --------
  01000000   (64)`}</div>
      <p>
        The two bits of the mask that are 1 keep the first two bits of 77. The
        other six bits are cleared. The six bits that were cleared, 001101, are
        the number 13, which is how far the device sits from the start of its
        subnet: 64 + 13 = 77.
      </p>
    </>
  );
}
