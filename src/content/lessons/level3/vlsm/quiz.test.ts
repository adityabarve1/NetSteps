// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { hostsToPrefix, overlaps, subnetInfo } from '@/netcore/cidr';
import { allocateVlsm, fixedLengthPlan } from '@/netcore/vlsm';
import { PLAN_EXAMPLE, PLAN_PARENT } from './logic';
import { quiz } from './quiz';

// For each question: the text of the right option, and for every WRONG
// option a phrase the explanation must use to say why it is wrong.
const KEY: { right: string; wrong: Record<number, string> }[] = [
  {
    right: '/26',
    wrong: {
      0: 'A /25 has 126, which fits but is bigger than needed',
      2: 'A /27 has only 30 usable hosts',
      3: 'A /28 has only 14',
    },
  },
  {
    right:
      'The network address and the broadcast address are not given to devices',
    wrong: {
      1: 'The 2 is not growth room',
      2: 'Most subnets do not have two routers',
    },
  },
  {
    right: '192.168.10.128/26',
    wrong: {
      0: 'would sit inside the Office block',
      1: 'if the small Lab block went first',
      2: 'would overlap the Lab block',
    },
  },
  {
    right: '192.168.10.0/25 and 192.168.10.64/26',
    wrong: {
      0: 'sit side by side',
      1: 'one ends at .191 and the other starts at .192',
      3: 'one ends at .127 and the other starts at .128',
    },
  },
  {
    right: '248',
    wrong: {
      0: 'what six equal /25 blocks would take',
      2: 'only adds up the hosts asked for',
      3: 'is the whole /24',
    },
  },
];

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);
const words = (sentence: string) => sentence.split(/\s+/).filter(Boolean);
const cidrOf = (text: string) =>
  /(\d+\.\d+\.\d+\.\d+\/\d+)/.exec(text)?.[1] ?? '';

describe('lesson 3.3 quiz', () => {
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
    expect(positions).toEqual([1, 0, 3, 2, 1]);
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
    expect(quiz[0]?.prompt).toContain('50 hosts');
    expect(quiz[2]?.prompt).toContain('192.168.10.0/24');
    expect(quiz[4]?.prompt).toContain('100, 50, 25, 10, 2 and 2');
  });

  it('q1: 50 hosts need a /26 (62 usable); /27 has 30, /25 has 126, /28 has 14', () => {
    expect(hostsToPrefix(50)).toBe(26);
    const usable = (p: number) =>
      subnetInfo(`10.0.0.0/${String(p)}`)?.usableHosts;
    expect(usable(26)).toBe(62);
    expect(usable(27)).toBe(30);
    expect(usable(25)).toBe(126);
    expect(usable(28)).toBe(14);
    expect(quiz[0]?.options).toEqual(['/25', '/26', '/27', '/28']);
  });

  it('q3: largest first puts Guests at .128/26; smallest first would give .64/26; Lab is .192/28', () => {
    const lab = { name: 'Lab', hosts: 10 };
    const office = { name: 'Office', hosts: 100 };
    const guests = { name: 'Guests', hosts: 50 };
    const plan = allocateVlsm(PLAN_PARENT, [lab, office, guests]);
    if (!plan.ok) throw new Error('must fit');
    const by = (n: string) => plan.allocations.find((a) => a.name === n)?.cidr;
    expect(by('Office')).toBe('192.168.10.0/25');
    expect(by('Guests')).toBe('192.168.10.128/26');
    expect(by('Lab')).toBe('192.168.10.192/28');
    // Smallest first: Lab, then Guests, then Office.
    const lab1 = allocateVlsm(PLAN_PARENT, [lab]);
    expect(lab1.ok && lab1.allocations[0]?.broadcast).toBe('192.168.10.15');
    const guests2 = allocateVlsm('192.168.10.64/26', [guests]);
    expect(guests2.ok && guests2.allocations[0]?.cidr).toBe('192.168.10.64/26');
    // The wrong options:
    expect(overlaps('192.168.10.0/26', by('Office') ?? '')).toBe(true);
    expect(overlaps('192.168.10.192/26', by('Lab') ?? '')).toBe(true);
    expect(quiz[2]?.options.includes(by('Guests') ?? 'x')).toBe(true);
  });

  it('q4: only the /25 and the /26 inside it overlap', () => {
    const pairs = (quiz[3]?.options ?? []).map((o) => o.split(' and '));
    const flags = pairs.map(([a, b]) => overlaps(a ?? '', b ?? ''));
    expect(flags).toEqual([false, false, true, false]);
    expect(subnetInfo('192.168.10.0/25')?.broadcast).toBe('192.168.10.127');
    expect(subnetInfo('192.168.10.0/26')?.broadcast).toBe('192.168.10.63');
    expect(subnetInfo('192.168.10.128/26')?.broadcast).toBe('192.168.10.191');
    expect(subnetInfo('192.168.10.96/27')?.broadcast).toBe('192.168.10.127');
    expect(cidrOf(quiz[3]?.options[2] ?? '')).toBe('192.168.10.0/25');
  });

  it('q5: the six blocks use 248; 189 is the hosts; 768 is six /25s; 256 is the /24', () => {
    const plan = allocateVlsm(PLAN_PARENT, PLAN_EXAMPLE);
    if (!plan.ok) throw new Error('must fit');
    expect(plan.allocations.reduce((s, a) => s + a.size, 0)).toBe(248);
    expect(PLAN_EXAMPLE.reduce((s, r) => s + r.hosts, 0)).toBe(189);
    const fixed = fixedLengthPlan(PLAN_PARENT, PLAN_EXAMPLE);
    expect(2 ** (32 - (fixed?.prefix ?? 0)) * (fixed?.subnetsNeeded ?? 0)).toBe(
      768,
    );
    expect(subnetInfo(PLAN_PARENT)?.totalAddresses).toBe(256);
    expect(quiz[4]?.options).toEqual(['768', '248', '189', '256']);
  });
});
