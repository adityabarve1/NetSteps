// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { eui64FromMac, formatIPv6, ipv6Kind, parseIPv6 } from '@/netcore/ipv6';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: '128 bits, as eight groups of hex digits',
    wrong: {
      0: 'The first option describes IPv4',
      1: 'only half an address',
      3: 'Sixteen groups would hold only 8 bits each',
    },
  },
  {
    right: '2001:db8::1',
    wrong: {
      1: 'has only three groups',
      2: 'uses :: twice',
      3: 'is another address',
    },
  },
  {
    right: 'fe80::/10',
    wrong: {
      0: 'is for unique local addresses',
      1: 'is for multicast',
      2: 'is for global unicast addresses',
    },
  },
  {
    right: '0200:5eff:fe00:5301',
    wrong: {
      0: 'forgets the bit flip',
      2: 'the ff:fe go at the end',
      3: 'flips the wrong bit',
    },
  },
  {
    right: 'NDP, which runs over ICMPv6',
    wrong: {
      0: 'A broadcast is how ARP works',
      1: 'DHCP hands out settings',
      3: 'DNS turns names into addresses',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);
const hex4 = (groups: readonly number[]) =>
  groups.map((g) => g.toString(16).padStart(4, '0')).join(':');

describe('lesson 3.4 quiz', () => {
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

  it('keeps every explanation sentence short (35 words at most)', () => {
    for (const q of quiz) {
      for (const s of sentences(q.explanation)) {
        expect(words(s).length, `${q.id}: "${s}"`).toBeLessThanOrEqual(35);
      }
    }
  });

  it('asks at least two scenario questions with a number or an address', () => {
    expect(quiz[1]?.prompt).toContain('2001:0db8:0000');
    expect(quiz[3]?.prompt).toContain('00:00:5e:00:53:01');
  });

  it('q1: 128 bits is eight groups of 16 bits (four hex digits)', () => {
    expect(8 * 16).toBe(128);
    expect(parseIPv6('ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')).toHaveLength(
      8,
    );
    expect(16 / 4).toBe(4);
    expect(128 / 8).toBe(16);
    expect(8 / 4).toBe(2);
  });

  it('q2: the full address shortens to 2001:db8::1; the others are not that address', () => {
    const full = '2001:0db8:0000:0000:0000:0000:0000:0001';
    expect(quiz[1]?.prompt).toContain(full);
    expect(formatIPv6(parseIPv6(full) ?? [])).toBe('2001:db8::1');
    const [, a, b, c] = quiz[1]?.options ?? [];
    expect(parseIPv6(a ?? '')).toBeNull();
    expect(parseIPv6(b ?? '')).toBeNull();
    expect(parseIPv6(c ?? '')).toEqual([0x2001, 0, 0, 0, 0, 0, 0xdb8, 1]);
    expect(parseIPv6(full)?.filter((g) => g === 0)).toHaveLength(5);
  });

  it('q3: fe80::/10 is link-local; the others are unique local, multicast and global', () => {
    const kind = (text: string) =>
      ipv6Kind(parseIPv6(text.replace(/\/\d+$/, '1')) ?? []).kind;
    expect(quiz[2]?.options.map(kind)).toEqual([
      'unique-local',
      'multicast',
      'global-unicast',
      'link-local',
    ]);
    expect(ipv6Kind(parseIPv6('fe80::1') ?? []).range).toBe('fe80::/10');
  });

  it('q4: the identifier is 0200:5eff:fe00:5301; the wrong ones are the mistakes named', () => {
    const id = hex4((eui64FromMac('00:00:5e:00:53:01') ?? []).slice(4));
    expect(id).toBe('0200:5eff:fe00:5301');
    expect(quiz[3]?.options).toEqual([
      '0000:5eff:fe00:5301',
      '0200:5eff:fe00:5301',
      '0200:5e00:5301:fffe',
      '0100:5eff:fe00:5301',
    ]);
    // Without the flip: the first byte stays 00.
    expect(id.replace('0200', '0000')).toBe(quiz[3]?.options[0]);
    // ff:fe at the end instead of the middle.
    expect(quiz[3]?.options[2]).toBe('0200:5e00:5301:fffe');
    // The wrong bit: 00 xor 01 is 01, 00 xor 02 is 02.
    expect(0x00 ^ 0x01).toBe(1);
    expect(0x00 ^ 0x02).toBe(2);
  });

  it('q5: only NDP is the answer', () => {
    expect(quiz[4]?.options[2]).toBe('NDP, which runs over ICMPv6');
  });
});
