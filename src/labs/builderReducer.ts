// The network builder's state logic. Pure TypeScript: no React, no clock, no
// randomness. Every action returns a new `Network`, or the SAME object when it
// changes nothing, so React can skip the render. It never throws and never
// mutates its input, even for hostile values.
//
// Rules worth knowing:
// - Duplicate device ids (only possible in a hand-made network): the FIRST
//   device with an id wins, exactly like `ping`. `normalizeNetwork` repairs a
//   network before the builder starts with it.
// - `setConfig` stores the typed strings untouched (no trimming; `ping` does
//   the validating). An EMPTY string means "not set" and removes the field.
//   Switches have no address, so `setConfig` on a switch is ignored. A value
//   that is not a string (possible only at runtime) ignores the whole action.

import { lowestFreeMac, networkMacs } from '@/netcore/macAssign';
import { parseMac } from '@/netcore/mac';
import { portsOf, routerCablesOf } from '@/netcore/network';
import type { Device, DeviceKind, Link, Network } from '@/netcore/network';
import { CANVAS, clampPosition, nextFreePosition } from './builderPlacement';
import {
  MAX_ROUTER_LINKS,
  routerReducer,
  type RouterAction,
} from './builderRouter';
import { ensureInterfaces, fixMacs, routerFields } from './builderRouterClean';

// The canvas box and placement live in builderPlacement.ts, and the router,
// DHCP and ICMP actions in builderRouter.ts (file-size cap).
export { CANVAS, clampPosition, nextFreePosition, MAX_ROUTER_LINKS };

export type BuilderAction =
  | { type: 'addDevice'; kind: DeviceKind; x: number; y: number }
  | { type: 'removeDevice'; id: string }
  | { type: 'connect'; a: string; b: string }
  | { type: 'disconnect'; linkId: string }
  | {
      type: 'setConfig';
      id: string;
      ip: string;
      mask: string;
      gateway?: string;
    }
  | { type: 'moveDevice'; id: string; x: number; y: number }
  | RouterAction;

export const MAX_DEVICES = 12;
export const MAX_SWITCH_LINKS = 8;
export const DEVICE_KINDS: readonly DeviceKind[] = [
  'pc',
  'server',
  'switch',
  'router',
];

const NAME_PREFIX: Record<DeviceKind, string> = {
  pc: 'PC',
  server: 'Server',
  switch: 'Switch',
  router: 'Router',
};

export function isDeviceKind(value: unknown): value is DeviceKind {
  return DEVICE_KINDS.some((k) => k === value);
}

function findDevice(net: Network, id: string): Device | undefined {
  return net.devices.find((d) => d.id === id);
}

function linkLimit(kind: DeviceKind): number {
  if (kind === 'switch') return MAX_SWITCH_LINKS;
  return kind === 'router' ? MAX_ROUTER_LINKS : 1;
}

function linkCount(links: Link[], id: string): number {
  return links.filter((l) => l.a === id || l.b === id).length;
}

export type ConnectCheck =
  | { ok: true }
  | {
      ok: false;
      reason:
        | 'same-device'
        | 'unknown-device'
        | 'already-linked'
        | 'a-full'
        | 'b-full'
        | 'a-router-full'
        | 'b-router-full';
    };

/** Whether a cable from `a` to `b` is allowed, and if not, why. */
export function canConnect(net: Network, a: string, b: string): ConnectCheck {
  if (a === b) return { ok: false, reason: 'same-device' };
  const from = findDevice(net, a);
  const to = findDevice(net, b);
  if (from === undefined || to === undefined) {
    return { ok: false, reason: 'unknown-device' };
  }
  if (
    net.links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))
  ) {
    return { ok: false, reason: 'already-linked' };
  }
  if (linkCount(net.links, a) >= linkLimit(from.kind)) {
    return {
      ok: false,
      reason: from.kind === 'router' ? 'a-router-full' : 'a-full',
    };
  }
  if (linkCount(net.links, b) >= linkLimit(to.kind)) {
    return {
      ok: false,
      reason: to.kind === 'router' ? 'b-router-full' : 'b-full',
    };
  }
  return { ok: true };
}

function uniqueNumber(net: Network, kind: DeviceKind): number {
  const prefix = NAME_PREFIX[kind];
  const used = new Set<string>();
  for (const d of net.devices) {
    used.add(d.id.toLowerCase());
    used.add(d.name.toLowerCase());
  }
  let n = 1;
  while (
    used.has(`${kind}${String(n)}`) ||
    used.has(`${prefix}${String(n)}`.toLowerCase())
  ) {
    n += 1;
  }
  return n;
}

/** The lowest port (1 and up) that no cable on switch or router `id` uses, as `portsOf` and `routerCablesOf` count them. */
function freePort(net: Network, id: string): number {
  const cables = [...portsOf(net, id), ...routerCablesOf(net, id)];
  const used = new Set(cables.map((p) => p.port));
  let port = 1;
  while (used.has(port)) port += 1;
  return port;
}

const NUMBERED_KINDS: readonly DeviceKind[] = ['switch', 'router'];

/** A cable from `a` to `b`, numbered at each end that is a switch or a router. */
function newLink(net: Network, a: string, b: string): Link {
  const link: Link = { id: uniqueLinkId(net), a, b };
  const kindA = findDevice(net, a)?.kind;
  const kindB = findDevice(net, b)?.kind;
  if (kindA !== undefined && NUMBERED_KINDS.includes(kindA)) {
    link.aPort = freePort(net, a);
  }
  if (kindB !== undefined && NUMBERED_KINDS.includes(kindB)) {
    link.bPort = freePort(net, b);
  }
  return link;
}

function uniqueLinkId(net: Network): string {
  const used = new Set(net.links.map((l) => l.id));
  let n = 1;
  while (used.has(`link${String(n)}`)) n += 1;
  return `link${String(n)}`;
}

function addDevice(
  net: Network,
  kind: DeviceKind,
  x: number,
  y: number,
): Network {
  if (!isDeviceKind(kind) || net.devices.length >= MAX_DEVICES) return net;
  const n = uniqueNumber(net, kind);
  const device: Device = {
    id: `${kind}${String(n)}`,
    kind,
    name: `${NAME_PREFIX[kind]}${String(n)}`,
    ...clampPosition(x, y),
  };
  if (kind === 'router') {
    device.interfaces = [];
    device.icmp = true;
  } else if (kind !== 'switch') {
    const mac = lowestFreeMac(networkMacs(net.devices));
    if (mac !== null) device.mac = mac;
  }
  return { ...net, devices: [...net.devices, device] };
}

function setConfig(
  net: Network,
  action: Extract<BuilderAction, { type: 'setConfig' }>,
): Network {
  const device = findDevice(net, action.id);
  if (device === undefined || device.kind === 'switch') return net;
  // Typed as strings, but a lab author or a stale caller can still hand over
  // anything at runtime. Ignore the whole change rather than store it.
  const values: unknown[] = [action.ip, action.mask, action.gateway];
  if (values.some((v) => v !== undefined && typeof v !== 'string')) return net;
  const ip = action.ip === '' ? undefined : action.ip;
  const mask = action.mask === '' ? undefined : action.mask;
  const gateway = action.gateway === '' ? undefined : action.gateway;
  if (device.ip === ip && device.mask === mask && device.gateway === gateway) {
    return net;
  }
  const next: Device = { ...device };
  delete next.ip;
  delete next.mask;
  delete next.gateway;
  if (ip !== undefined) next.ip = ip;
  if (mask !== undefined) next.mask = mask;
  if (gateway !== undefined) next.gateway = gateway;
  return {
    ...net,
    devices: net.devices.map((d) => (d === device ? next : d)),
  };
}

function moveDevice(net: Network, id: string, x: number, y: number): Network {
  const device = findDevice(net, id);
  if (device === undefined) return net;
  const to = clampPosition(x, y);
  if (device.x === to.x && device.y === to.y) return net;
  return {
    ...net,
    devices: net.devices.map((d) => (d === device ? { ...d, ...to } : d)),
  };
}

export function builderReducer(net: Network, action: BuilderAction): Network {
  switch (action.type) {
    case 'addDevice':
      return addDevice(net, action.kind, action.x, action.y);
    case 'removeDevice': {
      if (!net.devices.some((d) => d.id === action.id)) return net;
      return {
        devices: net.devices.filter((d) => d.id !== action.id),
        links: net.links.filter((l) => l.a !== action.id && l.b !== action.id),
      };
    }
    case 'connect': {
      if (!canConnect(net, action.a, action.b).ok) return net;
      return (
        ensureInterfaces({
          ...net,
          links: [...net.links, newLink(net, action.a, action.b)],
        }) ?? net
      );
    }
    case 'disconnect':
      if (!net.links.some((l) => l.id === action.linkId)) return net;
      return {
        ...net,
        links: net.links.filter((l) => l.id !== action.linkId),
      };
    case 'setConfig':
      return setConfig(net, action);
    case 'moveDevice':
      return moveDevice(net, action.id, action.x, action.y);
    default:
      return routerReducer(net, action);
  }
}

/**
 * Repair a hand-made network before the builder starts with it: keep the first
 * device for each id, drop unknown kinds, cap the device count, clamp
 * positions, and keep only links that are valid and within the per-device
 * cable limits. Names are left alone (lessons look devices up by name). A
 * network that is already clean comes back equal.
 */
export function normalizeNetwork(input: Network): Network {
  const raw: unknown = input;
  const rawDevices: unknown[] =
    isRecord(raw) && Array.isArray(raw.devices) ? raw.devices : [];
  const rawLinks: unknown[] =
    isRecord(raw) && Array.isArray(raw.links) ? raw.links : [];
  const seen = new Set<string>();
  const devices: Device[] = [];
  for (const d of rawDevices) {
    if (devices.length >= MAX_DEVICES) break;
    if (!isRecord(d) || typeof d.id !== 'string' || seen.has(d.id)) continue;
    if (!isDeviceKind(d.kind)) continue;
    seen.add(d.id);
    const device: Device = {
      id: d.id,
      kind: d.kind,
      name: typeof d.name === 'string' ? d.name : d.id,
      ...clampPosition(Number(d.x), Number(d.y)),
    };
    if (typeof d.ip === 'string') device.ip = d.ip;
    if (typeof d.mask === 'string') device.mask = d.mask;
    if (typeof d.gateway === 'string') device.gateway = d.gateway;
    if ((d.kind === 'pc' || d.kind === 'server') && typeof d.mac === 'string') {
      const mac = parseMac(d.mac);
      if (mac !== null) device.mac = mac;
    }
    devices.push({ ...device, ...routerFields(d, device) });
  }
  let net: Network = { devices: fixMacs(devices), links: [] };
  const linkIds = new Set<string>();
  for (const l of rawLinks) {
    if (!isRecord(l) || typeof l.id !== 'string' || linkIds.has(l.id)) continue;
    if (typeof l.a !== 'string' || typeof l.b !== 'string') continue;
    if (!canConnect(net, l.a, l.b).ok) continue;
    linkIds.add(l.id);
    const link: Link = { id: l.id, a: l.a, b: l.b };
    if (typeof l.aPort === 'number') link.aPort = l.aPort;
    if (typeof l.bPort === 'number') link.bPort = l.bPort;
    net = { ...net, links: [...net.links, link] };
  }
  net = ensureInterfaces(net) ?? net;
  return { ...net, links: net.links.map((l) => withEffectivePorts(net, l)) };
}

/** `link` with the port `portsOf` or `routerCablesOf` gives each switch or router end, and no port on a pc or server end. */
function withEffectivePorts(net: Network, link: Link): Link {
  const portAt = (id: string): number | undefined =>
    [...portsOf(net, id), ...routerCablesOf(net, id)].find(
      (p) => p.linkId === link.id,
    )?.port;
  const next: Link = { id: link.id, a: link.a, b: link.b };
  const aPort = portAt(link.a);
  const bPort = portAt(link.b);
  if (aPort !== undefined) next.aPort = aPort;
  if (bPort !== undefined) next.bPort = bPort;
  return next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
