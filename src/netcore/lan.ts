// LAN engine, part 2: ARP, ping, the clock and housekeeping. Pure TypeScript:
// no React, no clock, no randomness, no I/O. It only reads the in-memory
// `Network` and returns a new `LanState`; it never touches a real network.
//
// A `ping` here is what a real one does on a LAN: ask "who has this IP?"
// (ARP) unless the answer is already cached, then send an echo request to the
// MAC that answered, and wait for the echo reply. The simple `ping` in
// network.ts is the shortcut; the two must agree (lan.agreement.test.ts).

import { arpExpire, arpLookup, arpRequest, receiveArp } from '@/netcore/arp';
import type { ArpCache } from '@/netcore/arp';
import { ETHERTYPE, ethernetFrame } from '@/netcore/frames';
import type { ArpPayload, EthernetFrame } from '@/netcore/frames';
import { formatIPv4, parseIPv4, parseMask, sameSubnet } from '@/netcore/ipv4';
import {
  deliver,
  emptyLanState,
  getOwn,
  indexDevices,
  isEndpoint,
  liveCables,
  livePorts,
  safeNetwork,
  sendFrame,
  usableState,
  validMac,
  withEntry,
} from '@/netcore/lanFrames';
import type { FrameTrace, LanState } from '@/netcore/lanFrames';
import type { Device, Network } from '@/netcore/network';
import { ageMacTable } from '@/netcore/switching';
import type { MacTable } from '@/netcore/switching';

export { emptyLanState, sendFrame };
export type { FrameHop, FrameTrace, LanState } from '@/netcore/lanFrames';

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
  return {
    now,
    macTables: mapValues(state.macTables, (t) => ageMacTable(t, now)),
    arpCaches: mapValues(state.arpCaches, (c) => arpExpire(c, now)),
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
    if (device === undefined || !isEndpoint(device)) {
      changed = true;
      continue;
    }
    arpCaches.push([id, cache]);
  }

  if (!changed) return s;
  return {
    now: state.now,
    macTables: Object.fromEntries(macTables),
    arpCaches: Object.fromEntries(arpCaches),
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

type Run = {
  net: Network;
  byId: Map<string, Device>;
  state: LanState;
  traces: FrameTrace[];
};

function send(run: Run, fromId: string, frame: EthernetFrame): FrameTrace {
  const d = deliver(run.net, run.state, fromId, frame);
  run.state = d.state;
  run.traces.push(d.trace);
  return d.trace;
}

function cacheOf(run: Run, id: string): ArpCache {
  return getOwn(run.state.arpCaches, id) ?? [];
}

function remember(run: Run, id: string, cache: ArpCache): void {
  run.state = {
    ...run.state,
    arpCaches: withEntry(run.state.arpCaches, id, cache),
  };
}

function arpOf(frame: EthernetFrame): ArpPayload | null {
  return frame.payload.kind === 'arp' ? frame.payload : null;
}

/**
 * The MAC for `ip`: from the cache while it is fresh, otherwise by one ARP
 * broadcast. Every host that hears the request applies RFC 826 (`receiveArp`),
 * each reply is sent back as a real frame, and the asker learns from each reply
 * in the order they were sent, so with duplicate IPs the LAST reply wins, as a
 * real cache is overwritten by every reply.
 */
function resolve(run: Run, host: Host, ip: number): string | null {
  const wanted = formatIPv4(ip);
  const now = run.state.now;
  const cached = arpLookup(cacheOf(run, host.id), wanted, now);
  if (cached !== null) return cached;

  const me = { ip: formatIPv4(host.ip), mac: host.mac };
  const request = arpRequest(me, wanted);
  const asked = arpOf(request);
  if (asked === null) return null;
  const heard = send(run, host.id, request);

  const replies: { from: string; frame: EthernetFrame }[] = [];
  for (const id of heard.deliveredTo) {
    const peer = hostOf(run.byId.get(id));
    if (peer === null) continue;
    const peerHost = { ip: formatIPv4(peer.ip), mac: peer.mac };
    const out = receiveArp(peerHost, cacheOf(run, id), asked, now);
    remember(run, id, out.cache);
    if (out.reply !== null) replies.push({ from: id, frame: out.reply });
  }
  for (const { from, frame } of replies) {
    const answer = arpOf(frame);
    const back = send(run, from, frame);
    if (answer !== null && back.deliveredTo.includes(host.id)) {
      remember(
        run,
        host.id,
        receiveArp(me, cacheOf(run, host.id), answer, now).cache,
      );
    }
  }
  return arpLookup(cacheOf(run, host.id), wanted, now);
}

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

/** The devices a frame crossed, from `fromId` to `toId`, following first arrivals. */
function pathTo(
  parent: ReadonlyMap<string, string>,
  fromId: string,
  toId: string,
): string[] {
  const path = [toId];
  let current = toId;
  while (current !== fromId && path.length <= parent.size + 1) {
    const previous = parent.get(current);
    if (previous === undefined) break;
    path.push(previous);
    current = previous;
  }
  return path.reverse();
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
  const mac = resolve(run, sender, hop);
  if (mac === null) return finish('arp-failed');

  const request = echoFrame(mac, sender, 'request', targetIp);
  const delivery = deliver(run.net, run.state, sender.id, request);
  run.state = delivery.state;
  run.traces.push(delivery.trace);
  for (const id of delivery.trace.deliveredTo) {
    const peer = hostOf(run.byId.get(id));
    if (peer?.ip !== targetIp) continue;
    const back = nextHop(peer, sender.ip);
    const backMac = back === null ? null : resolve(run, peer, back);
    if (backMac === null) continue;
    const reply = send(
      run,
      peer.id,
      echoFrame(backMac, peer, 'reply', sender.ip),
    );
    if (reply.deliveredTo.includes(sender.id)) {
      return finish('ok', pathTo(delivery.parent, sender.id, peer.id));
    }
  }
  return finish('no-reply');
}
