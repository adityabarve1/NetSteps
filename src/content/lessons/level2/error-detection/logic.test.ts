// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  CRC_GENERATOR,
  CRC_SIM_DATA,
  TRY_MESSAGE,
  compareChecks,
  crcSteps,
  differingBits,
  receiverRemainder,
} from './logic';

// Expected values were recomputed with an independent script (BigInt
// polynomial division in the scratchpad), not with the code under test.

describe('crcSteps (default: 11010011101100 divided by 1011)', () => {
  const steps = crcSteps();

  it('uses the lesson constants by default', () => {
    expect(CRC_SIM_DATA).toBe('11010011101100');
    expect(CRC_GENERATOR).toBe('1011');
    expect(crcSteps(CRC_SIM_DATA, CRC_GENERATOR)).toEqual(steps);
  });

  it('has 15 steps: intro, 9 XORs, remainder, sent, received, 2 damaged', () => {
    expect(steps).toHaveLength(15);
  });

  it('the intro appends 3 zeros and has no position, remainder or verdict', () => {
    expect(steps[0]).toMatchObject({
      working: '11010011101100000',
      at: null,
      remainder: null,
      verdict: null,
    });
    expect(steps[0]?.caption).toContain('11010011101100');
    expect(steps[0]?.caption).toContain('3 zeros');
  });

  it('the 9 XOR steps sit at 0,1,2,3,7,8,9,10,11 and end with only the remainder left', () => {
    const xors = steps.slice(1, 10);
    expect(xors.map((s) => s.at)).toEqual([0, 1, 2, 3, 7, 8, 9, 10, 11]);
    for (const s of xors) {
      expect(s.remainder).toBeNull();
      expect(s.verdict).toBeNull();
      expect(s.working).toHaveLength(17);
    }
    expect(xors[0]?.working).toBe('01100011101100000');
    expect(xors[8]?.working).toBe('00000000000000100');
  });

  it('then states the remainder 100', () => {
    expect(steps[10]).toMatchObject({
      working: '00000000000000100',
      at: null,
      remainder: '100',
      verdict: null,
    });
    expect(steps[10]?.caption).toContain('100');
  });

  it('then sends the codeword 11010011101100100', () => {
    expect(steps[11]).toMatchObject({
      working: '11010011101100100',
      remainder: '100',
      verdict: null,
    });
    expect(steps[11]?.caption).toContain('11010011101100100');
  });

  it('the receiver gets remainder 000 and finds no error', () => {
    expect(steps[12]).toMatchObject({
      working: '11010011101100100',
      at: null,
      remainder: '000',
      verdict: 'ok',
    });
    expect(steps[12]?.caption).toContain('no error');
  });

  it('bit 3 flipped gives remainder 101 and an error is found', () => {
    expect(steps[13]).toMatchObject({
      working: '11000011101100100',
      remainder: '101',
      verdict: 'error',
    });
    expect(steps[13]?.caption).toContain('bit 3');
  });

  it('bits 0 and 7 flipped give remainder 000: the damage is not noticed', () => {
    expect(steps[14]).toMatchObject({
      working: '01010010101100100',
      remainder: '000',
      verdict: 'ok',
    });
    expect(steps[14]?.caption).toMatch(/not notice/i);
    expect(steps[14]?.caption).toMatch(/multiple|divides/i);
  });

  it('every caption is a full sentence and the steps agree with differingBits', () => {
    for (const s of steps) expect(s.caption).toMatch(/[.]$/);
    const sent = steps[11]?.working ?? '';
    expect(differingBits(sent, steps[13]?.working ?? '')).toEqual([3]);
    expect(differingBits(sent, steps[14]?.working ?? '')).toEqual([0, 7]);
  });
});

describe('crcSteps with other input', () => {
  it('the worked example 1001 / 1011 gives 110 in two XORs', () => {
    const s = crcSteps('1001', '1011');
    expect(s.filter((x) => x.at !== null).map((x) => x.at)).toEqual([0, 2]);
    expect(s.find((x) => x.remainder !== null)?.remainder).toBe('110');
  });

  it('an empty data string still works and skips the damaged steps', () => {
    const s = crcSteps('', '1011');
    expect(s).toHaveLength(4);
    expect(s.every((x) => x.verdict !== 'error')).toBe(true);
    expect(s.at(-1)?.verdict).toBe('ok');
  });

  it('a 7-bit codeword has the bit-3 step but not the two-bit step', () => {
    const t = crcSteps('1001', '1011');
    expect(t.map((x) => x.verdict).filter((v) => v !== null)).toEqual([
      'ok',
      'error',
    ]);
  });

  it('captions tell the truth when the two-bit damage IS noticed', () => {
    // With generator 10011 the two-bit pattern 0 and 7 is not a multiple of it.
    const s = crcSteps('11010011101100', '10011');
    const last = s.at(-1);
    expect(last?.verdict).toBe('error');
    expect(last?.caption).toMatch(/found/i);
    expect(last?.caption).not.toMatch(/not notice/i);
  });

  it('throws RangeError for bad data or generators', () => {
    expect(() => crcSteps('10a1', '1011')).toThrow(RangeError);
    expect(() => crcSteps('1001', '')).toThrow(RangeError);
    expect(() => crcSteps('1001', '0101')).toThrow(RangeError);
    expect(() => crcSteps('1001', '1')).toThrow(RangeError);
    expect(() => crcSteps('1'.repeat(4097), '1011')).toThrow(RangeError);
  });
});

describe('receiverRemainder', () => {
  it('is all zeros for a valid codeword', () => {
    expect(receiverRemainder('11010011101100100', '1011')).toBe('000');
  });
  it('is the remainder of the received word itself', () => {
    expect(receiverRemainder('11000011101100100', '1011')).toBe('101');
    expect(receiverRemainder('01010010101100100', '1011')).toBe('000');
    expect(receiverRemainder('1001110', '1011')).toBe('000');
    expect(receiverRemainder('1001111', '1011')).toBe('001');
  });
  it('a word shorter than the remainder is the word itself, padded', () => {
    expect(receiverRemainder('1', '1011')).toBe('001');
    expect(receiverRemainder('', '1011')).toBe('000');
  });
  it('throws RangeError for bad input', () => {
    expect(() => receiverRemainder('12', '1011')).toThrow(RangeError);
    expect(() => receiverRemainder('101', '0')).toThrow(RangeError);
  });
});

describe('differingBits', () => {
  it('lists the positions that differ', () => {
    expect(differingBits('1010', '1001')).toEqual([2, 3]);
    expect(differingBits('', '')).toEqual([]);
    expect(differingBits('11', '11')).toEqual([]);
  });
  it('throws RangeError for unequal lengths or bad characters', () => {
    expect(() => differingBits('10', '1')).toThrow(RangeError);
    expect(() => differingBits('1x', '10')).toThrow(RangeError);
  });
});

describe('compareChecks on the try-it message', () => {
  it('the message is 16 bits', () => {
    expect(TRY_MESSAGE).toBe('1011001011100101');
  });

  it('one flipped bit is caught by all three, anywhere', () => {
    for (let i = 0; i < 16; i += 1) {
      expect(compareChecks(TRY_MESSAGE, [i]), `bit ${String(i)}`).toEqual({
        parity: 'caught',
        checksum: 'caught',
        crc: 'caught',
      });
    }
  });

  it('two flips in one byte, two apart: parity misses, checksum and CRC catch', () => {
    expect(compareChecks(TRY_MESSAGE, [2, 4])).toEqual({
      parity: 'missed',
      checksum: 'caught',
      crc: 'caught',
    });
  });

  it('two flips 7 apart slip past parity and this CRC, but not the checksum', () => {
    expect(compareChecks(TRY_MESSAGE, [0, 7])).toEqual({
      parity: 'missed',
      checksum: 'caught',
      crc: 'missed',
    });
    expect(compareChecks(TRY_MESSAGE, [3, 10]).crc).toBe('missed');
  });

  it('adjacent flips: parity misses, CRC catches', () => {
    expect(compareChecks(TRY_MESSAGE, [0, 1])).toEqual({
      parity: 'missed',
      checksum: 'caught',
      crc: 'caught',
    });
  });

  it('three flips: parity catches (odd count)', () => {
    expect(compareChecks(TRY_MESSAGE, [0, 1, 2]).parity).toBe('caught');
  });

  it('exhaustive pairs: parity always misses; CRC misses exactly the 11 pairs 7 or 14 apart', () => {
    let crcMissed = 0;
    for (let i = 0; i < 16; i += 1) {
      for (let j = i + 1; j < 16; j += 1) {
        const r = compareChecks(TRY_MESSAGE, [i, j]);
        expect(r.parity).toBe('missed');
        expect(r.checksum).toBe('caught');
        if (r.crc === 'missed') {
          crcMissed += 1;
          expect(j - i === 7 || j - i === 14).toBe(true);
        }
      }
    }
    expect(crcMissed).toBe(11);
  });

  it('no flips: nothing is different, so nothing is caught', () => {
    expect(compareChecks(TRY_MESSAGE, [])).toEqual({
      parity: 'missed',
      checksum: 'missed',
      crc: 'missed',
    });
  });

  it('the order of the flips does not matter; a bit listed twice is flipped back', () => {
    expect(compareChecks(TRY_MESSAGE, [4, 2])).toEqual(
      compareChecks(TRY_MESSAGE, [2, 4]),
    );
    expect(compareChecks(TRY_MESSAGE, [5, 5])).toEqual(
      compareChecks(TRY_MESSAGE, []),
    );
    expect(compareChecks(TRY_MESSAGE, [5, 5, 3])).toEqual(
      compareChecks(TRY_MESSAGE, [3]),
    );
  });

  it('on a message of two words the checksum can miss (a 1 moved between words)', () => {
    // Words 0x0800 and 0x0000. Flipping bit 4 (1 to 0) and bit 20 (0 to 1)
    // moves the 1 to the same place in the other word: the sum is unchanged.
    const msg = '00001000' + '00000000' + '00000000' + '00000000';
    const r = compareChecks(msg, [4, 20]);
    expect(r.checksum).toBe('missed');
    expect(r.parity).toBe('missed');
  });

  it('throws RangeError for out-of-range or non-integer indexes', () => {
    expect(() => compareChecks(TRY_MESSAGE, [16])).toThrow(RangeError);
    expect(() => compareChecks(TRY_MESSAGE, [-1])).toThrow(RangeError);
    expect(() => compareChecks(TRY_MESSAGE, [1.5])).toThrow(RangeError);
    expect(() => compareChecks(TRY_MESSAGE, [Number.NaN])).toThrow(RangeError);
    expect(() =>
      compareChecks(TRY_MESSAGE, ['1' as unknown as number]),
    ).toThrow(RangeError);
  });

  it('throws RangeError for a message that is not whole bytes of 0s and 1s', () => {
    expect(() => compareChecks('', [])).toThrow(RangeError);
    expect(() => compareChecks('1011', [])).toThrow(RangeError);
    expect(() => compareChecks('1011001a', [])).toThrow(RangeError);
    expect(() => compareChecks('1'.repeat(4104), [])).toThrow(RangeError);
    expect(() => compareChecks(null as unknown as string, [])).toThrow(
      RangeError,
    );
  });

  it('throws RangeError when flipped is not an array or is huge', () => {
    expect(() =>
      compareChecks(TRY_MESSAGE, null as unknown as number[]),
    ).toThrow(RangeError);
    expect(() =>
      compareChecks(TRY_MESSAGE, new Array<number>(5000).fill(0)),
    ).toThrow(RangeError);
  });
});
