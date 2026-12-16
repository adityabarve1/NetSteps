// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createRng, isValidProblem } from '@/labs/practice';
import type { Problem } from '@/labs/practice';
import { leaseTimes } from '@/netcore/dhcp';
import { parseIPv4 } from '@/netcore/ipv4';
import { DHCP_KINDS, doraSteps, generateDhcpProblem } from './logic';

const problems = (seed: number, n = 300): Problem[] =>
  Array.from({ length: n }, (_, i) => generateDhcpProblem(createRng(seed + i)));
const ofKind = (list: Problem[], kind: number) =>
  list.filter((p) => p.params.kind === kind);
const lease = (seconds: number) =>
  leaseTimes({
    ip: '192.168.1.100',
    mask: '255.255.255.0',
    serverIp: '192.168.1.1',
    serverId: 'r1',
    leaseSeconds: seconds,
    acquiredAt: 0,
  });

describe('generateDhcpProblem', () => {
  it('is deterministic per seed', () => {
    for (let s = 0; s < 40; s += 1) {
      expect(generateDhcpProblem(createRng(s))).toEqual(
        generateDhcpProblem(createRng(s)),
      );
    }
  });

  it('makes all four kinds within 300 seeds', () => {
    const kinds = new Set(problems(1).map((p) => p.params.kind));
    expect([...kinds].sort()).toEqual([0, 1, 2, 3]);
    expect(DHCP_KINDS).toBe(4);
  });

  it('never makes the same kind twice in a row from one random source', () => {
    for (let seed = 0; seed < 30; seed += 1) {
      const rng = createRng(seed);
      let last = -1;
      for (let i = 0; i < 60; i += 1) {
        const kind = generateDhcpProblem(rng).params.kind ?? -2;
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

  it('kind 0 (renew): the answer in minutes is T1 of the lease from leaseTimes', () => {
    const list = ofKind(problems(5), 0);
    expect(list.length).toBeGreaterThan(40);
    for (const p of list) {
      const hours = p.params.hours ?? 0;
      expect(p.prompt).toContain(`${String(hours)} hour`);
      expect(p.answer).toBe(lease(hours * 3600).t1 / 60);
      expect(p.unit).toBe('minutes');
    }
  });

  it('kind 1 (rebind): the answer in minutes is T2 and is a whole number', () => {
    const list = ofKind(problems(7), 1);
    expect(list.length).toBeGreaterThan(40);
    for (const p of list) {
      const hours = p.params.hours ?? 0;
      expect(p.answer).toBe(lease(hours * 3600).t2 / 60);
      expect(Number.isInteger(p.answer)).toBe(true);
      expect(p.explanation).toContain('87.5');
    }
  });

  it('kind 2 (pool size): counts the addresses from start to end inclusive', () => {
    const list = ofKind(problems(9), 2);
    expect(list.length).toBeGreaterThan(40);
    for (const p of list) {
      const m = /from (\S+) to (\S+),/.exec(p.prompt);
      const start = parseIPv4(m?.[1] ?? '');
      const end = parseIPv4(m?.[2] ?? '');
      expect(start).not.toBeNull();
      expect(end).not.toBeNull();
      expect(p.answer).toBe((end ?? 0) - (start ?? 0) + 1);
      expect(p.answer).toBeGreaterThan(1);
    }
  });

  it('kind 3 (message order): the number printed for the asked place holds the message doraSteps puts there', () => {
    const order = doraSteps()
      .map((s) => s.message)
      .filter((m) => m !== null);
    const places = ['first', 'second', 'third', 'fourth'];
    const list = ofKind(problems(11), 3);
    expect(list.length).toBeGreaterThan(40);
    for (const p of list) {
      const key = [
        ...p.prompt.matchAll(/(\d) = (DISCOVER|OFFER|REQUEST|ACK)/g),
      ];
      expect(key).toHaveLength(4);
      const place = places.findIndex((w) =>
        p.prompt.includes(`the ${w} message`),
      );
      expect(place).toBeGreaterThanOrEqual(0);
      const named = key.find((k) => k[2]?.toLowerCase() === order[place]);
      expect(p.answer).toBe(Number(named?.[1]));
    }
  });

  it('survives a hostile random source', () => {
    for (const bad of [() => NaN, () => -1, () => 2, () => Infinity, () => 0]) {
      const p = generateDhcpProblem(bad);
      expect(isValidProblem(p)).toBe(true);
    }
  });
});
