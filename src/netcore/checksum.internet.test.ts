import { describe, expect, it } from 'vitest';
import { internetChecksum } from './checksum';

const HEADER = [
  0x45, 0x00, 0x00, 0x73, 0x00, 0x00, 0x40, 0x00, 0x40, 0x11, 0x00, 0x00, 0xc0,
  0xa8, 0x00, 0x01, 0xc0, 0xa8, 0x00, 0xc7,
];

describe('internetChecksum (RFC 1071)', () => {
  it('matches the RFC 1071 section 3 example', () => {
    expect(
      internetChecksum([0x00, 0x01, 0xf2, 0x03, 0xf4, 0xf5, 0xf6, 0xf7]),
    ).toBe(0x220d);
  });

  it('computes an IPv4 header checksum, and a valid header sums to zero', () => {
    expect(internetChecksum(HEADER)).toBe(0xb861);
    const filled = [...HEADER];
    filled[10] = 0xb8;
    filled[11] = 0x61;
    expect(internetChecksum(filled)).toBe(0);
  });

  it('pads an odd length with a zero byte', () => {
    expect(internetChecksum([0x01])).toBe(0xfeff);
  });

  it('returns 0xffff for no data', () => {
    expect(internetChecksum([])).toBe(0xffff);
  });

  it('checksums text bytes ("Hi")', () => {
    expect(internetChecksum([0x48, 0x69])).toBe(0xb796);
  });

  it('applies the end-around carry', () => {
    // 0xffff + 0x0001 = 0x10000, which folds to 0x0001; complement 0xfffe.
    expect(internetChecksum([0xff, 0xff, 0x00, 0x01])).toBe(0xfffe);
    // Many 0xffff words keep the sum at 0xffff, so the complement is 0.
    expect(internetChecksum(new Array<number>(40).fill(0xff))).toBe(0);
  });

  it('cannot see swapped words (the weakness the lesson teaches)', () => {
    expect(internetChecksum([0x00, 0x01, 0xf2, 0x03])).toBe(0x0dfb);
    expect(internetChecksum([0xf2, 0x03, 0x00, 0x01])).toBe(0x0dfb);
  });

  it('does see a single changed byte', () => {
    const changed = [...HEADER];
    changed[3] = 0x74;
    expect(internetChecksum(changed)).not.toBe(0xb861);
  });

  it('always stays within 0..0xffff', () => {
    for (let seed = 1; seed < 200; seed += 1) {
      const bytes = Array.from(
        { length: seed % 17 },
        (_, i) => (seed * (i + 7)) % 256,
      );
      const c = internetChecksum(bytes);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(0xffff);
    }
  });

  it('throws RangeError for bytes out of range, non-integers or a non-array', () => {
    expect(() => internetChecksum([256])).toThrow(RangeError);
    expect(() => internetChecksum([-1])).toThrow(RangeError);
    expect(() => internetChecksum([1.5])).toThrow(RangeError);
    expect(() => internetChecksum([Number.NaN])).toThrow(RangeError);
    expect(() => internetChecksum('abc' as unknown as number[])).toThrow(
      RangeError,
    );
  });
});
