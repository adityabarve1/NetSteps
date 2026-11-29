import { describe, expect, it } from 'vitest';
import {
  isBroadcast,
  isLocallyAdministered,
  isMulticast,
  macToBits,
  ouiOf,
  parseMac,
} from '@/netcore/mac';

describe('hostile MAC input', () => {
  const hostile: unknown[] = [
    '',
    ' ',
    '00:00:5e:00:53',
    'x'.repeat(100000),
    undefined,
    null,
    42,
    {},
    '00:00:5e:00:53:01 ',
    '__proto__',
  ];

  it('parseMac never throws', () => {
    for (const h of hostile) {
      expect(() => parseMac(h as string)).not.toThrow();
    }
  });

  it('the five accessors throw RangeError, never anything else', () => {
    for (const h of hostile) {
      for (const fn of [
        isBroadcast,
        isMulticast,
        isLocallyAdministered,
        ouiOf,
        macToBits,
      ]) {
        expect(() => fn(h as string)).toThrow(RangeError);
      }
    }
  });

  it('refuses a very long string quickly', () => {
    const start = Date.now();
    parseMac('0'.repeat(1_000_000));
    expect(Date.now() - start).toBeLessThan(200);
  });
});
