// IPv6 address maths. Pure TypeScript: no React, no I/O.
//
// An address is eight 16-bit groups (`Ipv6`). 128-bit arithmetic uses BigInt.
// Text that a learner typed returns `null` when it is not valid; numbers a
// caller computed (an array, a prefix) throw a documented `RangeError`.

import { formatIPv4, parseIPv4 } from './ipv4';
import { parseMac } from './mac';

export type Ipv6 = readonly number[];

export type Cidr6 = { address: Ipv6; prefix: number };

export type Ipv6KindName =
  | 'unspecified'
  | 'loopback'
  | 'ipv4-mapped'
  | 'link-local'
  | 'unique-local'
  | 'multicast'
  | 'documentation'
  | 'global-unicast'
  | 'other';

// "0000:0000:0000:0000:0000:ffff:255.255.255.255" is the longest form (45).
const MAX_IPV6_LENGTH = 45;
// Longest CIDR: the address plus "/128".
const MAX_CIDR6_LENGTH = MAX_IPV6_LENGTH + 4;

// `[0-9a-fA-F]` (not `\d`) so lookalike digits from other scripts never match.
const GROUP = /^[0-9a-fA-F]{1,4}$/;
const PREFIX6_TEXT = /^(0|[1-9][0-9]{0,2})$/;

function isGroup(n: unknown): boolean {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 0xffff;
}

function isIpv6(a: unknown): a is Ipv6 {
  return Array.isArray(a) && a.length === 8 && a.every(isGroup);
}

function assertIpv6(a: unknown, who: string): asserts a is Ipv6 {
  if (!isIpv6(a)) {
    throw new RangeError(
      `${who} needs an address of eight integer groups from 0 to 65535`,
    );
  }
}

function isPrefix6(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 128;
}

function assertPrefix6(n: unknown, who: string): asserts n is number {
  if (!isPrefix6(n)) {
    throw new RangeError(
      `${who} needs an integer prefix from 0 to 128, got ${String(n)}`,
    );
  }
}

/** Parse one side of a "::" (or the whole address when there is no "::"). */
function parseSide(text: string, allowDottedLast: boolean): number[] | null {
  if (text === '') return [];
  const parts = text.split(':');
  const out: number[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i] ?? '';
    if (allowDottedLast && i === parts.length - 1 && part.includes('.')) {
      const v4 = parseIPv4(part);
      if (v4 === null) return null;
      out.push(v4 >>> 16, v4 & 0xffff);
    } else if (GROUP.test(part)) {
      out.push(parseInt(part, 16));
    } else {
      return null;
    }
  }
  return out;
}

/**
 * Parse an IPv6 address in the RFC 4291 section 2.2 text forms: eight groups
 * of 1 to 4 hex digits, one "::" for one or more zero groups, and an optional
 * trailing dotted IPv4 ("::ffff:192.0.2.128"). Any case. Returns `null` for
 * anything else (including a zone id "%eth0", brackets, a "/prefix",
 * whitespace, text over 45 characters, non-strings). Never throws.
 */
export function parseIPv6(s: string): Ipv6 | null {
  if (typeof (s as unknown) !== 'string' || s.length > MAX_IPV6_LENGTH) {
    return null;
  }
  const gap = s.indexOf('::');
  if (gap < 0) {
    const all = parseSide(s, true);
    return all !== null && all.length === 8 ? all : null;
  }
  if (s.slice(gap + 1).includes('::')) return null; // ":::" or a second "::"
  const head = parseSide(s.slice(0, gap), false);
  const tail = parseSide(s.slice(gap + 2), true);
  if (head === null || tail === null) return null;
  const missing = 8 - head.length - tail.length;
  if (missing < 1) return null; // "::" must stand for at least one group
  return [...head, ...new Array<number>(missing).fill(0), ...tail];
}

const hex = (n: number): string => n.toString(16);

/** The first longest run of at least two zero groups, or null. */
function longestZeroRun(a: Ipv6): { start: number; length: number } | null {
  let best: { start: number; length: number } | null = null;
  let start = -1;
  for (let i = 0; i <= 8; i += 1) {
    if (i < 8 && a[i] === 0) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      const length = i - start;
      if (length >= 2 && (best === null || length > best.length)) {
        best = { start, length };
      }
      start = -1;
    }
  }
  return best;
}

/**
 * Write an address. `short` (default) is RFC 5952; `full` is eight groups of
 * four digits; `no-compress` drops leading zeros but never uses "::".
 * @throws RangeError unless `a` is eight integer groups from 0 to 65535.
 */
export function formatIPv6(
  a: Ipv6,
  style: 'short' | 'full' | 'no-compress' = 'short',
): string {
  assertIpv6(a, 'formatIPv6');
  if (style === 'full') return a.map((g) => hex(g).padStart(4, '0')).join(':');
  if (style === 'no-compress') return a.map(hex).join(':');
  const g = (i: number): number => a[i] ?? 0;
  if (a.slice(0, 5).every((x) => x === 0) && g(5) === 0xffff) {
    return `::ffff:${formatIPv4(((g(6) << 16) | g(7)) >>> 0)}`;
  }
  const run = longestZeroRun(a);
  if (run === null) return a.map(hex).join(':');
  const left = a.slice(0, run.start).map(hex).join(':');
  const right = a
    .slice(run.start + run.length)
    .map(hex)
    .join(':');
  return `${left}::${right}`;
}

function toBig(a: Ipv6): bigint {
  return a.reduce<bigint>((acc, g) => (acc << 16n) | BigInt(g), 0n);
}

function fromBig(n: bigint): Ipv6 {
  const out: number[] = [];
  for (let i = 7; i >= 0; i -= 1) {
    out.push(Number((n >> BigInt(i * 16)) & 0xffffn));
  }
  return out;
}

const ALL_ONES = (1n << 128n) - 1n;

function prefixMask(prefix: number): bigint {
  return (ALL_ONES << BigInt(128 - prefix)) & ALL_ONES;
}

/**
 * Parse "address/prefix" (prefix 0 to 128, no leading zero). Host bits may be
 * set. Returns `null` for anything else. Never throws.
 */
export function parseCidr6(s: string): Cidr6 | null {
  if (typeof (s as unknown) !== 'string' || s.length > MAX_CIDR6_LENGTH) {
    return null;
  }
  const parts = s.split('/');
  if (parts.length !== 2) return null;
  const [addressText = '', prefixText = ''] = parts;
  const address = parseIPv6(addressText);
  if (address === null || !PREFIX6_TEXT.test(prefixText)) return null;
  const prefix = Number(prefixText);
  return prefix > 128 ? null : { address, prefix };
}

/**
 * The address with every host bit zeroed.
 * @throws RangeError for a bad address or a prefix outside 0 to 128.
 */
export function networkOf(a: Ipv6, prefix: number): Ipv6 {
  assertIpv6(a, 'networkOf');
  assertPrefix6(prefix, 'networkOf');
  return fromBig(toBig(a) & prefixMask(prefix));
}

/**
 * True when the first `prefix` bits of `a` and `network` agree.
 * @throws RangeError for a bad address or a prefix outside 0 to 128.
 */
export function inPrefix(a: Ipv6, network: Ipv6, prefix: number): boolean {
  assertIpv6(a, 'inPrefix');
  assertIpv6(network, 'inPrefix');
  assertPrefix6(prefix, 'inPrefix');
  const mask = prefixMask(prefix);
  return (toBig(a) & mask) === (toBig(network) & mask);
}

type KindRow = {
  kind: Ipv6KindName;
  range: string;
  rfc: string;
  network: string;
  prefix: number;
};

// Checked in this order: the more specific range wins (2001:db8::/32 sits
// inside 2000::/3, 3fff::/20 (RFC 9637) too, ::ffff:0:0/96 inside ::/0).
const KIND_TABLE: readonly KindRow[] = [
  {
    kind: 'unspecified',
    range: '::/128',
    rfc: 'RFC 4291 section 2.5.2',
    network: '::',
    prefix: 128,
  },
  {
    kind: 'loopback',
    range: '::1/128',
    rfc: 'RFC 4291 section 2.5.3',
    network: '::1',
    prefix: 128,
  },
  {
    kind: 'ipv4-mapped',
    range: '::ffff:0:0/96',
    rfc: 'RFC 4291 section 2.5.5.2',
    network: '::ffff:0:0',
    prefix: 96,
  },
  {
    kind: 'link-local',
    range: 'fe80::/10',
    rfc: 'RFC 4291 section 2.5.6',
    network: 'fe80::',
    prefix: 10,
  },
  {
    kind: 'unique-local',
    range: 'fc00::/7',
    rfc: 'RFC 4193',
    network: 'fc00::',
    prefix: 7,
  },
  {
    kind: 'multicast',
    range: 'ff00::/8',
    rfc: 'RFC 4291 section 2.7',
    network: 'ff00::',
    prefix: 8,
  },
  {
    kind: 'documentation',
    range: '2001:db8::/32',
    rfc: 'RFC 3849',
    network: '2001:db8::',
    prefix: 32,
  },
  {
    kind: 'documentation',
    range: '3fff::/20',
    rfc: 'RFC 9637',
    network: '3fff::',
    prefix: 20,
  },
  {
    kind: 'global-unicast',
    range: '2000::/3',
    rfc: 'RFC 4291 section 2.4 (structure: RFC 3587)',
    network: '2000::',
    prefix: 3,
  },
];

/**
 * What kind of address this is, the range that says so and the RFC. Anything
 * outside the ranges above is `other` (reserved, special-purpose or unassigned
 * in the IANA registries).
 * @throws RangeError unless `a` is eight integer groups from 0 to 65535.
 */
export function ipv6Kind(a: Ipv6): {
  kind: Ipv6KindName;
  range: string;
  rfc: string;
} {
  assertIpv6(a, 'ipv6Kind');
  const n = toBig(a);
  for (const row of KIND_TABLE) {
    const net = parseIPv6(row.network) ?? [];
    if ((n & prefixMask(row.prefix)) === toBig(net)) {
      return { kind: row.kind, range: row.range, rfc: row.rfc };
    }
  }
  return {
    kind: 'other',
    range: 'not one of the ranges this site names',
    rfc: 'IANA IPv6 address space registry',
  };
}

/**
 * The 64-bit modified EUI-64 interface identifier of RFC 4291 Appendix A as
 * the low four groups (the high four are zero): flip the universal/local bit
 * of the first octet and insert ff:fe in the middle. `null` for a bad MAC.
 */
export function eui64FromMac(mac: string): Ipv6 | null {
  const canonical = parseMac(mac);
  if (canonical === null) return null;
  const b = canonical.split(':').map((x) => parseInt(x, 16));
  const o = (i: number): number => b[i] ?? 0;
  return [
    0,
    0,
    0,
    0,
    ((o(0) ^ 0x02) << 8) | o(1),
    (o(2) << 8) | 0xff,
    (0xfe << 8) | o(3),
    (o(4) << 8) | o(5),
  ];
}

/** `fe80::` plus the EUI-64 identifier of the MAC, or `null` for a bad MAC. */
export function linkLocalFromMac(mac: string): Ipv6 | null {
  const id = eui64FromMac(mac);
  return id === null ? null : [0xfe80, 0, 0, 0, ...id.slice(4)];
}

/**
 * The solicited-node multicast address (RFC 4291 section 2.7.1): ff02::1:ff
 * followed by the low 24 bits of the address.
 * @throws RangeError unless `a` is eight integer groups from 0 to 65535.
 */
export function solicitedNode(a: Ipv6): Ipv6 {
  assertIpv6(a, 'solicitedNode');
  return [0xff02, 0, 0, 0, 0, 1, 0xff00 | ((a[6] ?? 0) & 0xff), a[7] ?? 0];
}

/**
 * The exact number of addresses in a prefix, 2^(128 - prefix), as decimal text.
 * @throws RangeError for a prefix outside 0 to 128.
 */
export function addressCountDecimal(prefix: number): string {
  assertPrefix6(prefix, 'addressCountDecimal');
  return (1n << BigInt(128 - prefix)).toString();
}

/**
 * How many inner-prefix subnets fit inside an outer prefix, 2^(inner - outer),
 * as decimal text.
 * @throws RangeError unless 0 <= outer <= inner <= 128 (integers).
 */
export function subnetsInside(
  outerPrefix: number,
  innerPrefix: number,
): string {
  assertPrefix6(outerPrefix, 'subnetsInside');
  assertPrefix6(innerPrefix, 'subnetsInside');
  if (outerPrefix > innerPrefix) {
    throw new RangeError(
      `subnetsInside needs outer <= inner, got ${String(outerPrefix)} and ${String(innerPrefix)}`,
    );
  }
  return (1n << BigInt(innerPrefix - outerPrefix)).toString();
}
