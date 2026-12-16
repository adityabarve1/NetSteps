// One router's forwarding decision. Pure TypeScript: no React, no clock, no
// randomness, no I/O. It only reads the in-memory `Network`; the engine
// (ipEngine.ts, ipWalk.ts) does the ARP and the frames.
//
// For a frame a router interface accepted, in this order (RFC 1812):
//  1. The destination is one of the router's own interface addresses: the
//     router is the target (an echo request is answered unless `icmp` is
//     false; anything else addressed to a router is dropped).
//  2. TTL of 1 or less: drop, and say "time exceeded" from the ARRIVAL
//     interface's address. Never an error about an error. (Plan deviation:
//     a destination with no route at all is reported as unreachable first, as
//     Linux does; the traceroute expectations in the plan need this.)
//  3. NAT (nat.ts): an inside echo request leaving through the outside
//     interface gets the outside address; a reply or error that a mapping
//     explains is translated back; anything else unsolicited on the outside
//     address is dropped.
//  4. Longest-prefix match; no route: "network unreachable".
//  5. (the engine) ARP for the next hop on the exit interface; no answer:
//     "host unreachable". A router answers ARP only for its own address on
//     the interface the request came in on: there is no proxy ARP.
//  6. Decrement TTL; the engine builds a NEW frame for the next link.

import type {
  EchoPayload,
  FramePayload,
  IcmpErrorPayload,
} from '@/netcore/frames';
import { formatIPv4, parseIPv4, parseMask } from '@/netcore/ipv4';
import type { LanState } from '@/netcore/lanFrames';
import { ifacesOf } from '@/netcore/network';
import type { Network } from '@/netcore/network';
import { buildRoutingTable, lookupRoute } from '@/netcore/routing';

export type IpPayload = EchoPayload | IcmpErrorPayload;

/** The starting TTL of a ping unless the caller says otherwise, and of every ICMP error. */
export const DEFAULT_TTL = 64;

export function isIpPayload(payload: FramePayload): payload is IpPayload {
  return payload.kind === 'icmp-echo' || payload.kind === 'icmp-error';
}

/** A frame from Phase 2 has no TTL: it counts as the default. */
export function ttlOf(payload: IpPayload): number {
  return payload.ttl ?? DEFAULT_TTL;
}

/** What the NAT step of a router is asked: translate this packet, or not. */
export type NatInput = {
  net: Network;
  state: LanState;
  routerId: string;
  arrivalPort: number;
  payload: IpPayload;
};

/** `translate` carries the rewritten packet; both may carry an updated table state. */
export type NatVerdict =
  | { verdict: 'pass' }
  | { verdict: 'translate'; payload: IpPayload; state?: LanState }
  | { verdict: 'drop'; state?: LanState };

/**
 * Runs after the TTL check, before the route lookup (nat.ts holds the real
 * one). A router with NAT set also asks it first about a packet that arrives
 * on the outside interface for the outside address.
 */
export type NatSeam = (input: NatInput) => NatVerdict;

export const noNat: NatSeam = () => ({ verdict: 'pass' });

/** An ICMP error a router will send, from the address of the interface the packet arrived on. */
export type ErrorSpec = {
  icmpType: IcmpErrorPayload['icmpType'];
  code: 0 | 1;
  from: string;
};

export type ForwardDecision =
  | { action: 'local'; ownIp: string; answers: boolean }
  | { action: 'ttl-exceeded'; error: ErrorSpec | null }
  | { action: 'no-route'; error: ErrorSpec | null }
  | { action: 'nat-drop' }
  | {
      action: 'forward';
      exitPort: number;
      nextHop: number;
      /** With the TTL already decremented (and translated, when NAT did). */
      payload: IpPayload;
      ttlIn: number;
      ttlOut: number;
      translated: boolean;
    };

export type Decided = { decision: ForwardDecision; state: LanState };

function validIp(i: { ip?: string; mask?: string }): number | null {
  const ip = parseIPv4(i.ip ?? '');
  return ip === null || parseMask(i.mask ?? '') === null ? null : ip;
}

/** The address of interface `port`, or null when it has none (or none that parses). */
export function arrivalIp(
  net: Network,
  routerId: string,
  port: number,
): string | null {
  const i = ifacesOf(net, routerId).find((x) => x.port === port);
  const ip = i === undefined ? null : validIp(i);
  return ip === null ? null : formatIPv4(ip);
}

/** `icmp: false` makes a router silent: it forwards, but sends and answers no ICMP. */
export function isSilent(net: Network, routerId: string): boolean {
  return net.devices.find((d) => d.id === routerId)?.icmp === false;
}

/**
 * The error to send for `payload`, or null when the router must stay silent:
 * its ICMP is off, the packet is itself an error (RFC 1812: no error about an
 * error), or the arrival interface has no address to send from.
 * Simplification on purpose: the error is sourced from the ARRIVAL interface.
 * RFC 1812 section 4.3.2.4 says to use the interface the error is sent out of;
 * the two differ only when the way back leaves by another interface.
 */
export function errorFor(
  net: Network,
  routerId: string,
  arrivalPort: number,
  payload: IpPayload,
  icmpType: ErrorSpec['icmpType'],
  code: ErrorSpec['code'],
): ErrorSpec | null {
  if (payload.kind === 'icmp-error' || isSilent(net, routerId)) return null;
  const from = arrivalIp(net, routerId, arrivalPort);
  return from === null ? null : { icmpType, code, from };
}

/** The ICMP error packet for `original`, addressed to its sender, with a fresh TTL. */
export function errorPayload(
  spec: ErrorSpec,
  original: IpPayload,
): IcmpErrorPayload {
  const quoted: IcmpErrorPayload['quoted'] =
    original.kind === 'icmp-echo'
      ? {
          srcIp: original.srcIp,
          dstIp: original.dstIp,
          seq: original.seq,
          ...(original.id === undefined ? {} : { id: original.id }),
        }
      : original.quoted;
  return {
    kind: 'icmp-error',
    icmpType: spec.icmpType,
    code: spec.code,
    srcIp: spec.from,
    dstIp: original.srcIp,
    ttl: DEFAULT_TTL,
    quoted,
  };
}

/** The echo reply to `request`: addresses swapped, the identifier kept, a TTL the replier chose. */
export function echoReply(request: EchoPayload, ttl: number): EchoPayload {
  return {
    kind: 'icmp-echo',
    op: 'reply',
    srcIp: request.dstIp,
    dstIp: request.srcIp,
    seq: request.seq,
    ttl,
    ...(request.id === undefined ? {} : { id: request.id }),
  };
}

/**
 * What router `routerId` does with `payload`, which arrived on interface
 * `arrivalPort`. Never throws; a packet it cannot make sense of gets no route.
 */
export function decideForward(
  net: Network,
  state: LanState,
  routerId: string,
  arrivalPort: number,
  payload: IpPayload,
  nat: NatSeam = noNat,
): Decided {
  const dst = parseIPv4(payload.dstIp);
  const stay = (decision: ForwardDecision): Decided => ({ decision, state });
  const fail = (action: 'ttl-exceeded' | 'no-route'): Decided =>
    stay({
      action,
      error: errorFor(
        net,
        routerId,
        arrivalPort,
        payload,
        action === 'ttl-exceeded' ? 'time-exceeded' : 'dest-unreachable',
        0,
      ),
    });
  if (dst === null) return stay({ action: 'no-route', error: null });

  const askNat = (): NatVerdict =>
    nat({ net, state, routerId, arrivalPort, payload });
  // The outside address of a NAT router may belong to a mapping: ask first.
  let verdict: NatVerdict | undefined;
  const own = ifacesOf(net, routerId).find((i) => validIp(i) === dst);
  if (own !== undefined) {
    const outside =
      net.devices.find((d) => d.id === routerId)?.nat?.outsidePort ===
      arrivalPort;
    verdict = outside ? askNat() : undefined;
    if (verdict === undefined || verdict.verdict === 'pass') {
      const request = payload.kind === 'icmp-echo' && payload.op === 'request';
      return stay({
        action: 'local',
        ownIp: formatIPv4(dst),
        answers: request && !isSilent(net, routerId),
      });
    }
  }

  const ttlIn = ttlOf(payload);
  if (!(ttlIn > 1)) {
    // Like Linux (route lookup comes before the TTL check), a destination with
    // no route is reported as unreachable even when the TTL is used up too:
    // that is what makes the first row of a traceroute through a router with
    // no route say "unreachable". NAT is never asked about an expired packet.
    const routes = buildRoutingTable(net, routerId).routes;
    return fail(
      lookupRoute(routes, dst) === null ? 'no-route' : 'ttl-exceeded',
    );
  }

  let current = payload;
  let next = state;
  let translated = false;
  verdict ??= askNat();
  if (verdict.verdict === 'drop') {
    return { decision: { action: 'nat-drop' }, state: verdict.state ?? state };
  }
  if (verdict.verdict === 'translate') {
    current = verdict.payload;
    next = verdict.state ?? state;
    translated = true;
  }

  const target = parseIPv4(current.dstIp);
  const route =
    target === null
      ? null
      : lookupRoute(buildRoutingTable(net, routerId).routes, target);
  if (target === null || route === null) return fail('no-route');
  return {
    decision: {
      action: 'forward',
      exitPort: route.port,
      nextHop: route.nextHop ?? target,
      payload: { ...current, ttl: ttlIn - 1 },
      ttlIn,
      ttlOut: ttlIn - 1,
      translated,
    },
    state: next,
  };
}
