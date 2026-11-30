// ARP cache and messages for the simulated network. Pure TypeScript: no React,
// no I/O, never mutates input.
//
// ARP (RFC 826) asks "who has this IP address?" in a broadcast frame and gets
// the answer in a unicast frame. Hosts keep the answers in a cache.

import { ETHERTYPE, ethernetFrame } from '@/netcore/frames';
import type { ArpPayload, EthernetFrame } from '@/netcore/frames';
import { parseIPv4 } from '@/netcore/ipv4';
import {
  BROADCAST_MAC,
  ZERO_MAC,
  isMulticast,
  parseMac,
  preview,
} from '@/netcore/mac';

/**
 * How long a cache entry stays fresh in this simulation. This is a simulation
 * constant chosen to make expiry visible in a lesson; real systems differ.
 */
export const ARP_CACHE_SECONDS = 60;

export type ArpEntry = { ip: string; mac: string; learnedAt: number };
/** Sorted by numeric IP. */
export type ArpCache = readonly ArpEntry[];
export type ArpHost = { ip: string; mac: string };

const UNSPECIFIED_IP = '0.0.0.0';

function mustIp(ip: string, who: string): string {
  if (parseIPv4(ip) === null) {
    throw new RangeError(
      `${who} needs a valid IPv4 address, got ${preview(ip)}`,
    );
  }
  return ip;
}

/** A unicast MAC: parses and is not multicast or broadcast. */
function mustUnicastMac(mac: string, who: string): string {
  const parsed = parseMac(mac);
  if (parsed === null || isMulticast(parsed)) {
    throw new RangeError(
      `${who} needs a valid unicast MAC address, got ${preview(mac)}`,
    );
  }
  return parsed;
}

function mustHost(host: ArpHost, who: string): ArpHost {
  return {
    ip: mustIp(host.ip, who),
    mac: mustUnicastMac(host.mac, who),
  };
}

function checkNow(now: number, who: string): void {
  if (
    typeof (now as unknown) !== 'number' ||
    !Number.isFinite(now) ||
    now < 0
  ) {
    throw new RangeError(
      `${who} needs a finite time of 0 or more, got ${preview(now)}`,
    );
  }
}

function checkTtl(ttl: number, who: string): void {
  if (typeof (ttl as unknown) !== 'number' || Number.isNaN(ttl) || ttl <= 0) {
    throw new RangeError(`${who} needs a ttl above 0, got ${preview(ttl)}`);
  }
}

function sorted(entries: readonly ArpEntry[]): ArpCache {
  return [...entries].sort(
    (a, b) => (parseIPv4(a.ip) ?? 0) - (parseIPv4(b.ip) ?? 0),
  );
}

/**
 * The MAC for `ip` if its entry is fresh (`now - learnedAt < ttl`), else null
 * (unknown, expired, or an `ip` that does not parse).
 * @throws RangeError for a bad `now` or a `ttl` of 0 or less.
 */
export function arpLookup(
  cache: ArpCache,
  ip: string,
  now: number,
  ttl: number = ARP_CACHE_SECONDS,
): string | null {
  checkNow(now, 'arpLookup');
  checkTtl(ttl, 'arpLookup');
  if (parseIPv4(ip) === null) return null;
  const e = cache.find((x) => x.ip === ip && now - x.learnedAt < ttl);
  return e?.mac ?? null;
}

/**
 * Drop entries that are `ttl` seconds old or older.
 * @throws RangeError for a bad `now` or a `ttl` of 0 or less.
 */
export function arpExpire(
  cache: ArpCache,
  now: number,
  ttl: number = ARP_CACHE_SECONDS,
): ArpCache {
  checkNow(now, 'arpExpire');
  checkTtl(ttl, 'arpExpire');
  return cache.filter((e) => now - e.learnedAt < ttl);
}

/**
 * Insert or update the entry for `ip` (canonical MAC, learnedAt = now).
 * @throws RangeError for a bad IP, `0.0.0.0`, a MAC that is not a valid
 *   unicast address, or a bad `now`.
 */
export function arpLearn(
  cache: ArpCache,
  ip: string,
  mac: string,
  now: number,
): ArpCache {
  mustIp(ip, 'arpLearn');
  if (ip === UNSPECIFIED_IP) {
    throw new RangeError('arpLearn cannot store 0.0.0.0');
  }
  const m = mustUnicastMac(mac, 'arpLearn');
  checkNow(now, 'arpLearn');
  return sorted([
    ...cache.filter((e) => e.ip !== ip),
    { ip, mac: m, learnedAt: now },
  ]);
}

/**
 * "Who has `targetIp`?": a broadcast request frame with a zero target MAC. A
 * `targetIp` equal to the sender's is a gratuitous ARP; a sender IP of
 * `0.0.0.0` is an RFC 5227 probe.
 * @throws RangeError for a bad IP or a sender MAC that is not unicast.
 */
export function arpRequest(sender: ArpHost, targetIp: string): EthernetFrame {
  const s = mustHost(sender, 'arpRequest');
  mustIp(targetIp, 'arpRequest');
  return ethernetFrame(BROADCAST_MAC, s.mac, ETHERTYPE.arp, {
    kind: 'arp',
    op: 'request',
    senderMac: s.mac,
    senderIp: s.ip,
    targetMac: ZERO_MAC,
    targetIp,
  });
}

function mustPayload(p: ArpPayload, who: string): ArpPayload {
  const op: string = p.op;
  if (op !== 'request' && op !== 'reply') {
    throw new RangeError(`${who} needs an ARP request or reply`);
  }
  return {
    kind: 'arp',
    op: p.op,
    senderMac: mustUnicastMac(p.senderMac, who),
    senderIp: mustIp(p.senderIp, who),
    targetMac: parseMac(p.targetMac) ?? mustUnicastMac(p.targetMac, who),
    targetIp: mustIp(p.targetIp, who),
  };
}

/**
 * The unicast answer to `request`: sent to the asker's MAC.
 * @throws RangeError when `request` is not a request, or any IP or MAC is bad,
 *   or the responder is `0.0.0.0`.
 */
export function arpReply(
  responder: ArpHost,
  request: ArpPayload,
): EthernetFrame {
  const r = mustHost(responder, 'arpReply');
  if (r.ip === UNSPECIFIED_IP) {
    throw new RangeError('arpReply cannot answer from 0.0.0.0');
  }
  const req = mustPayload(request, 'arpReply');
  if (req.op !== 'request') {
    throw new RangeError('arpReply can only answer an ARP request');
  }
  return ethernetFrame(req.senderMac, r.mac, ETHERTYPE.arp, {
    kind: 'arp',
    op: 'reply',
    senderMac: r.mac,
    senderIp: r.ip,
    targetMac: req.senderMac,
    targetIp: req.senderIp,
  });
}

/**
 * What a host does with an ARP message (RFC 826):
 * 1. If the cache already holds the sender's IP, update its MAC and time.
 * 2. If the target IP is the host's own, add the sender (if step 1 did not)
 *    and answer a request with a reply.
 * 3. Otherwise add nothing and do not reply.
 * The sender IP `0.0.0.0` (a probe) and the host's own IP are never cached.
 * Entries older than `ttl` are dropped first. A gratuitous ARP therefore only
 * updates hosts that already have an entry.
 * @throws RangeError for a bad host, payload, `now` or `ttl`.
 */
export function receiveArp(
  host: ArpHost,
  cache: ArpCache,
  payload: ArpPayload,
  now: number,
  ttl: number = ARP_CACHE_SECONDS,
): { cache: ArpCache; reply: EthernetFrame | null } {
  const me = mustHost(host, 'receiveArp');
  const p = mustPayload(payload, 'receiveArp');
  checkNow(now, 'receiveArp');
  checkTtl(ttl, 'receiveArp');

  let next = arpExpire(cache, now, ttl);
  const cacheable = p.senderIp !== UNSPECIFIED_IP && p.senderIp !== me.ip;
  const known = next.some((e) => e.ip === p.senderIp);
  if (cacheable && known) {
    next = arpLearn(next, p.senderIp, p.senderMac, now);
  }
  if (p.targetIp !== me.ip) return { cache: next, reply: null };

  if (cacheable && !known) {
    next = arpLearn(next, p.senderIp, p.senderMac, now);
  }
  const reply =
    p.op === 'request' && p.senderIp !== me.ip ? arpReply(me, p) : null;
  return { cache: next, reply };
}
