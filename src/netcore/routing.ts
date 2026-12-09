// Routing tables and longest-prefix match. Pure TypeScript: no React, no
// clock and no randomness. It only reads the in-memory `Network`.

import { parseIPv4, parseMask } from './ipv4';
import { maskToPrefix, prefixToMask } from './cidr';
import { ifacesOf, type Network } from './network';
import { validateStaticRoute, type StaticRoute } from './routerModel';

export type RouteSource = 'connected' | 'static';

/** `nextHop` is null for a connected route; `port` is the exit interface (1 to 4). */
export type RouteEntry = {
  dest: number;
  prefix: number;
  nextHop: number | null;
  port: number;
  source: RouteSource;
  metric: number;
};

/**
 * Why a static route was not installed.
 *
 * `interface-down` is reserved and never produced today: a route whose next
 * hop sits on an interface that lost its cable is reported as
 * `next-hop-not-connected` (the plan's "unplug the cable" example), because a
 * down interface has no route and so the next hop is no longer on a
 * connected subnet.
 */
export type IgnoredReason =
  'invalid' | 'host-bits-set' | 'next-hop-not-connected' | 'interface-down';

export type IgnoredRoute = { route: StaticRoute; reason: IgnoredReason };

/** Only this many static routes are looked at; the rest are dropped unread. */
export const MAX_ROUTES_CONSIDERED = 64;

const DEFAULT_STATIC_METRIC = 1;
const MAX_UINT32 = 4294967295;

type UpInterface = { port: number; ip: number; mask: number; network: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function upInterfaces(net: Network, routerId: string): UpInterface[] {
  const up: UpInterface[] = [];
  for (const i of ifacesOf(net, routerId)) {
    const ip = parseIPv4(i.ip ?? '');
    const mask = parseMask(i.mask ?? '');
    if (ip === null || mask === null) continue;
    up.push({ port: i.port, ip, mask, network: (ip & mask) >>> 0 });
  }
  return up;
}

function staticEntry(
  route: StaticRoute,
  up: readonly UpInterface[],
): RouteEntry | IgnoredReason {
  const dest = parseIPv4(route.dest);
  const mask = parseMask(route.mask);
  if (dest === null || mask === null) return 'invalid';
  if ((dest & mask) >>> 0 !== dest) return 'host-bits-set';
  if (validateStaticRoute(route) !== null) return 'invalid';
  const nextHop = parseIPv4(route.nextHop);
  const prefix = maskToPrefix(mask);
  if (nextHop === null || prefix === null) return 'invalid';
  // The router's own address is not a neighbour to hand a packet to.
  const exit = up.find(
    (i) => i.ip !== nextHop && (nextHop & i.mask) >>> 0 === i.network,
  );
  if (exit === undefined) return 'next-hop-not-connected';
  return {
    dest,
    prefix,
    nextHop,
    port: exit.port,
    source: 'static',
    metric: route.metric ?? DEFAULT_STATIC_METRIC,
  };
}

/**
 * The routing table of router `routerId`: one connected route per interface
 * that has a valid address and mask and a live cable (metric 0), then the
 * static routes that can be installed (metric 1 unless set). Routes that
 * cannot be installed are listed in `ignored` with the reason. An unknown or
 * non-router id gives an empty table. Never throws.
 */
export function buildRoutingTable(
  net: Network,
  routerId: string,
): { routes: RouteEntry[]; ignored: IgnoredRoute[] } {
  const up = upInterfaces(net, routerId);
  const routes: RouteEntry[] = [];
  for (const i of up) {
    const prefix = maskToPrefix(i.mask);
    if (prefix === null) continue;
    routes.push({
      dest: i.network,
      prefix,
      nextHop: null,
      port: i.port,
      source: 'connected',
      metric: 0,
    });
  }
  const ignored: IgnoredRoute[] = [];
  const device = net.devices.find((d) => d.id === routerId);
  const stored: unknown = device?.kind === 'router' ? device.routes : undefined;
  const considered = Array.isArray(stored)
    ? (stored as unknown[]).slice(0, MAX_ROUTES_CONSIDERED)
    : [];
  for (const candidate of considered) {
    if (!isRecord(candidate)) continue;
    const route = candidate as StaticRoute;
    const result = staticEntry(route, up);
    if (typeof result === 'string') ignored.push({ route, reason: result });
    else routes.push(result);
  }
  return { routes, ignored };
}

function matches(r: RouteEntry, destIp: number): boolean {
  if (!isRecord(r)) return false;
  const { dest, prefix } = r;
  if (
    !Number.isInteger(prefix) ||
    prefix < 0 ||
    prefix > 32 ||
    !Number.isInteger(dest) ||
    dest < 0 ||
    dest > MAX_UINT32
  ) {
    return false;
  }
  return (destIp & prefixToMask(prefix)) >>> 0 === dest;
}

function beats(a: RouteEntry, b: RouteEntry): boolean {
  if (a.prefix !== b.prefix) return a.prefix > b.prefix;
  if (a.metric !== b.metric) return a.metric < b.metric;
  if (a.source !== b.source) return a.source === 'connected';
  return false; // equal in every respect: the earlier entry stays
}

/**
 * The route that carries a packet for `destIp`: the longest matching prefix;
 * ties go to the lower metric, then a connected route, then the earlier
 * entry. `0.0.0.0/0` matches everything. A destination that is not an
 * unsigned 32-bit integer, or a malformed entry, matches nothing; never throws.
 */
export function lookupRoute(
  routes: readonly RouteEntry[],
  destIp: number,
): RouteEntry | null {
  if (
    typeof (destIp as unknown) !== 'number' ||
    !Number.isInteger(destIp) ||
    destIp < 0 ||
    destIp > MAX_UINT32
  ) {
    return null;
  }
  const list: unknown = routes;
  if (!Array.isArray(list)) return null;
  let best: RouteEntry | null = null;
  for (const r of routes) {
    if (!matches(r, destIp)) continue;
    if (best === null || beats(r, best)) best = r;
  }
  return best;
}

/** Longest prefix first, then destination ascending, then metric. A new array. */
export function sortForDisplay(routes: readonly RouteEntry[]): RouteEntry[] {
  return [...routes].sort(
    (a, b) => b.prefix - a.prefix || a.dest - b.dest || a.metric - b.metric,
  );
}

/** The table of `routerId` and the route chosen for `destIp`. */
export function routeFor(
  net: Network,
  routerId: string,
  destIp: number,
): { route: RouteEntry | null; table: RouteEntry[] } {
  const table = buildRoutingTable(net, routerId).routes;
  return { route: lookupRoute(table, destIp), table };
}
