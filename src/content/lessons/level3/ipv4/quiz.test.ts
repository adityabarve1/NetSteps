// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { classifyIPv4, subnetInfo } from '@/netcore/cidr';
import { addressBits } from './logic';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: 'About 4.3 billion, which is 2 to the power 32',
    wrong: {
      0: 'Adding the four numbers gives 1,024',
      2: 'Exactly 4 billion is a rounded-down figure',
      3: 'About 65,000 is the count for 16 bits',
    },
  },
  {
    right: '42',
    wrong: {
      0: 'only counts how many 1s there are',
      1: 'comes from reading the bits from the right',
      3: 'is the value of 10101010',
    },
  },
  {
    right: '172.31.255.254',
    wrong: {
      1: 'is one step past the end of that block',
      2: 'is shared address space (RFC 6598)',
      3: 'is outside 192.168.0.0/16',
    },
  },
  {
    right: 'It found no DHCP server and gave itself a link-local address',
    wrong: {
      0: 'A router pool hands out private addresses',
      1: 'Loopback is 127.0.0.0/8',
      2: 'A link-local address is not public',
    },
  },
  {
    right:
      'An address belongs to a network connection, so it can change when the device joins another network',
    wrong: {
      0: 'A laptop is not faulty',
      2: 'No one owns 192.168.1.0',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

describe('lesson 3.1 quiz', () => {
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
    expect(positions).toEqual([1, 2, 0, 3, 1]);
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
    expect(quiz[1]?.prompt).toContain('00101010');
    expect(quiz[3]?.prompt).toContain('169.254.37.8');
    expect(quiz[4]?.prompt).toContain('192.168.1.23');
  });

  it('q1: 2 to the power 32, and the other figures really differ', () => {
    expect(2 ** 32).toBe(4294967296);
    expect(quiz[0]?.explanation).toContain('4,294,967,296');
    expect(2 ** 32).not.toBe(4_000_000_000);
    expect(4 * 256).toBe(1024);
    expect(2 ** 16).toBe(65536);
  });

  it('q2: 00101010 is 42, and the wrong numbers come from the mistakes named', () => {
    const bits = '00101010';
    expect(parseInt(bits, 2)).toBe(42);
    expect(bits.split('1').length - 1).toBe(3);
    expect(parseInt(Array.from(bits).reverse().join(''), 2)).toBe(84);
    expect(parseInt('10101010', 2)).toBe(170);
    expect(addressBits('10.0.0.42')?.octets[3]?.bits).toBe(bits);
  });

  it('q3: only 172.31.255.254 is private (RFC 1918), checked by cidr.ts', () => {
    const q = quiz[2];
    const kinds = (q?.options ?? []).map((ip) => classifyIPv4(ip));
    expect(kinds.map((k) => k?.scope)).toEqual([
      'private',
      'public',
      'private',
      'public',
    ]);
    expect(kinds[0]?.rfc).toBe('RFC 1918');
    expect(kinds[2]?.kind).toBe('shared-address-space');
    expect(kinds[2]?.rfc).toBe('RFC 6598');
    expect(subnetInfo('172.16.0.0/12')?.lastHost).toBe('172.31.255.254');
    expect(subnetInfo('172.16.0.0/12')?.broadcast).toBe('172.31.255.255');
  });

  it('q4: 169.254.37.8 is link-local, and loopback is the 127 block', () => {
    expect(classifyIPv4('169.254.37.8')?.kind).toBe('link-local');
    expect(classifyIPv4('127.0.0.1')?.range).toBe('127.0.0.0/8');
    expect(classifyIPv4('169.254.37.8')?.scope).not.toBe('public');
  });

  it('q5: both addresses are private, so neither is public', () => {
    expect(classifyIPv4('192.168.1.23')?.scope).toBe('private');
    expect(classifyIPv4('10.20.4.9')?.scope).toBe('private');
  });
});
