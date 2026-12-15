// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { internetChecksum } from '@/netcore/checksum';
import {
  EXAMPLE_HEADER,
  checkedHeader,
  incrementalChecksum,
  headerChecksumAtTtl,
} from './header';

const hex = (n: number) => `0x${n.toString(16).toUpperCase()}`;

describe('the Level 2 example header at each TTL', () => {
  it('starts with TTL 64 and the checksum 0xB861 of the Level 2 lesson', () => {
    expect(EXAMPLE_HEADER).toHaveLength(20);
    expect(EXAMPLE_HEADER[8]).toBe(64);
    expect(hex(headerChecksumAtTtl(64))).toBe('0xB861');
  });

  it('TTL 63 gives 0xB961 and TTL 62 gives 0xBA61 (checked by recomputing)', () => {
    expect(hex(headerChecksumAtTtl(63))).toBe('0xB961');
    expect(hex(headerChecksumAtTtl(62))).toBe('0xBA61');
    const h63 = checkedHeader(63);
    expect(h63[8]).toBe(63);
    expect(internetChecksum(h63)).toBe(0);
  });

  it('a filled-in header always sums to zero at the receiver', () => {
    for (const ttl of [1, 2, 63, 64, 128, 255]) {
      expect(internetChecksum(checkedHeader(ttl))).toBe(0);
    }
  });

  it('the checksum goes up by 0x0100 when the TTL goes down by one', () => {
    expect(headerChecksumAtTtl(63) - headerChecksumAtTtl(64)).toBe(0x100);
    expect(headerChecksumAtTtl(1)).toBe(headerChecksumAtTtl(2) + 0x100);
  });

  it('refuses a TTL outside 1 to 255 with a RangeError', () => {
    for (const bad of [0, 256, -1, 1.5, Number.NaN]) {
      expect(() => headerChecksumAtTtl(bad)).toThrow(RangeError);
      expect(() => checkedHeader(bad)).toThrow(RangeError);
    }
  });
});

describe('incrementalChecksum (RFC 1624 equation 3)', () => {
  it('turns 0xB861 into 0xB961 when the word 0x4011 becomes 0x3F11', () => {
    expect(hex(incrementalChecksum(0xb861, 0x4011, 0x3f11))).toBe('0xB961');
  });

  it('agrees with a full recomputation at every TTL from 2 to 255', () => {
    for (let ttl = 2; ttl <= 255; ttl += 1) {
      const proto = EXAMPLE_HEADER[9] ?? 0;
      const old = (ttl << 8) | proto;
      const next = ((ttl - 1) << 8) | proto;
      expect(incrementalChecksum(headerChecksumAtTtl(ttl), old, next)).toBe(
        headerChecksumAtTtl(ttl - 1),
      );
    }
  });

  it('never returns the "negative zero" 0xFFFF for a header whose sum is 0xFFFF', () => {
    // Header words that add up to 0xFFFF have checksum 0x0000 (RFC 1624 section 3).
    expect(incrementalChecksum(0x0000, 0x0000, 0x0000)).toBe(0x0000);
  });

  it('refuses values that are not 16-bit whole numbers', () => {
    expect(() => incrementalChecksum(0x10000, 0, 0)).toThrow(RangeError);
    expect(() => incrementalChecksum(0, -1, 0)).toThrow(RangeError);
    expect(() => incrementalChecksum(0, 0, 1.5)).toThrow(RangeError);
  });
});
