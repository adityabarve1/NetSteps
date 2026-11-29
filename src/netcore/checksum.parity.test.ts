import { describe, expect, it } from 'vitest';
import { checkParity, flipBit, hammingDistance, parityBit } from './checksum';

describe('parityBit', () => {
  it('makes the count of 1s even or odd', () => {
    expect(parityBit('1011001', 'even')).toBe(0); // four 1s
    expect(parityBit('1011001', 'odd')).toBe(1);
    expect(parityBit('1110000', 'even')).toBe(1); // three 1s
    expect(parityBit('1110000', 'odd')).toBe(0);
  });

  it('handles the empty string (zero 1s)', () => {
    expect(parityBit('', 'even')).toBe(0);
    expect(parityBit('', 'odd')).toBe(1);
  });

  it('agrees with a simple count for every 6-bit string', () => {
    for (let n = 0; n < 64; n += 1) {
      const bits = n.toString(2).padStart(6, '0');
      const ones = Array.from(bits).filter((c) => c === '1').length;
      expect(parityBit(bits, 'even')).toBe(ones % 2);
      expect(parityBit(bits, 'odd')).toBe(1 - (ones % 2));
    }
  });

  it('throws RangeError for other characters, wrong types and oversize input', () => {
    expect(() => parityBit('10a1', 'even')).toThrow(RangeError);
    expect(() => parityBit('10 1', 'even')).toThrow(RangeError);
    expect(() => parityBit('1'.repeat(4097), 'even')).toThrow(RangeError);
    expect(() => parityBit(42 as unknown as string, 'even')).toThrow(
      RangeError,
    );
    expect(() => parityBit('101', 'mark' as unknown as 'even')).toThrow(
      RangeError,
    );
  });

  it('accepts exactly 4096 bits', () => {
    expect(parityBit('1'.repeat(4096), 'even')).toBe(0);
  });
});

describe('checkParity', () => {
  it('accepts a good even and odd word', () => {
    expect(checkParity('10110010', 'even')).toBe(true);
    expect(checkParity('10110011', 'odd')).toBe(true);
    expect(checkParity('10110010', 'odd')).toBe(false);
  });

  it('catches one flipped bit', () => {
    expect(checkParity(flipBit('10110010', 3), 'even')).toBe(false);
  });

  it('misses two flipped bits (parity only catches an odd number of flips)', () => {
    const twoFlips = flipBit(flipBit('10110010', 0), 1);
    expect(twoFlips).toBe('01110010');
    expect(checkParity(twoFlips, 'even')).toBe(true);
  });

  it('treats the empty word as even parity', () => {
    expect(checkParity('', 'even')).toBe(true);
    expect(checkParity('', 'odd')).toBe(false);
  });

  it('throws RangeError for bad input', () => {
    expect(() => checkParity('2', 'even')).toThrow(RangeError);
  });
});

describe('flipBit', () => {
  it('flips the bit at an index, most significant first', () => {
    expect(flipBit('10110010', 0)).toBe('00110010');
    expect(flipBit('10110010', 7)).toBe('10110011');
    expect(flipBit('0', 0)).toBe('1');
  });

  it('throws RangeError outside 0..length-1 and for non-integers', () => {
    expect(() => flipBit('101', -1)).toThrow(RangeError);
    expect(() => flipBit('101', 3)).toThrow(RangeError);
    expect(() => flipBit('', 0)).toThrow(RangeError);
    expect(() => flipBit('101', 1.5)).toThrow(RangeError);
    expect(() => flipBit('101', Number.NaN)).toThrow(RangeError);
    expect(() => flipBit('1x1', 0)).toThrow(RangeError);
  });
});

describe('hammingDistance', () => {
  it('counts differing positions', () => {
    expect(hammingDistance('1011101', '1001001')).toBe(2);
    expect(hammingDistance('0000', '1111')).toBe(4);
    expect(hammingDistance('101', '101')).toBe(0);
    expect(hammingDistance('', '')).toBe(0);
  });

  it('throws RangeError for unequal lengths or bad characters', () => {
    expect(() => hammingDistance('10', '101')).toThrow(RangeError);
    expect(() => hammingDistance('1a', '10')).toThrow(RangeError);
  });
});
