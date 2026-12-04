// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  checkParity,
  crcCheck,
  flipBit,
  internetChecksum,
  parityBit,
} from '@/netcore/checksum';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: 'Two bits flipped',
    wrong: {
      0: 'One flipped bit makes the count odd',
      1: 'Three flipped bits is an odd number',
      3: 'Five flipped bits is also odd',
    },
  },
  {
    right: '1',
    wrong: {
      1: 'would leave three 1s',
      2: 'is the count of 1s',
      3: 'is the new total, not a bit',
    },
  },
  {
    right: 'No error was found, although rare damage can still slip past',
    wrong: {
      0: 'has it backwards',
      1: 'Nothing is certain',
      2: 'zero fits any length',
    },
  },
  {
    right: 'It does not notice, because the sum is the same in any order',
    wrong: {
      0: 'Moving the bits does not matter to a sum',
      2: 'does not bring back the order',
      3: 'makes no difference to this blind spot',
    },
  },
  {
    right:
      'It drops the frame, and a higher layer such as TCP may send the data again later',
    wrong: {
      0: 'no message for asking the sender to resend',
      1: 'can only detect damage and cannot repair bits',
      3: 'is not handed upward at all',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 2.6 quiz', () => {
  it('has exactly 5 questions with unique ids', () => {
    expect(quiz).toHaveLength(5);
    expect(new Set(quiz.map((q) => q.id)).size).toBe(5);
  });

  it.each(quiz.map((q, i) => [q.id, i] as const))(
    '%s: the right option, 3 or 4 distinct options, and an explanation for each wrong one',
    (_id, i) => {
      const q = quiz[i];
      const key = KEY[i];
      if (q === undefined || key === undefined) throw new Error('missing');
      expect(q.options[q.correctIndex]).toBe(key.right);
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(q.options.length).toBeLessThanOrEqual(4);
      expect(new Set(q.options).size).toBe(q.options.length);
      const wrongIndexes = q.options
        .map((_, j) => j)
        .filter((j) => j !== q.correctIndex);
      expect(Object.keys(key.wrong).map(Number)).toEqual(wrongIndexes);
      for (const phrase of Object.values(key.wrong)) {
        expect(q.explanation).toContain(phrase);
      }
    },
  );

  it('spreads the right answers over the positions', () => {
    const positions = quiz.map((q) => q.correctIndex);
    expect(positions).toEqual([2, 0, 3, 1, 2]);
    positions.slice(1).forEach((p, i) => {
      expect(p).not.toBe(positions[i]);
    });
  });

  it('keeps every explanation sentence short (30 words at most)', () => {
    for (const q of quiz) {
      for (const s of sentences(q.explanation)) {
        expect(words(s).length, `${q.id}: "${s}"`).toBeLessThanOrEqual(30);
      }
    }
  });

  it('asks at least two number or scenario questions', () => {
    expect(quiz[1]?.prompt).toContain('1101000');
    expect(quiz[2]?.prompt).toContain('remainder of 000');
    expect(quiz[3]?.prompt).toContain('Two 16-bit words');
  });

  it('q1: parity misses exactly the even numbers of flips', () => {
    const word = '10110010';
    expect(checkParity(word, 'even')).toBe(true);
    const flipped = (idx: number[]) =>
      idx.reduce((w, i) => flipBit(w, i), word);
    expect(checkParity(flipped([0]), 'even')).toBe(false);
    expect(checkParity(flipped([0, 1]), 'even')).toBe(true);
    expect(checkParity(flipped([0, 1, 2]), 'even')).toBe(false);
    expect(checkParity(flipped([0, 1, 2, 3, 4]), 'even')).toBe(false);
  });

  it('q2: three 1s need a parity bit of 1, and the total is then 4', () => {
    expect(parityBit('1101000', 'even')).toBe(1);
    expect('1101000'.split('1').length - 1).toBe(3);
    expect(checkParity('11010001', 'even')).toBe(true);
    expect(checkParity('11010000', 'even')).toBe(false);
  });

  it('q3: a remainder of zero is also possible for damage (bits 0 and 7 with 1011)', () => {
    const sent = '11010011101100100';
    expect(crcCheck(sent, '1011')).toBe(true);
    const damaged = flipBit(flipBit(sent, 0), 7);
    expect(damaged).not.toBe(sent);
    expect(crcCheck(damaged, '1011')).toBe(true);
    expect(crcCheck(flipBit(sent, 3), '1011')).toBe(false);
  });

  it('q4: swapped words give the same checksum', () => {
    expect(internetChecksum([0x00, 0x01, 0xf2, 0x03])).toBe(
      internetChecksum([0xf2, 0x03, 0x00, 0x01]),
    );
    expect(internetChecksum([0x00, 0x01, 0xf2, 0x03])).toBe(0x0dfb);
  });
});
