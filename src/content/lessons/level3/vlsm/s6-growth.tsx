import { Term } from '@/content/components/Term';
import { allocateVlsm } from '@/netcore/vlsm';
import { PLAN_EXAMPLE, PLAN_PARENT } from './logic';

const n = (v: number): string => v.toLocaleString('en-US');

/** Section 6: leaving room to grow. */
export function RoomToGrow() {
  const grown = PLAN_EXAMPLE.map((r) =>
    r.name === 'A' ? { ...r, hosts: 130 } : r,
  );
  const result = allocateVlsm(PLAN_PARENT, grown);
  const first = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE);
  return (
    <>
      <p>
        A plan fits the needs you know today. Networks grow. In our plan, subnet
        A has {first.ok ? n(first.allocations[0]?.usableHosts ?? 0) : 0} usable
        addresses and 100 hosts, so it can take{' '}
        {first.ok ? n((first.allocations[0]?.usableHosts ?? 0) - 100) : 0} more
        devices. After that it is full, and its neighbour B starts at the very
        next address, so A cannot stretch.
      </p>
      <p>
        Suppose A needs 130 hosts one day. 130 plus 2 is 132, which needs a
        block of 256, a whole /24 by itself.{' '}
        {result.ok
          ? 'The plan still fits.'
          : `The plan no longer fits: ${result.message}`}{' '}
        Changing the size of one subnet later usually means moving its hosts to
        a new block, and that is work.
      </p>
      <p>There are three honest ways to deal with this:</p>
      <ul>
        <li>
          <strong>Plan for growth.</strong> When you write the{' '}
          <Term id="requirement">requirement</Term>, ask how many hosts you
          expect in a few years, not only today. Choose the number yourself and
          write down why.
        </li>
        <li>
          <strong>Keep free blocks.</strong> Our plan leaves 192.168.10.248/29
          unused. Free space at the end of the parent can be handed out later.
        </li>
        <li>
          <strong>Start with a bigger parent.</strong> A /23 or a /16 gives you
          room that a /24 does not. Private ranges are large, so a bigger parent
          is usually affordable on an internal network.
        </li>
      </ul>
    </>
  );
}

/** Go deeper: address planning in real networks. */
export function PlanningDeeper() {
  return (
    <>
      <p>
        In a real company the address plan is a document. For each subnet it
        lists the name, the purpose, the block, the gateway address and who owns
        it. People who join later read it instead of guessing from the devices.
      </p>
      <p>
        Plans often hand out space in groups, for example a block for each site,
        with unused space between groups so that a site can grow without
        changing its neighbours. How much to reserve is a judgement for each
        network; this lesson does not give a rule of thumb because the right
        number depends on the organisation.
      </p>
      <p>
        If you want to see a plan in a real network, your own router&apos;s
        settings page usually shows its LAN address, the prefix or mask and the
        range it hands out to devices. Look only if you already know how to open
        it on your own device and network, and change nothing.
      </p>
    </>
  );
}
