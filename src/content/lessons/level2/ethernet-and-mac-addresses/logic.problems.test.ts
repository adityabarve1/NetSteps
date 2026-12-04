// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildProblems, checkAnswer, createRng } from '@/labs/practice';
import { isMulticast, macForIndex, macToBits, parseMac } from '@/netcore/mac';
import {
  describeDestination,
  generateMacProblem,
  inspectMac,
  macVerdict,
} from './logic';

const MDNS = '01:00:5e:00:00:fb';

describe('generateMacProblem', () => {
  const problems = (seed: number, n = 60) =>
    Array.from({ length: n }, (_, i) =>
      generateMacProblem(createRng(seed + i)),
    );

  it('is deterministic per seed', () => {
    for (let s = 0; s < 20; s += 1) {
      expect(generateMacProblem(createRng(s))).toEqual(
        generateMacProblem(createRng(s)),
      );
    }
  });

  it('makes all three kinds', () => {
    const kinds = new Set(problems(1, 200).map((p) => p.params.kind));
    expect([...kinds].sort()).toEqual([0, 1, 2]);
  });

  it('hex to decimal: the answer is the octet value', () => {
    const list = problems(3, 200).filter((p) => p.params.kind === 0);
    expect(list.length).toBeGreaterThan(10);
    for (const p of list) {
      const hex = (p.params.value ?? 0)
        .toString(16)
        .toUpperCase()
        .padStart(2, '0');
      expect(p.prompt).toContain(`octet ${hex} `);
      expect(p.answer).toBe(p.params.value);
      expect(p.answerText).toBeUndefined();
      expect(p.tolerance).toBe(0);
    }
  });

  it('hex to bits: the text answer is the 8 bits of the octet', () => {
    const list = problems(5, 200).filter((p) => p.params.kind === 1);
    expect(list.length).toBeGreaterThan(10);
    for (const p of list) {
      const v = p.params.value ?? -1;
      const hex = v.toString(16).padStart(2, '0');
      expect(p.answerText).toEqual({
        value: macToBits(`${hex}:00:00:00:00:00`).slice(0, 8),
        format: 'bits',
      });
      expect(p.answer).toBe(v);
      expect(p.tolerance).toBe(0);
    }
  });

  it('unicast or multicast: the answer is the I/G bit from isMulticast', () => {
    const list = problems(7, 300).filter((p) => p.params.kind === 2);
    expect(list.length).toBeGreaterThan(20);
    const answers = new Set<number>();
    for (const p of list) {
      const v = p.params.value ?? -1;
      const mac = `${v.toString(16).padStart(2, '0')}:00:5e:00:53:01`;
      expect(parseMac(mac)).not.toBeNull();
      expect(p.answer).toBe(isMulticast(mac) ? 1 : 0);
      expect(p.answer).toBe(v & 1);
      answers.add(p.answer);
    }
    expect([...answers].sort()).toEqual([0, 1]);
  });

  it('every explanation names the working', () => {
    for (const p of problems(9, 120)) {
      expect(p.explanation.length).toBeGreaterThan(30);
      if (p.params.kind === 1) {
        expect(p.explanation).toContain(p.answerText?.value ?? '?');
      } else {
        expect(p.explanation).toContain(String(p.answer));
      }
    }
  });

  it('works through buildProblems and checkAnswer', () => {
    for (let s = 0; s < 30; s += 1) {
      const built = buildProblems(generateMacProblem, createRng(s), 5);
      expect(built).not.toBeNull();
      for (const p of built ?? []) {
        const right = p.answerText?.value ?? String(p.answer);
        expect(checkAnswer(p, right).correct).toBe(true);
        const wrong = p.answerText === undefined ? '-1' : '11111111x';
        expect(checkAnswer(p, wrong).correct).toBe(false);
      }
    }
  });

  it('survives bad generators: NaN, negatives, huge and out-of-range numbers', () => {
    for (const r of [NaN, -1, 5, Infinity, -Infinity, 1, 0, 0.9999999]) {
      const p = generateMacProblem(() => r);
      expect(Number.isFinite(p.answer)).toBe(true);
      expect(p.prompt.length).toBeGreaterThan(10);
      expect(p.params.value).toBeGreaterThanOrEqual(1);
      expect(p.params.value).toBeLessThanOrEqual(255);
    }
  });
});

describe('describeDestination', () => {
  it('names an adapter, everyone, a group and a stranger', () => {
    expect(describeDestination(macForIndex(3))).toBe('the address of PC3');
    expect(describeDestination('FF-FF-FF-FF-FF-FF')).toBe(
      'the broadcast address, which means everyone',
    );
    expect(describeDestination(MDNS)).toBe(
      'a multicast address, which names a group',
    );
    expect(describeDestination(macForIndex(9))).toBe(
      'the address of another adapter',
    );
  });

  it('never throws on bad input', () => {
    expect(describeDestination('')).toBe('not a valid address');
    expect(describeDestination('xx')).toBe('not a valid address');
    expect(describeDestination(7 as unknown as string)).toBe(
      'not a valid address',
    );
  });
});

describe('macVerdict', () => {
  it('starts with a word for each kind of address', () => {
    const say = (s: string) => macVerdict(inspectMac(s));
    expect(say('00-00-5E-00-53-01')).toMatch(/^Unicast, set by the maker:/);
    expect(say('DA-A1-19-00-00-01')).toMatch(/^Unicast, set by software:/);
    expect(say('01-00-5E-00-00-FB')).toMatch(/^Multicast:/);
    expect(say('FF-FF-FF-FF-FF-FF')).toMatch(/^Broadcast:/);
  });

  it('passes the friendly message through for bad input', () => {
    const bad = inspectMac('nope');
    expect(macVerdict(bad)).toBe(!bad.ok ? bad.message : '');
  });
});
