import { Term } from '@/content/components/Term';
import { aggregate } from '@/netcore/cidr';
import { allocateVlsm } from '@/netcore/vlsm';
import styles from './lesson.module.css';
import { PLAN_EXAMPLE, PLAN_PARENT } from './logic';
import { VlsmPlanSim } from './sim';

const n = (v: number): string => v.toLocaleString('en-US');

/** Section 4: the worked plan, with the primary simulation. */
export function WorkedPlan() {
  const plan = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE);
  const rows = plan.ok ? plan.allocations : [];
  const free = plan.ok ? plan.freeBlocks : [];
  return (
    <>
      <p>
        Now the whole recipe on the six subnets of {PLAN_PARENT}. This is an{' '}
        <Term id="address-plan">address plan</Term>: a list that says which
        block belongs to which subnet. Press Next and watch the bar of 256
        addresses fill, largest block first.
      </p>
      <VlsmPlanSim />
      <p>Notice three things:</p>
      <ul>
        <li>
          Every block starts at a multiple of its own size, and each one starts
          exactly where the one before it ended.
        </li>
        <li>
          No two blocks share an address. The blocks do not overlap, and the
          plan leaves {free.join(' and ')} free at the end.
        </li>
        <li>
          P1 and P2 both need a /30. P1 was listed first, so it gets the lower
          block. This is the tie rule of step 4.
        </li>
      </ul>
      <div data-prose="">
        <table className={styles.table}>
          <caption>The finished plan for {PLAN_PARENT}</caption>
          <thead>
            <tr>
              <th scope="col">Subnet</th>
              <th scope="col">Network</th>
              <th scope="col">Usable hosts</th>
              <th scope="col">First to last host</th>
              <th scope="col">Broadcast</th>
              <th scope="col">Not needed yet</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.name}>
                <th scope="row">{a.name}</th>
                <td data-label="Network">{a.cidr}</td>
                <td data-label="Usable hosts">{n(a.usableHosts)}</td>
                <td data-label="First to last host">
                  {a.firstHost} to {a.lastHost}
                </td>
                <td data-label="Broadcast">{a.broadcast}</td>
                <td data-label="Not needed yet">{n(a.wasted)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        The last column adds up to {plan.ok ? n(plan.totalWasted) : 0} usable
        addresses that no host needs yet. Compare that with the plan that gave
        every subnet the same size, which did not fit at all.
      </p>
    </>
  );
}

/** Go deeper: the plan joins back into one route. */
export function SummaryDeeper() {
  const plan = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE);
  const all = plan.ok
    ? aggregate([...plan.allocations.map((a) => a.cidr), ...plan.freeBlocks])
    : [];
  return (
    <>
      <p>
        Put the six blocks and the free block back together and they join into{' '}
        {all.join(' and ')}. A router elsewhere in the company does not need six
        routes to reach these subnets. One route for {PLAN_PARENT} is enough,
        and only the routers inside need to know the finer detail. Joining
        routes like this is the route aggregation of lesson 3.2.
      </p>
      <p>
        This works only because the plan stayed inside one parent block. A plan
        that scatters subnets across unrelated blocks cannot be summarised.
        Level 4 shows how routers share and use these routes.
      </p>
    </>
  );
}
