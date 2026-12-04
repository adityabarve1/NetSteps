import { describe, expect, it } from 'vitest';
import {
  aggregate,
  classicalClass,
  classifyIPv4,
  containsIp,
  hostsToPrefix,
  overlaps,
  parseCidr,
  splitSubnet,
  subnetInfo,
} from './cidr';

const hostileCidrs = [
  '192.168.1.0/33',
  '192.168.1.0/-1',
  '192.168.1.0/+24',
  '192.168.1.0/024',
  '192.168.1.0/00',
  '192.168.1/24',
  '192.168.1.0/',
  '/24',
  '/',
  '',
  '192.168.1.0',
  ' 192.168.1.0/24',
  '192.168.1.0/24 ',
  '192.168.1.0/24\n',
  '\n192.168.1.0/24',
  '192.168.1.0/2 4',
  '192.168.1.0 /24',
  '192.168.1.0/ 24',
  '1.2.3.4/24/1',
  '1.2.3.4//24',
  '1.2.3.4/2.4',
  '1.2.3.4/0x18',
  '1.2.3.4/1e1',
  '1.2.3.4/255.255.255.0',
  '256.1.1.1/24',
  '01.2.3.4/24',
  '1.2.3.4/２４',
  '１.２.３.４/24',
  '1.2.3.4/24\u0000',
  '1.2.3.4\\24',
  '1.2.3.4:24',
  '1.2.3.4/NaN',
  'a'.repeat(10000),
  `1.2.3.4/${'1'.repeat(10000)}`,
  '255.255.255.255/320',
  '255.255.255.255/32/',
];

describe('parseCidr hostile input', () => {
  it.each(
    hostileCidrs.map((s) => [s.length > 40 ? `${s.slice(0, 20)}...` : s, s]),
  )('rejects %j', (_label, bad) => {
    expect(parseCidr(bad)).toBeNull();
  });

  it('rejects non-strings and over-long input without throwing', () => {
    const odd: unknown[] = [undefined, null, 24, {}, [], true, Symbol('x')];
    for (const bad of odd) {
      expect(parseCidr(bad as string)).toBeNull();
    }
    expect(parseCidr('255.255.255.255/32 ')).toBeNull();
    // 19 characters is one over the longest valid form.
    expect(parseCidr('255.255.255.255/320')).toBeNull();
    expect('255.255.255.255/32'.length).toBe(18);
    expect(parseCidr('255.255.255.255/32')).not.toBeNull();
  });
});

describe('everything built on parseCidr degrades the same way', () => {
  it('never throws on hostile text or non-strings', () => {
    const odd = [...hostileCidrs, undefined, null, 5, {}, []] as unknown[];
    for (const bad of odd) {
      const s = bad as string;
      expect(subnetInfo(s)).toBeNull();
      expect(containsIp(s, '1.2.3.4')).toBe(false);
      expect(containsIp('1.2.3.0/24', s)).toBe(false);
      expect(overlaps(s, '1.2.3.0/24')).toBe(false);
      expect(overlaps('1.2.3.0/24', s)).toBe(false);
      expect(splitSubnet(s, 30)).toBeNull();
      // A bare address (no prefix) is a valid address, so skip it here.
      if (s === '192.168.1.0') continue;
      expect(classifyIPv4(s)).toBeNull();
      expect(classicalClass(s)).toBeNull();
    }
  });

  it('aggregate drops garbage entries and survives a non-array', () => {
    expect(aggregate(hostileCidrs)).toEqual([]);
    expect(aggregate(undefined as unknown as string[])).toEqual([]);
    expect(aggregate([5, null, undefined] as unknown as string[])).toEqual([]);
  });

  it('aggregate handles a large list quickly', () => {
    const blocks = splitSubnet('10.0.0.0/8', 20) ?? [];
    expect(blocks).toHaveLength(4096);
    const shuffled = [...blocks].reverse();
    expect(aggregate(shuffled)).toEqual(['10.0.0.0/8']);
  });
});

describe('numbers that are not what they claim', () => {
  it('hostsToPrefix and splitSubnet throw only RangeError', () => {
    for (const bad of [NaN, Infinity, -Infinity, 2 ** 53, -0.5]) {
      expect(() => hostsToPrefix(bad)).toThrow(RangeError);
      expect(() => splitSubnet('10.0.0.0/8', bad)).toThrow(RangeError);
    }
  });
});
