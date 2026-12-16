// Goals of the lab "NAT table". Pure TypeScript: no React. Every goal is about
// the lab's own devices, found by name (ignoring case): R1, PC1 and Server.
// Reachability uses `canReach` with `viaRouter`, never a raw ping, and the NAT
// goal reads the real translation table, so a direct cable to the Server, a
// duplicate address, a wrong gateway or mask, a ping from another computer or
// a table that has timed out cannot tick a goal that is not true.
import {
  canReach,
  natTranslated,
  routeInstalled,
} from '@/labs/labTasksRouting';
import type { LabTask } from '@/labs/labTasks';
import { parseIPv4 } from '@/netcore/ipv4';
import { safeNetwork } from '@/netcore/lanFrames';
import { ifacesOf } from '@/netcore/network';
import type { Device, Network } from '@/netcore/network';
import { ISP_ADDRESS, OUTSIDE_ADDRESS } from './labNet';

const ROUTER = 'R1';
/** The R1 interface address on the home network (the PCs' gateway). */
const INSIDE_ADDRESS = '192.168.1.1';

function named(net: Network, name: string): Device | undefined {
  const wanted = name.toLowerCase();
  return safeNetwork(net).devices.find(
    (d) => typeof d.name === 'string' && d.name.toLowerCase() === wanted,
  );
}

/** Goal 1: R1 has a default route (0.0.0.0/0) whose next hop is the provider router. */
export function hasDefaultRoute(net: Network): boolean {
  return routeInstalled(net, ROUTER, '0.0.0.0/0', ISP_ADDRESS);
}

/**
 * Goal 2: NAT is on at R1 with the interface that has 192.168.1.1 as the
 * inside and the interface that has 198.51.100.7 as the outside, and both are
 * cabled. Swapped sides, or sides that are not these two, do not count.
 */
export function natEnabled(net: Network): boolean {
  try {
    const router = named(net, ROUTER);
    const nat = router?.nat;
    if (router?.kind !== 'router' || nat === undefined) return false;
    const faces = ifacesOf(safeNetwork(net), router.id);
    const portOf = (ip: string): number | undefined =>
      faces.find((f) => parseIPv4(f.ip ?? '') === parseIPv4(ip))?.port;
    const inside = portOf(INSIDE_ADDRESS);
    const outside = portOf(OUTSIDE_ADDRESS);
    return (
      inside !== undefined &&
      outside !== undefined &&
      nat.insidePort === inside &&
      nat.outsidePort === outside
    );
  } catch {
    return false;
  }
}

/** The four goals of the lab, in the order the learner sees them. */
export function natLabTasks(): LabTask[] {
  return [
    {
      id: 'r1-default-route',
      description: `R1 has a default route (0.0.0.0/0) to the provider router ${ISP_ADDRESS}`,
      check: hasDefaultRoute,
    },
    {
      id: 'r1-nat-on',
      description: `NAT is switched on at R1: inside is the interface ${INSIDE_ADDRESS}, outside is the interface ${OUTSIDE_ADDRESS}`,
      check: natEnabled,
    },
    {
      id: 'pc1-reaches-server',
      description: 'PC1 can reach the Server through the routers',
      check: (net, lan) =>
        canReach(net, lan, 'PC1', 'Server', { viaRouter: true }),
    },
    {
      id: 'r1-table-has-pc1',
      description: `R1's NAT table has a row for PC1 with the outside address ${OUTSIDE_ADDRESS}`,
      check: (net, lan) => natTranslated(net, lan, ROUTER, 'PC1'),
    },
  ];
}
