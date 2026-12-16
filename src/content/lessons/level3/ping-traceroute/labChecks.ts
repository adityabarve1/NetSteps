// Goals of the lab "Find the fault" and the check of the lab "Read a
// traceroute". Pure TypeScript: no React. Every goal is about the lab's own
// devices, found by name (ignoring case): PC1, Server and Router1.
// Reachability uses `canReach` with `viaRouter` (never a raw ping), so a direct
// cable, a duplicate address or a wrong mask cannot tick the last goal, and
// devices elsewhere on the canvas change nothing.
import { canReach } from '@/labs/labTasksRouting';
import type { LabTask } from '@/labs/labTasks';
import { formatIPv4, parseIPv4, parseMask } from '@/netcore/ipv4';
import { safeNetwork } from '@/netcore/lanFrames';
import { ifacesOf } from '@/netcore/network';
import type { Device, Network } from '@/netcore/network';
import { READ_ANSWER } from './labNet';

const ROUTER = 'Router1';

function named(net: Network, name: string): Device | undefined {
  const wanted = name.toLowerCase();
  return safeNetwork(net).devices.find(
    (d) => typeof d.name === 'string' && d.name.toLowerCase() === wanted,
  );
}

/**
 * True when the computer or server called `hostName` has, as its gateway, the
 * address of a cabled Router1 interface that is on the host's own network and
 * has the host's mask. The host's own address never counts.
 */
export function gatewayIsRouterAddress(
  net: Network,
  hostName: string,
): boolean {
  try {
    const safe = safeNetwork(net);
    const host = named(safe, hostName);
    const router = named(safe, ROUTER);
    if (
      (host?.kind !== 'pc' && host?.kind !== 'server') ||
      router?.kind !== 'router'
    ) {
      return false;
    }
    const gateway = parseIPv4(host.gateway ?? '');
    const ip = parseIPv4(host.ip ?? '');
    const mask = parseMask(host.mask ?? '');
    if (gateway === null || ip === null || mask === null || gateway === ip) {
      return false;
    }
    return ifacesOf(safe, router.id).some(
      (i) =>
        parseIPv4(i.ip ?? '') === gateway &&
        parseMask(i.mask ?? '') === mask &&
        (gateway & mask) >>> 0 === (ip & mask) >>> 0,
    );
  } catch {
    return false;
  }
}

/** The three goals of the lab "Find the fault", in the order the learner sees them. */
export function faultTasks(): LabTask[] {
  return [
    {
      id: 'pc1-gateway-router1',
      description:
        "PC1's default gateway is the address of Router1 on PC1's own network",
      check: (net) => gatewayIsRouterAddress(net, 'PC1'),
    },
    {
      id: 'server-gateway-router1',
      description:
        "The Server's default gateway is the address of Router1 on the Server's own network",
      check: (net) => gatewayIsRouterAddress(net, 'Server'),
    },
    {
      id: 'pc1-server-through-router1',
      description:
        'PC1 can reach the Server through Router1, and the Server can reach PC1',
      check: (net, lan) =>
        canReach(net, lan, 'PC1', 'Server', { viaRouter: true }) &&
        canReach(net, lan, 'Server', 'PC1', { viaRouter: true }),
    },
  ];
}

/**
 * The check of the lab "Read a traceroute": the text must be exactly the
 * address of the router that reports the problem, written in the usual
 * dotted form. Spaces around it are accepted; nothing else is.
 */
export function traceAnswerRight(text: string): boolean {
  if (typeof (text as unknown) !== 'string' || text.length > 200) return false;
  const typed = text.trim();
  const parsed = parseIPv4(typed);
  return (
    parsed !== null &&
    formatIPv4(parsed) === typed &&
    parseIPv4(READ_ANSWER) === parsed
  );
}
