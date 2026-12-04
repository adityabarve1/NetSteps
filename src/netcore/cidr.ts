// CIDR, subnet and address-classification maths. Pure TypeScript: no React, no I/O.
//
// Every address and mask is an UNSIGNED 32-bit number (0..4294967295). Bitwise
// results are normalised with `>>> 0`; sizes that can reach 2^32 use plain
// arithmetic because a 32-bit shift wraps.

import { formatIPv4, parseIPv4 } from './ipv4';

export type Cidr = { address: number; prefix: number };

export type SubnetInfo = {
  cidr: string;
  prefix: number;
  mask: string;
  wildcard: string;
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  totalAddresses: number;
  usableHosts: number;
  hostBits: number;
  kind: 'normal' | 'point-to-point' | 'host' | 'whole-space';
};

const MAX_UINT32 = 4294967295;

// Same strictness as ipv4.ts: ASCII digits, no leading zero, no sign.
const PREFIX_TEXT = /^(0|[1-9][0-9]?)$/;

// "255.255.255.255/32" is the longest valid CIDR (18 characters).
const MAX_CIDR_LENGTH = 18;

// A split may not produce more blocks than this (keeps the UI and tests cheap).
const MAX_SPLIT_BLOCKS = 4096;

function isPrefix(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 32;
}

/**
 * Parse "a.b.c.d/n" strictly. Host bits may be set ("192.168.1.77/24").
 * Returns `null` for anything else: whitespace, a bad prefix ("/33", "/024",
 * "/-1", "/"), a missing slash, more than one slash, non-string input, or text
 * longer than 18 characters.
 */
export function parseCidr(s: string): Cidr | null {
  if (typeof (s as unknown) !== 'string' || s.length > MAX_CIDR_LENGTH) {
    return null;
  }
  const parts = s.split('/');
  if (parts.length !== 2) return null;
  const [addressText = '', prefixText = ''] = parts;
  const address = parseIPv4(addressText);
  if (address === null || !PREFIX_TEXT.test(prefixText)) return null;
  const prefix = Number(prefixText);
  if (prefix > 32) return null;
  return { address, prefix };
}

/** Format a `Cidr` as "a.b.c.d/n" (host bits are kept as given). */
export function formatCidr(c: Cidr): string {
  if (!isPrefix(c.prefix)) {
    throw new RangeError(
      `formatCidr needs a prefix from 0 to 32, got ${String(c.prefix)}`,
    );
  }
  return `${formatIPv4(c.address)}/${String(c.prefix)}`;
}

/**
 * The mask for a prefix length, as an unsigned number.
 * @throws RangeError unless `prefix` is an integer from 0 to 32.
 */
export function prefixToMask(prefix: number): number {
  if (!isPrefix(prefix)) {
    throw new RangeError(
      `prefixToMask needs an integer from 0 to 32, got ${String(prefix)}`,
    );
  }
  // Shifting by 32 wraps in JavaScript, so /0 is handled explicitly.
  return prefix === 0 ? 0 : (MAX_UINT32 << (32 - prefix)) >>> 0;
}

/** The prefix length of a contiguous mask, or `null` for anything else. */
export function maskToPrefix(mask: number): number | null {
  if (
    typeof (mask as unknown) !== 'number' ||
    !Number.isInteger(mask) ||
    mask < 0 ||
    mask > MAX_UINT32
  ) {
    return null;
  }
  for (let prefix = 0; prefix <= 32; prefix += 1) {
    if (prefixToMask(prefix) === mask) return prefix;
  }
  return null;
}

/** The network address of a CIDR (host bits cleared). */
function networkOf(c: Cidr): number {
  return (c.address & prefixToMask(c.prefix)) >>> 0;
}

/**
 * Everything about the subnet that contains the given address, or `null` when
 * the text is not a CIDR. /31 follows RFC 3021 (two usable addresses, no network
 * or broadcast address); /32 is one host; /0 is the whole address space.
 */
export function subnetInfo(input: string): SubnetInfo | null {
  const c = parseCidr(input);
  if (c === null) return null;
  const mask = prefixToMask(c.prefix);
  const inverse = ~mask >>> 0;
  const network = (c.address & mask) >>> 0;
  const broadcast = (network | inverse) >>> 0;
  const hostBits = 32 - c.prefix;
  const totalAddresses = 2 ** hostBits;
  let kind: SubnetInfo['kind'] = 'normal';
  let first = network + 1;
  let last = broadcast - 1;
  let usableHosts = totalAddresses - 2;
  if (c.prefix === 0) {
    kind = 'whole-space';
  } else if (c.prefix === 31) {
    kind = 'point-to-point';
    first = network;
    last = broadcast;
    usableHosts = 2;
  } else if (c.prefix === 32) {
    kind = 'host';
    first = network;
    last = network;
    usableHosts = 1;
  }
  return {
    cidr: `${formatIPv4(network)}/${String(c.prefix)}`,
    prefix: c.prefix,
    mask: formatIPv4(mask),
    wildcard: formatIPv4(inverse),
    network: formatIPv4(network),
    broadcast: formatIPv4(broadcast),
    firstHost: formatIPv4(first),
    lastHost: formatIPv4(last),
    totalAddresses,
    usableHosts,
    hostBits,
    kind,
  };
}

/** True when `ip` lies inside the block `c`. False for unparseable input. */
export function containsIp(c: string, ip: string): boolean {
  const block = parseCidr(c);
  const address = parseIPv4(ip);
  if (block === null || address === null) return false;
  return networkOf({ address, prefix: block.prefix }) === networkOf(block);
}

/** True when two blocks share any address. False for unparseable input. */
export function overlaps(a: string, b: string): boolean {
  const x = parseCidr(a);
  const y = parseCidr(b);
  if (x === null || y === null) return false;
  // Two CIDR blocks either nest or are disjoint, so compare under the shorter prefix.
  const shorter = Math.min(x.prefix, y.prefix);
  const mask = prefixToMask(shorter);
  return (x.address & mask) >>> 0 === (y.address & mask) >>> 0;
}

/**
 * Split a block into equal blocks of `newPrefix`, in address order. The
 * parent's host bits are cleared first. Returns `null` when the parent does
 * not parse.
 * @throws RangeError when `newPrefix` is not an integer greater than the
 * parent's prefix and at most 32, or the result would exceed 4096 blocks.
 */
export function splitSubnet(
  parent: string,
  newPrefix: number,
): string[] | null {
  const c = parseCidr(parent);
  if (c === null) return null;
  if (!isPrefix(newPrefix) || newPrefix <= c.prefix) {
    throw new RangeError(
      `splitSubnet needs a prefix from ${String(c.prefix + 1)} to 32, got ${String(newPrefix)}`,
    );
  }
  const count = 2 ** (newPrefix - c.prefix);
  if (count > MAX_SPLIT_BLOCKS) {
    throw new RangeError(
      `splitSubnet would make ${String(count)} blocks; the limit is ${String(MAX_SPLIT_BLOCKS)}`,
    );
  }
  const network = networkOf(c);
  const size = 2 ** (32 - newPrefix);
  const blocks: string[] = [];
  for (let i = 0; i < count; i += 1) {
    blocks.push(`${formatIPv4(network + i * size)}/${String(newPrefix)}`);
  }
  return blocks;
}

type Block = { network: number; prefix: number };

/**
 * Combine blocks into the fewest CIDR blocks covering exactly the same
 * addresses. Unparseable entries are dropped, duplicates and blocks inside
 * another block are removed, and aligned sibling pairs are merged repeatedly.
 * Output is sorted by address, then prefix.
 */
export function aggregate(cidrs: readonly string[]): string[] {
  if (!Array.isArray(cidrs)) return [];
  const blocks: Block[] = [];
  for (const text of cidrs as readonly unknown[]) {
    if (typeof text !== 'string') continue;
    const c = parseCidr(text);
    if (c !== null) blocks.push({ network: networkOf(c), prefix: c.prefix });
  }
  blocks.sort((a, b) => a.network - b.network || a.prefix - b.prefix);
  // After sorting, a block that contains another comes first.
  let list: Block[] = [];
  for (const block of blocks) {
    const last = list[list.length - 1];
    if (last !== undefined) {
      const end = last.network + 2 ** (32 - last.prefix);
      if (block.network < end) continue;
    }
    list.push(block);
  }
  let merged = true;
  while (merged) {
    merged = false;
    const next: Block[] = [];
    for (let i = 0; i < list.length; i += 1) {
      const a = list[i];
      const b = list[i + 1];
      if (a === undefined) continue;
      if (
        b !== undefined &&
        a.prefix > 0 &&
        a.prefix === b.prefix &&
        a.network % 2 ** (33 - a.prefix) === 0 &&
        b.network === a.network + 2 ** (32 - a.prefix)
      ) {
        next.push({ network: a.network, prefix: a.prefix - 1 });
        i += 1;
        merged = true;
      } else {
        next.push(a);
      }
    }
    list = next;
  }
  return list.map((b) => `${formatIPv4(b.network)}/${String(b.prefix)}`);
}

/**
 * The longest prefix whose usable hosts are at least `hosts`. One or two hosts
 * give /30 (two with `allowSlash31` gives /31).
 * @throws RangeError unless `hosts` is an integer from 1 to 4294967294.
 */
export function hostsToPrefix(
  hosts: number,
  opts?: { allowSlash31?: boolean },
): number {
  if (
    typeof (hosts as unknown) !== 'number' ||
    !Number.isInteger(hosts) ||
    hosts < 1 ||
    hosts > MAX_UINT32 - 1
  ) {
    throw new RangeError(
      `hostsToPrefix needs an integer from 1 to ${String(MAX_UINT32 - 1)}, got ${String(hosts)}`,
    );
  }
  if (hosts === 2 && opts?.allowSlash31 === true) return 31;
  let hostBits = 2;
  while (2 ** hostBits - 2 < hosts) hostBits += 1;
  return 32 - hostBits;
}

export type AddressKind = {
  kind:
    | 'this-network'
    | 'private'
    | 'shared-address-space'
    | 'loopback'
    | 'link-local'
    | 'ietf-protocol'
    | 'documentation'
    | 'benchmarking'
    | 'multicast'
    | 'reserved'
    | 'limited-broadcast'
    | 'public';
  scope: 'private' | 'public' | 'special';
  range: string;
  rfc: string;
};

type SpecialRange = { range: string; rfc: string; kind: AddressKind['kind'] };

// IANA IPv4 Special-Purpose Address Registry (RFC 6890 is the umbrella).
const SPECIAL_RANGES: readonly SpecialRange[] = [
  { range: '0.0.0.0/8', rfc: 'RFC 1122', kind: 'this-network' },
  { range: '10.0.0.0/8', rfc: 'RFC 1918', kind: 'private' },
  { range: '100.64.0.0/10', rfc: 'RFC 6598', kind: 'shared-address-space' },
  { range: '127.0.0.0/8', rfc: 'RFC 1122', kind: 'loopback' },
  { range: '169.254.0.0/16', rfc: 'RFC 3927', kind: 'link-local' },
  { range: '172.16.0.0/12', rfc: 'RFC 1918', kind: 'private' },
  { range: '192.0.0.0/24', rfc: 'RFC 6890', kind: 'ietf-protocol' },
  { range: '192.0.2.0/24', rfc: 'RFC 5737', kind: 'documentation' },
  { range: '192.168.0.0/16', rfc: 'RFC 1918', kind: 'private' },
  { range: '198.18.0.0/15', rfc: 'RFC 2544', kind: 'benchmarking' },
  { range: '198.51.100.0/24', rfc: 'RFC 5737', kind: 'documentation' },
  { range: '203.0.113.0/24', rfc: 'RFC 5737', kind: 'documentation' },
  { range: '224.0.0.0/4', rfc: 'RFC 5771', kind: 'multicast' },
  // Listed before 240.0.0.0/4, which contains it: first match wins.
  { range: '255.255.255.255/32', rfc: 'RFC 919', kind: 'limited-broadcast' },
  { range: '240.0.0.0/4', rfc: 'RFC 1112', kind: 'reserved' },
];

function scopeOf(kind: AddressKind['kind']): AddressKind['scope'] {
  return kind === 'private' || kind === 'shared-address-space'
    ? 'private'
    : 'special';
}

/**
 * What an IPv4 address is for, using the special-purpose ranges above. An
 * address in none of them is `public` (with empty `range` and `rfc`). Returns
 * `null` when the text is not an address.
 */
export function classifyIPv4(ip: string): AddressKind | null {
  const address = parseIPv4(ip);
  if (address === null) return null;
  for (const entry of SPECIAL_RANGES) {
    if (containsIp(entry.range, ip)) {
      return {
        kind: entry.kind,
        scope: scopeOf(entry.kind),
        range: entry.range,
        rfc: entry.rfc,
      };
    }
  }
  return { kind: 'public', scope: 'public', range: '', rfc: '' };
}

/**
 * The historical class from the first octet (RFC 791). Classful addressing was
 * replaced by CIDR (RFC 4632); this is taught as history. `null` when the text
 * is not an address.
 */
export function classicalClass(ip: string): 'A' | 'B' | 'C' | 'D' | 'E' | null {
  const address = parseIPv4(ip);
  if (address === null) return null;
  const first = Math.floor(address / 16777216);
  if (first <= 127) return 'A';
  if (first <= 191) return 'B';
  if (first <= 223) return 'C';
  if (first <= 239) return 'D';
  return 'E';
}
