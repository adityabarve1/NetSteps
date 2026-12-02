// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { encapsulate } from '@/netcore/encapsulation';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: '246 bytes',
    wrong: {
      0: '228 bytes stops at the IPv4 packet',
      1: '242 bytes leaves out the 4-byte check value',
      3: '258 bytes uses a 20-byte TCP header',
    },
  },
  {
    right: 'The Ethernet header, added last by the link layer',
    wrong: {
      1: 'The IPv4 header sits inside the frame',
      2: 'The TCP header sits inside the IPv4 packet',
      3: 'The HTTP header is added first',
    },
  },
  {
    right: 'Ethernet, then IPv4, then TCP',
    wrong: {
      0: 'is the order PC1 added them in',
      1: 'cannot be reached until the Ethernet header is removed',
      2: 'do not come off together',
    },
  },
  {
    right: 'The link layer adds it at the end, as a trailer',
    wrong: {
      0: 'goes in front, with the MAC addresses',
      2: 'adds only a header',
      3: 'sits in its header',
    },
  },
  {
    right: 'It adds 8 bytes of padding, so the frame is 64 bytes',
    wrong: {
      0: 'is 14 + 38 + 4',
      1: 'does not refuse a small packet',
      3: 'forgets that the header and check value',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 2.2 quiz', () => {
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
    expect(quiz[0]?.prompt).toContain('200-byte message');
    expect(quiz[4]?.prompt).toContain('10-byte message');
    expect(quiz[2]?.prompt).toContain('arrives at PC2');
  });

  it('q1 agrees with the size model: 200 bytes of UDP is a 246-byte frame', () => {
    const layers = encapsulate(200, 'udp');
    expect(layers[3]?.totalBytes).toBe(246);
    expect(layers[3]?.totalBytes).toBe(
      200 +
        (layers[1]?.headerBytes ?? 0) +
        (layers[2]?.headerBytes ?? 0) +
        (layers[3]?.headerBytes ?? 0) +
        (layers[3]?.trailerBytes ?? 0),
    );
    // The wrong options are the three typical slips.
    expect(layers[2]?.totalBytes).toBe(228);
    expect((layers[3]?.totalBytes ?? 0) - 4).toBe(242);
    expect(encapsulate(200, 'tcp')[3]?.totalBytes).toBe(258);
  });

  it('q5 agrees with the size model: 10 bytes of UDP is a 38-byte packet, 8 padding, 64-byte frame', () => {
    const layers = encapsulate(10, 'udp');
    expect(layers[2]?.totalBytes).toBe(38);
    expect(layers[3]?.paddingBytes).toBe(8);
    expect(layers[3]?.totalBytes).toBe(64);
    expect(14 + 38 + 4).toBe(56);
    expect(64 - 38).toBe(26);
    expect(quiz[4]?.prompt).toContain('38 bytes');
  });

  it('the wrapping and unwrapping questions agree with the layer order', () => {
    const layers = encapsulate(100, 'tcp').map((l) => l.layer);
    expect(layers).toEqual(['application', 'transport', 'internet', 'link']);
    expect(quiz[1]?.options[quiz[1].correctIndex]).toMatch(
      /^The Ethernet header/,
    );
    expect(quiz[2]?.options[quiz[2].correctIndex]).toMatch(
      /^Ethernet, then IPv4/,
    );
  });
});
