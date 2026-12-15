import { Term } from '@/content/components/Term';
import { hostsToPrefix } from '@/netcore/cidr';
import { allocateVlsm } from '@/netcore/vlsm';
import styles from './lesson.module.css';
import { PLAN_EXAMPLE, PLAN_PARENT } from './logic';

const n = (v: number): string => v.toLocaleString('en-US');

/** Section 3: the five-step recipe. */
export function TheRecipe() {
  const plan = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE);
  const rows = plan.ok ? plan.allocations : [];
  return (
    <>
      <p>
        Planning with VLSM is the same five steps every time. You can do it on
        paper.
      </p>
      <ol className={styles.steps}>
        <li>
          <strong>List the needs.</strong> Write down how many hosts each subnet
          must hold. Count every device, including the router&apos;s own address
          in that subnet.
        </li>
        <li>
          <strong>Add 2.</strong> The network address and the broadcast address
          of every subnet are not for devices, so each block needs two more
          addresses than it has hosts.
        </li>
        <li>
          <strong>Round up to a power of two.</strong> A block always has 2, 4,
          8, 16 and so on addresses. Pick the smallest one that is big enough.
          That size tells you the prefix: 128 addresses is a /25, 64 is a /26.
        </li>
        <li>
          <strong>Sort the blocks, largest first.</strong> When two blocks have
          the same size, keep them in the order you listed them: the one listed
          first gets the lower address.
        </li>
        <li>
          <strong>Place each block.</strong> Start at the first address of the
          parent network. Give each block the next free address that is a
          multiple of its own size, then move on past the end of it. Finally
          check that you did not run past the end of the parent.
        </li>
      </ol>
      <p>
        This is the recipe on our six subnets. Every row is worked out by the
        same code that makes the plan.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>Steps 2 and 3 for each subnet, in placement order</caption>
          <thead>
            <tr>
              <th scope="col">Subnet</th>
              <th scope="col">Hosts</th>
              <th scope="col">Plus 2</th>
              <th scope="col">Block size</th>
              <th scope="col">Prefix</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.name}>
                <th scope="row">{a.name}</th>
                <td data-label="Hosts">{n(a.hosts)}</td>
                <td data-label="Plus 2">{n(a.hosts + 2)}</td>
                <td data-label="Block size">{n(a.size)}</td>
                <td data-label="Prefix">/{hostsToPrefix(a.hosts)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>The edge of a block</h3>
      <p>
        The rounding has sharp edges. A subnet of 62 hosts needs 64 addresses,
        and that is exactly a /{hostsToPrefix(62)}. Add one more host and 63
        plus 2 is 65, which no longer fits in 64. The next block up has 128
        addresses, so the prefix becomes /{hostsToPrefix(63)}. One host can
        double the block.
      </p>
      <p>
        The same happens at 126 and 127 hosts: /{hostsToPrefix(126)} holds the
        first, /{hostsToPrefix(127)} is needed for the second. Whenever a need
        sits right at the top of a block, look again at whether you counted the{' '}
        <Term id="default-gateway">default gateway</Term> address.
      </p>
    </>
  );
}

/** Go deeper: why placing the largest block first works. */
export function LargestFirstDeeper() {
  const small = allocateVlsm(PLAN_PARENT, [{ name: 'D', hosts: 10 }]);
  const big = allocateVlsm(PLAN_PARENT, [{ name: 'A', hosts: 100 }]);
  const d = small.ok ? small.allocations[0] : undefined;
  const a = big.ok ? big.allocations[0] : undefined;
  const gap = (a?.size ?? 0) - (d?.size ?? 0);
  return (
    <>
      <p>
        A block must start at a multiple of its own size: a 128-address block
        starts at .0 or .128, a 16-address block at .0, .16, .32 and so on. This
        is called alignment, and it is what makes the prefix work: the network
        part must be the same for every address in the block.
      </p>
      <p>
        If you place the largest blocks first, every block ends at a multiple of
        the next smaller size, so the next block can start right there with no
        gap. Try it the other way. Place D ({d?.cidr}) first. It ends at{' '}
        {d?.broadcast}. A then needs a block of {a?.size} that is aligned, and
        the next one is 192.168.10.128. Everything from 192.168.10.16 to
        192.168.10.127 is left over: {gap} addresses that the other subnets
        could have used.
      </p>
      <p>
        Because every size is a power of two, largest first puts the blocks side
        by side with no gap, and the free space is one run at the end. So a plan
        fits exactly when the block sizes add up to no more than the parent
        holds.
      </p>
    </>
  );
}
