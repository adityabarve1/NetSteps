// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isBroadcast, isMulticast, macToBits, parseMac } from '@/netcore/mac';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: '48 bits, written with 12 hex digits',
    wrong: {
      0: '32 bits is the length of an IPv4 address',
      2: 'Six hex digits would be only 24 bits',
      3: '64 bits is longer than a MAC address',
    },
  },
  {
    right: '00-00-5E, the first three octets',
    wrong: {
      0: 'are the number the organisation gave this one adapter',
      1: 'The middle three octets are not a block of their own',
      2: 'only 16 bits',
    },
  },
  {
    right: 'FF-FF-FF-FF-FF-FF',
    wrong: {
      1: 'does not name any receiver',
      2: 'is a multicast address',
      3: 'is an IPv4 address, not a MAC address',
    },
  },
  {
    right:
      'It ignores the frame, because the destination is not its own address',
    wrong: {
      0: 'every computer opened every frame',
      1: 'Forwarding is the job of a switch',
      3: 'does not decide who accepts it',
    },
  },
  {
    right: 'The MAC addresses are replaced, and the IP addresses stay the same',
    wrong: {
      0: 'MAC addresses cannot stay the same',
      2: 'IP addresses are not replaced',
      3: 'Replacing both would lose the destination',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 2.3 quiz', () => {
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
    expect(positions).toEqual([1, 3, 0, 2, 1]);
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
    expect(quiz[1]?.prompt).toContain('00-00-5E-00-53-01');
    expect(quiz[3]?.prompt).toContain('PC3 is on a shared cable');
    expect(quiz[4]?.prompt).toContain('through a router');
  });

  it('q1 agrees with the mac model: 6 octets of 2 digits are 48 bits', () => {
    const mac = parseMac('00-00-5E-00-53-01') ?? '';
    expect(mac.split(':')).toHaveLength(6);
    expect(macToBits(mac)).toHaveLength(48);
    expect(mac.replaceAll(':', '')).toHaveLength(12);
    expect(6 * 2 * 4).toBe(24 + 24);
    expect(3 * 8).toBe(24);
    expect(32).toBe(4 * 8);
  });

  it('q2: the OUI of the example is its first three octets', () => {
    expect((parseMac('00-00-5E-00-53-01') ?? '').slice(0, 8)).toBe('00:00:5e');
  });

  it('q3: the right option is the broadcast address and the others are not', () => {
    const options = quiz[2]?.options ?? [];
    expect(isBroadcast(options[0] ?? '')).toBe(true);
    expect(isBroadcast(options[1] ?? '')).toBe(false);
    expect(isMulticast(options[2] ?? '')).toBe(true);
    expect(isBroadcast(options[2] ?? '')).toBe(false);
    expect(parseMac(options[3] ?? '')).toBeNull();
  });
});
