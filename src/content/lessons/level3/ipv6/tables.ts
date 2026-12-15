// Fixed data for lesson 3.4 "IPv6": the header fields, the IPv4 against IPv6
// table, the address types and the sentences for each kind. Pure TypeScript:
// no React. logic.ts re-exports it; logic.tables.test.ts pins every number.
import type { Ipv6KindName } from '@/netcore/ipv6';

export type IPv6HeaderField = { name: string; bytes: number; note: string };

/** The fixed IPv6 header, field by field (RFC 8200 section 3). */
export const IPV6_HEADER_FIELDS: readonly IPv6HeaderField[] = [
  {
    name: 'Version, Traffic Class and Flow Label',
    bytes: 4,
    note: 'Version is 6. Traffic Class marks priority. Flow Label can tag packets that belong together.',
  },
  {
    name: 'Payload Length',
    bytes: 2,
    note: 'The size of everything after this header.',
  },
  {
    name: 'Next Header',
    bytes: 1,
    note: 'What follows: TCP, UDP, ICMPv6 or an extension header.',
  },
  {
    name: 'Hop Limit',
    bytes: 1,
    note: 'Each router lowers it by 1. At 0 the packet is dropped. It plays the role of the IPv4 TTL.',
  },
  { name: 'Source Address', bytes: 16, note: 'Where the packet comes from.' },
  {
    name: 'Destination Address',
    bytes: 16,
    note: 'Where the packet is going.',
  },
];

export type CompareRow = {
  id: string;
  feature: string;
  ipv4: string;
  ipv6: string;
};

/** The IPv4 against IPv6 table. Each number is pinned in logic.test.ts. */
export const IPV4_VS_IPV6: readonly CompareRow[] = [
  {
    id: 'address-size',
    feature: 'Address size',
    ipv4: '32 bits',
    ipv6: '128 bits',
  },
  {
    id: 'header-size',
    feature: 'Header size',
    ipv4: '20 to 60 bytes',
    ipv6: '40 bytes, always',
  },
  { id: 'checksum', feature: 'Header checksum', ipv4: 'Yes', ipv6: 'No' },
  {
    id: 'broadcast',
    feature: 'Send to everyone on the link',
    ipv4: 'Broadcast address',
    ipv6: 'No broadcast; multicast groups are used',
  },
  {
    id: 'neighbours',
    feature: 'Finding a neighbour on the link',
    ipv4: 'ARP',
    ipv6: 'NDP (neighbour discovery)',
  },
  {
    id: 'fragmentation',
    feature: 'Who may split a packet',
    ipv4: 'The sender, or a router on the way',
    ipv6: 'Only the sender',
  },
  {
    id: 'smallest-link',
    feature: 'Packet size every link must carry whole',
    ipv4: '68 bytes',
    ipv6: '1,280 bytes',
  },
];

/** The address the solicited-node example in the lesson starts from. */
export const SOLICITED_EXAMPLE = 'fe80::200:5eff:fe00:5301';

/** One plain sentence for each kind of address `ipv6Kind` can report. */
export const KIND_TEXT: Record<Ipv6KindName, string> = {
  unspecified:
    'The unspecified address: a device with no address yet uses it as its source.',
  loopback: 'The loopback address: your own computer talking to itself.',
  'ipv4-mapped':
    'An IPv4-mapped address: an IPv4 address written inside an IPv6 address.',
  'link-local':
    'A link-local address: it works on the local link only and is never routed.',
  'unique-local':
    'A unique local address: a private-style address for use inside one site, not expected to be routed on the global internet.',
  multicast: 'A multicast address: one packet for a whole group of devices.',
  documentation:
    'A documentation address: reserved for examples in books and courses, never for real use.',
  'global-unicast':
    'A global unicast address: a normal address that can be routed on the internet.',
  other:
    'An address outside the ranges this lesson names; it is reserved or not assigned for ordinary use.',
};

export type AddressTypeRow = {
  name: string;
  kind: Ipv6KindName;
  range: string;
  /** An address in the range, used to check the row against ipv6Kind. */
  example: string;
  /** What the table shows in its example column. */
  shown: string;
  use: string;
  rfc: string;
};

/** The address types of section 3. Each row is checked against ipv6Kind. */
export const ADDRESS_TYPES: readonly AddressTypeRow[] = [
  {
    name: 'Global unicast',
    kind: 'global-unicast',
    range: '2000::/3',
    example: '2000::1',
    shown: 'Starts with 2 or 3',
    use: 'Ordinary addresses that are routed on the internet',
    rfc: 'RFC 4291',
  },
  {
    name: 'Link-local',
    kind: 'link-local',
    range: 'fe80::/10',
    example: 'fe80::1',
    shown: 'fe80::1',
    use: 'Talking to neighbours on one link; never routed',
    rfc: 'RFC 4291',
  },
  {
    name: 'Unique local',
    kind: 'unique-local',
    range: 'fc00::/7',
    example: 'fd12:3456:789a::1',
    shown: 'fd12:3456:789a::1',
    use: 'Private-style addresses inside a site',
    rfc: 'RFC 4193',
  },
  {
    name: 'Multicast',
    kind: 'multicast',
    range: 'ff00::/8',
    example: 'ff02::1',
    shown: 'ff02::1',
    use: 'One packet to a group; ff02::1 is every device on the link',
    rfc: 'RFC 4291',
  },
  {
    name: 'Loopback',
    kind: 'loopback',
    range: '::1/128',
    example: '::1',
    shown: '::1',
    use: 'Your own computer talking to itself',
    rfc: 'RFC 4291',
  },
  {
    name: 'Unspecified',
    kind: 'unspecified',
    range: '::/128',
    example: '::',
    shown: '::',
    use: 'A device that has no address yet',
    rfc: 'RFC 4291',
  },
  {
    name: 'Documentation',
    kind: 'documentation',
    range: '2001:db8::/32',
    example: '2001:db8::1',
    shown: '2001:db8::1',
    use: 'Examples in books and courses',
    rfc: 'RFC 3849',
  },
];
