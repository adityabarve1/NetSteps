// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildProblems, checkAnswer, createRng } from '@/labs/practice';
import type { Problem } from '@/labs/practice';
import {
  hostsToPrefix,
  maskToPrefix,
  classifyIPv4,
  subnetInfo,
} from '@/netcore/cidr';
import { parseIPv4 } from '@/netcore/ipv4';
import { SUBNET_KINDS, generateSubnetProblem } from './logic';

const problems = (seed: number, n = 400): Problem[] =>
  Array.from({ length: n }, (_, i) =>
    generateSubnetProblem(createRng(seed + i)),
  );
const ofKind = (list: Problem[], kind: number) =>
  list.filter((p) => p.params.kind === kind);
const cidrIn = (text: string) =>
  /(\d+\.\d+\.\d+\.\d+\/\d+)/.exec(text)?.[1] ?? '';

describe('generateSubnetProblem', () => {
  it('is deterministic per seed', () => {
    for (let s = 0; s < 30; s += 1) {
      expect(generateSubnetProblem(createRng(s))).toEqual(
        generateSubnetProblem(createRng(s)),
      );
    }
  });

  it('makes all eight kinds within 400 seeds', () => {
    const kinds = new Set(problems(1).map((p) => p.params.kind));
    expect([...kinds].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(SUBNET_KINDS).toBe(8);
  });

  it('never makes the same kind twice in a row from one random source', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const rng = createRng(seed);
      let last = -1;
      for (let i = 0; i < 60; i += 1) {
        const kind = generateSubnetProblem(rng).params.kind;
        expect(kind).not.toBe(last);
        last = kind ?? -1;
      }
    }
  });

  it('kind 0: network address, re-derived through subnetInfo', () => {
    const list = ofKind(problems(2), 0);
    expect(list.length).toBeGreaterThan(20);
    for (const p of list) {
      const info = subnetInfo(cidrIn(p.prompt));
      expect(info, p.prompt).not.toBeNull();
      expect(p.answerText).toEqual({ value: info?.network, format: 'ipv4' });
      expect(p.answer).toBe(parseIPv4(info?.network ?? ''));
      expect(p.explanation).toContain(info?.network ?? 'missing');
      expect(p.tolerance).toBe(0);
    }
  });

  it('kind 1: broadcast address', () => {
    const list = ofKind(problems(3), 1);
    expect(list.length).toBeGreaterThan(20);
    for (const p of list) {
      const info = subnetInfo(cidrIn(p.prompt));
      expect(p.answerText).toEqual({ value: info?.broadcast, format: 'ipv4' });
      expect(p.explanation).toContain(info?.broadcast ?? 'missing');
    }
  });

  it('kind 2: first usable host', () => {
    const list = ofKind(problems(4), 2);
    expect(list.length).toBeGreaterThan(20);
    for (const p of list) {
      const info = subnetInfo(cidrIn(p.prompt));
      expect(p.answerText).toEqual({ value: info?.firstHost, format: 'ipv4' });
      expect(p.explanation).toContain(info?.firstHost ?? 'missing');
    }
  });

  it('kind 3: number of usable hosts', () => {
    const list = ofKind(problems(5), 3);
    expect(list.length).toBeGreaterThan(20);
    for (const p of list) {
      const info = subnetInfo(cidrIn(p.prompt));
      expect(p.answer).toBe(info?.usableHosts);
      expect(p.answerText).toBeUndefined();
      expect(p.explanation).toContain(
        `2 to the power ${String(info?.hostBits)}`,
      );
    }
  });

  it('kind 4: prefix from a dotted mask', () => {
    const list = ofKind(problems(6), 4);
    expect(list.length).toBeGreaterThan(20);
    for (const p of list) {
      const mask = /mask (\d+\.\d+\.\d+\.\d+)/.exec(p.prompt)?.[1] ?? '';
      expect(p.answer).toBe(maskToPrefix(parseIPv4(mask) ?? -1));
      expect(p.explanation).toContain(`/${String(p.answer)}`);
    }
  });

  it('kind 5: same subnet, 1 = yes and 0 = no, both answers occur', () => {
    const list = ofKind(problems(7, 600), 5);
    expect(list.length).toBeGreaterThan(30);
    const seen = new Set<number>();
    for (const p of list) {
      const m =
        /Are (\d+\.\d+\.\d+\.\d+) and (\d+\.\d+\.\d+\.\d+) .* \/(\d+)\?/.exec(
          p.prompt,
        );
      const a = m?.[1] ?? '';
      const b = m?.[2] ?? '';
      const prefix = m?.[3] ?? '';
      const same =
        subnetInfo(`${a}/${prefix}`)?.network ===
        subnetInfo(`${b}/${prefix}`)?.network;
      expect(p.answer).toBe(same ? 1 : 0);
      expect(classifyIPv4(a)?.scope).toBe('private');
      expect(classifyIPv4(b)?.scope).toBe('private');
      seen.add(p.answer);
    }
    expect([...seen].sort()).toEqual([0, 1]);
  });

  it('kind 6: the longest prefix that still gives enough hosts', () => {
    const list = ofKind(problems(8), 6);
    expect(list.length).toBeGreaterThan(20);
    for (const p of list) {
      const hosts = Number(/at least (\d+) usable/.exec(p.prompt)?.[1]);
      expect(p.answer).toBe(hostsToPrefix(hosts));
      expect(
        subnetInfo(`10.0.0.0/${String(p.answer)}`)?.usableHosts,
      ).toBeGreaterThanOrEqual(hosts);
      expect(
        subnetInfo(`10.0.0.0/${String(p.answer + 1)}`)?.usableHosts,
      ).toBeLessThan(hosts);
    }
  });

  it('kind 7: the network in CIDR form (text answer)', () => {
    const list = ofKind(problems(9), 7);
    expect(list.length).toBeGreaterThan(20);
    for (const p of list) {
      const given = cidrIn(p.prompt);
      const info = subnetInfo(given);
      expect(p.answerText).toEqual({ value: info?.cidr, format: 'cidr' });
      expect(p.answer).toBe(info?.prefix);
    }
  });

  it('draws addresses from private ranges, with prefixes 8 to 30', () => {
    for (const p of problems(10, 600)) {
      for (const m of p.prompt.matchAll(/(\d+\.\d+\.\d+\.\d+)\/(\d+)/g)) {
        expect(classifyIPv4(m[1] ?? '')?.scope, p.prompt).toBe('private');
        const prefix = Number(m[2]);
        expect(prefix).toBeGreaterThanOrEqual(8);
        expect(prefix).toBeLessThanOrEqual(30);
      }
    }
  });

  it('works through buildProblems and checkAnswer', () => {
    for (let s = 0; s < 60; s += 1) {
      const built = buildProblems(generateSubnetProblem, createRng(s), 5);
      expect(built).not.toBeNull();
      for (const p of built ?? []) {
        const right = p.answerText?.value ?? String(p.answer);
        expect(checkAnswer(p, right).correct, p.id).toBe(true);
        const wrong = p.answerText === undefined ? '-5' : 'x';
        expect(checkAnswer(p, wrong).correct).toBe(false);
      }
    }
  });

  it('survives bad generators: NaN, negatives, huge numbers', () => {
    for (const r of [NaN, -1, 5, Infinity, -Infinity, 1, 0, 0.9999999]) {
      const p = generateSubnetProblem(() => r);
      expect(Number.isFinite(p.answer)).toBe(true);
      expect(p.prompt.length).toBeGreaterThan(10);
      expect(p.explanation.length).toBeGreaterThan(20);
    }
  });
});
