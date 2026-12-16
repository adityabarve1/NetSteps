// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  buildProblems,
  checkAnswer,
  createRng,
  isValidProblem,
} from '@/labs/practice';
import type { Problem } from '@/labs/practice';
import { NAT_PORT_FIRST, natInbound, natOutbound } from '@/netcore/nat';
import type { NatEntry } from '@/netcore/nat';
import { NAT_KINDS, PORT_MATH, generateNatProblem } from './logic';

const problems = (seed: number, n = 300): Problem[] =>
  Array.from({ length: n }, (_, i) => generateNatProblem(createRng(seed + i)));
const ofKind = (list: Problem[], kind: number) =>
  list.filter((p) => p.params.kind === kind);

describe('generateNatProblem', () => {
  it('is deterministic per seed', () => {
    for (let s = 0; s < 40; s += 1) {
      expect(generateNatProblem(createRng(s))).toEqual(
        generateNatProblem(createRng(s)),
      );
    }
  });

  it('makes all three kinds within 300 seeds', () => {
    const kinds = new Set(problems(1).map((p) => p.params.kind));
    expect([...kinds].sort()).toEqual([0, 1, 2]);
    expect(NAT_KINDS).toBe(3);
  });

  it('never makes the same kind twice in a row from one random source', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const rng = createRng(seed);
      let last = -1;
      for (let i = 0; i < 60; i += 1) {
        const kind = generateNatProblem(rng).params.kind ?? -2;
        expect(kind).not.toBe(last);
        last = kind;
      }
    }
  });

  it('every problem is valid with a whole-number answer and no tolerance', () => {
    for (const p of problems(3)) {
      expect(isValidProblem(p), p.id).toBe(true);
      expect(Number.isInteger(p.answer)).toBe(true);
      expect(p.tolerance).toBe(0);
    }
  });

  it('kind 0: after N connections the next outside port is re-derived by natOutbound', () => {
    const list = ofKind(problems(5), 0);
    expect(list.length).toBeGreaterThan(60);
    for (const p of list) {
      const n = p.params.connections ?? -1;
      expect(n).toBeGreaterThanOrEqual(1);
      expect(p.prompt).toContain(`After ${String(n)} connection`);
      let table: NatEntry[] = [];
      let port = -1;
      for (let i = 0; i <= n; i += 1) {
        const r = natOutbound(
          table,
          {
            proto: 'tcp',
            srcIp: '192.168.1.10',
            srcPort: 40000 + i,
            dstIp: '203.0.113.50',
            dstPort: 443,
          },
          '198.51.100.7',
          0,
        );
        if (!r.ok) throw new Error('exhausted');
        table = r.table;
        port = r.entry.outsidePort;
      }
      expect(p.answer).toBe(port);
      expect(p.answer).toBe(NAT_PORT_FIRST + n);
    }
  });

  it('kind 1: the number of connections a port range holds, from the engine', () => {
    const list = ofKind(problems(6), 1);
    expect(list.length).toBeGreaterThan(60);
    for (const p of list) {
      const first = p.params.first ?? 0;
      const last = p.params.last ?? 0;
      if (last - first + 1 > 500) {
        // too long to fill one by one: it must be the whole dynamic range
        expect([first, last]).toEqual([PORT_MATH.first, PORT_MATH.last]);
        expect(p.answer).toBe(PORT_MATH.count);
        continue;
      }
      let table: NatEntry[] = [];
      let count = 0;
      for (;;) {
        const r = natOutbound(
          table,
          {
            proto: 'udp',
            srcIp: '192.168.1.10',
            srcPort: 40000 + count,
            dstIp: '203.0.113.50',
            dstPort: 53,
          },
          '198.51.100.7',
          0,
          { firstPort: first, lastPort: last },
        );
        if (!r.ok) break;
        table = r.table;
        count += 1;
      }
      expect(p.answer, p.prompt).toBe(count);
    }
    expect(list.some((p) => p.answer === PORT_MATH.count)).toBe(true);
  });

  it('kind 2: the inside port a packet goes to, from natInbound on the printed table', () => {
    const list = ofKind(problems(7), 2);
    expect(list.length).toBeGreaterThan(60);
    for (const p of list) {
      const rows = [
        ...p.prompt.matchAll(
          /(\d+\.\d+\.\d+\.\d+):(\d+) is shown as 198\.51\.100\.7:(\d+)/g,
        ),
      ];
      expect(rows.length).toBe(3);
      const arrives = /arrives at 198\.51\.100\.7:(\d+)/.exec(p.prompt);
      expect(arrives).not.toBeNull();
      let table: NatEntry[] = [];
      for (const m of rows) {
        const r = natOutbound(
          table,
          {
            proto: 'tcp',
            srcIp: m[1] ?? '',
            srcPort: Number(m[2]),
            dstIp: '203.0.113.50',
            dstPort: 443,
          },
          '198.51.100.7',
          0,
          { firstPort: Number(m[3]), lastPort: Number(m[3]) },
        );
        if (!r.ok) throw new Error('exhausted');
        table = r.table;
      }
      const back = natInbound(
        table,
        {
          proto: 'tcp',
          srcIp: '203.0.113.50',
          srcPort: 443,
          dstIp: '198.51.100.7',
          dstPort: Number(arrives?.[1]),
        },
        0,
      );
      expect(back.ok, p.prompt).toBe(true);
      expect(p.answer).toBe(back.ok ? back.flow.dstPort : -1);
      // the three outside ports are distinct
      expect(new Set(rows.map((m) => m[3])).size).toBe(3);
    }
  });

  it('the right answer checks as correct, a wrong one does not', () => {
    for (const p of problems(9, 60)) {
      expect(checkAnswer(p, String(p.answer)).correct, p.id).toBe(true);
      expect(checkAnswer(p, 'no idea').correct).toBe(false);
    }
  });

  it('survives a hostile random source and builds five problems in a session', () => {
    for (const bad of [() => NaN, () => -1, () => 2, () => Infinity, () => 0]) {
      expect(isValidProblem(generateNatProblem(bad))).toBe(true);
    }
    const built = buildProblems(generateNatProblem, createRng(11), 5);
    expect(built).not.toBeNull();
    expect(built).toHaveLength(5);
  });
});
