import { describe, expect, it } from 'vitest';
import {
  containsIp,
  formatCidr,
  maskToPrefix,
  overlaps,
  parseCidr,
  prefixToMask,
  splitSubnet,
  subnetInfo,
} from './cidr';
import { formatIPv4, parseIPv4, parseMask } from './ipv4';

describe('parseCidr and formatCidr', () => {
  it('parses a CIDR and keeps the host bits', () => {
    expect(parseCidr('192.168.1.77/24')).toEqual({
      address: 3232235853,
      prefix: 24,
    });
    expect(parseCidr('0.0.0.0/0')).toEqual({ address: 0, prefix: 0 });
    expect(parseCidr('255.255.255.255/32')).toEqual({
      address: 4294967295,
      prefix: 32,
    });
  });

  it('formats back, round-tripping', () => {
    expect(formatCidr({ address: 3232235853, prefix: 24 })).toBe(
      '192.168.1.77/24',
    );
    for (const s of [
      '10.0.0.0/8',
      '0.0.0.0/0',
      '1.2.3.4/32',
      '172.16.0.0/12',
    ]) {
      const c = parseCidr(s);
      expect(c).not.toBeNull();
      if (c !== null) expect(formatCidr(c)).toBe(s);
    }
  });

  it('formatCidr throws RangeError for numbers a caller got wrong', () => {
    expect(() => formatCidr({ address: -1, prefix: 24 })).toThrow(RangeError);
    expect(() => formatCidr({ address: 1, prefix: 33 })).toThrow(RangeError);
    expect(() => formatCidr({ address: 1, prefix: 1.5 })).toThrow(RangeError);
  });
});

describe('prefixToMask and maskToPrefix', () => {
  it('converts known values', () => {
    expect(prefixToMask(21)).toBe(4294965248);
    expect(formatIPv4(prefixToMask(21))).toBe('255.255.248.0');
    expect(prefixToMask(0)).toBe(0);
    expect(prefixToMask(32)).toBe(4294967295);
    expect(maskToPrefix(parseMask('255.255.252.0') ?? -1)).toBe(22);
    expect(maskToPrefix(0)).toBe(0);
    expect(maskToPrefix(4294967295)).toBe(32);
  });

  it('round-trips every prefix and agrees with parseMask', () => {
    for (let k = 0; k <= 32; k += 1) {
      expect(maskToPrefix(prefixToMask(k)), String(k)).toBe(k);
      expect(prefixToMask(k)).toBe(parseMask(`/${String(k)}`));
    }
  });

  it('returns null for a non-contiguous mask', () => {
    expect(maskToPrefix(parseMask('255.255.255.0') ?? -1)).toBe(24);
    expect(maskToPrefix(parseIPv4('255.0.255.0') ?? -1)).toBeNull();
    expect(maskToPrefix(1)).toBeNull();
    expect(maskToPrefix(parseIPv4('0.255.255.255') ?? -1)).toBeNull();
    expect(maskToPrefix(parseIPv4('255.255.255.254') ?? -1)).toBe(31);
    expect(maskToPrefix(parseIPv4('255.255.255.253') ?? -1)).toBeNull();
  });

  it('maskToPrefix returns null for non-masks instead of throwing', () => {
    for (const bad of [NaN, -1, 1.5, 4294967296, Infinity]) {
      expect(maskToPrefix(bad), String(bad)).toBeNull();
    }
    expect(maskToPrefix('x' as unknown as number)).toBeNull();
  });

  it('prefixToMask throws RangeError outside 0..32 or for non-integers', () => {
    for (const bad of [33, -1, 1.5, NaN, Infinity]) {
      expect(() => prefixToMask(bad), String(bad)).toThrow(RangeError);
    }
    expect(() => prefixToMask('24' as unknown as number)).toThrow(RangeError);
  });
});

describe('subnetInfo', () => {
  it('works out a /26 from a host inside it', () => {
    expect(subnetInfo('192.168.10.77/26')).toEqual({
      cidr: '192.168.10.64/26',
      prefix: 26,
      mask: '255.255.255.192',
      wildcard: '0.0.0.63',
      network: '192.168.10.64',
      broadcast: '192.168.10.127',
      firstHost: '192.168.10.65',
      lastHost: '192.168.10.126',
      totalAddresses: 64,
      usableHosts: 62,
      hostBits: 6,
      kind: 'normal',
    });
  });

  it('works out a /20', () => {
    const info = subnetInfo('172.16.45.200/20');
    expect(info).toMatchObject({
      mask: '255.255.240.0',
      network: '172.16.32.0',
      broadcast: '172.16.47.255',
      totalAddresses: 4096,
      usableHosts: 4094,
    });
  });

  it('works out a /8, a /24 and a /25', () => {
    expect(subnetInfo('10.1.2.3/8')).toMatchObject({
      network: '10.0.0.0',
      broadcast: '10.255.255.255',
      totalAddresses: 16777216,
      usableHosts: 16777214,
    });
    expect(subnetInfo('192.168.1.10/24')).toMatchObject({
      network: '192.168.1.0',
      usableHosts: 254,
      wildcard: '0.0.0.255',
    });
    expect(subnetInfo('203.0.113.130/25')).toMatchObject({
      network: '203.0.113.128',
      broadcast: '203.0.113.255',
      usableHosts: 126,
    });
  });

  it('handles the point-to-point /30', () => {
    expect(subnetInfo('10.0.0.0/30')).toMatchObject({
      firstHost: '10.0.0.1',
      lastHost: '10.0.0.2',
      broadcast: '10.0.0.3',
      usableHosts: 2,
      kind: 'normal',
    });
  });

  it('treats /31 as point-to-point with no network or broadcast address', () => {
    expect(subnetInfo('10.0.0.0/31')).toMatchObject({
      kind: 'point-to-point',
      usableHosts: 2,
      totalAddresses: 2,
      firstHost: '10.0.0.0',
      lastHost: '10.0.0.1',
      hostBits: 1,
    });
    expect(subnetInfo('10.0.0.1/31')?.network).toBe('10.0.0.0');
  });

  it('treats /32 as a single host', () => {
    expect(subnetInfo('10.0.0.7/32')).toMatchObject({
      kind: 'host',
      usableHosts: 1,
      totalAddresses: 1,
      firstHost: '10.0.0.7',
      lastHost: '10.0.0.7',
      network: '10.0.0.7',
      broadcast: '10.0.0.7',
      hostBits: 0,
      wildcard: '0.0.0.0',
    });
  });

  it('treats /0 as the whole address space', () => {
    expect(subnetInfo('0.0.0.0/0')).toMatchObject({
      kind: 'whole-space',
      totalAddresses: 4294967296,
      mask: '0.0.0.0',
      wildcard: '255.255.255.255',
      network: '0.0.0.0',
      broadcast: '255.255.255.255',
      hostBits: 32,
      usableHosts: 4294967294,
    });
    expect(subnetInfo('203.0.113.5/0')?.cidr).toBe('0.0.0.0/0');
  });

  it('handles the top of the address space', () => {
    expect(subnetInfo('255.255.255.255/24')).toMatchObject({
      network: '255.255.255.0',
      broadcast: '255.255.255.255',
      lastHost: '255.255.255.254',
    });
  });

  it('returns null for text that is not a CIDR', () => {
    expect(subnetInfo('nope')).toBeNull();
    expect(subnetInfo('10.0.0.0/33')).toBeNull();
  });
});

describe('containsIp and overlaps', () => {
  it('checks membership at the edges', () => {
    expect(containsIp('192.168.1.0/24', '192.168.1.0')).toBe(true);
    expect(containsIp('192.168.1.0/24', '192.168.1.255')).toBe(true);
    expect(containsIp('192.168.1.0/24', '192.168.0.255')).toBe(false);
    expect(containsIp('192.168.1.0/24', '192.168.2.0')).toBe(false);
    expect(containsIp('0.0.0.0/0', '255.255.255.255')).toBe(true);
    expect(containsIp('10.0.0.7/32', '10.0.0.7')).toBe(true);
    expect(containsIp('10.0.0.7/32', '10.0.0.8')).toBe(false);
    expect(containsIp('192.168.1.99/24', '192.168.1.5')).toBe(true);
  });

  it('is false for unparseable input', () => {
    expect(containsIp('nope', '1.2.3.4')).toBe(false);
    expect(containsIp('1.2.3.0/24', 'nope')).toBe(false);
    expect(containsIp('1.2.3.0/24', '1.2.3.4/24')).toBe(false);
  });

  it('detects overlap, nesting and disjoint blocks', () => {
    expect(overlaps('10.0.0.0/8', '10.1.2.0/24')).toBe(true);
    expect(overlaps('10.1.2.0/24', '10.0.0.0/8')).toBe(true);
    expect(overlaps('192.168.1.0/24', '192.168.1.0/24')).toBe(true);
    expect(overlaps('192.168.1.0/25', '192.168.1.128/25')).toBe(false);
    expect(overlaps('192.168.1.0/24', '192.168.2.0/24')).toBe(false);
    expect(overlaps('0.0.0.0/0', '1.2.3.4/32')).toBe(true);
    expect(overlaps('192.168.1.129/25', '192.168.1.200/26')).toBe(true);
  });

  it('is false when either side does not parse', () => {
    expect(overlaps('x', '10.0.0.0/8')).toBe(false);
    expect(overlaps('10.0.0.0/8', 'x')).toBe(false);
  });
});

describe('splitSubnet', () => {
  it('splits a /24 into four /26', () => {
    expect(splitSubnet('192.168.1.0/24', 26)).toEqual([
      '192.168.1.0/26',
      '192.168.1.64/26',
      '192.168.1.128/26',
      '192.168.1.192/26',
    ]);
  });

  it('masks the parent host bits first', () => {
    const blocks = splitSubnet('192.168.1.77/24', 27);
    expect(blocks).toHaveLength(8);
    expect(blocks?.[0]).toBe('192.168.1.0/27');
    expect(blocks?.[7]).toBe('192.168.1.224/27');
  });

  it('splits down to /32 and from /0', () => {
    expect(splitSubnet('10.0.0.0/30', 32)).toEqual([
      '10.0.0.0/32',
      '10.0.0.1/32',
      '10.0.0.2/32',
      '10.0.0.3/32',
    ]);
    expect(splitSubnet('0.0.0.0/0', 2)).toEqual([
      '0.0.0.0/2',
      '64.0.0.0/2',
      '128.0.0.0/2',
      '192.0.0.0/2',
    ]);
  });

  it('allows exactly 4096 subnets and refuses more', () => {
    expect(splitSubnet('10.0.0.0/8', 20)).toHaveLength(4096);
    expect(() => splitSubnet('10.0.0.0/8', 21)).toThrow(RangeError);
    expect(() => splitSubnet('10.0.0.0/8', 24)).toThrow(RangeError);
  });

  it('throws RangeError for a bad new prefix', () => {
    expect(() => splitSubnet('192.168.1.0/24', 24)).toThrow(RangeError);
    expect(() => splitSubnet('192.168.1.0/24', 16)).toThrow(RangeError);
    expect(() => splitSubnet('192.168.1.0/24', 33)).toThrow(RangeError);
    expect(() => splitSubnet('192.168.1.0/24', 25.5)).toThrow(RangeError);
    expect(() => splitSubnet('192.168.1.0/24', NaN)).toThrow(RangeError);
  });

  it('returns null for a parent that does not parse', () => {
    expect(splitSubnet('nope', 26)).toBeNull();
  });
});
