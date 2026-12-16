// The layer 3 engine, part 2: `ipPing`. Pure TypeScript: no React, no clock, no
// randomness, no I/O. It only reads the in-memory `Network` and returns a new
// `LanState`; it never touches a real network.
//
// It is `lanPing` plus routers: ARP for the next hop, an echo request in a
// frame, a router that rewrites the frame at every hop, an echo reply that
// takes the same trip back. On a network with no routers it gives the same
// outcome, path and round-trip time as `lanPing` (ipEngine.agreement.test.ts).

import { advanceClock } from '@/netcore/lan';
import type { LanPingOutcome } from '@/netcore/lan';
import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import {
  indexDevices,
  liveCables,
  safeNetwork,
  usableState,
} from '@/netcore/lanFrames';
import type { FrameTrace, LanState } from '@/netcore/lanFrames';
import { natSeam } from '@/netcore/natSeam';
import {
  drive,
  hostInfo,
  sendFromHost,
  sendFromRouter,
} from '@/netcore/ipWalk';
import type { HostInfo, RouteHop, Terminal, Walk } from '@/netcore/ipWalk';
import {
  DEFAULT_TTL,
  echoReply,
  errorPayload,
  ttlOf,
} from '@/netcore/routerForward';
import type { IpPayload, NatSeam } from '@/netcore/routerForward';
import type { Network } from '@/netcore/network';

export type { RouteHop } from '@/netcore/ipWalk';

export type IpPingOutcome =
  LanPingOutcome | 'ttl-exceeded' | 'net-unreachable' | 'host-unreachable';

export type IpPingResult = {
  state: LanState;
  outcome: IpPingOutcome;
  traces: FrameTrace[];
  /** The devices the echo request crossed, sender first (to the router that answered, for an error). */
  path: string[];
  hops: RouteHop[];
  /** One millisecond per cable crossed on the way out, as in `ping`. */
  rttMs: number;
  /** The TTL the echo reply had when it reached the sender. */
  replyTtl?: number;
  /** The address of the router that sent the ICMP error, as `ping` would print it. */
  errorFrom?: string;
};

export type IpPingOptions = {
  /**
   * The TTL the echo request and the echo reply start with, 1 to 255 (default
   * 64). Every host in the simulation uses the TTL of the terminal's OS: the
   * terminal passes 128 for Windows and 64 for Linux.
   */
  ttl?: number;
  /** The NAT step every router runs. Default: `natSeam` (no `nat` setting: no translation). */
  nat?: NatSeam;
};

const isLoopback = (ip: number): boolean => ip >>> 24 === 127;

function checkTtl(ttl: unknown): number {
  if (
    typeof ttl !== 'number' ||
    !Number.isInteger(ttl) ||
    ttl < 1 ||
    ttl > 255
  ) {
    throw new RangeError(
      `ipPing needs a ttl from 1 to 255, got ${typeof ttl === 'number' ? String(ttl) : typeof ttl}`,
    );
  }
  return ttl;
}

/** The error a sender receives: its outcome and who sent it. */
function errorOutcome(
  p: IpPayload,
): { outcome: IpPingOutcome; from: string } | null {
  if (p.kind !== 'icmp-error') return null;
  if (p.icmpType === 'time-exceeded') {
    return { outcome: 'ttl-exceeded', from: p.srcIp };
  }
  const outcome = p.code === 1 ? 'host-unreachable' : 'net-unreachable';
  return { outcome, from: p.srcIp };
}

/**
 * The party that answers: it replies, or (when a router stays silent) does not.
 * Simplification on purpose: the reply carries the probe's own TTL (`ttl`),
 * not a fresh one as a real host would choose, so on an asymmetric route whose
 * way back is longer than the way there the reply can run out of TTL and a
 * trace shows an extra `* * *` row.
 */
function answer(w: Walk, t: Terminal, ttl: number): Terminal | null {
  if (t.end === 'host' && t.payload.kind === 'icmp-echo') {
    const h = hostInfo(w, w.byId.get(t.hostId));
    if (h === null || t.payload.op !== 'request') return null;
    return drive(w, sendFromHost(w, h, echoReply(t.payload, ttl)));
  }
  if (t.end === 'router' && t.answers && t.payload.kind === 'icmp-echo') {
    return drive(w, sendFromRouter(w, t.routerId, echoReply(t.payload, ttl)));
  }
  return null;
}

/** A router that dropped a packet sends its error back (never about an error). */
function raise(w: Walk, t: Terminal): Terminal | null {
  if (t.end !== 'failed' || t.atOrigin || t.error === null) return null;
  return drive(w, sendFromRouter(w, t.where, errorPayload(t.error, t.payload)));
}

/**
 * Ping `target` from the pc or server `fromId`, across any routers. Decision
 * order, each step pinned by a test:
 *  a. `target` must parse exactly (and not be 0.0.0.0), else `bad-target`.
 *  b. The sender must be a pc or server whose settings (typed, or from its
 *     lease) and MAC are usable, else `no-ip-config`.
 *  c. 127.0.0.0/8 or the sender's own IP is `self`: no frames.
 *  d. A sender with no usable cable gets `no-route`.
 *  e. A target on the sender's subnet is its own next hop; otherwise the
 *     gateway; no usable gateway is `no-route`.
 *  f. ARP for the next hop exactly as `lanPing` does; no answer is `arp-failed`.
 *  g. The echo request goes in a frame to that MAC; every router on the way
 *     decrements the TTL and builds a new frame (`routerForward.ts`). The
 *     target answers; a router that drops the packet may send an ICMP error.
 *  h. `ok`, `ttl-exceeded`, `net-unreachable` or `host-unreachable` when the
 *     answer reaches the sender; otherwise `no-reply`. More than 512 frames
 *     ends the ping as `ttl-exceeded` (a loop that would not stop).
 * Every call advances the clock by one second.
 * @throws RangeError when `opts.ttl` is not a whole number from 1 to 255.
 */
export function ipPing(
  rawNet: Network,
  rawState: LanState,
  fromId: string,
  target: string,
  opts: IpPingOptions = {},
): IpPingResult {
  const ttl = checkTtl(opts.ttl ?? DEFAULT_TTL);
  const net = safeNetwork(rawNet);
  const w: Walk = {
    net,
    byId: indexDevices(net),
    state: usableState(rawState),
    traces: [],
    path: [],
    hops: [],
    tracking: true,
    nat: opts.nat ?? natSeam,
  };
  const finish = (
    outcome: IpPingOutcome,
    extra: { path?: string[]; replyTtl?: number; errorFrom?: string } = {},
  ): IpPingResult => {
    const path = extra.path ?? [];
    const result: IpPingResult = {
      state: advanceClock(w.state, 1),
      outcome,
      traces: w.traces,
      path,
      hops: w.hops,
      rttMs: Math.max(path.length - 1, 0),
    };
    if (extra.replyTtl !== undefined) result.replyTtl = extra.replyTtl;
    if (extra.errorFrom !== undefined) result.errorFrom = extra.errorFrom;
    return result;
  };

  const targetIp =
    typeof (target as unknown) === 'string' ? parseIPv4(target) : null;
  if (targetIp === null || targetIp === 0) return finish('bad-target');
  const sender: HostInfo | null = hostInfo(
    w,
    typeof (fromId as unknown) === 'string' ? w.byId.get(fromId) : undefined,
  );
  if (sender === null) return finish('no-ip-config');
  if (isLoopback(targetIp) || targetIp === sender.ip) {
    return finish('self', { path: [sender.id] });
  }
  if (liveCables(net, w.byId, sender.id).length === 0) {
    return finish('no-route');
  }

  const request: IpPayload = {
    kind: 'icmp-echo',
    op: 'request',
    srcIp: formatIPv4(sender.ip),
    dstIp: formatIPv4(targetIp),
    seq: 1,
    ttl,
    id: 1000 + net.devices.findIndex((d) => d.id === sender.id),
  };
  w.path.push(sender.id);
  const arrived = drive(w, sendFromHost(w, sender, request));
  if (arrived.end === 'failed' && arrived.atOrigin) {
    return finish(arrived.kind);
  }
  if (arrived.end === 'capped') return finish('ttl-exceeded');
  const requestPath = [...w.path];

  w.tracking = false;
  const back =
    arrived.end === 'failed' ? raise(w, arrived) : answer(w, arrived, ttl);
  if (back?.end === 'capped') return finish('ttl-exceeded');
  // a router that drops the echo reply tells the replier, who ignores it
  if (back?.end === 'failed' && arrived.end !== 'failed') raise(w, back);
  if (back?.end !== 'host' || back.hostId !== sender.id) {
    return finish('no-reply');
  }
  if (back.payload.kind === 'icmp-echo' && back.payload.op === 'reply') {
    return finish('ok', { path: requestPath, replyTtl: ttlOf(back.payload) });
  }
  const error = errorOutcome(back.payload);
  if (error === null) return finish('no-reply');
  return finish(error.outcome, { path: requestPath, errorFrom: error.from });
}
