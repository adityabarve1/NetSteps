// Router settings: types and validators. Pure TypeScript: no React, no clock,
// no randomness, no I/O. Validators take values a person typed or a lab author
// wrote, so they never throw: they return a plain-English message, or `null`
// when the value is fine. Only `ifaceName` (a number the caller computed)
// throws a RangeError.

import { classifyIPv4 } from './cidr';
import { formatIPv4, parseIPv4, parseMask, sameSubnet } from './ipv4';

/** A router in this builder has this many interfaces (ports 1 to 4, named eth0 to eth3). */
export const ROUTER_INTERFACES = 4;

/** Static routes kept per router. */
export const MAX_ROUTES = 32;

/**
 * Lease length used by the simulation, so the clock buttons can show renewal
 * and expiry. Real leases are commonly hours to days.
 */
export const DEFAULT_LEASE_SECONDS = 600;

const MIN_LEASE_SECONDS = 60;
const MAX_LEASE_SECONDS = 604800;
const MAX_METRIC = 9999;
const MAX_ROUTE_ID_LENGTH = 40;

/** A router interface: identified by its port (1 to 4). The MAC is the interface's own. */
export type RouterInterface = {
  port: number;
  ip?: string;
  mask?: string;
  mac: string;
};

/** All addresses are dotted quads; `mask` may also be `/n`. */
export type StaticRoute = {
  id: string;
  dest: string;
  mask: string;
  nextHop: string;
  metric?: number;
};

/** Port-address translation (NAPT, RFC 3022) to the address of the outside interface. */
export type NatConfig = { insidePort: number; outsidePort: number };

/** `port` is the router interface that serves the pool; absent on a server. */
export type DhcpServerConfig = {
  port?: number;
  poolStart: string;
  poolEnd: string;
  gateway?: string;
  dns?: string;
  leaseSeconds: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPort(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= ROUTER_INTERFACES
  );
}

/**
 * The name of the interface on `port`: 1 gives `eth0`, 4 gives `eth3`.
 * @throws RangeError unless port is an integer from 1 to 4.
 */
export function ifaceName(port: number): string {
  if (!isPort(port)) {
    throw new RangeError(
      `ifaceName needs a whole number from 1 to ${String(ROUTER_INTERFACES)}, got ${String(port)}`,
    );
  }
  return `eth${String(port - 1)}`;
}

/**
 * Why a static route cannot be used, or `null` when it can. The destination
 * must be a network address for its mask (no host bits), and the next hop
 * must be a unicast address. Whether the next hop is reachable is decided
 * later, when the routing table is built.
 */
export function validateStaticRoute(route: StaticRoute): string | null {
  const r: unknown = route;
  if (!isRecord(r)) return 'The route is missing.';
  if (
    typeof r.id !== 'string' ||
    r.id.length < 1 ||
    r.id.length > MAX_ROUTE_ID_LENGTH
  ) {
    return `A route id must be 1 to ${String(MAX_ROUTE_ID_LENGTH)} characters.`;
  }
  const dest = parseIPv4(r.dest as string);
  if (dest === null) return 'The destination is not a valid IPv4 address.';
  const mask = parseMask(r.mask as string);
  if (mask === null) {
    return 'The mask is not valid. Use a mask like 255.255.0.0 or /16.';
  }
  if ((dest & mask) >>> 0 !== dest) {
    return 'The destination has host bits set for this mask. Use the network address.';
  }
  const nextHop = parseIPv4(r.nextHop as string);
  if (nextHop === null) return 'The next hop is not a valid IPv4 address.';
  const kind = classifyIPv4(formatIPv4(nextHop))?.kind;
  if (
    kind === 'this-network' ||
    kind === 'loopback' ||
    kind === 'multicast' ||
    kind === 'reserved' ||
    kind === 'limited-broadcast'
  ) {
    return 'The next hop must be the address of a neighbouring router.';
  }
  const metric = r.metric;
  if (
    metric !== undefined &&
    (typeof metric !== 'number' ||
      !Number.isInteger(metric) ||
      metric < 0 ||
      metric > MAX_METRIC)
  ) {
    return `The metric must be a whole number from 0 to ${String(MAX_METRIC)}.`;
  }
  return null;
}

/**
 * Why a NAT setting cannot be used, or `null`. The two ports must be valid,
 * different, and both interfaces must exist in `ifaces`.
 */
export function validateNat(
  nat: NatConfig,
  ifaces: readonly RouterInterface[],
): string | null {
  const n: unknown = nat;
  if (!isRecord(n)) return 'The NAT setting is missing.';
  if (!isPort(n.insidePort)) return 'The inside port must be 1 to 4.';
  if (!isPort(n.outsidePort)) return 'The outside port must be 1 to 4.';
  if (n.insidePort === n.outsidePort) {
    return 'The inside and outside interfaces must be different.';
  }
  const list: unknown = ifaces;
  if (!Array.isArray(list)) return 'The router has no interfaces yet.';
  const has = (port: number) =>
    list.some((i) => isRecord(i) && i.port === port);
  if (!has(n.insidePort)) {
    return 'The inside interface does not exist yet. Connect a cable to it first.';
  }
  if (!has(n.outsidePort)) {
    return 'The outside interface does not exist yet. Connect a cable to it first.';
  }
  return null;
}

/**
 * Why a DHCP server setting cannot be used, or `null`. `ownerIp` and
 * `ownerMask` are the address of the device (or router interface) that serves
 * the pool. The pool must sit inside that subnet, start at or below its end,
 * avoid the network and broadcast addresses and the owner's own address, and
 * the lease must be 60 to 604800 seconds.
 */
export function validateDhcpServer(
  dhcp: DhcpServerConfig,
  ownerIp: string,
  ownerMask: string,
): string | null {
  const d: unknown = dhcp;
  if (!isRecord(d)) return 'The DHCP setting is missing.';
  const owner = parseIPv4(ownerIp);
  if (owner === null) {
    return 'Give this device a valid IP address before turning DHCP on.';
  }
  const mask = parseMask(ownerMask);
  if (mask === null) {
    return 'Give this device a valid subnet mask before turning DHCP on.';
  }
  if (d.port !== undefined && !isPort(d.port)) {
    return 'The DHCP port must be 1 to 4.';
  }
  const start = parseIPv4(d.poolStart as string);
  if (start === null) return 'The pool start is not a valid address.';
  const end = parseIPv4(d.poolEnd as string);
  if (end === null) return 'The pool end is not a valid address.';
  if (d.gateway !== undefined && parseIPv4(d.gateway as string) === null) {
    return 'The gateway is not a valid address.';
  }
  if (d.dns !== undefined && parseIPv4(d.dns as string) === null) {
    return 'The DNS server is not a valid address.';
  }
  if (start > end) return 'The pool start must not be above the pool end.';
  if (!sameSubnet(start, owner, mask) || !sameSubnet(end, owner, mask)) {
    return 'The whole pool must be inside the subnet of this device.';
  }
  const network = (owner & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  if (start === network || end === network) {
    return 'The pool cannot include the network address.';
  }
  if (start === broadcast || end === broadcast) {
    return 'The pool cannot include the broadcast address.';
  }
  if (owner >= start && owner <= end) {
    return "The pool cannot include this device's own address.";
  }
  const lease = d.leaseSeconds;
  if (
    typeof lease !== 'number' ||
    !Number.isInteger(lease) ||
    lease < MIN_LEASE_SECONDS ||
    lease > MAX_LEASE_SECONDS
  ) {
    return `The lease must be a whole number of seconds from ${String(MIN_LEASE_SECONDS)} to ${String(MAX_LEASE_SECONDS)}.`;
  }
  return null;
}
