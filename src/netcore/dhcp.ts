// DHCP rules (RFC 2131): which address a server offers, whether it acks a
// request, the timers of a lease and the link-local fallback (RFC 3927). Pure
// TypeScript: no React, no clock, no randomness, no I/O. The messages
// themselves travel as frames in dhcpEngine.ts.
//
// Rule used throughout: functions that take text a learner typed (a MAC, an
// address) give `null` or a refusal; `linkLocalFromMac` takes a MAC a caller
// already checked and throws a RangeError otherwise.

import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import { parseMac } from '@/netcore/mac';
import type { DhcpServerConfig } from '@/netcore/routerModel';

/** What a client holds after an ACK. `serverId` is the id of the DHCP server DEVICE. */
export type Lease = {
  ip: string;
  mask: string;
  gateway?: string;
  dns?: string;
  serverIp: string;
  serverId: string;
  leaseSeconds: number;
  acquiredAt: number;
};

/** What a server remembers about one client. */
export type Binding = {
  mac: string;
  ip: string;
  acquiredAt: number;
  leaseSeconds: number;
};

/** A DHCP server as the rules see it: its settings and the static addresses it must not hand out. */
export type ServerRules = {
  config: DhcpServerConfig;
  staticIps: ReadonlySet<string>;
};

/** RFC 2131 section 4.4.5 defaults: renew at 50 percent of the lease, rebind at 87.5 percent. */
const T1_FRACTION = 0.5;
const T2_FRACTION = 0.875;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isLeaseLength(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/** The pool as numbers, or null when it is unusable (junk, start above end, bad lease length). */
function poolOf(
  config: DhcpServerConfig,
): { start: number; end: number } | null {
  if (!isRecord(config) || !isLeaseLength(config.leaseSeconds)) return null;
  const start = parseIPv4(config.poolStart);
  const end = parseIPv4(config.poolEnd);
  if (start === null || end === null || start > end) return null;
  return { start, end };
}

/** True while a binding still holds its address at second `now`. */
function active(b: Binding, now: number): boolean {
  return b.acquiredAt + b.leaseSeconds > now;
}

/** The bindings that are real records with a valid MAC and address, MAC in canonical form. */
function usable(bindings: readonly Binding[]): Binding[] {
  const out: Binding[] = [];
  if (!Array.isArray(bindings)) return out;
  for (const b of bindings as readonly unknown[]) {
    if (!isRecord(b)) continue;
    const mac = typeof b.mac === 'string' ? parseMac(b.mac) : null;
    const ok =
      mac !== null &&
      typeof b.ip === 'string' &&
      parseIPv4(b.ip) !== null &&
      typeof b.acquiredAt === 'number' &&
      Number.isFinite(b.acquiredAt) &&
      typeof b.leaseSeconds === 'number' &&
      Number.isFinite(b.leaseSeconds);
    if (ok) out.push({ ...(b as Binding), mac });
  }
  return out;
}

/** Whether `ip` may go to `mac`: in the pool, not static, not held by another unexpired client. */
function free(
  ip: number,
  pool: { start: number; end: number },
  server: ServerRules,
  held: readonly Binding[],
  mac: string,
): boolean {
  if (ip < pool.start || ip > pool.end) return false;
  const text = formatIPv4(ip);
  if (server.staticIps.has(text)) return false;
  return !held.some((b) => b.ip === text && b.mac !== mac);
}

/**
 * The address a server offers to the client with hardware address `clientMac`
 * at second `now`: the client's own unexpired binding if it has one, else the
 * address it asked for when that is free, else the lowest free address of the
 * pool. An address is not free when an unexpired binding gives it to another
 * MAC or when it is a statically configured address in `server.staticIps`.
 * `null` when the pool is full, the pool settings are unusable (start above
 * end, junk, a lease that is not a whole number of seconds above 0) or the MAC
 * does not parse. Never throws; stops after at most one step per held address.
 */
export function chooseOffer(
  server: ServerRules,
  bindings: readonly Binding[],
  clientMac: string,
  requestedIp: string | undefined,
  now: number,
): { ip: string } | null {
  const pool = poolOf(server.config);
  const mac = typeof clientMac === 'string' ? parseMac(clientMac) : null;
  if (pool === null || mac === null) return null;
  const held = usable(bindings).filter((b) => active(b, now));

  const own = held.find((b) => b.mac === mac);
  const ownIp = own === undefined ? null : parseIPv4(own.ip);
  if (ownIp !== null && free(ownIp, pool, server, held, mac)) {
    return { ip: formatIPv4(ownIp) };
  }
  const asked = typeof requestedIp === 'string' ? parseIPv4(requestedIp) : null;
  if (asked !== null && free(asked, pool, server, held, mac)) {
    return { ip: formatIPv4(asked) };
  }
  // every step either finds a free address or passes one held by a binding
  // or listed as static, so this loop is as short as those lists
  for (let ip = pool.start; ip <= pool.end; ip += 1) {
    if (free(ip, pool, server, held, mac)) return { ip: formatIPv4(ip) };
    if (ip - pool.start > held.length + server.staticIps.size) break;
  }
  return null;
}

/**
 * The server's answer to a REQUEST for `requestedIp` from `clientMac`: an ACK
 * with the bindings after the change (the client's binding is created or
 * refreshed with `acquiredAt = now`; expired bindings are dropped), or a NAK
 * when the address is not free for that client or the pool is unusable.
 */
export function ackOrNak(
  server: ServerRules,
  bindings: readonly Binding[],
  clientMac: string,
  requestedIp: string,
  now: number,
): { kind: 'ack'; ip: string; bindings: Binding[] } | { kind: 'nak' } {
  const pool = poolOf(server.config);
  const mac = typeof clientMac === 'string' ? parseMac(clientMac) : null;
  const asked = typeof requestedIp === 'string' ? parseIPv4(requestedIp) : null;
  if (pool === null || mac === null || asked === null) return { kind: 'nak' };
  const held = usable(bindings).filter((b) => active(b, now));
  if (!free(asked, pool, server, held, mac)) return { kind: 'nak' };
  const ip = formatIPv4(asked);
  const entry: Binding = {
    mac,
    ip,
    acquiredAt: now,
    leaseSeconds: server.config.leaseSeconds,
  };
  const at = held.findIndex((b) => b.mac === mac);
  const next =
    at < 0 ? [...held, entry] : held.map((b, i) => (i === at ? entry : b));
  return { kind: 'ack', ip, bindings: next };
}

/**
 * The address a client gives itself when no server answers (RFC 3927): a
 * deterministic stand-in for the random choice, `169.254.<x>.<y>` where x is
 * the fifth byte of the MAC kept in 1 to 254 (the first and last 256
 * addresses of the range are reserved) and y is the sixth byte.
 * @throws RangeError unless `mac` is a MAC address.
 */
export function linkLocalFromMac(mac: string): string {
  const canonical = typeof mac === 'string' ? parseMac(mac) : null;
  if (canonical === null) {
    throw new RangeError('linkLocalFromMac needs a MAC address');
  }
  const bytes = canonical.split(':').map((h) => parseInt(h, 16));
  const third = Math.max(1, Math.min(254, bytes[4] ?? 1));
  return `169.254.${String(third)}.${String(bytes[5] ?? 0)}`;
}

/**
 * When a lease is renewed (`t1`) and rebound (`t2`), in seconds AFTER it was
 * acquired, and when it ends (`expiresAt`, a clock time).
 */
export function leaseTimes(l: Lease): {
  t1: number;
  t2: number;
  expiresAt: number;
} {
  return {
    t1: l.leaseSeconds * T1_FRACTION,
    t2: l.leaseSeconds * T2_FRACTION,
    expiresAt: l.acquiredAt + l.leaseSeconds,
  };
}

/** Whole seconds left on a lease at `now`; 0 once it ended or when its numbers are junk. */
export function leaseRemaining(l: Lease, now: number): number {
  const left = l.acquiredAt + l.leaseSeconds - now;
  return Number.isFinite(left) ? Math.max(0, left) : 0;
}
