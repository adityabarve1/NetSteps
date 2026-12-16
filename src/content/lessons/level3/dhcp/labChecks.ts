// Goals of the lab "DHCP lease". Pure TypeScript: no React. Every goal is about
// the lab's own devices, found by name (ignoring case): R1, PC1 and PC2. The
// lease goals read the leases the engine holds (`hasLease`), so a hand-typed
// address that equals a pool address never counts; reachability uses
// `canReach`, never a raw ping, so a direct cable, a duplicate address or a
// lease that has run out cannot tick a goal that is not true.
import { canReach, hasLease } from '@/labs/labTasksRouting';
import type { LabTask } from '@/labs/labTasks';
import { hostConfig } from '@/netcore/hostConfig';
import { parseIPv4 } from '@/netcore/ipv4';
import { getOwn, safeNetwork, usableState } from '@/netcore/lanFrames';
import { ifacesOf } from '@/netcore/network';
import type { Device, Network } from '@/netcore/network';
import { validateDhcpServer } from '@/netcore/routerModel';
import { ROUTER_ADDRESS } from './labNet';

const ROUTER = 'R1';

function named(net: Network, name: string): Device | undefined {
  const wanted = name.toLowerCase();
  return safeNetwork(net).devices.find(
    (d) => typeof d.name === 'string' && d.name.toLowerCase() === wanted,
  );
}

/**
 * Goal 1: R1 is a DHCP server on the interface that has 192.168.1.1 (cabled),
 * its settings pass the same checks the engine uses, it hands out R1 itself as
 * the gateway, and the pool holds at
 * least two addresses.
 */
export function serverReady(net: Network): boolean {
  try {
    const safe = safeNetwork(net);
    const router = named(safe, ROUTER);
    const config = router?.dhcpServer;
    if (router?.kind !== 'router' || config === undefined) return false;
    const face = ifacesOf(safe, router.id).find((f) => f.port === config.port);
    if (
      face?.ip === undefined ||
      face.mask === undefined ||
      parseIPv4(face.ip) !== parseIPv4(ROUTER_ADDRESS)
    ) {
      return false;
    }
    if (validateDhcpServer(config, face.ip, face.mask) !== null) return false;
    if (parseIPv4(config.gateway ?? '') !== parseIPv4(ROUTER_ADDRESS)) {
      return false;
    }
    const start = parseIPv4(config.poolStart);
    const end = parseIPv4(config.poolEnd);
    return start !== null && end !== null && end - start + 1 >= 2;
  } catch {
    return false;
  }
}

/** Goal 2: the computer called `name` is set to obtain an address automatically. */
export function setToAutomatic(net: Network, name: string): boolean {
  const d = named(net, name);
  return d?.kind === 'pc' && d.dhcp === true;
}

/** Goal 3: PC1 and PC2 each hold an unexpired lease from R1, and the two addresses differ. */
export function bothHoldLeases(
  net: Network,
  lan: Parameters<typeof hasLease>[1],
): boolean {
  try {
    if (
      !hasLease(net, lan, 'PC1', ROUTER) ||
      !hasLease(net, lan, 'PC2', ROUTER)
    ) {
      return false;
    }
    const safe = safeNetwork(net);
    const state = usableState(lan);
    const ips = ['PC1', 'PC2'].map((n) => {
      const d = named(safe, n);
      return d === undefined || getOwn(state.dhcpClients, d.id) === undefined
        ? null
        : (hostConfig(safe, state, d)?.ip ?? null);
    });
    return ips[0] !== null && ips[1] !== null && ips[0] !== ips[1];
  } catch {
    return false;
  }
}

/** The four goals of the lab, in the order the learner sees them. */
export function dhcpLabTasks(): LabTask[] {
  return [
    {
      id: 'r1-is-dhcp-server',
      description: `R1 is a DHCP server on its home interface (${ROUTER_ADDRESS}) with a pool of at least two addresses and itself as the gateway`,
      check: serverReady,
    },
    {
      id: 'pcs-automatic',
      description:
        'PC1 and PC2 are both set to obtain an address automatically',
      check: (net) => setToAutomatic(net, 'PC1') && setToAutomatic(net, 'PC2'),
    },
    {
      id: 'pcs-hold-leases',
      description:
        'PC1 and PC2 both hold a lease from R1, each with a different address',
      check: bothHoldLeases,
    },
    {
      id: 'pc1-reaches-pc2',
      description: 'PC1 can reach PC2, both using the addresses R1 gave them',
      // Typed addresses never count: both ends must hold a lease from R1.
      check: (net, lan) =>
        hasLease(net, lan, 'PC1', ROUTER) &&
        hasLease(net, lan, 'PC2', ROUTER) &&
        canReach(net, lan, 'PC1', 'PC2'),
    },
  ];
}
