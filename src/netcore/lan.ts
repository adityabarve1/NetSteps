// LAN engine, part 2: ARP, ping, the clock and housekeeping. Pure TypeScript:
// no React, no clock, no randomness, no I/O. It only reads the in-memory
// `Network` and returns a new `LanState`; it never touches a real network.
//
// A `ping` here is what a real one does on a LAN: ask "who has this IP?"
// (ARP) unless the answer is already cached, then send an echo request to the
// MAC that answered, and wait for the echo reply. The simple `ping` in
// network.ts is the shortcut; the two must agree (lan.agreement.test.ts).

import { arpExpire } from '@/netcore/arp';
import type { ArpCache } from '@/netcore/arp';
import { ETHERTYPE, ethernetFrame } from '@/netcore/frames';
import type { EthernetFrame } from '@/netcore/frames';
import { isRouter } from '@/netcore/lanEndpoints';
import { formatIPv4, parseIPv4, parseMask, sameSubnet } from '@/netcore/ipv4';
import {
  deliver,
  emptyLanState,
  indexDevices,
  isEndpoint,
  liveCables,
  livePorts,
  safeNetwork,
  sendFrame,
  usableState,
  validMac,
} from '@/netcore/lanFrames';
import type { FrameTrace, LanState } from '@/netcore/lanFrames';
import { pathTo, resolveMac, send } from '@/netcore/lanResolve';
import type { Run } from '@/netcore/lanResolve';
import { natExpire } from '@/netcore/nat';
import type { NatEntry } from '@/netcore/nat';
import type { Device, Network } from '@/netcore/network';
import { ageMacTable } from '@/netcore/switching';
import type { MacTable } from '@/netcore/switching';

export { emptyLanState, sendFrame };
export type { FrameHop, FrameTrace, LanState } from '@/netcore/lanFrames';

const HOSTS = ['pc', 'server'] as const;

export type LanPingOutcome =
  | 'ok'
  | 'self'
  | 'bad-target'
  | 'no-ip-config'
  | 'no-route'
  | 'arp-failed'
  | 'no-reply';

export type LanPingResult = {
  state: LanState;
  outcome: LanPingOutcome;
  traces: FrameTrace[];
  /** The devices the echo request crossed, sender first. */
  path: string[];
  /** One millisecond per cable crossed, as in `ping`. */
  rttMs: number;
};

function mapValues<T>(
  record: Readonly<Record<string, T>>,
  change: (value: T) => T,
): Record<string, T> {
  return Object.fromEntries(
    Object.entries(record).map(([key, value]) => [key, change(value)]),
  );
}

/**
 * Move the clock on by whole `seconds` and drop every MAC-table and ARP-cache
 * entry that has now expired.
 * @throws RangeError unless `seconds` is a whole number of 0 or more.
 */
export function advanceClock(s: LanState, seconds: number): LanState {
  if (
    typeof (seconds as unknown) !== 'number' ||
    !Number.isSafeInteger(seconds) ||
    seconds < 0
  ) {
    throw new RangeError(
      `advanceClock needs whole seconds of 0 or more, got ${String(seconds)}`,
    );
  }
  const state = usableState(s);
  const now = state.now + seconds;
  if (!Number.isSafeInteger(now)) {
    throw new RangeError('advanceClock: the clock would overflow');
  }
  // leases are not aged here: dhcpEngine.ts `advanceLan` renews and ends them
  return {
    ...state,
    now,
    macTables: mapValues(state.macTables, (t) => ageMacTable(t, now)),
    arpCaches: mapValues(state.arpCaches, (c) => arpExpire(c, now)),
    natTables: mapValues(state.natTables, (t) => natExpire(t, now)),
  };
}

/**
 * Bring `s` in line with the network after the learner edited it: forget
 * tables and caches of devices that are gone or are no longer switches or
 * hosts, and forget MAC-table entries whose port has no cable now (a link going
 * down flushes the port, as real switches do). ARP entries stay: hosts keep
 * them until they expire. Returns the SAME object when nothing changed.
 */
export function reconcileLan(rawNet: Network, s: LanState): LanState {
  const state = usableState(s);
  if (state !== s) return state;
  const net = safeNetwork(rawNet);
  const byId = indexDevices(net);
  let changed = false;

  const macTables: [string, MacTable][] = [];
  for (const [id, table] of Object.entries(state.macTables)) {
    if (byId.get(id)?.kind !== 'switch') {
      changed = true;
      continue;
    }
    const ports = new Set(livePorts(net, byId, id).map((p) => p.port));
    const kept = table.filter((e) => ports.has(e.port));
    if (kept.length !== table.length) changed = true;
    macTables.push([id, kept.length === table.length ? table : kept]);
  }

  const arpCaches: [string, ArpCache][] = [];
  for (const [id, cache] of Object.entries(state.arpCaches)) {
    const device = byId.get(id);
    if (device === undefined || !(isEndpoint(device) || isRouter(device))) {
      changed = true;
      continue;
    }
    arpCaches.push([id, cache]);
  }

  // a router keeps a NAT table only while NAT is set on it
  const natTables: [string, readonly NatEntry[]][] = [];
  for (const [id, table] of Object.entries(state.natTables)) {
    const device = byId.get(id);
    if (device === undefined || !isRouter(device) || device.nat === undefined) {
      changed = true;
      continue;
    }
    natTables.push([id, table]);
  }

  // DHCP state belongs to devices that still exist (leases: pcs and servers)
  const keep = (id: string, kinds: readonly string[]): boolean => {
    const kind = byId.get(id)?.kind;
    return kind !== undefined && kinds.includes(kind);
  };
  const dhcpClients = Object.fromEntries(
    Object.entries(state.dhcpClients).filter(([id]) => keep(id, HOSTS)),
  );
  const dhcpFallback = Object.fromEntries(
    Object.entries(state.dhcpFallback).filter(([id]) => keep(id, HOSTS)),
  );
  const dhcpBindings = Object.fromEntries(
    Object.entries(state.dhcpBindings).filter(([id]) =>
      keep(id, ['router', 'server']),
    ),
  );
  const dhcpKept =
    Object.keys(dhcpClients).length === Object.keys(state.dhcpClients).length &&
    Object.keys(dhcpFallback).length ===
      Object.keys(state.dhcpFallback).length &&
    Object.keys(dhcpBindings).length === Object.keys(state.dhcpBindings).length;
  if (!dhcpKept) changed = true;

  if (!changed) return s;
  return {
    ...state,
    now: state.now,
    macTables: Object.fromEntries(macTables),
    arpCaches: Object.fromEntries(arpCaches),
    natTables: Object.fromEntries(natTables),
    dhcpClients,
    dhcpBindings,
    dhcpFallback,
  };
}

type Host = {
  id: string;
  ip: number;
  mask: number;
  gateway: number | null;
  mac: string;
};

const text = (value: unknown): string =>
  typeof value === 'string' ? value : '';

/** A pc or server with a usable IP, mask and MAC. 0.0.0.0 is no address. */
function hostOf(d: Device | undefined): Host | null {
  if (d === undefined || !isEndpoint(d)) return null;
  const mac = validMac(d);
  const ip = parseIPv4(text(d.ip));
  const mask = parseMask(text(d.mask));
  if (mac === null || ip === null || ip === 0 || mask === null) return null;
  return { id: d.id, ip, mask, gateway: parseIPv4(text(d.gateway)), mac };
}

/** Whose MAC to ask for: the target itself on the same subnet, else a usable gateway. */
function nextHop(host: Host, target: number): number | null {
  if (sameSubnet(host.ip, target, host.mask)) return target;
  const gw = host.gateway;
  if (gw === null || gw === host.ip || !sameSubnet(host.ip, gw, host.mask)) {
    return null;
  }
  return gw;
}

/** Every device that hears an ARP request answers as the host it is. */
const hostPeer =
  (run: Run) =>
  (id: string): Host | null =>
    hostOf(run.byId.get(id));

function echoFrame(
  dstMac: string,
  from: Host,
  op: 'request' | 'reply',
  dstIp: number,
): EthernetFrame {
  return ethernetFrame(dstMac, from.mac, ETHERTYPE.ipv4, {
    kind: 'icmp-echo',
    op,
    srcIp: formatIPv4(from.ip),
    dstIp: formatIPv4(dstIp),
    seq: 1,
  });
}

const isLoopback = (ip: number): boolean => ip >>> 24 === 127;

/**
 * Ping `target` from the device `fromId` across the LAN. Decision order, each
 * step pinned by a test:
 *  a. `target` must parse exactly (and not be 0.0.0.0), else `bad-target`.
 *  b. The sender must be a pc or server with an IP, a mask and a valid MAC,
 *     else `no-ip-config`.
 *  c. 127.0.0.0/8 or the sender's own IP is `self`: no frames.
 *  d. A sender with no usable cable gets `no-route`.
 *  e. A target outside the sender's subnet needs a valid gateway in that
 *     subnet (it becomes the next hop), else `no-route`. There are no routers
 *     in this phase, so a gateway can only end in `arp-failed` or `no-reply`.
 *  f. ARP for the next hop (cached or by broadcast); no answer is `arp-failed`.
 *  g. Echo request to the MAC that answered. A host accepts it only when the
 *     destination IP is its own, and replies; no reply is `no-reply`.
 *  h. `ok`, with the devices the request crossed and one millisecond per cable.
 * Every call advances the clock by one second. It never throws.
 */
export function lanPing(
  rawNet: Network,
  rawState: LanState,
  fromId: string,
  target: string,
): LanPingResult {
  const net = safeNetwork(rawNet);
  const run: Run = {
    net,
    byId: indexDevices(net),
    state: usableState(rawState),
    traces: [],
  };
  const finish = (
    outcome: LanPingOutcome,
    path: string[] = [],
  ): LanPingResult => ({
    state: advanceClock(run.state, 1),
    outcome,
    traces: run.traces,
    path,
    rttMs: Math.max(path.length - 1, 0),
  });

  const targetIp =
    typeof (target as unknown) === 'string' ? parseIPv4(target) : null;
  if (targetIp === null || targetIp === 0) return finish('bad-target');

  const sender = hostOf(
    typeof (fromId as unknown) === 'string' ? run.byId.get(fromId) : undefined,
  );
  if (sender === null) return finish('no-ip-config');
  if (isLoopback(targetIp) || targetIp === sender.ip) {
    return finish('self', [sender.id]);
  }
  if (liveCables(net, run.byId, sender.id).length === 0) {
    return finish('no-route');
  }
  const hop = nextHop(sender, targetIp);
  if (hop === null) return finish('no-route');
  const mac = resolveMac(run, sender, hop, hostPeer(run));
  if (mac === null) return finish('arp-failed');

  const request = echoFrame(mac, sender, 'request', targetIp);
  const delivery = deliver(run.net, run.state, sender.id, request);
  run.state = delivery.state;
  run.traces.push(delivery.trace);
  for (const id of delivery.trace.deliveredTo) {
    const peer = hostOf(run.byId.get(id));
    if (peer?.ip !== targetIp) continue;
    const back = nextHop(peer, sender.ip);
    const backMac =
      back === null ? null : resolveMac(run, peer, back, hostPeer(run));
    if (backMac === null) continue;
    const reply = send(
      run,
      peer.id,
      echoFrame(backMac, peer, 'reply', sender.ip),
    );
    if (reply.trace.deliveredTo.includes(sender.id)) {
      return finish('ok', pathTo(delivery.parent, sender.id, peer.id));
    }
  }
  return finish('no-reply');
}
