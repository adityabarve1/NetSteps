import { hostsToPrefix } from '@/netcore/cidr';
import styles from './lesson.module.css';

type Myth = { myth: string; fact: string };

const MYTHS: Myth[] = [
  {
    myth: 'A /26 holds 64 hosts, so 64 hosts need a /26.',
    fact: `A /26 has 64 addresses, but 2 of them are the network and broadcast addresses, so it holds 62 hosts. A need of 64 hosts is a /${String(hostsToPrefix(64))}. Always add 2 first.`,
  },
  {
    myth: 'Two subnets can share an address range as long as they use different prefixes.',
    fact: 'Blocks must never overlap. If 192.168.10.0/25 is taken, then 192.168.10.64/26 lies inside it and cannot be a separate subnet.',
  },
  {
    myth: 'You can place the blocks in any order.',
    fact: 'Placing small blocks first leaves gaps, because a big block must start at a multiple of its own size. Place the largest first.',
  },
  {
    myth: 'The last host of a block is its last address.',
    fact: 'The last address is the broadcast address. In 192.168.10.0/25 the last host is 192.168.10.126 and the next block starts at 192.168.10.128, so be careful with the number at the end of the range.',
  },
  {
    myth: 'The router does not need an address in the subnet.',
    fact: `The router interface is one more host in that subnet. A LAN with 126 computers and a gateway has 127 hosts and needs a /${String(hostsToPrefix(127))}, not a /${String(hostsToPrefix(126))}.`,
  },
  {
    myth: 'Variable length means addresses have different lengths.',
    fact: 'Every IPv4 address has 32 bits. Only the prefix, the count of network bits, varies from one subnet to the next.',
  },
  {
    myth: 'VLSM works with any routing setup.',
    fact: 'The routers must carry the prefix length with each route. Static routes do, and so do the classless routing methods of Level 4.',
  },
];

/** Section 7: common mistakes and myths. */
export function CommonMistakes() {
  return (
    <>
      <p>
        These mistakes happen to learners and to experienced people. Each fact
        can be checked with the recipe.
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

/** Go deeper: a checklist for a finished plan. */
export function PlanChecklistDeeper() {
  return (
    <>
      <p>Before you use a plan, check each of these:</p>
      <ol className={styles.steps}>
        <li>Every need has 2 added and was rounded up, never down.</li>
        <li>Every block starts at a multiple of its own size.</li>
        <li>No block starts before the one above it has ended.</li>
        <li>The last block ends inside the parent, not beyond it.</li>
        <li>The router interface of every subnet is counted as a host.</li>
        <li>Some free space is left for growth.</li>
      </ol>
    </>
  );
}
