// Goals of the lab "Join two networks with a router". Pure TypeScript: no
// React. Every goal is about the lab's own devices, found by name (ignoring
// case): PC1, PC2 and Router1. Reachability uses `canReach` with `viaRouter`
// (never a raw ping), so a direct cable between the computers, a duplicate
// address, a wrong gateway or a wrong mask cannot tick the last goal, and
// devices elsewhere on the canvas change nothing.
import { canReach } from '@/labs/labTasksRouting';
import type { LabTask } from '@/labs/labTasks';
import { parseCidr } from '@/netcore/cidr';
import { parseIPv4, parseMask } from '@/netcore/ipv4';
import { ifacesOf } from '@/netcore/network';
import type { Device, Network } from '@/netcore/network';
import { buildRoutingTable } from '@/netcore/routing';

const ROUTER = 'Router1';
const LANS = ['192.168.1.0/24', '192.168.2.0/24'] as const;

function named(net: Network, name: string): Device | undefined {
  const wanted = name.toLowerCase();
  const list: unknown = (net as Network | undefined)?.devices;
  if (!Array.isArray(list)) return undefined;
  return (list as (Device | null)[]).find(
    (d): d is Device =>
      typeof d?.name === 'string' && d.name.toLowerCase() === wanted,
  );
}

function hasConnectedRoute(net: Network, cidr: string): boolean {
  const router = named(net, ROUTER);
  const want = parseCidr(cidr);
  if (router?.kind !== 'router' || want === null) return false;
  return buildRoutingTable(net, router.id).routes.some(
    (r) =>
      r.source === 'connected' &&
      r.dest === want.address &&
      r.prefix === want.prefix,
  );
}

/** Goal 1: Router1 has a connected route for each of the two networks. */
export function bothNetworksConnected(net: Network): boolean {
  try {
    return LANS.every((cidr) => hasConnectedRoute(net, cidr));
  } catch {
    return false;
  }
}

/**
 * True when the computer called `pcName` has, as its gateway, the address of
 * a cabled Router1 interface that is on the computer's own network and has
 * the same mask. The computer's own address never counts.
 */
export function hasRightGateway(net: Network, pcName: string): boolean {
  try {
    const pc = named(net, pcName);
    const router = named(net, ROUTER);
    if (pc?.kind !== 'pc' || router?.kind !== 'router') return false;
    const gateway = parseIPv4(pc.gateway ?? '');
    const ip = parseIPv4(pc.ip ?? '');
    const mask = parseMask(pc.mask ?? '');
    if (gateway === null || ip === null || mask === null || gateway === ip) {
      return false;
    }
    return ifacesOf(net, router.id).some(
      (i) =>
        parseIPv4(i.ip ?? '') === gateway &&
        parseMask(i.mask ?? '') === mask &&
        (gateway & mask) >>> 0 === (ip & mask) >>> 0,
    );
  } catch {
    return false;
  }
}

/** The three goals of the lab, in the order the learner sees them. */
export function joinTasks(): LabTask[] {
  return [
    {
      id: 'router1-both-connected',
      description:
        'Router1 has both networks connected: 192.168.1.0/24 and 192.168.2.0/24',
      check: bothNetworksConnected,
    },
    {
      id: 'pcs-right-gateway',
      description:
        'PC1 and PC2 each use the address of Router1 on their own network as the default gateway',
      check: (net) =>
        hasRightGateway(net, 'PC1') && hasRightGateway(net, 'PC2'),
    },
    {
      id: 'pcs-reach-through-router1',
      description: 'PC1 and PC2 can reach each other through Router1',
      check: (net, lan) =>
        canReach(net, lan, 'PC1', 'PC2', { viaRouter: true }) &&
        canReach(net, lan, 'PC2', 'PC1', { viaRouter: true }),
    },
  ];
}
