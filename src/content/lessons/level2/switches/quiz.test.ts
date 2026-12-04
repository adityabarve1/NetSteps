// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { frameTimeMicroseconds, trySend, initialTry } from './logic';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: 'The source address of the frame, with port 4',
    wrong: {
      0: 'The destination only says where the sender wants to go',
      1: 'does not read IP addresses at all',
      3: 'not only from replies',
    },
  },
  {
    right: 'Ports 2, 3 and 4',
    wrong: {
      1: 'Port 2 only would need a row for PC2',
      2: 'would leave out port 2',
      3: 'Dropping is for a destination on the arrival port',
    },
  },
  {
    right: 'It floods the frame, because the row for PC2 was forgotten',
    wrong: {
      0: 'Rows do expire',
      1: 'never drops an unknown destination',
      2: 'does not ask anyone anything',
    },
  },
  {
    right: 'All nine of the other computers',
    wrong: {
      0: 'does not block broadcasts',
      2: 'does not need a table row for a broadcast',
      3: 'never picks a nearest port',
    },
  },
  {
    right: '100 microseconds',
    wrong: {
      0: 'at 1 Gbps',
      1: 'forgetting that each byte is 8 bits',
      3: 'at 10 Mbps',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 2.4 quiz', () => {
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
    expect(quiz[1]?.prompt).toContain('Switch1 has four ports');
    expect(quiz[2]?.prompt).toContain('ten minutes ago');
    expect(quiz[3]?.prompt).toContain('Ten computers');
    expect(quiz[4]?.prompt).toContain('1,250 bytes');
  });

  it('q2: the try-it model floods to ports 2, 3 and 4 in the same situation', () => {
    let s = trySend(initialTry('switch'), 'PC1', 'PC3').state;
    s = trySend(s, 'PC3', 'PC1').state;
    const r = trySend(s, 'PC1', 'PC2');
    expect(r.action).toBe('flood');
    expect(r.ports).toEqual([2, 3, 4]);
  });

  it('q4: counts agree, ten computers leave nine others', () => {
    expect(10 - 1).toBe(9);
    expect(quiz[3]?.options[1]).toContain('nine');
  });

  it('q5: 1,250 bytes at 100 Mbps is 100 microseconds, and each wrong option has its own cause', () => {
    expect(frameTimeMicroseconds(1250, 1e8)).toBeCloseTo(100, 9);
    expect(frameTimeMicroseconds(1250, 1e9)).toBeCloseTo(10, 9);
    expect(frameTimeMicroseconds(1250, 1e7)).toBeCloseTo(1000, 9);
    expect((1250 / 1e8) * 1e6).toBeCloseTo(12.5, 9);
  });
});
