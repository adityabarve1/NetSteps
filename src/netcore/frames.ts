// Ethernet frame model for the simulated network. Pure TypeScript: no React.

import { isMulticast, parseMac, preview } from '@/netcore/mac';

export const ETHERTYPE = {
  ipv4: 0x0800,
  arp: 0x0806,
  vlanTag: 0x8100,
  ipv6: 0x86dd,
} as const;

export type ArpPayload = {
  kind: 'arp';
  op: 'request' | 'reply';
  senderMac: string;
  senderIp: string;
  targetMac: string;
  targetIp: string;
};

export type EchoPayload = {
  kind: 'icmp-echo';
  op: 'request' | 'reply';
  srcIp: string;
  dstIp: string;
  seq: number;
  /** IP time to live, 1 to 255. Absent on Phase 2 frames. */
  ttl?: number;
  /** ICMP identifier, 1 to 65535. */
  id?: number;
};

/**
 * An ICMP error (RFC 792). `code` 0 means "time to live exceeded in transit"
 * (type 11) or "network unreachable" (type 3); `code` 1 means "host
 * unreachable" (type 3). `quoted` is the start of the packet that caused it.
 */
export type IcmpErrorPayload = {
  kind: 'icmp-error';
  icmpType: 'time-exceeded' | 'dest-unreachable';
  code: 0 | 1;
  srcIp: string;
  dstIp: string;
  ttl: number;
  quoted: { srcIp: string; dstIp: string; seq: number; id?: number };
};

/** A DHCP message (RFC 2131). UDP ports 67 (server) and 68 (client) are implied. */
export type DhcpPayload = {
  kind: 'dhcp';
  msg: 'discover' | 'offer' | 'request' | 'ack' | 'nak' | 'release';
  xid: number;
  clientMac: string;
  srcIp: string;
  dstIp: string;
  yiaddr?: string;
  requestedIp?: string;
  serverId?: string;
  mask?: string;
  gateway?: string;
  dns?: string;
  leaseSeconds?: number;
};

export type FramePayload =
  ArpPayload | EchoPayload | IcmpErrorPayload | DhcpPayload;

export type EthernetFrame = {
  dst: string;
  src: string;
  etherType: number;
  payload: FramePayload;
};

const MAX_TTL = 255;
const MAX_ICMP_ID = 65535;

function inRange(value: unknown, max: number): boolean {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= max
  );
}

/** Throws RangeError for a `ttl` or `id` the caller set outside its range. */
function checkIpFields(payload: FramePayload): void {
  const p: unknown = payload;
  if (typeof p !== 'object' || p === null) return;
  const { ttl, id, quoted } = p as {
    ttl?: unknown;
    id?: unknown;
    quoted?: unknown;
  };
  const quotedId =
    typeof quoted === 'object' && quoted !== null
      ? (quoted as { id?: unknown }).id
      : undefined;
  const checks: [string, unknown, number][] = [
    ['ttl', ttl, MAX_TTL],
    ['id', id, MAX_ICMP_ID],
    ['quoted.id', quotedId, MAX_ICMP_ID],
  ];
  for (const [name, value, max] of checks) {
    if (value !== undefined && !inRange(value, max)) {
      throw new RangeError(
        `${name} must be an integer from 1 to ${String(max)}, got ${typeof value === 'number' ? String(value) : typeof value}`,
      );
    }
  }
}

const MAX_TYPE_FIELD = 0xffff;
const MIN_ETHERTYPE = 0x0600; // 1536: at or above this the field is a type

/**
 * Build a frame with both MACs in canonical form.
 * @throws RangeError for an unparseable MAC, a multicast or broadcast source
 * (a source is always one real card), an etherType that is not an integer
 * from 0x0600 to 0xffff, or a `ttl` (1 to 255) or ICMP `id` (1 to 65535) that
 * is set but not an integer in range.
 */
export function ethernetFrame(
  dst: string,
  src: string,
  etherType: number,
  payload: FramePayload,
): EthernetFrame {
  const d = parseMac(dst);
  const s = parseMac(src);
  if (d === null) throw new RangeError(`Bad destination MAC: ${preview(dst)}`);
  if (s === null) throw new RangeError(`Bad source MAC: ${preview(src)}`);
  if (isMulticast(s)) {
    throw new RangeError(
      'A frame source cannot be a multicast or broadcast address',
    );
  }
  if (
    typeof (etherType as unknown) !== 'number' ||
    !Number.isInteger(etherType) ||
    etherType < MIN_ETHERTYPE ||
    etherType > MAX_TYPE_FIELD
  ) {
    throw new RangeError(
      `etherType must be an integer from 0x0600 to 0xffff, got ${String(etherType)}`,
    );
  }
  checkIpFields(payload);
  return { dst: d, src: s, etherType, payload };
}

const ETHERTYPE_NAMES: ReadonlyMap<number, string> = new Map([
  [ETHERTYPE.ipv4, 'IPv4'],
  [ETHERTYPE.arp, 'ARP'],
  [ETHERTYPE.vlanTag, '802.1Q VLAN tag'],
  [ETHERTYPE.ipv6, 'IPv6'],
]);

/**
 * Read the 2-byte type/length field: 0 to 1500 is an IEEE 802.3 length,
 * 1501 to 1535 is undefined, 1536 and up is an EtherType.
 * @throws RangeError for a non-integer, a negative or a value above 0xffff.
 */
export function describeTypeField(
  value: number,
):
  | { kind: 'length'; bytes: number }
  | { kind: 'ethertype'; name: string }
  | { kind: 'undefined-range' } {
  if (
    typeof (value as unknown) !== 'number' ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > MAX_TYPE_FIELD
  ) {
    throw new RangeError(
      `The type/length field is an integer from 0 to 0xffff, got ${String(value)}`,
    );
  }
  if (value <= 1500) return { kind: 'length', bytes: value };
  if (value < MIN_ETHERTYPE) return { kind: 'undefined-range' };
  return { kind: 'ethertype', name: ETHERTYPE_NAMES.get(value) ?? 'unknown' };
}
