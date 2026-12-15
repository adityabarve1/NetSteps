// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { HEADER_BYTES } from '@/netcore/encapsulation';
import { parseIPv4 } from '@/netcore/ipv4';
import { formatIPv6, ipv6Kind, parseIPv6, solicitedNode } from '@/netcore/ipv6';
import {
  ADDRESS_TYPES,
  IPV4_VS_IPV6,
  IPV6_HEADER_FIELDS,
  KIND_TEXT,
  SOLICITED_EXAMPLE,
} from './logic';

describe('IPV4_VS_IPV6', () => {
  const row = (id: string) => {
    const r = IPV4_VS_IPV6.find((x) => x.id === id);
    if (r === undefined) throw new Error(id);
    return r;
  };

  it('address size: 32 bits against 128 bits (8 groups of 16)', () => {
    const r = row('address-size');
    expect(r.ipv4).toBe('32 bits');
    expect(r.ipv6).toBe('128 bits');
    expect(parseIPv4('255.255.255.255')).toBe(2 ** 32 - 1);
    expect(parseIPv6('ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')).toHaveLength(
      8,
    );
    expect(8 * 16).toBe(128);
  });

  it('header: IPv4 20 to 60 bytes, IPv6 always 40 (4+2+1+1+16+16)', () => {
    const fields = IPV6_HEADER_FIELDS.map((f) => f.bytes);
    expect(fields.reduce((a, b) => a + b, 0)).toBe(40);
    expect(IPV6_HEADER_FIELDS.map((f) => f.name)).toEqual([
      'Version, Traffic Class and Flow Label',
      'Payload Length',
      'Next Header',
      'Hop Limit',
      'Source Address',
      'Destination Address',
    ]);
    expect(IPV6_HEADER_FIELDS.map((f) => f.bytes)).toEqual([
      4, 2, 1, 1, 16, 16,
    ]);
    const r = row('header-size');
    expect(r.ipv4).toBe('20 to 60 bytes');
    expect(r.ipv6).toBe('40 bytes, always');
    expect(HEADER_BYTES.ipv4).toBe(20);
    expect(5 * 4).toBe(20);
    expect(15 * 4).toBe(60);
  });

  it('has the other rows the plan names', () => {
    expect(row('checksum')).toMatchObject({
      ipv4: 'Yes',
      ipv6: 'No',
    });
    expect(row('broadcast').ipv6).toContain('multicast');
    expect(row('neighbours')).toMatchObject({
      ipv4: 'ARP',
      ipv6: 'NDP (neighbour discovery)',
    });
    expect(row('fragmentation').ipv6).toContain('sender');
    expect(row('smallest-link')).toMatchObject({
      ipv4: '68 bytes',
      ipv6: '1,280 bytes',
    });
    expect(IPV4_VS_IPV6.map((r) => r.id)).toEqual([
      'address-size',
      'header-size',
      'checksum',
      'broadcast',
      'neighbours',
      'fragmentation',
      'smallest-link',
    ]);
  });
});

describe('ADDRESS_TYPES and KIND_TEXT', () => {
  it('every row range and kind agree with ipv6Kind for its example', () => {
    expect(ADDRESS_TYPES.map((r) => r.kind)).toEqual([
      'global-unicast',
      'link-local',
      'unique-local',
      'multicast',
      'loopback',
      'unspecified',
      'documentation',
    ]);
    for (const row of ADDRESS_TYPES) {
      const found = ipv6Kind(parseIPv6(row.example) ?? []);
      expect(found.kind, row.example).toBe(row.kind);
      expect(found.range, row.example).toBe(row.range);
    }
    expect(ADDRESS_TYPES.map((r) => r.range)).toEqual([
      '2000::/3',
      'fe80::/10',
      'fc00::/7',
      'ff00::/8',
      '::1/128',
      '::/128',
      '2001:db8::/32',
    ]);
  });

  it('every kind has a friendly sentence', () => {
    for (const kind of [
      'unspecified',
      'loopback',
      'ipv4-mapped',
      'link-local',
      'unique-local',
      'multicast',
      'documentation',
      'global-unicast',
      'other',
    ] as const) {
      expect(KIND_TEXT[kind].length, kind).toBeGreaterThan(20);
      expect(KIND_TEXT[kind]).toMatch(/\.$/);
    }
  });

  it('the solicited-node example of the lesson is ff02::1:ff00:5301', () => {
    expect(formatIPv6(solicitedNode(parseIPv6(SOLICITED_EXAMPLE) ?? []))).toBe(
      'ff02::1:ff00:5301',
    );
    expect(SOLICITED_EXAMPLE).toBe('fe80::200:5eff:fe00:5301');
  });
});
