// Network address and port translation (NAPT, RFC 3022). Pure TypeScript: no
// React, no clock, no randomness, no I/O. The table functions take the
// current second `now` from the caller; the router step (`natSeam`, in
// natSeam.ts) plugs into the forwarding engine.
//
// In this simulation (real devices differ):
//  - every connection gets its OWN outside port, the lowest free one, per
//    outside address and protocol (a real device may keep the inside port,
//    pick a random one, or share one outside port between different remotes);
//  - an incoming packet is accepted only from the very remote address and port
//    the inside host talked to (port-restricted behaviour, RFC 4787 terms);
//  - ICMP echo is translated by its identifier, which plays the part of a port;
//  - only echo requests create mappings; a reply or an error leaving the
//    inside is not translated (nothing in this course sends one).
// Timeouts are at or above the RFC minimums: UDP 2 minutes (RFC 4787 REQ-5),
// TCP established 2 hours 4 minutes (RFC 5382 REQ-5), ICMP query 60 seconds
// (RFC 5508 REQ-1).

import { parseIPv4 } from '@/netcore/ipv4';

export type NatProto = 'icmp' | 'udp' | 'tcp';

/** For an ICMP echo the "port" is the identifier and `dstPort` is 0. */
export type FlowKey = {
  proto: NatProto;
  srcIp: string;
  srcPort: number;
  dstIp: string;
  dstPort: number;
};

export type NatEntry = {
  proto: NatProto;
  insideIp: string;
  insidePort: number;
  outsideIp: string;
  outsidePort: number;
  remoteIp: string;
  remotePort: number;
  createdAt: number;
  lastUsedAt: number;
};

/** The IANA dynamic port range (RFC 6335). */
export const NAT_PORT_FIRST = 49152;
export const NAT_PORT_LAST = 65535;

export const NAT_TIMEOUT_SECONDS = { icmp: 60, udp: 120, tcp: 7440 } as const;

const PROTOS: readonly string[] = ['icmp', 'udp', 'tcp'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPort(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 65535
  );
}

function isAddress(value: unknown): value is string {
  return typeof value === 'string' && parseIPv4(value) !== null;
}

function isClock(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isProto(value: unknown): value is NatProto {
  return typeof value === 'string' && PROTOS.includes(value);
}

/** The remote end of an ICMP flow has port 0; every other remote port is 1 to 65535. */
function remoteOk(proto: NatProto, port: unknown): boolean {
  return proto === 'icmp' ? port === 0 : isPort(port);
}

/** Why `flow` cannot be translated, or null. `out`: inside to outside; `in`: the reverse. */
export function flowProblem(flow: unknown, dir: 'out' | 'in'): string | null {
  if (!isRecord(flow)) return 'the flow is not an object';
  const { proto, srcIp, srcPort, dstIp, dstPort } = flow;
  if (!isProto(proto)) return `unknown protocol ${String(proto)}`;
  if (!isAddress(srcIp)) return 'the source address is not an IPv4 address';
  if (!isAddress(dstIp))
    return 'the destination address is not an IPv4 address';
  const local = dir === 'out' ? srcPort : dstPort;
  const remote = dir === 'out' ? dstPort : srcPort;
  if (!isPort(local))
    return 'the inside port must be a whole number 1 to 65535';
  if (!remoteOk(proto, remote)) return 'the remote port is not valid';
  return null;
}

function isEntry(value: unknown): value is NatEntry {
  if (!isRecord(value)) return false;
  const v = value;
  return (
    isProto(v.proto) &&
    typeof v.insideIp === 'string' &&
    typeof v.outsideIp === 'string' &&
    typeof v.remoteIp === 'string' &&
    Number.isFinite(v.insidePort) &&
    Number.isFinite(v.outsidePort) &&
    Number.isFinite(v.remotePort) &&
    Number.isFinite(v.createdAt) &&
    Number.isFinite(v.lastUsedAt)
  );
}

function expired(e: NatEntry, now: number): boolean {
  return now - e.lastUsedAt >= NAT_TIMEOUT_SECONDS[e.proto];
}

/**
 * The entries of `table` that have not timed out at second `now`, as a new
 * array. Rows that are not entries are dropped; a `table` that is not an array
 * gives `[]`.
 * @throws RangeError unless `now` is a whole number of 0 or more.
 */
export function natExpire(table: readonly NatEntry[], now: number): NatEntry[] {
  if (!isClock(now)) {
    throw new RangeError(`natExpire needs whole seconds, got ${String(now)}`);
  }
  if (!Array.isArray(table)) return [];
  return (table as unknown[]).filter(isEntry).filter((e) => !expired(e, now));
}

export type NatOutboundResult =
  | {
      ok: true;
      table: NatEntry[];
      flow: FlowKey;
      entry: NatEntry;
      created: boolean;
    }
  | { ok: false; reason: 'ports-exhausted' };

/**
 * Translate a flow leaving the inside: its source becomes `outsideIp` and the
 * entry's outside port. Entries that have timed out at `now` are removed
 * first, so their ports come back. A flow that already has an entry reuses it
 * (and refreshes its time); otherwise it takes the lowest free outside port
 * of `opts` (default 49152 to 65535) for that outside address and protocol.
 * @throws RangeError for a flow, address, clock, port range or table the
 *   caller built wrongly (ports outside 1 to 65535, bad addresses, ...).
 */
export function natOutbound(
  table: readonly NatEntry[],
  flow: FlowKey,
  outsideIp: string,
  now: number,
  opts: { firstPort?: number; lastPort?: number } = {},
): NatOutboundResult {
  const problem = flowProblem(flow, 'out');
  if (problem !== null) throw new RangeError(`natOutbound: ${problem}`);
  if (!isAddress(outsideIp)) {
    throw new RangeError('natOutbound: the outside address is not IPv4');
  }
  if (!isClock(now)) {
    throw new RangeError(`natOutbound needs whole seconds, got ${String(now)}`);
  }
  const first = opts.firstPort ?? NAT_PORT_FIRST;
  const last = opts.lastPort ?? NAT_PORT_LAST;
  if (!isPort(first) || !isPort(last) || first > last) {
    throw new RangeError('natOutbound: the port range is not valid');
  }
  if (!Array.isArray(table)) {
    throw new RangeError('natOutbound: the table must be an array');
  }

  const live = natExpire(table, now);
  const same = live.find(
    (e) =>
      e.proto === flow.proto &&
      e.insideIp === flow.srcIp &&
      e.insidePort === flow.srcPort &&
      e.outsideIp === outsideIp &&
      e.remoteIp === flow.dstIp &&
      e.remotePort === flow.dstPort,
  );
  const translated = (entry: NatEntry): FlowKey => ({
    ...flow,
    srcIp: outsideIp,
    srcPort: entry.outsidePort,
  });
  if (same !== undefined) {
    const entry = { ...same, lastUsedAt: now };
    const next = live.map((e) => (e === same ? entry : e));
    return {
      ok: true,
      table: next,
      flow: translated(entry),
      entry,
      created: false,
    };
  }

  const used = new Set(
    live
      .filter((e) => e.proto === flow.proto && e.outsideIp === outsideIp)
      .map((e) => e.outsidePort),
  );
  let port = first;
  while (port <= last && used.has(port)) port += 1;
  if (port > last) return { ok: false, reason: 'ports-exhausted' };
  const entry: NatEntry = {
    proto: flow.proto,
    insideIp: flow.srcIp,
    insidePort: flow.srcPort,
    outsideIp,
    outsidePort: port,
    remoteIp: flow.dstIp,
    remotePort: flow.dstPort,
    createdAt: now,
    lastUsedAt: now,
  };
  return {
    ok: true,
    table: [...live, entry],
    flow: translated(entry),
    entry,
    created: true,
  };
}

export type NatInboundResult =
  | { ok: true; table: NatEntry[]; flow: FlowKey; entry: NatEntry }
  | { ok: false; reason: 'no-mapping' | 'expired' };

/**
 * Translate a flow arriving from the outside. It matches only an entry with
 * the same protocol, outside address and port, AND the same remote address and
 * port as the packet's source: an unsolicited packet, or one from another
 * remote, finds no mapping. The destination becomes the inside address and
 * port, and the entry's time is refreshed. Never throws: anything malformed is
 * `no-mapping`.
 */
export function natInbound(
  table: readonly NatEntry[],
  flow: FlowKey,
  now: number,
): NatInboundResult {
  const none = { ok: false, reason: 'no-mapping' } as const;
  if (flowProblem(flow, 'in') !== null || !isClock(now)) return none;
  if (!Array.isArray(table)) return none;
  const matches = (table as unknown[])
    .filter(isEntry)
    .filter(
      (e) =>
        e.proto === flow.proto &&
        e.outsideIp === flow.dstIp &&
        e.outsidePort === flow.dstPort &&
        e.remoteIp === flow.srcIp &&
        e.remotePort === flow.srcPort,
    );
  const hit = matches.find((e) => !expired(e, now));
  if (hit === undefined) {
    return matches.length > 0 ? { ok: false, reason: 'expired' } : none;
  }
  const entry = { ...hit, lastUsedAt: now };
  return {
    ok: true,
    table: (table as NatEntry[]).map((e) => (e === hit ? entry : e)),
    flow: { ...flow, dstIp: hit.insideIp, dstPort: hit.insidePort },
    entry,
  };
}
