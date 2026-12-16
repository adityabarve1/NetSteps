// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildProblems, checkAnswer, createRng } from '@/labs/practice';
import type { Problem } from '@/labs/practice';
import { formatIPv6, ipv6Kind, parseIPv6, subnetsInside } from '@/netcore/ipv6';
import { IPV6_KINDS, generateIpv6Problem } from './logic';

const problems = (seed: number, n = 300): Problem[] =>
  Array.from({ length: n }, (_, i) => generateIpv6Problem(createRng(seed + i)));
const ofKind = (list: Problem[], kind: number) =>
  list.filter((p) => p.params.kind === kind);

describe('generateIpv6Problem', () => {
  it('is deterministic per seed', () => {
    for (let s = 0; s < 40; s += 1) {
      expect(generateIpv6Problem(createRng(s))).toEqual(
        generateIpv6Problem(createRng(s)),
      );
    }
  });

  it('makes all four kinds within 300 seeds', () => {
    const kinds = new Set(problems(1).map((p) => p.params.kind));
    expect([...kinds].sort()).toEqual([0, 1, 2, 3]);
    expect(IPV6_KINDS).toBe(4);
  });

  it('never makes the same kind twice in a row from one random source', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const rng = createRng(seed);
      let last = -1;
      for (let i = 0; i < 60; i += 1) {
        const kind = generateIpv6Problem(rng).params.kind ?? -2;
        expect(kind).not.toBe(last);
        last = kind;
      }
    }
  });

  it('kind 0: shorten a full address; the answer is the RFC 5952 form of the printed one', () => {
    const list = ofKind(problems(2), 0);
    expect(list.length).toBeGreaterThan(40);
    for (const p of list) {
      const printed = /\b((?:[0-9a-f]{4}:){7}[0-9a-f]{4})\b/.exec(
        p.prompt,
      )?.[1];
      const groups = parseIPv6(printed ?? '');
      expect(groups, p.prompt).not.toBeNull();
      const want = formatIPv6(groups ?? []);
      expect(p.answerText).toEqual({ value: want, format: 'ipv6' });
      expect(p.answer).toBe(0);
      expect(want).toContain('::');
      expect(p.explanation).toContain(want);
      expect(checkAnswer(p, want).correct).toBe(true);
      // The shared checker compares addresses by value, so the full form is
      // also accepted; the lab text tells the learner to shorten it.
      expect(checkAnswer(p, '2001:db8::2').correct).toBe(false);
    }
  });

  it('kind 0 sometimes has two runs of zeros, so the tie and longest rules are tested', () => {
    const texts = ofKind(problems(3, 600), 0).map((p) => p.answerText?.value);
    expect(texts.some((t) => /(^|:)0(:|$)/.test(t ?? ''))).toBe(true);
  });

  it('kind 1: how many zero groups :: stands for, counted from the parsed address', () => {
    const list = ofKind(problems(4), 1);
    expect(list.length).toBeGreaterThan(40);
    const seen = new Set<number>();
    for (const p of list) {
      const shown = /address ([0-9a-f:]+), how/.exec(p.prompt)?.[1] ?? '';
      const groups = parseIPv6(shown);
      expect(groups, p.prompt).not.toBeNull();
      expect(p.answer).toBe((groups ?? []).filter((g) => g === 0).length);
      expect(formatIPv6(groups ?? [])).toBe(shown);
      expect(p.answerText).toBeUndefined();
      expect(p.tolerance).toBe(0);
      seen.add(p.answer);
    }
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...seen)).toBeLessThanOrEqual(7);
    expect(seen.size).toBeGreaterThanOrEqual(5);
  });

  it('kind 2: the type number follows ipv6Kind and the printed key', () => {
    const list = ofKind(problems(5), 2);
    expect(list.length).toBeGreaterThan(40);
    const answers = new Set<number>();
    for (const p of list) {
      expect(p.prompt).toContain('0 = link-local');
      expect(p.prompt).toContain('1 = unique local');
      expect(p.prompt).toContain('2 = global unicast');
      expect(p.prompt).toContain('3 = multicast');
      const shown = /address ([0-9a-f:]+) /.exec(p.prompt)?.[1] ?? '';
      const groups = parseIPv6(shown);
      expect(groups, p.prompt).not.toBeNull();
      const kind = ipv6Kind(groups ?? []).kind;
      const want =
        kind === 'link-local'
          ? 0
          : kind === 'unique-local'
            ? 1
            : kind === 'multicast'
              ? 3
              : 2;
      expect([
        'link-local',
        'unique-local',
        'multicast',
        'documentation',
      ]).toContain(kind);
      expect(p.answer).toBe(want);
      answers.add(p.answer);
    }
    expect([...answers].sort()).toEqual([0, 1, 2, 3]);
  });

  it('kind 3: /64 subnets in a /48 (65536) or a /56 (256), from subnetsInside', () => {
    const list = ofKind(problems(6), 3);
    const sizes = new Set<number>();
    for (const p of list) {
      const outer = Number(/inside a \/(\d+)\?/.exec(p.prompt)?.[1]);
      expect([48, 56]).toContain(outer);
      expect(p.answer).toBe(Number(subnetsInside(outer, 64)));
      expect(p.explanation).toContain(String(64 - outer));
      sizes.add(p.answer);
    }
    expect([...sizes].sort((a, b) => a - b)).toEqual([256, 65536]);
  });

  it('every problem is solved by its own answer and has a worked explanation', () => {
    for (const p of problems(7)) {
      const typed = p.answerText?.value ?? String(p.answer);
      expect(checkAnswer(p, typed).correct, p.prompt).toBe(true);
      expect(p.explanation.length).toBeGreaterThan(20);
    }
  });

  it('survives a hostile random source and buildProblems accepts it', () => {
    for (const bad of [
      () => 0,
      () => 0.999999999,
      () => Number.NaN,
      () => -3,
      () => Infinity,
    ]) {
      expect(buildProblems(generateIpv6Problem, bad, 5)).not.toBeNull();
    }
    expect(buildProblems(generateIpv6Problem, createRng(9), 5)).toHaveLength(5);
  });
});
