// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildProblems, checkAnswer, createRng } from '@/labs/practice';
import { classifyIPv4, subnetInfo } from '@/netcore/cidr';
import { generateIpv4Problem, PROBLEM_KINDS } from './logic';

const problems = (seed: number, n = 120) =>
  Array.from({ length: n }, (_, i) => generateIpv4Problem(createRng(seed + i)));
const ofKind = (list: ReturnType<typeof problems>, kind: number) =>
  list.filter((p) => p.params.kind === kind);

describe('generateIpv4Problem', () => {
  it('is deterministic per seed', () => {
    for (let s = 0; s < 20; s += 1) {
      expect(generateIpv4Problem(createRng(s))).toEqual(
        generateIpv4Problem(createRng(s)),
      );
    }
  });

  it('makes all four kinds within 200 seeds', () => {
    const kinds = new Set(problems(1, 200).map((p) => p.params.kind));
    expect([...kinds].sort()).toEqual([0, 1, 2, 3]);
    expect(PROBLEM_KINDS).toBe(4);
  });

  it('kind 0: one octet to 8 bits (text answer, leading zeros kept)', () => {
    const list = ofKind(problems(3, 300), 0);
    expect(list.length).toBeGreaterThan(20);
    for (const p of list) {
      const m = /octet number (\d) of ([\d.]+)/.exec(p.prompt);
      const ip = m?.[2] ?? '';
      const which = Number(m?.[1]) - 1;
      const value = Number(ip.split('.')[which]);
      expect(which).toBeGreaterThanOrEqual(0);
      expect(which).toBeLessThanOrEqual(3);
      expect(p.answerText?.format).toBe('bits');
      expect(p.answerText?.value).toBe(value.toString(2).padStart(8, '0'));
      expect(p.answerText?.value).toHaveLength(8);
      expect(p.answer).toBe(value);
      expect(p.tolerance).toBe(0);
      expect(p.explanation).toContain(p.answerText?.value ?? 'missing');
    }
  });

  it('kind 1: 8 bits to a decimal number', () => {
    const list = ofKind(problems(5, 300), 1);
    expect(list.length).toBeGreaterThan(20);
    for (const p of list) {
      const bits = /octet ([01]{8})/.exec(p.prompt)?.[1] ?? '';
      expect(bits).toHaveLength(8);
      expect(p.answer).toBe(parseInt(bits, 2));
      expect(p.answerText).toBeUndefined();
      expect(p.explanation).toContain(String(p.answer));
    }
  });

  it('kind 1: the number runs from 1 to 255 at the two ends of the random range', () => {
    const make = (r: number) => {
      const seq = [0.3, r];
      return generateIpv4Problem(() => seq.shift() ?? 0);
    };
    expect(make(0).answer).toBe(1);
    expect(make(0.999999).answer).toBe(255);
    expect(make(0.999999).prompt).toContain('11111111');
  });

  it('kind 2: the answer equals the scope from classifyIPv4 (0 private, 1 public, 2 special)', () => {
    const list = ofKind(problems(7, 400), 2);
    expect(list.length).toBeGreaterThan(30);
    const seen = new Set<number>();
    const code = { private: 0, public: 1, special: 2 } as const;
    for (const p of list) {
      const ip = /Is ([\d.]+) /.exec(p.prompt)?.[1] ?? '';
      const kind = classifyIPv4(ip);
      expect(kind, ip).not.toBeNull();
      expect(kind?.kind).not.toBe('shared-address-space');
      expect(p.answer).toBe(code[kind?.scope ?? 'special']);
      seen.add(p.answer);
      if (kind?.scope === 'public') {
        expect(p.explanation).toContain('not in any private or special range');
      } else {
        expect(p.explanation).toContain(kind?.range ?? 'missing');
        expect(p.explanation).toContain(kind?.rfc ?? 'missing');
      }
    }
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });

  it('kind 3: how many addresses in a block, from subnetInfo', () => {
    const list = ofKind(problems(9, 300), 3);
    expect(list.length).toBeGreaterThan(20);
    for (const p of list) {
      const block = /addresses are in ([\d./]+)\?/.exec(p.prompt)?.[1] ?? '';
      expect(p.answer).toBe(subnetInfo(block)?.totalAddresses);
      expect(p.answerText).toBeUndefined();
      expect(p.explanation).toContain(
        `2 to the power ${String(subnetInfo(block)?.hostBits)}`,
      );
    }
  });

  it('works through buildProblems and checkAnswer', () => {
    for (let s = 0; s < 40; s += 1) {
      const built = buildProblems(generateIpv4Problem, createRng(s), 5);
      expect(built).not.toBeNull();
      for (const p of built ?? []) {
        const right = p.answerText?.value ?? String(p.answer);
        expect(checkAnswer(p, right).correct, p.id).toBe(true);
        const wrong = p.answerText === undefined ? '-5' : '11111111x';
        expect(checkAnswer(p, wrong).correct).toBe(false);
      }
    }
  });

  it('survives bad generators: NaN, negatives, huge numbers', () => {
    for (const r of [NaN, -1, 5, Infinity, -Infinity, 1, 0, 0.9999999]) {
      const p = generateIpv4Problem(() => r);
      expect(Number.isFinite(p.answer)).toBe(true);
      expect(p.prompt.length).toBeGreaterThan(10);
      expect(p.explanation.length).toBeGreaterThan(20);
    }
  });
});
