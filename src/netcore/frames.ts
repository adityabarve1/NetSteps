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
};

export type EthernetFrame = {
  dst: string;
  src: string;
  etherType: number;
  payload: ArpPayload | EchoPayload;
};

const MAX_TYPE_FIELD = 0xffff;
const MIN_ETHERTYPE = 0x0600; // 1536: at or above this the field is a type

/**
 * Build a frame with both MACs in canonical form.
 * @throws RangeError for an unparseable MAC, a multicast or broadcast source
 * (a source is always one real card), or an etherType that is not an integer
 * from 0x0600 to 0xffff.
 */
export function ethernetFrame(
  dst: string,
  src: string,
  etherType: number,
  payload: ArpPayload | EchoPayload,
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
