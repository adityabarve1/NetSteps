// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  buildProblems,
  checkAnswer,
  createRng,
  isValidProblem,
} from '@/labs/practice';
import type { Problem } from '@/labs/practice';
import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import { lookupRoute, type RouteEntry } from '@/netcore/routing';
import { ROUTE_KINDS, generateRouteProblem } from './logic';

const problems = (seed: number, n = 300): Problem[] =>
  Array.from({ length: n }, (_, i) =>
    generateRouteProblem(createRng(seed + i)),
  );
const ofKind = (list: Problem[], kind: number) =>
  list.filter((p) => p.params.kind === kind);

// "Row 1: 10.1.2.0/24 via 192.168.1.4" read back from the prompt.
function rowsIn(prompt: string): RouteEntry[] {
  return [
    ...prompt.matchAll(
      /Row (\d+): (\d+\.\d+\.\d+\.\d+)\/(\d+) via (\d+\.\d+\.\d+\.\d+)/g,
    ),
  ].map((m) => ({
    dest: parseIPv4(m[2] ?? '') ?? 0,
    prefix: Number(m[3]),
    nextHop: parseIPv4(m[4] ?? ''),
    port: 1,
    source: 'static' as const,
    metric: 1,
  }));
}
const packetIn = (prompt: string) =>
  parseIPv4(/packet for (\d+\.\d+\.\d+\.\d+)/.exec(prompt)?.[1] ?? '') ?? -1;

describe('generateRouteProblem', () => {
  it('is deterministic per seed', () => {
    for (let s = 0; s < 40; s += 1) {
      expect(generateRouteProblem(createRng(s))).toEqual(
        generateRouteProblem(createRng(s)),
      );
    }
  });

  it('makes all three kinds within 300 seeds', () => {
    const kinds = new Set(problems(1).map((p) => p.params.kind));
    expect([...kinds].sort()).toEqual([0, 1, 2]);
    expect(ROUTE_KINDS).toBe(3);
  });

  it('never makes the same kind twice in a row from one random source', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const rng = createRng(seed);
      let last = -1;
      for (let i = 0; i < 60; i += 1) {
        const kind = generateRouteProblem(rng).params.kind ?? -2;
        expect(kind).not.toBe(last);
        last = kind;
      }
    }
  });

  it('every problem is valid, and its tables have 4 to 6 distinct rows', () => {
    for (const p of problems(3)) {
      expect(isValidProblem(p), p.id).toBe(true);
      const rows = rowsIn(p.prompt);
      expect(rows.length).toBeGreaterThanOrEqual(4);
      expect(rows.length).toBeLessThanOrEqual(6);
      const keys = rows.map((r) => `${String(r.dest)}/${String(r.prefix)}`);
      expect(new Set(keys).size).toBe(rows.length);
    }
  });

  it('rows are printed longest prefix first and every dest is aligned to its prefix', () => {
    for (const p of problems(4, 100)) {
      const rows = rowsIn(p.prompt);
      for (let i = 1; i < rows.length; i += 1) {
        expect(rows[i - 1]?.prefix ?? 0).toBeGreaterThanOrEqual(
          rows[i]?.prefix ?? 0,
        );
      }
      for (const r of rows) {
        const mask = r.prefix === 0 ? 0 : (0xffffffff << (32 - r.prefix)) >>> 0;
        expect((r.dest & mask) >>> 0).toBe(r.dest);
      }
    }
  });

  it('kind 0: the answer is the printed row lookupRoute picks (0 when none)', () => {
    const list = ofKind(problems(5), 0);
    expect(list.length).toBeGreaterThan(60);
    for (const p of list) {
      const rows = rowsIn(p.prompt);
      const best = lookupRoute(rows, packetIn(p.prompt));
      const expected = best === null ? 0 : rows.indexOf(best) + 1;
      expect(p.answer, p.prompt).toBe(expected);
      expect(p.tolerance).toBe(0);
    }
    expect(list.some((p) => p.answer === 0)).toBe(true);
    expect(list.some((p) => p.answer > 1)).toBe(true);
  });

  it('kind 1: the answer is the next hop of the winning row, as an address', () => {
    const list = ofKind(problems(6), 1);
    expect(list.length).toBeGreaterThan(60);
    for (const p of list) {
      const rows = rowsIn(p.prompt);
      const best = lookupRoute(rows, packetIn(p.prompt));
      expect(best, p.prompt).not.toBeNull();
      expect(p.answerText?.format).toBe('ipv4');
      expect(p.answerText?.value).toBe(formatIPv4(best?.nextHop ?? 0));
      expect(p.answer).toBe(best?.nextHop);
    }
  });

  it('kind 2: 1 for forwarded, 0 for dropped, both happen', () => {
    const list = ofKind(problems(7), 2);
    expect(list.length).toBeGreaterThan(60);
    for (const p of list) {
      const rows = rowsIn(p.prompt);
      const best = lookupRoute(rows, packetIn(p.prompt));
      expect(p.answer, p.prompt).toBe(best === null ? 0 : 1);
    }
    expect(list.some((p) => p.answer === 0)).toBe(true);
    expect(list.some((p) => p.answer === 1)).toBe(true);
  });

  it('the explanation names the winning row, or says nothing matches', () => {
    for (const p of problems(8, 120)) {
      const rows = rowsIn(p.prompt);
      const best = lookupRoute(rows, packetIn(p.prompt));
      if (best === null) {
        expect(p.explanation).toContain('No row matches');
      } else {
        expect(p.explanation).toContain(
          `${formatIPv4(best.dest)}/${String(best.prefix)}`,
        );
      }
    }
  });

  it('the right answer checks as correct, a wrong one does not', () => {
    for (const p of problems(9, 60)) {
      const right = p.answerText?.value ?? String(p.answer);
      expect(checkAnswer(p, right).correct, p.id).toBe(true);
      expect(checkAnswer(p, 'no idea').correct).toBe(false);
    }
  });

  it('survives a hostile random source and builds five problems in a session', () => {
    for (const bad of [() => NaN, () => -1, () => 2, () => Infinity, () => 0]) {
      expect(isValidProblem(generateRouteProblem(bad))).toBe(true);
    }
    const built = buildProblems(generateRouteProblem, createRng(11), 5);
    expect(built).not.toBeNull();
    expect(built).toHaveLength(5);
  });
});
