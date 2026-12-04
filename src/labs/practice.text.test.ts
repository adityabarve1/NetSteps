import { describe, expect, it } from 'vitest';
import { checkAnswer, isValidProblem, type Problem } from '@/labs/practice';

const textProblem = (value: string, format: 'bits' | 'hex'): Problem => ({
  id: 't',
  prompt: 'p',
  answer: parseInt(value, format === 'bits' ? 2 : 16),
  tolerance: 0,
  explanation: 'e',
  params: {},
  answerText: { value, format },
});

const bits = textProblem('100', 'bits');
const hex = textProblem('5e', 'hex');
const mac = textProblem('00005e005301', 'hex');

describe('checkAnswer: bit strings', () => {
  it.each(['100', ' 1 0 0 ', '1\t0\n0'])('accepts %j', (input) => {
    expect(checkAnswer(bits, input)).toEqual({
      correct: true,
      message: 'Correct. Well done!',
    });
  });

  it.each(['0100', '10', '101', '1000'])(
    'marks %j wrong (length counts)',
    (input) => {
      const r = checkAnswer(bits, input);
      expect(r.correct).toBe(false);
      expect(r.invalid).not.toBe(true);
    },
  );

  it.each(['', '   ', '1002', 'abc', '0x4', '1-0-0', '1'.repeat(65)])(
    'marks %j invalid',
    (input) => {
      expect(checkAnswer(bits, input)).toEqual({
        correct: false,
        invalid: true,
        message: 'Type only 0s and 1s.',
      });
    },
  );

  it('accepts exactly 64 digits', () => {
    const v = '1'.repeat(64);
    expect(checkAnswer(textProblem(v, 'bits'), v).correct).toBe(true);
  });

  it('never throws on a non-string', () => {
    expect(checkAnswer(bits, undefined as unknown as string).invalid).toBe(
      true,
    );
  });
});

describe('checkAnswer: hex', () => {
  it.each(['5e', '5E', '0x5E', '0X5e', ' 5e ', '5 e'])(
    'accepts %j',
    (input) => {
      expect(checkAnswer(hex, input).correct).toBe(true);
    },
  );

  it.each(['05e', '5f', 'e5', '0x05e'])('marks %j wrong', (input) => {
    const r = checkAnswer(hex, input);
    expect(r.correct).toBe(false);
    expect(r.invalid).not.toBe(true);
  });

  it.each(['g1', '0x', '', '0x0x5e', 'x5e', '5'.repeat(33)])(
    'marks %j invalid',
    (input) => {
      expect(checkAnswer(hex, input)).toEqual({
        correct: false,
        invalid: true,
        message: 'Type hex digits 0 to 9 and A to F.',
      });
    },
  );

  it('accepts MAC separators', () => {
    expect(checkAnswer(mac, '00-00-5E-00-53-01').correct).toBe(true);
    expect(checkAnswer(mac, '00:00:5e:00:53:01').correct).toBe(true);
    expect(checkAnswer(mac, '0x00005E005301').correct).toBe(true);
    expect(checkAnswer(mac, '5e005301').correct).toBe(false);
  });

  it('accepts exactly 32 digits', () => {
    const v = 'ab'.repeat(16);
    expect(checkAnswer(textProblem(v, 'hex'), v.toUpperCase()).correct).toBe(
      true,
    );
  });

  it('does not leak the answer in messages', () => {
    expect(checkAnswer(hex, '5f').message).not.toMatch(/5e/i);
  });
});

describe('isValidProblem with answerText', () => {
  it('accepts well-formed text problems', () => {
    expect(isValidProblem(bits)).toBe(true);
    expect(isValidProblem(hex)).toBe(true);
    expect(isValidProblem(mac)).toBe(true);
  });

  it.each([
    ['unknown format', { value: '100', format: 'octal' }],
    ['uppercase hex', { value: '5E', format: 'hex' }],
    ['0x prefix', { value: '0x5e', format: 'hex' }],
    ['separator', { value: '00:5e', format: 'hex' }],
    ['bits with 2', { value: '102', format: 'bits' }],
    ['empty value', { value: '', format: 'bits' }],
    ['65 bits', { value: '1'.repeat(65), format: 'bits' }],
    ['33 hex digits', { value: 'a'.repeat(33), format: 'hex' }],
    ['non-string value', { value: 5, format: 'hex' }],
    ['null', null],
    ['string', 'x'],
  ])('rejects %s', (_name, answerText) => {
    expect(isValidProblem({ ...bits, answerText })).toBe(false);
  });

  it('rejects an answer that disagrees, or a non-zero tolerance', () => {
    expect(isValidProblem({ ...bits, answer: 5 })).toBe(false);
    expect(isValidProblem({ ...hex, answer: 0x5f })).toBe(false);
    expect(isValidProblem({ ...bits, tolerance: 1 })).toBe(false);
  });

  it('still accepts a problem without answerText', () => {
    const plain: Problem = { ...bits };
    delete plain.answerText;
    expect(isValidProblem(plain)).toBe(true);
  });
});
