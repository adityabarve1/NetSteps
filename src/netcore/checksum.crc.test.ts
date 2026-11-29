import { describe, expect, it } from 'vitest';
import {
  crc32,
  crc8,
  crcCheck,
  crcCodeword,
  crcDivisionSteps,
  crcRemainder,
  flipBit,
} from './checksum';

const ascii = (s: string): number[] => Array.from(s, (c) => c.charCodeAt(0));

// Independent reference: mod-2 division over arrays of numbers. It divides the
// word it is given as-is (no zeros appended), so it is also a "check".
function refRemainder(word: string, gen: string): string {
  const a = Array.from(word, Number);
  const g = Array.from(gen, Number);
  for (let i = 0; i + g.length <= a.length; i += 1) {
    if (a[i] === 1) g.forEach((bit, j) => (a[i + j] = (a[i + j] ?? 0) ^ bit));
  }
  return a
    .slice(Math.max(0, a.length - (g.length - 1)))
    .join('')
    .padStart(g.length - 1, '0');
}

describe('crcRemainder / crcCodeword', () => {
  it('matches the worked examples', () => {
    expect(crcRemainder('11010011101100', '1011')).toBe('100');
    expect(crcRemainder('1001', '1011')).toBe('110');
    expect(crcRemainder('1101011111', '10011')).toBe('0010');
    expect(crcRemainder('11010110', '1011')).toBe('111');
  });

  it('builds the codeword as data + remainder', () => {
    expect(crcCodeword('11010011101100', '1011')).toBe('11010011101100100');
    expect(crcCheck('11010011101100100', '1011')).toBe(true);
  });

  it('agrees with an independent division for many inputs', () => {
    for (let n = 0; n < 256; n += 1) {
      const data = n.toString(2).padStart(8, '0');
      for (const gen of ['1011', '10011', '11', '100000111']) {
        const expected = refRemainder(data + '0'.repeat(gen.length - 1), gen);
        expect(crcRemainder(data, gen)).toBe(expected);
        expect(crcCheck(crcCodeword(data, gen), gen)).toBe(true);
      }
    }
  });

  it('handles empty data (remainder of zeros is zeros)', () => {
    expect(crcRemainder('', '1011')).toBe('000');
    expect(crcCodeword('', '1011')).toBe('000');
  });

  it('throws RangeError for bad generators and data', () => {
    expect(() => crcRemainder('1001', '0101')).toThrow(RangeError);
    expect(() => crcRemainder('1001', '1')).toThrow(RangeError);
    expect(() => crcRemainder('1001', '')).toThrow(RangeError);
    expect(() => crcRemainder('102', '1011')).toThrow(RangeError);
    expect(() => crcRemainder('1001', '10x1')).toThrow(RangeError);
    expect(() => crcRemainder('1'.repeat(4097), '1011')).toThrow(RangeError);
    expect(() => crcRemainder('1001', '1'.repeat(4097))).toThrow(RangeError);
    expect(() => crcCheck('1001', '0101')).toThrow(RangeError);
    expect(() => crcRemainder(5 as unknown as string, '1011')).toThrow(
      RangeError,
    );
  });
});

describe('crcDivisionSteps', () => {
  it('has one entry per XOR at the right indexes', () => {
    const steps = crcDivisionSteps('11010011101100', '1011');
    expect(steps.map((s) => s.at)).toEqual([0, 1, 2, 3, 7, 8, 9, 10, 11]);
    expect(steps[0]).toEqual({ at: 0, after: '01100011101100000' });
  });

  it('shows the working bits after each XOR', () => {
    expect(crcDivisionSteps('1001', '1011')).toEqual([
      { at: 0, after: '0010000' },
      { at: 2, after: '0000110' },
    ]);
  });

  it('ends with the remainder in the last bits', () => {
    for (let n = 1; n < 128; n += 1) {
      const data = n.toString(2).padStart(7, '0');
      const last = crcDivisionSteps(data, '1011').at(-1);
      expect(last?.after.slice(-3)).toBe(crcRemainder(data, '1011'));
    }
  });

  it('returns no steps for all-zero or empty data', () => {
    expect(crcDivisionSteps('0000', '1011')).toEqual([]);
    expect(crcDivisionSteps('', '1011')).toEqual([]);
  });

  it('throws RangeError for a bad generator', () => {
    expect(() => crcDivisionSteps('1001', '0101')).toThrow(RangeError);
  });
});

describe('crcCheck: what a CRC catches and misses', () => {
  const gen = '1011';
  const word = '11010011101100100';

  it('detects one flipped bit (remainder 101)', () => {
    const bad = flipBit(word, 3);
    expect(refRemainder(bad, gen)).toBe('101');
    expect(crcCheck(bad, gen)).toBe(false);
  });

  it('misses two errors 7 apart (x^7 + 1 is a multiple of x^3 + x + 1)', () => {
    const bad = flipBit(flipBit(word, 0), 7);
    expect(refRemainder(bad, gen)).toBe('000');
    expect(crcCheck(bad, gen)).toBe(true);
  });

  it('detects two errors 6 apart (remainder 111)', () => {
    const bad = flipBit(flipBit(word, 0), 6);
    expect(refRemainder(bad, gen)).toBe('111');
    expect(crcCheck(bad, gen)).toBe(false);
  });

  it('detects every burst of length 1 to 3 anywhere', () => {
    let tried = 0;
    for (let len = 1; len <= 3; len += 1) {
      for (let start = 0; start + len <= word.length; start += 1) {
        // A burst of length len flips its first and last bit; middle bits vary.
        const middle = Math.max(0, len - 2);
        for (let m = 0; m < 1 << middle; m += 1) {
          const idx = new Set<number>([start, start + len - 1]);
          for (let k = 0; k < middle; k += 1) {
            if (m & (1 << k)) idx.add(start + 1 + k);
          }
          let bad = word;
          for (const i of idx) bad = flipBit(bad, i);
          expect(crcCheck(bad, gen)).toBe(false);
          tried += 1;
        }
      }
    }
    expect(tried).toBe(17 + 16 + 15 * 2);
  });

  it('misses a three-bit error pattern equal to the generator (no x+1 factor)', () => {
    // 1011 placed at index 2 flips indexes 2, 4 and 5: an odd count, undetected.
    let bad = word;
    for (const i of [2, 4, 5]) bad = flipBit(bad, i);
    expect(crcCheck(bad, gen)).toBe(true);
  });

  it('returns false for an empty codeword', () => {
    expect(crcCheck('', gen)).toBe(false);
  });

  it('treats a codeword shorter than the remainder as nonzero unless all zeros', () => {
    expect(crcCheck('01', gen)).toBe(false);
    expect(crcCheck('00', gen)).toBe(true);
  });
});

describe('crc8 and crc32', () => {
  it('crc8 is CRC-8/SMBUS', () => {
    expect(crc8(ascii('123456789'))).toBe(0xf4);
    expect(crc8([])).toBe(0);
    expect(crc8([0x01])).toBe(0x07);
  });

  it('crc32 is the IEEE 802.3 / Ethernet FCS algorithm', () => {
    expect(crc32(ascii('123456789'))).toBe(0xcbf43926);
    expect(crc32([])).toBe(0);
    expect(crc32(ascii('The quick brown fox jumps over the lazy dog'))).toBe(
      0x414fa339,
    );
  });

  it('crc32 returns an unsigned number', () => {
    expect(crc32([0xff, 0xff, 0xff, 0xff])).toBe(0xffffffff);
    expect(crc32(ascii('123456789'))).toBeGreaterThan(0);
  });

  it('throws RangeError for bad bytes', () => {
    expect(() => crc8([256])).toThrow(RangeError);
    expect(() => crc32([-1])).toThrow(RangeError);
    expect(() => crc32([1.5])).toThrow(RangeError);
    expect(() => crc8(null as unknown as number[])).toThrow(RangeError);
  });
});
