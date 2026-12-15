import { Term } from '@/content/components/Term';
import { subnetInfo } from '@/netcore/cidr';
import { fixedLengthPlan } from '@/netcore/vlsm';
import styles from './lesson.module.css';
import { PLAN_EXAMPLE, PLAN_PARENT } from './logic';

const KIND: Record<string, string> = {
  A: 'a LAN',
  B: 'a LAN',
  C: 'a LAN',
  D: 'a LAN',
  P1: 'a link between two routers',
  P2: 'a link between two routers',
};

const n = (v: number): string => v.toLocaleString('en-US');

/** Section 1: the problem with one size for every subnet. */
export function TheProblem() {
  const fixed = fixedLengthPlan(PLAN_PARENT, PLAN_EXAMPLE);
  const size = 2 ** (32 - (fixed?.prefix ?? 24));
  const biggest = subnetInfo(`192.168.10.0/${String(fixed?.prefix ?? 24)}`);
  const link = subnetInfo('192.168.10.240/30');
  return (
    <>
      <p>
        In lesson 3.2 you cut one network into subnets that were all the same
        size. Real networks rarely need that. A company might have one floor
        with 100 computers, a lab with 50, a server room with 10, and two cables
        that join routers and carry only 2 devices each. Each subnet has its own{' '}
        <Term id="requirement">requirement</Term>: the number of hosts it must
        hold.
      </p>
      <div data-prose="">
        <table className={styles.table}>
          <caption>
            The six subnets we will plan inside {PLAN_PARENT}, which has 256
            addresses
          </caption>
          <thead>
            <tr>
              <th scope="col">Subnet</th>
              <th scope="col">What it is</th>
              <th scope="col">Hosts it must hold</th>
            </tr>
          </thead>
          <tbody>
            {PLAN_EXAMPLE.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td data-label="What it is">{KIND[r.name]}</td>
                <td data-label="Hosts it must hold">{n(r.hosts)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>What one size for everyone costs</h3>
      <p>
        If every subnet must have the same prefix, the biggest need decides it.
        The largest subnet has {n(PLAN_EXAMPLE[0]?.hosts ?? 0)} hosts, and the
        smallest prefix that holds them is a /{fixed?.prefix}, which has{' '}
        {n(biggest?.usableHosts ?? 0)} usable hosts. So all six subnets become /
        {fixed?.prefix} blocks of {n(size)} addresses.
      </p>
      <p>
        Six blocks of {n(size)} is {n(size * (fixed?.subnetsNeeded ?? 0))}{' '}
        addresses. The whole parent network has only 256, so it holds only{' '}
        {fixed?.subnetsAvailable} of them. The plan does not fit.
      </p>
      <p>
        The waste is plain to see on a router link. It needs two addresses, one
        for each router. A /{fixed?.prefix} gives it{' '}
        {n(biggest?.usableHosts ?? 0)} usable addresses, so{' '}
        {n((biggest?.usableHosts ?? 0) - 2)} of them sit unused. Unused
        addresses inside a block are called{' '}
        <Term id="address-waste">address waste</Term>. A /30 holds the same two
        devices with {link?.usableHosts} usable addresses and no waste at all.
      </p>
    </>
  );
}

/** Go deeper: when equal sizes are the right choice. */
export function EqualSizesDeeper() {
  return (
    <>
      <p>
        Giving every subnet the same prefix is called{' '}
        <Term id="flsm">fixed-length subnet masking</Term>, or FLSM. It is
        simple: every subnet has the same number of hosts, the block size is the
        same everywhere, and a mistake is quick to spot.
      </p>
      <p>
        When the needs really are similar, such as eight identical classrooms,
        it is a fine choice. VLSM is for the case where the needs differ a lot,
        or where addresses are scarce. Many real networks mix both: equal-sized
        subnets for like groups, carved out of a plan that uses VLSM at the top.
      </p>
    </>
  );
}
