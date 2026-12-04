// LAN engine, part 1: how ONE frame travels. Pure TypeScript: no React, no
// clock, no randomness, no I/O. It only reads the in-memory `Network` and
// returns a new `LanState`; it never mutates its input and never touches a
// real network.
//
// Endpoints (pcs and servers) send on their first cable and never forward.
// Switches learn the source of every frame and then forward, flood or filter
// it (`switchFrame`). A switch handles each frame once: later copies that come
// round a loop are dropped, because a real network without spanning tree
// would circle for ever.

import type { ArpCache } from '@/netcore/arp';
import type { EthernetFrame } from '@/netcore/frames';
import { isBroadcast, isMulticast, parseMac } from '@/netcore/mac';
import { portsOf } from '@/netcore/network';
import type { Device, Network } from '@/netcore/network';
import { switchFrame } from '@/netcore/switching';
import type { MacTable } from '@/netcore/switching';

/** Most frame copies handled for one frame: a safety net, loops stop far sooner. */
export const MAX_HOPS = 1000;

export type LanState = {
  /** Whole seconds since the lab started. */
  now: number;
  /** MAC table per switch id. */
  macTables: Readonly<Record<string, MacTable>>;
  /** ARP cache per pc or server id. */
  arpCaches: Readonly<Record<string, ArpCache>>;
};

export type FrameHop = {
  device: string;
  /** The switch port the frame arrived on (switches only). */
  inPort?: number;
  action:
    | 'sent'
    | 'flooded'
    | 'forwarded'
    | 'filtered'
    | 'accepted'
    | 'ignored'
    | 'loop-dropped';
  /** The switch ports the frame left on (switches only). */
  outPorts?: number[];
};

export type FrameTrace = {
  frame: EthernetFrame;
  hops: FrameHop[];
  /** Endpoints that accepted the frame, in the order it reached them. */
  deliveredTo: string[];
  loop: boolean;
};

export type Delivery = {
  state: LanState;
  trace: FrameTrace;
  /** For each device the frame reached: the device it first came from. */
  parent: ReadonlyMap<string, string>;
};

export function emptyLanState(): LanState {
  return { now: 0, macTables: {}, arpCaches: {} };
}

function isRecord(value: unknown): boolean {
  return typeof value === 'object' && value !== null;
}

/** `record` itself when every value is an array, else a copy where each other value is `[]`. */
function arraysOnly<T>(
  record: Readonly<Record<string, T>>,
): Readonly<Record<string, T>> {
  if (Object.values(record).every((v) => Array.isArray(v))) return record;
  const copy: Record<string, T> = {};
  for (const [k, v] of Object.entries(record)) {
    copy[k] = Array.isArray(v) ? v : ([] as T);
  }
  return copy;
}

/** The state itself when it looks right, else a fresh empty one: hostile input never throws. */
export function usableState(s: LanState): LanState {
  const ok =
    isRecord(s) &&
    typeof (s.now as unknown) === 'number' &&
    Number.isFinite(s.now) &&
    s.now >= 0 &&
    isRecord(s.macTables) &&
    isRecord(s.arpCaches);
  if (!ok) return emptyLanState();
  const macTables = arraysOnly(s.macTables);
  const arpCaches = arraysOnly(s.arpCaches);
  return macTables === s.macTables && arpCaches === s.arpCaches
    ? s
    : { ...s, macTables, arpCaches };
}

/** An own property of a record, never one inherited from `Object.prototype`. */
export function getOwn<T>(
  record: Readonly<Record<string, T>>,
  key: string,
): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

/** A copy of `record` with `key` set. A computed key never hits the `__proto__` setter. */
export function withEntry<T>(
  record: Readonly<Record<string, T>>,
  key: string,
  value: T,
): Record<string, T> {
  return { ...record, [key]: value };
}

function objectsOnly<T>(value: unknown): T[] {
  return Array.isArray(value)
    ? (value as unknown[]).filter(isRecord).map((x) => x as T)
    : [];
}

/** A network whose `devices` and `links` are certainly arrays of objects. */
export function safeNetwork(net: Network): Network {
  const rec: Partial<Network> = isRecord(net) ? net : {};
  return {
    devices: objectsOnly<Device>(rec.devices),
    links: objectsOnly<Network['links'][number]>(rec.links),
  };
}

/** The first device with each id wins; later ones are ignored, as everywhere else. */
export function indexDevices(net: Network): Map<string, Device> {
  const byId = new Map<string, Device>();
  for (const d of net.devices) {
    if (typeof (d.id as unknown) === 'string' && !byId.has(d.id)) {
      byId.set(d.id, d);
    }
  }
  return byId;
}

export function isEndpoint(d: Device): boolean {
  return d.kind === 'pc' || d.kind === 'server';
}

/** The device's MAC in canonical form, or null unless it is a valid unicast address. */
export function validMac(d: Device): string | null {
  const mac =
    typeof (d.mac as unknown) === 'string' ? parseMac(d.mac ?? '') : null;
  return mac !== null && !isMulticast(mac) ? mac : null;
}

/** A switch is always live; an endpoint without a valid MAC counts as unplugged. */
function alive(byId: Map<string, Device>, id: string): boolean {
  const d = byId.get(id);
  if (d === undefined) return false;
  return d.kind === 'switch' || (isEndpoint(d) && validMac(d) !== null);
}

export type LivePort = { port: number; linkId: string; neighborId: string };

/** The usable ports of switch `id`, sorted by port number. */
export function livePorts(
  net: Network,
  byId: Map<string, Device>,
  id: string,
): LivePort[] {
  return portsOf(net, id).filter((p) => alive(byId, p.neighborId));
}

/** The usable cables of an endpoint, in link order. */
export function liveCables(
  net: Network,
  byId: Map<string, Device>,
  id: string,
): { linkId: string; neighborId: string }[] {
  const out: { linkId: string; neighborId: string }[] = [];
  for (const l of net.links) {
    if (l.a === l.b || !byId.has(l.a) || !byId.has(l.b)) continue;
    const neighborId = l.a === id ? l.b : l.b === id ? l.a : undefined;
    if (neighborId !== undefined && alive(byId, neighborId)) {
      out.push({ linkId: l.id, neighborId });
    }
  }
  return out;
}

type Arrival = { device: string; viaLink: string; from: string };

function actionOf(
  decision: 'flood' | 'forward' | 'filter',
): 'flooded' | 'forwarded' | 'filtered' {
  if (decision === 'flood') return 'flooded';
  return decision === 'forward' ? 'forwarded' : 'filtered';
}

/**
 * Send `frame` from the endpoint `fromId` and follow every copy, breadth
 * first, in a fixed order (link order, then port order). An unknown sender, a
 * switch, an endpoint with no valid MAC or no usable cable, or a frame whose
 * MACs do not parse sends nothing: the trace is empty and the state unchanged.
 */
export function deliver(
  rawNet: Network,
  rawState: LanState,
  fromId: string,
  frame: EthernetFrame,
): Delivery {
  const state = usableState(rawState);
  const net = safeNetwork(rawNet);
  const byId = indexDevices(net);
  const nothing: Delivery = {
    state: rawState,
    trace: { frame, hops: [], deliveredTo: [], loop: false },
    parent: new Map(),
  };
  const sender = byId.get(fromId);
  const f: Partial<EthernetFrame> = isRecord(frame) ? frame : {};
  const dst =
    typeof (f.dst as unknown) === 'string' ? parseMac(f.dst ?? '') : null;
  const src =
    typeof (f.src as unknown) === 'string' ? parseMac(f.src ?? '') : null;
  const first = liveCables(net, byId, fromId)[0];
  if (
    sender === undefined ||
    !isEndpoint(sender) ||
    validMac(sender) === null ||
    dst === null ||
    src === null ||
    first === undefined
  ) {
    return nothing;
  }

  const hops: FrameHop[] = [{ device: fromId, action: 'sent' }];
  const deliveredTo: string[] = [];
  const parent = new Map<string, string>();
  const handled = new Set<string>();
  let tables: Readonly<Record<string, MacTable>> = state.macTables;
  let loop = false;
  const queue: Arrival[] = [
    { device: first.neighborId, viaLink: first.linkId, from: fromId },
  ];

  // Appending while iterating is deliberate: it makes this a FIFO queue.
  for (const arrival of queue) {
    if (hops.length > MAX_HOPS) break;
    const device = byId.get(arrival.device);
    if (device === undefined) continue;

    if (device.kind !== 'switch') {
      const mac = validMac(device);
      const accepted = mac !== null && (dst === mac || isBroadcast(dst));
      if (!parent.has(device.id)) parent.set(device.id, arrival.from);
      hops.push({
        device: device.id,
        action: accepted ? 'accepted' : 'ignored',
      });
      if (accepted && !deliveredTo.includes(device.id))
        deliveredTo.push(device.id);
      continue;
    }

    if (handled.has(device.id)) {
      hops.push({ device: device.id, action: 'loop-dropped' });
      loop = true;
      continue;
    }
    handled.add(device.id);
    parent.set(device.id, arrival.from);
    const ports = livePorts(net, byId, device.id);
    const inPort = ports.find((p) => p.linkId === arrival.viaLink)?.port;
    if (inPort === undefined) continue;
    const result = switchFrame({
      table: getOwn(tables, device.id) ?? [],
      src,
      dst,
      inPort,
      ports: ports.map((p) => p.port),
      now: state.now,
    });
    tables = withEntry(tables, device.id, result.table);
    hops.push({
      device: device.id,
      inPort,
      action: actionOf(result.decision.action),
      outPorts: result.decision.ports,
    });
    for (const port of result.decision.ports) {
      const out = ports.find((p) => p.port === port);
      if (out !== undefined) {
        queue.push({
          device: out.neighborId,
          viaLink: out.linkId,
          from: device.id,
        });
      }
    }
  }

  return {
    state: { ...state, macTables: tables },
    trace: { frame, hops, deliveredTo, loop },
    parent,
  };
}

/** Send one frame and report where it went. See `deliver` for the rules. */
export function sendFrame(
  net: Network,
  state: LanState,
  fromId: string,
  frame: EthernetFrame,
): { state: LanState; trace: FrameTrace } {
  const { state: next, trace } = deliver(net, state, fromId, frame);
  return { state: next, trace };
}
