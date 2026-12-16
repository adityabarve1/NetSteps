// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildProblems, checkAnswer, createRng } from '@/labs/practice';
import type { Problem } from '@/labs/practice';
import { hostsToPrefix } from '@/netcore/cidr';
import { parseIPv4 } from '@/netcore/ipv4';
import { allocateVlsm } from '@/netcore/vlsm';
import type { VlsmRequest } from '@/netcore/vlsm';
import { VLSM_KINDS, generateVlsmProblem } from './logic';

const problems = (seed: number, n = 300): Problem[] =>
  Array.from({ length: n }, (_, i) => generateVlsmProblem(createRng(seed + i)));
const ofKind = (list: Problem[], kind: number) =>
  list.filter((p) => p.params.kind === kind);

// "A needs 60 hosts, B needs 1 host" read back from the prompt.
function requestsIn(prompt: string): VlsmRequest[] {
  return [...prompt.matchAll(/\b([A-E]) needs (\d[\d,]*) hosts?/g)].map(
    (m) => ({
      name: m[1] ?? '',
      hosts: Number((m[2] ?? '0').replace(/,/g, '')),
    }),
  );
}
const parentIn = (prompt: string) =>
  /(\d+\.\d+\.\d+\.\d+\/\d+)/.exec(prompt)?.[1] ?? '';

describe('generateVlsmProblem', () => {
  it('is deterministic per seed', () => {
    for (let s = 0; s < 40; s += 1) {
      expect(generateVlsmProblem(createRng(s))).toEqual(
        generateVlsmProblem(createRng(s)),
      );
    }
  });

  it('makes all four kinds within 300 seeds', () => {
    const kinds = new Set(problems(1).map((p) => p.params.kind));
    expect([...kinds].sort()).toEqual([0, 1, 2, 3]);
    expect(VLSM_KINDS).toBe(4);
  });

  it('never makes the same kind twice in a row from one random source', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const rng = createRng(seed);
      let last = -1;
      for (let i = 0; i < 60; i += 1) {
        const kind = generateVlsmProblem(rng).params.kind ?? -2;
        expect(kind).not.toBe(last);
        last = kind;
      }
    }
  });

  it('kind 0: the prefix for H hosts, re-derived through hostsToPrefix', () => {
    const list = ofKind(problems(2), 0);
    expect(list.length).toBeGreaterThan(40);
    for (const p of list) {
      const hosts = Number(/hold (\d+) host/.exec(p.prompt)?.[1]);
      expect(p.params.hosts).toBe(hosts);
      expect(p.answer).toBe(hostsToPrefix(hosts));
      expect(p.tolerance).toBe(0);
      expect(p.explanation).toContain(`/${String(p.answer)}`);
      expect(p.explanation).toContain(String(hosts + 2));
      expect(p.explanation).toContain(
        `2 to the power ${String(32 - p.answer)}`,
      );
    }
  });

  it('kind 0 covers the boundaries 62 to 63 and 126 to 127 and the point-to-point 2', () => {
    const byHosts = new Map(
      ofKind(problems(3, 600), 0).map((p) => [p.params.hosts, p.answer]),
    );
    expect(byHosts.get(62)).toBe(26);
    expect(byHosts.get(63)).toBe(25);
    expect(byHosts.get(126)).toBe(25);
    expect(byHosts.get(127)).toBe(24);
    expect(byHosts.get(2)).toBe(30);
  });

  it('kind 1: the second block placed, with three different block sizes', () => {
    const list = ofKind(problems(4), 1);
    expect(list.length).toBeGreaterThan(40);
    for (const p of list) {
      const requests = requestsIn(p.prompt);
      expect(requests).toHaveLength(3);
      const sizes = requests.map((r) => hostsToPrefix(r.hosts));
      expect(new Set(sizes).size).toBe(3);
      const result = allocateVlsm(parentIn(p.prompt), requests);
      const second = result.ok ? result.allocations[1] : undefined;
      expect(second, p.prompt).toBeDefined();
      expect(p.answerText).toEqual({ value: second?.network, format: 'ipv4' });
      expect(p.answer).toBe(parseIPv4(second?.network ?? ''));
      expect(p.explanation).toContain(second?.cidr ?? 'missing');
    }
  });

  it('kind 2: left-over addresses or unneeded usable addresses, both variants', () => {
    const list = ofKind(problems(5), 2);
    const variants = new Set(list.map((p) => p.params.variant));
    expect([...variants].sort()).toEqual([0, 1]);
    for (const p of list) {
      const requests = requestsIn(p.prompt);
      const result = allocateVlsm(parentIn(p.prompt), requests);
      if (!result.ok) throw new Error(p.prompt);
      const used = result.allocations.reduce((s, a) => s + a.size, 0);
      expect(p.answer).toBe(
        p.params.variant === 0 ? 256 - used : result.totalWasted,
      );
      expect(requests.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('kind 3: 1 when the blocks fit, 0 when they do not, and both happen', () => {
    const list = ofKind(problems(6), 3);
    for (const p of list) {
      const result = allocateVlsm(parentIn(p.prompt), requestsIn(p.prompt));
      expect(p.answer, p.prompt).toBe(result.ok ? 1 : 0);
    }
    const yes = list.filter((p) => p.answer === 1).length;
    expect(yes).toBeGreaterThan(15);
    expect(list.length - yes).toBeGreaterThan(15);
  });

  it('every problem is valid, is solved by its own answer text and has a solved explanation', () => {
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
      const list = buildProblems(generateVlsmProblem, bad, 5);
      expect(list).not.toBeNull();
    }
    expect(buildProblems(generateVlsmProblem, createRng(9), 5)).toHaveLength(5);
  });
});
