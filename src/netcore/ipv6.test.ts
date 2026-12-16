import { describe, expect, it } from 'vitest';
import { formatIPv6, parseIPv6, type Ipv6 } from './ipv6';

function p(s: string): Ipv6 {
  const a = parseIPv6(s);
  if (a === null) throw new Error(`test address does not parse: ${s}`);
  return a;
}

// Small seeded generator (mulberry32) so failures are reproducible.
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomAddress(r: () => number): Ipv6 {
  const g: number[] = [];
  for (let i = 0; i < 8; i += 1) {
    // About half the groups are zero so runs of zeros are common.
    g.push(r() < 0.5 ? 0 : Math.floor(r() * 65536));
  }
  return g;
}

describe('parseIPv6', () => {
  it('parses the RFC 4291 text forms', () => {
    expect(parseIPv6('2001:DB8::1')).toEqual([
      0x2001, 0x0db8, 0, 0, 0, 0, 0, 1,
    ]);
    expect(parseIPv6('::')).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(parseIPv6('::1')).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
    expect(parseIPv6('1::')).toEqual([1, 0, 0, 0, 0, 0, 0, 0]);
    expect(parseIPv6('1:2:3:4:5:6:7:8')).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(parseIPv6('::ffff:192.0.2.128')).toEqual([
      0, 0, 0, 0, 0, 0xffff, 0xc000, 0x0280,
    ]);
    expect(parseIPv6('64:ff9b::192.0.2.33')).toEqual([
      0x64, 0xff9b, 0, 0, 0, 0, 0xc000, 0x0221,
    ]);
    expect(parseIPv6('1:2:3:4:5:6:1.2.3.4')).toEqual([
      1, 2, 3, 4, 5, 6, 0x0102, 0x0304,
    ]);
  });

  it('lets :: stand for exactly one group', () => {
    expect(parseIPv6('1:2:3:4:5:6:7::')).toEqual([1, 2, 3, 4, 5, 6, 7, 0]);
    expect(parseIPv6('::2:3:4:5:6:7:8')).toEqual([0, 2, 3, 4, 5, 6, 7, 8]);
    expect(parseIPv6('1:2:3::5:6:7:8')).toEqual([1, 2, 3, 0, 5, 6, 7, 8]);
  });

  it('is case-insensitive', () => {
    expect(parseIPv6('ABCD:ef01::')).toEqual(parseIPv6('abcd:EF01::'));
  });

  it('rejects the malformed forms from the plan', () => {
    const bad = [
      ':::',
      '1::2::3',
      '12345::',
      '1:2:3:4:5:6:7:8:9',
      '1:2:3:4:5:6:7',
      '1:2:3:4:5:6:7:8::',
      '::1:2:3:4:5:6:7:8',
      ':1:2:3:4:5:6:7',
      '1:2:3:4:5:6:7:',
      'fe80::1%eth0',
      '[::1]',
      '::1/128',
      ' ::1',
      '::1 ',
      'g::1',
      '::ffff:192.0.2.256',
      '::ffff:192.0.02.1',
      '1.2.3.4::',
      '::1.2.3.4:1',
      '1:2:3:4:5:6:7:1.2.3.4',
      '',
      ':',
      '1:2',
    ];
    for (const s of bad) expect(parseIPv6(s), s).toBeNull();
    expect(parseIPv6('a'.repeat(10000))).toBeNull();
    expect(parseIPv6(undefined as unknown as string)).toBeNull();
  });

  it('accepts 45 characters and rejects 46', () => {
    const longest = '0000:0000:0000:0000:0000:ffff:255.255.255.255';
    expect(longest).toHaveLength(45);
    expect(parseIPv6(longest)).not.toBeNull();
    expect(parseIPv6(`0${longest}`)).toBeNull();
  });
});

describe('formatIPv6', () => {
  const short = (s: string) => formatIPv6(p(s));

  it('follows RFC 5952', () => {
    expect(short('2001:0db8:0000:0000:0008:0800:200c:417a')).toBe(
      '2001:db8::8:800:200c:417a',
    );
    expect(short('2001:db8:0:0:1:0:0:1')).toBe('2001:db8::1:0:0:1');
    expect(short('2001:0:0:1:0:0:0:1')).toBe('2001:0:0:1::1');
    expect(short('2001:db8:0:1:1:1:1:1')).toBe('2001:db8:0:1:1:1:1:1');
    expect(short('0:0:0:0:0:0:0:0')).toBe('::');
    expect(short('0:0:0:0:0:0:0:1')).toBe('::1');
    expect(short('1:0:0:0:0:0:0:0')).toBe('1::');
    expect(short('fe80:0:0:0:200:5eff:fe00:5301')).toBe(
      'fe80::200:5eff:fe00:5301',
    );
    expect(short('2001:DB8:0:0:0:0:0:1')).toBe('2001:db8::1');
  });

  it('writes IPv4-mapped addresses with a dotted quad', () => {
    expect(short('::ffff:c000:280')).toBe('::ffff:192.0.2.128');
    expect(short('::ffff:0:0')).toBe('::ffff:0.0.0.0');
    // Not mapped: the sixth group is not ffff.
    expect(short('::fffe:c000:280')).toBe('::fffe:c000:280');
    // Not mapped: a non-zero group before ffff (the fifth is the last checked).
    expect(short('0:0:0:0:1:ffff:c000:280')).toBe('::1:ffff:c000:280');
    expect(short('1:0:0:0:0:ffff:c000:280')).toBe('1::ffff:c000:280');
    expect(short('0:0:0:1:0:ffff:c000:280')).toBe('::1:0:ffff:c000:280');
  });

  it('supports full and no-compress styles', () => {
    expect(formatIPv6(p('::1'), 'full')).toBe(
      '0000:0000:0000:0000:0000:0000:0000:0001',
    );
    expect(formatIPv6(p('2001:db8::1'), 'no-compress')).toBe(
      '2001:db8:0:0:0:0:0:1',
    );
    expect(formatIPv6(p('::ffff:c000:280'), 'no-compress')).toBe(
      '0:0:0:0:0:ffff:c000:280',
    );
    expect(formatIPv6(p('::ffff:c000:280'), 'full')).toBe(
      '0000:0000:0000:0000:0000:ffff:c000:0280',
    );
    expect(formatIPv6(p('::1'), 'short')).toBe('::1');
  });

  it('throws RangeError for anything that is not eight 16-bit groups', () => {
    expect(() => formatIPv6([1, 2, 3])).toThrow(RangeError);
    expect(() => formatIPv6([0, 0, 0, 0, 0, 0, 0, 65536])).toThrow(RangeError);
    expect(() => formatIPv6([0, 0, 0, 0, 0, 0, 0, 1.5])).toThrow(RangeError);
    expect(() => formatIPv6([0, 0, 0, 0, 0, 0, 0, -1])).toThrow(RangeError);
    expect(() => formatIPv6([0, 0, 0, 0, 0, 0, 0, 0, 0])).toThrow(RangeError);
    expect(() => formatIPv6(null as unknown as Ipv6)).toThrow(RangeError);
    expect(formatIPv6([0, 0, 0, 0, 0, 0, 0, 65535])).toBe('::ffff');
  });

  it('round-trips 2000 seeded random addresses in every style', () => {
    const r = rng(6);
    for (let i = 0; i < 2000; i += 1) {
      const x = randomAddress(r);
      for (const style of ['short', 'full', 'no-compress'] as const) {
        expect(parseIPv6(formatIPv6(x, style))).toEqual(x);
      }
    }
  });
});
