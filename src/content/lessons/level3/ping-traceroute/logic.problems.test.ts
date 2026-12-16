// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createRng, isValidProblem } from '@/labs/practice';
import type { Problem } from '@/labs/practice';
import { emptyLanState } from '@/netcore/lan';
import { runCommand } from '@/netcore/terminal';
import { traceRoute } from '@/netcore/traceroute';
import { chainNet, TARGET } from './labNet';
import { generateTraceProblem, readTrace, TRACE_KINDS } from './logic';

const problems = (seed: number, n = 300): Problem[] =>
  Array.from({ length: n }, (_, i) =>
    generateTraceProblem(createRng(seed + i)),
  );
const ofKind = (list: Problem[], kind: number) =>
  list.filter((p) => p.params.kind === kind);

/** The chain behind a problem, rebuilt from its parameters. */
function chainOf(p: Problem) {
  const silent = p.params.silent ?? 0;
  return chainNet(p.params.count ?? 2, silent === 0 ? {} : { silent });
}

describe('generateTraceProblem', () => {
  it('is deterministic per seed', () => {
    for (let s = 0; s < 40; s += 1) {
      expect(generateTraceProblem(createRng(s))).toEqual(
        generateTraceProblem(createRng(s)),
      );
    }
  });

  it('makes all three kinds, with 2 to 5 routers, within 300 seeds', () => {
    const list = problems(1);
    expect(new Set(list.map((p) => p.params.kind))).toEqual(new Set([0, 1, 2]));
    expect(TRACE_KINDS).toBe(3);
    const counts = new Set(list.map((p) => p.params.count));
    expect([...counts].sort()).toEqual([2, 3, 4, 5]);
  });

  it('never makes the same kind twice in a row from one random source', () => {
    for (let seed = 0; seed < 30; seed += 1) {
      const rng = createRng(seed);
      let last = -1;
      for (let i = 0; i < 60; i += 1) {
        const kind = generateTraceProblem(rng).params.kind ?? -2;
        expect(kind).not.toBe(last);
        last = kind;
      }
    }
  });

  it('every problem is valid with a whole-number answer and no tolerance', () => {
    for (const p of problems(3)) {
      expect(isValidProblem(p), p.id).toBe(true);
      expect(Number.isInteger(p.answer), p.id).toBe(true);
      expect(p.tolerance).toBe(0);
    }
  });

  it('kind 0: the answer is the number of routers, re-derived from traceRoute', () => {
    const list = ofKind(problems(5), 0);
    expect(list.length).toBeGreaterThan(40);
    for (const p of list) {
      const t = traceRoute(chainOf(p), emptyLanState(), 'pc1', TARGET, {
        probes: 1,
      });
      expect(t.outcome).toBe('reached');
      expect(p.answer).toBe(t.rows.length - 1);
      expect(p.answer).toBe(p.params.count);
    }
  });

  it('kind 1: the answer is the row where the destination answered', () => {
    const list = ofKind(problems(7), 1);
    expect(list.length).toBeGreaterThan(40);
    for (const p of list) {
      const t = traceRoute(chainOf(p), emptyLanState(), 'pc1', TARGET, {
        probes: 1,
      });
      const last = t.rows.at(-1);
      expect(last?.probes[0]).toMatchObject({ kind: 'reply', from: TARGET });
      expect(p.answer).toBe(last?.ttl);
      expect(p.answer).toBe((p.params.count ?? 0) + 1);
    }
  });

  it('kind 2: always has a silent hop, and the answer is the row that readTrace finds silent', () => {
    const list = ofKind(problems(9), 2);
    expect(list.length).toBeGreaterThan(40);
    for (const p of list) {
      expect(p.params.silent).toBeGreaterThan(0);
      const printed = runCommand(
        chainOf(p),
        'pc1',
        `tracert ${TARGET}`,
        'windows',
      ).lines;
      expect(readTrace(printed).firstSilent).toBe(p.answer);
      expect(p.prompt).toContain(`${String(p.answer)}: *`);
    }
  });

  it('the prompt prints exactly the rows the engine produced', () => {
    for (const p of problems(11, 60)) {
      const printed = readTrace(
        runCommand(chainOf(p), 'pc1', `tracert ${TARGET}`, 'windows').lines,
      );
      const rows = [...p.prompt.matchAll(/(\d+): (\*|[\d.]+)/g)];
      expect(rows).toHaveLength(printed.hops);
    }
  });

  it('survives a hostile random source', () => {
    for (const bad of [() => NaN, () => -1, () => 2, () => Infinity, () => 0]) {
      expect(isValidProblem(generateTraceProblem(bad))).toBe(true);
    }
  });
});
