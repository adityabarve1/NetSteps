import { describe, expect, it } from 'vitest';
import {
  eui64FromMac,
  formatIPv6,
  linkLocalFromMac,
  parseCidr6,
  parseIPv6,
} from './ipv6';

const hostile = [
  '::1\n',
  '\n::1',
  '::1\u0000',
  '::١',
  '１::1',
  '1::１',
  '::1\t',
  '1:2:3:4:5:6:7:8\r\n',
  '0x1::',
  '+1::',
  '-1::',
  '1x1::',
  '::ffff:1.2.3',
  '::ffff:1.2.3.4.5',
  '::ffff:1.2.3.4.',
  '::ffff:.1.2.3',
  '::ffff:1..2.3',
  '::ffff:01.2.3.4',
  '::ffff:1.2.3.4/96',
  '::ffff:0x1.2.3.4',
  ':1:2:3:4:5:6:7:8',
  '1:2:3:4:5:6:7:8:',
  '::1::',
  '1:::',
  ':::1',
  '1::2:::3',
  'fe80::1%',
  'fe80::1%25eth0',
  '2001:db8::1/64',
  'http://[::1]/',
  '::1,::2',
  'xyzz::',
  '::ffff:1.2.3.4:5',
  'a'.repeat(10000),
  ':'.repeat(10000),
  `${'1:'.repeat(4000)}1`,
  '::'.repeat(100),
  '1.2.3.4',
  '1.2.3.4:1:2:3:4:5:6',
];

describe('parseIPv6 hostile input', () => {
  it.each(hostile.map((s) => [s.length > 30 ? `${s.slice(0, 15)}...` : s, s]))(
    'rejects %j',
    (_label, bad) => {
      expect(parseIPv6(bad)).toBeNull();
    },
  );

  it('returns null for non-strings without throwing', () => {
    const odd: unknown[] = [undefined, null, 1, {}, [], true, Symbol('x')];
    for (const bad of odd) {
      expect(parseIPv6(bad as string)).toBeNull();
      expect(parseCidr6(bad as string)).toBeNull();
      expect(eui64FromMac(bad as string)).toBeNull();
      expect(linkLocalFromMac(bad as string)).toBeNull();
    }
  });

  it('parseCidr6 rejects hostile text without throwing', () => {
    // These two are valid CIDRs on their own; the rest never are.
    const validCidrs = new Set(['::ffff:1.2.3.4/96', '2001:db8::1/64']);
    for (const bad of hostile) {
      if (!validCidrs.has(bad)) expect(parseCidr6(bad)).toBeNull();
      expect(parseCidr6(`${bad}/64`)).toBeNull();
    }
    expect(parseCidr6(`::/${'1'.repeat(10000)}`)).toBeNull();
    expect(parseCidr6('::/NaN')).toBeNull();
    expect(parseCidr6('::/６４')).toBeNull();
  });

  it('formatIPv6 refuses malformed arrays with RangeError', () => {
    const bad: unknown[] = [
      [],
      [0, 0, 0, 0, 0, 0, 0, Number.NaN],
      [0, 0, 0, 0, 0, 0, 0, Number.POSITIVE_INFINITY],
      [0, 0, 0, 0, 0, 0, 0, '1'],
      [0, 0, 0, 0, 0, 0, 0, undefined],
      'abc',
      {},
      undefined,
    ];
    for (const a of bad) {
      expect(() => formatIPv6(a as number[])).toThrow(RangeError);
    }
  });
});
