import styles from './lesson.module.css';
import { sameNetwork } from './logic';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'A /24 network has 256 hosts.',
    fact: 'It has 256 addresses, but the network address and the broadcast address are not for devices, so 254 hosts are usable.',
  },
  {
    myth: 'An address that ends in .255 is always a broadcast address, and one that ends in .0 is always a network address.',
    fact: 'It depends on the prefix. In 192.168.0.0/23 the addresses 192.168.0.255 and 192.168.1.0 are ordinary hosts, and the broadcast address is 192.168.1.255. In a /25 the broadcast address ends in .127 or .255.',
  },
  {
    myth: 'Two addresses that start with the same three numbers are always on the same network.',
    fact: 'Only under a /24 or a shorter prefix. Under /25, 192.168.1.10 and 192.168.1.200 are on different networks.',
  },
  {
    myth: 'A subnet mask can be any four numbers.',
    fact: 'A mask is a run of 1s and then a run of 0s. A number like 255.0.255.0 is not a valid mask.',
  },
  {
    myth: 'Private addresses are always a /24.',
    fact: 'Private is about where an address may be used, not about its size. 10.0.0.0/8 is private and has 16,777,216 addresses.',
  },
  {
    myth: 'More subnets means more hosts in each.',
    fact: 'Each extra subnet bit doubles the subnets and halves the hosts in each. You trade one for the other.',
  },
];

/** Section 8: common mistakes and myths. */
export function CommonMistakes() {
  return (
    <>
      <p>
        These mistakes catch learners and experienced people alike. Each fact
        can be checked with the maths of this lesson.
      </p>
      <ul className={styles.myths}>
        {MYTHS.map((m) => (
          <li key={m.myth}>
            <p>
              <span className={styles.label}>Myth:</span> {m.myth}
            </p>
            <p>
              <span className={styles.label}>Fact:</span> {m.fact}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Go deeper: a checklist for "I cannot reach that device". */
export function MaskChecklistDeeper() {
  const same = sameNetwork('192.168.1.10', '192.168.1.200', 24);
  return (
    <>
      <p>
        When two devices on the same cable cannot talk, check the masks before
        anything else.
      </p>
      <ol className={styles.steps}>
        <li>Write each mask as a prefix. Do the two devices agree?</li>
        <li>
          AND each address with its own mask. Are the networks the same, as you
          expect? For example, 192.168.1.10 and 192.168.1.200 under /24:{' '}
          {same ? 'the same network' : 'different networks'}.
        </li>
        <li>
          For a destination that is not local, is the default gateway set, and
          does the gateway lie inside your own network? A gateway outside your
          network cannot be reached directly.
        </li>
        <li>
          Look for a duplicate address, or an address that is the network or
          broadcast address of its subnet.
        </li>
      </ol>
    </>
  );
}
