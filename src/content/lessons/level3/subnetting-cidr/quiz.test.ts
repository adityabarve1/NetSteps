// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { maskToPrefix, splitSubnet, subnetInfo } from '@/netcore/cidr';
import { parseIPv4 } from '@/netcore/ipv4';
import { sameNetwork, subnetQuestion } from './logic';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: '62',
    wrong: {
      0: 'The number 64 forgets to remove those two',
      2: 'The number 30 is the count for a /27',
      3: 'The number 126 is the count for a /25',
    },
  },
  {
    right: '172.16.32.0',
    wrong: {
      0: 'only clears the last number',
      1: 'is what a /21 gives',
      2: 'is what a /16 gives',
    },
  },
  {
    right: '255.255.240.0',
    wrong: {
      1: 'so it is a /21',
      2: 'so it is a /28',
      3: 'so it is a /12',
    },
  },
  {
    right:
      'It sends to the default gateway, because 10 lies in 0 to 127 and 200 lies in 128 to 255',
    wrong: {
      0: 'Matching first numbers do not make the same network',
      1: 'The distance between the last numbers plays no part',
    },
  },
  {
    right: '8',
    wrong: {
      0: 'Four subnets would be /26',
      2: 'Sixteen would be /28',
      3: 'Thirty-two would be /29',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 3.2 quiz', () => {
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

  it('keeps every explanation sentence short (35 words at most)', () => {
    for (const q of quiz) {
      for (const s of sentences(q.explanation)) {
        expect(words(s).length, `${q.id}: "${s}"`).toBeLessThanOrEqual(35);
      }
    }
  });

  it('asks at least two number or scenario questions', () => {
    expect(quiz[1]?.prompt).toContain('172.16.45.200/20');
    expect(quiz[3]?.prompt).toContain('192.168.1.200');
    expect(quiz[4]?.prompt).toContain('/27');
  });

  it('q1: a /26 has 62 usable hosts; 64, 30 and 126 belong to other prefixes', () => {
    expect(subnetInfo('10.0.0.0/26')?.usableHosts).toBe(62);
    expect(subnetInfo('10.0.0.0/26')?.totalAddresses).toBe(64);
    expect(subnetInfo('10.0.0.0/27')?.usableHosts).toBe(30);
    expect(subnetInfo('10.0.0.0/25')?.usableHosts).toBe(126);
  });

  it('q2: 172.16.45.200/20 is in 172.16.32.0; the wrong networks are the /24, /21 and /16 answers', () => {
    const q = quiz[1];
    const asked = '172.16.45.200';
    const network = (p: number) =>
      subnetInfo(`${asked}/${String(p)}`)?.network ?? '';
    expect(network(20)).toBe(q?.options[q.correctIndex]);
    expect(network(24)).toBe('172.16.45.0');
    expect(network(21)).toBe('172.16.40.0');
    expect(network(16)).toBe('172.16.0.0');
    expect(q?.options).toEqual([
      network(24),
      network(21),
      network(16),
      network(20),
    ]);
    expect(subnetQuestion(`${asked}/20`)?.magicNumber).toBe(16);
    expect(subnetInfo('172.16.45.200/20')?.mask).toBe('255.255.240.0');
  });

  it('q3: only 255.255.240.0 is a /20; the others are /21, /28 and /12', () => {
    const prefixes = (quiz[2]?.options ?? []).map((m) =>
      maskToPrefix(parseIPv4(m) ?? 0),
    );
    expect(prefixes).toEqual([20, 21, 28, 12]);
  });

  it('q4: .10 and .200 are different networks under 255.255.255.128 and the same under /24', () => {
    expect(maskToPrefix(parseIPv4('255.255.255.128') ?? 0)).toBe(25);
    expect(sameNetwork('192.168.1.10', '192.168.1.200', 25)).toBe(false);
    expect(sameNetwork('192.168.1.10', '192.168.1.200', 24)).toBe(true);
    expect(subnetInfo('192.168.1.10/25')?.network).toBe('192.168.1.0');
    expect(subnetInfo('192.168.1.200/25')?.network).toBe('192.168.1.128');
  });

  it('q5: eight /27 subnets fit in a /24; four is /26, sixteen /28, thirty-two /29', () => {
    const count = (p: number) => splitSubnet('10.0.0.0/24', p)?.length;
    expect(count(27)).toBe(8);
    expect(count(26)).toBe(4);
    expect(count(28)).toBe(16);
    expect(count(29)).toBe(32);
    expect(subnetInfo('10.0.0.0/27')?.totalAddresses).toBe(32);
  });
});
