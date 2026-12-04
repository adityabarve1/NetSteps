import { describe, expect, it } from 'vitest';
import { checkAnswer, isValidProblem, type Problem } from '@/labs/practice';

const make = (
  value: string,
  format: 'ipv4' | 'cidr' | 'ipv6',
  answer: number,
): Problem => ({
  id: 'a',
  prompt: 'p',
  answer,
  tolerance: 0,
  explanation: 'e',
  params: {},
  answerText: { value, format },
});

const v4 = make('192.168.1.64', 'ipv4', 3232235840);
const c = make('192.168.1.64/26', 'cidr', 26);
const v6 = make('2001:db8::1', 'ipv6', 0);

describe('checkAnswer: address formats', () => {
  it('accepts correct answers', () => {
    expect(checkAnswer(v4, ' 192.168.1.64 ')).toEqual({
      correct: true,
      message: 'Correct. Well done!',
    });
    expect(checkAnswer(c, '192.168.1.64/26').correct).toBe(true);
    expect(checkAnswer(v6, '2001:0DB8:0:0:0:0:0:1').correct).toBe(true);
  });
  it('marks wrong answers without giving the answer away', () => {
    for (const [p, input] of [
      [v4, '192.168.1.65'],
      [c, '192.168.1.77/26'],
      [v6, '2001:db8::2'],
    ] as const) {
      const r = checkAnswer(p, input);
      expect(r.correct).toBe(false);
      expect(r.invalid).toBeUndefined();
      expect(r.message).toBe('Not quite. Check your steps and try again.');
    }
  });
  it('flags typos as invalid with a format hint', () => {
    expect(checkAnswer(v4, '192.168.1')).toEqual({
      correct: false,
      invalid: true,
      message:
        'Type the address as four numbers 0 to 255 with dots, for example 192.168.1.64.',
    });
    expect(checkAnswer(c, '192.168.1.64').invalid).toBe(true);
    expect(checkAnswer(v6, ':::').invalid).toBe(true);
    expect(checkAnswer(v6, undefined as unknown as string).invalid).toBe(true);
  });
});

describe('isValidProblem: address formats', () => {
  it('accepts well-formed problems', () => {
    expect(isValidProblem(v4)).toBe(true);
    expect(isValidProblem(c)).toBe(true);
    expect(isValidProblem(v6)).toBe(true);
  });
  it('rejects malformed ones', () => {
    expect(isValidProblem(make('192.168.01.64', 'ipv4', 0))).toBe(false);
    expect(isValidProblem(make('192.168.1.64', 'ipv4', 5))).toBe(false);
    expect(isValidProblem(make('192.168.1.64/26', 'cidr', 25))).toBe(false);
    expect(isValidProblem(make('2001:0db8::1', 'ipv6', 0))).toBe(false);
    expect(isValidProblem(make('2001:db8::1', 'ipv6', 1))).toBe(false);
    expect(isValidProblem({ ...v6, tolerance: 1 })).toBe(false);
    expect(
      isValidProblem({ ...v6, answerText: { value: 'x', format: 'dns' } }),
    ).toBe(false);
  });
});
