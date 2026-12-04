// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildProblems, checkAnswer, createRng } from '@/labs/practice';
import { crcRemainder, parityBit } from '@/netcore/checksum';
import { generateCrcProblem, receiverRemainder } from './logic';

const problems = (seed: number, n = 60) =>
  Array.from({ length: n }, (_, i) => generateCrcProblem(createRng(seed + i)));

describe('generateCrcProblem', () => {
  it('is deterministic per seed', () => {
    for (let s = 0; s < 20; s += 1) {
      expect(generateCrcProblem(createRng(s))).toEqual(
        generateCrcProblem(createRng(s)),
      );
    }
  });

  it('makes all three kinds within 200 seeds', () => {
    const kinds = new Set(problems(1, 200).map((p) => p.params.kind));
    expect([...kinds].sort()).toEqual([0, 1, 2]);
  });

  it('parity: a numeric 0 or 1 that equals parityBit, both kinds appear', () => {
    const list = problems(3, 300).filter((p) => p.params.kind === 0);
    expect(list.length).toBeGreaterThan(20);
    const odd = new Set<number>();
    for (const p of list) {
      const bits = /data bits are ([01]+)/.exec(p.prompt)?.[1] ?? '';
      expect(bits.length).toBeGreaterThanOrEqual(6);
      expect(bits.length).toBeLessThanOrEqual(8);
      const kind = p.prompt.includes('odd parity') ? 'odd' : 'even';
      odd.add(kind === 'odd' ? 1 : 0);
      expect(p.params.odd).toBe(kind === 'odd' ? 1 : 0);
      expect(p.answer).toBe(parityBit(bits, kind));
      expect(p.answerText).toBeUndefined();
      expect(p.tolerance).toBe(0);
      expect(p.explanation).toContain(String(p.answer));
    }
    expect([...odd].sort()).toEqual([0, 1]);
  });

  it('CRC remainder: the text answer equals crcRemainder for data of 4 to 8 bits', () => {
    const list = problems(5, 300).filter((p) => p.params.kind === 1);
    expect(list.length).toBeGreaterThan(20);
    const gens = new Set<string>();
    for (const p of list) {
      const data = /data is ([01]+)/.exec(p.prompt)?.[1] ?? '';
      const gen = /generator is ([01]+)/.exec(p.prompt)?.[1] ?? '';
      gens.add(gen);
      expect(data.length).toBeGreaterThanOrEqual(4);
      expect(data.length).toBeLessThanOrEqual(8);
      const rem = crcRemainder(data, gen);
      expect(p.answerText).toEqual({ value: rem, format: 'bits' });
      expect(p.answer).toBe(parseInt(rem, 2));
      expect(p.explanation).toContain(rem);
      expect(p.prompt).toContain(`${String(gen.length - 1)} bits`);
    }
    expect([...gens].sort()).toEqual(['1011', '10011', '1101'].sort());
  });

  it('known example: data 1001 and generator 1011 gives 110', () => {
    expect(crcRemainder('1001', '1011')).toBe('110');
  });

  it('received codeword: the answer is the remainder of the received bits', () => {
    const list = problems(7, 300).filter((p) => p.params.kind === 2);
    expect(list.length).toBeGreaterThan(20);
    const zero = new Set<boolean>();
    for (const p of list) {
      const rx = /receives the bits ([01]+)/.exec(p.prompt)?.[1] ?? '';
      const gen = /by ([01]+)\./.exec(p.prompt)?.[1] ?? '';
      const rem = receiverRemainder(rx, gen);
      expect(p.answerText).toEqual({ value: rem, format: 'bits' });
      expect(p.answer).toBe(parseInt(rem, 2));
      zero.add(!rem.includes('1'));
      expect(p.explanation).toContain(rem);
      expect(p.explanation).toMatch(
        rem.includes('1') ? /error is found/ : /no error is found/,
      );
    }
    expect([...zero].sort()).toEqual([false, true]);
  });

  it('works through buildProblems and checkAnswer', () => {
    for (let s = 0; s < 30; s += 1) {
      const built = buildProblems(generateCrcProblem, createRng(s), 5);
      expect(built).not.toBeNull();
      for (const p of built ?? []) {
        const right = p.answerText?.value ?? String(p.answer);
        expect(checkAnswer(p, right).correct).toBe(true);
        const wrong = p.answerText === undefined ? '7' : '11111111x';
        expect(checkAnswer(p, wrong).correct).toBe(false);
      }
    }
  });

  it('survives bad generators: NaN, negatives, huge and out-of-range numbers', () => {
    for (const r of [NaN, -1, 5, Infinity, -Infinity, 1, 0, 0.9999999]) {
      const p = generateCrcProblem(() => r);
      expect(Number.isFinite(p.answer)).toBe(true);
      expect(p.prompt.length).toBeGreaterThan(10);
      expect(p.explanation.length).toBeGreaterThan(20);
    }
  });
});
