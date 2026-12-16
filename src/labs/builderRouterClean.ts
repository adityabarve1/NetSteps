// Cleaning and repairing the router, DHCP and ICMP fields of devices, shared by
// `builderRouter` (the actions) and `normalizeNetwork`. Pure TypeScript: no
// React, no clock, no randomness; nothing here throws on hostile values.

import { isMulticast, parseMac } from '@/netcore/mac';
import { lowestFreeMac, networkMacs } from '@/netcore/macAssign';
import { routerCablesOf } from '@/netcore/network';
import type { Device, Network } from '@/netcore/network';
import {
  MAX_ROUTES,
  ROUTER_INTERFACES,
  validateDhcpServer,
  validateNat,
  validateStaticRoute,
  type DhcpServerConfig,
  type NatConfig,
  type RouterInterface,
  type StaticRoute,
} from '@/netcore/routerModel';

export type Rec = Record<string, unknown>;

export function isRecord(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null;
}

export function find(net: Network, id: string): Device | undefined {
  return net.devices.find((d) => d.id === id);
}

export function replace(net: Network, from: Device, to: Device): Network {
  return { ...net, devices: net.devices.map((d) => (d === from ? to : d)) };
}

export function isPort(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= ROUTER_INTERFACES
  );
}

export function sameFields(a: object, b: object): boolean {
  const x = Object.entries(a);
  const y = Object.entries(b);
  return x.length === y.length && x.every(([k, v]) => (b as Rec)[k] === v);
}

// ---- cleaning raw values into the typed shapes (drops unknown keys) ----

export function cleanRoute(raw: unknown): StaticRoute | null {
  if (!isRecord(raw)) return null;
  const route: StaticRoute = {
    id: raw.id as string,
    dest: raw.dest as string,
    mask: raw.mask as string,
    nextHop: raw.nextHop as string,
  };
  if (raw.metric !== undefined) route.metric = raw.metric as number;
  return route;
}

export function cleanNat(raw: unknown): NatConfig | null {
  if (!isRecord(raw)) return null;
  return {
    insidePort: raw.insidePort as number,
    outsidePort: raw.outsidePort as number,
  };
}

export function cleanDhcp(raw: unknown): DhcpServerConfig | null {
  if (!isRecord(raw)) return null;
  const dhcp: DhcpServerConfig = {
    poolStart: raw.poolStart as string,
    poolEnd: raw.poolEnd as string,
    leaseSeconds: raw.leaseSeconds as number,
  };
  if (raw.port !== undefined) dhcp.port = raw.port as number;
  if (raw.gateway !== undefined) dhcp.gateway = raw.gateway as string;
  if (raw.dns !== undefined) dhcp.dns = raw.dns as string;
  return dhcp;
}

/** The address a DHCP server answers from: a server's own, or the router interface on `port`. */
export function dhcpOwner(
  device: Device,
  port: number | undefined,
): { ip: string; mask: string } | string {
  if (device.kind === 'server') {
    if (port !== undefined) return 'A server has no port number.';
    return { ip: device.ip ?? '', mask: device.mask ?? '' };
  }
  if (port === undefined) return 'Choose which port serves DHCP.';
  const face = (device.interfaces ?? []).find((i) => i.port === port);
  if (face?.ip === undefined || face.mask === undefined) {
    return 'Give that port an IP address and a subnet mask before turning DHCP on.';
  }
  return { ip: face.ip, mask: face.mask };
}

export function dhcpProblem(
  device: Device,
  dhcp: DhcpServerConfig,
): string | null {
  const port: unknown = dhcp.port;
  if (port !== undefined && !isPort(port))
    return 'The DHCP port must be 1 to 4.';
  const owner = dhcpOwner(device, port);
  if (typeof owner === 'string') return owner;
  return validateDhcpServer(dhcp, owner.ip, owner.mask);
}

// ---- cabling ----

/**
 * Give every cabled router port an interface (the lowest free MAC from the
 * pool shared with pcs and servers). `null` when the pool has run out.
 */
export function ensureInterfaces(net: Network): Network | null {
  let current = net;
  const seen = new Set<string>();
  for (const router of net.devices) {
    if (router.kind !== 'router' || seen.has(router.id)) continue;
    seen.add(router.id);
    const have = new Set((router.interfaces ?? []).map((i) => i.port));
    const missing = routerCablesOf(current, router.id).filter(
      (c) => !have.has(c.port),
    );
    if (missing.length === 0) continue;
    const added: RouterInterface[] = [];
    const claimed = networkMacs(current.devices);
    for (const cable of missing) {
      const mac = lowestFreeMac(claimed);
      if (mac === null) return null;
      claimed.add(mac);
      added.push({ port: cable.port, mac });
    }
    const interfaces = [...(router.interfaces ?? []), ...added].sort(
      (x, y) => x.port - y.port,
    );
    current = replace(current, router, { ...router, interfaces });
  }
  return current;
}

// ---- normalising hand-made devices ----

/**
 * The router, DHCP and ICMP fields of a hand-made device, repaired: wrong
 * kinds drop them, invalid routes, NAT and DHCP settings are dropped (the
 * device stays), routes are capped. An interface MAC that is missing or
 * invalid is left as `''` for `fixMacs` to replace. `base` already holds the
 * device's own `ip` and `mask`.
 */
export function routerFields(raw: Rec, base: Device): Partial<Device> {
  const out: Partial<Device> = {};
  if (base.kind === 'pc' || base.kind === 'server') {
    if (raw.dhcp === true) out.dhcp = true;
  }
  if (base.kind === 'server') {
    const dhcp = cleanDhcp(raw.dhcpServer);
    if (dhcp !== null && dhcpProblem(base, dhcp) === null)
      out.dhcpServer = dhcp;
  }
  if (base.kind !== 'router') return out;
  if (typeof raw.icmp === 'boolean') out.icmp = raw.icmp;
  const interfaces = cleanInterfaces(raw.interfaces);
  out.interfaces = interfaces;
  const routes = cleanRoutes(raw.routes);
  if (routes !== null) out.routes = routes;
  const nat = cleanNat(raw.nat);
  if (nat !== null && validateNat(nat, interfaces) === null) out.nat = nat;
  const dhcp = cleanDhcp(raw.dhcpServer);
  if (dhcp !== null && dhcpProblem({ ...base, interfaces }, dhcp) === null) {
    out.dhcpServer = dhcp;
  }
  return out;
}

function cleanInterfaces(raw: unknown): RouterInterface[] {
  const result: RouterInterface[] = [];
  if (!Array.isArray(raw)) return result;
  for (const item of raw as unknown[]) {
    if (!isRecord(item) || !isPort(item.port)) continue;
    const port = item.port;
    if (result.some((i) => i.port === port)) continue;
    const parsed = typeof item.mac === 'string' ? parseMac(item.mac) : null;
    const face: RouterInterface = { port, mac: parsed ?? '' };
    if (typeof item.ip === 'string') face.ip = item.ip;
    if (typeof item.mask === 'string') face.mask = item.mask;
    result.push(face);
  }
  return result;
}

function cleanRoutes(raw: unknown): StaticRoute[] | null {
  if (!Array.isArray(raw)) return null;
  const result: StaticRoute[] = [];
  for (const item of raw as unknown[]) {
    if (result.length >= MAX_ROUTES) break;
    const route = cleanRoute(item);
    if (route === null || validateStaticRoute(route) !== null) continue;
    if (result.some((r) => r.id === route.id)) continue;
    result.push(route);
  }
  return result;
}

/**
 * Keep the first pc, server or router interface for each MAC (in list order);
 * give a missing, invalid or duplicate one the lowest free address. An
 * interface that cannot get one (the pool of 255 is full) is dropped.
 */
export function fixMacs(devices: Device[]): Device[] {
  const claimed = new Set<string>();
  const keeps = (mac: string | undefined): boolean => {
    if (mac === undefined || mac === '' || claimed.has(mac)) return false;
    if (isMulticast(mac)) return false;
    claimed.add(mac);
    return true;
  };
  const hostOwned: boolean[] = [];
  const faceOwned: boolean[][] = [];
  for (const d of devices) {
    const isRouter = d.kind === 'router';
    hostOwned.push(isRouter || d.kind === 'switch' ? true : keeps(d.mac));
    faceOwned.push(
      isRouter ? (d.interfaces ?? []).map((i) => keeps(i.mac)) : [],
    );
  }
  const fresh = (): string | null => {
    const mac = lowestFreeMac(claimed);
    if (mac !== null) claimed.add(mac);
    return mac;
  };
  return devices.map((d, i) => {
    if (d.kind === 'router') {
      const interfaces: RouterInterface[] = [];
      (d.interfaces ?? []).forEach((face, k) => {
        const mac = faceOwned[i]?.[k] === true ? face.mac : fresh();
        if (mac !== null) interfaces.push({ ...face, mac });
      });
      return { ...d, interfaces };
    }
    if (hostOwned[i] === true) return d;
    const next: Device = { ...d };
    delete next.mac;
    const mac = fresh();
    if (mac !== null) next.mac = mac;
    return next;
  });
}
