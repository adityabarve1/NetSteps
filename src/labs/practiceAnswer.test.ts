import { describe, expect, it } from 'vitest';
import {
  checkAddressAnswer,
  isValidAddressText,
  numberForAddressText,
} from '@/labs/practiceAnswer';

const IPV4_MSG =
  'Type the address as four numbers 0 to 255 with dots, for example 192.168.1.64.';
const CIDR_MSG =
  'Type the address, a slash and the prefix, for example 192.168.1.64/26.';
const IPV6_MSG =
  'Type the address in groups of hex digits separated by colons, for example 2001:db8::1.';

describe('checkAddressAnswer: ipv4', () => {
  it.each(['192.168.1.64', ' 192.168.1.64 ', '\t192.168.1.64\n'])(
    'accepts %j',
    (input) => {
      expect(checkAddressAnswer('ipv4', '192.168.1.64', input)).toEqual({
        kind: 'correct',
      });
    },
  );
  it('marks a different address wrong', () => {
    expect(checkAddressAnswer('ipv4', '192.168.1.64', '192.168.1.65')).toEqual({
      kind: 'wrong',
    });
  });
  it.each([
    '',
    '   ',
    '192.168.1',
    '192.168.1.256',
    '192.168.01.64',
    'abc',
    '192.168.1.64/26',
    '1'.repeat(10000),
  ])('rejects %j as invalid', (input) => {
    expect(checkAddressAnswer('ipv4', '192.168.1.64', input)).toEqual({
      kind: 'invalid',
      message: IPV4_MSG,
    });
  });
  it('does not throw on non-string input', () => {
    for (const bad of [undefined, null, 5, {}, []] as unknown[]) {
      expect(checkAddressAnswer('ipv4', '192.168.1.64', bad as string)).toEqual(
        { kind: 'invalid', message: IPV4_MSG },
      );
    }
  });
});

describe('checkAddressAnswer: cidr', () => {
  const v = '192.168.1.64/26';
  it.each([v, ` ${v} `])('accepts %j', (input) => {
    expect(checkAddressAnswer('cidr', v, input)).toEqual({ kind: 'correct' });
  });
  it.each(['192.168.1.64/27', '192.168.1.77/26', '192.168.1.0/26'])(
    'marks %j wrong',
    (input) => {
      expect(checkAddressAnswer('cidr', v, input)).toEqual({ kind: 'wrong' });
    },
  );
  it.each([
    '',
    '192.168.1.64',
    '192.168.1.64/33',
    '/26',
    '192.168.1.64/',
    '192.168.1.64/026',
    '192.168.1.64 / 26',
    'x'.repeat(10000),
  ])('rejects %j as invalid', (input) => {
    expect(checkAddressAnswer('cidr', v, input)).toEqual({
      kind: 'invalid',
      message: CIDR_MSG,
    });
  });
});

describe('checkAddressAnswer: ipv6', () => {
  const v = '2001:db8::1';
  it.each([
    '2001:db8::1',
    '2001:0DB8:0:0:0:0:0:1',
    '2001:db8:0000::0001',
    '2001:DB8::1',
    ' 2001:db8::1 ',
    '2001:0db8:0000:0000:0000:0000:0000:0001',
  ])('accepts %j', (input) => {
    expect(checkAddressAnswer('ipv6', v, input)).toEqual({ kind: 'correct' });
  });
  it.each(['2001:db8::2', '2001:db8:1::1', '::1'])(
    'marks %j wrong',
    (input) => {
      expect(checkAddressAnswer('ipv6', v, input)).toEqual({ kind: 'wrong' });
    },
  );
  it.each([
    '',
    ':::',
    '2001:db8::g',
    '2001:db8::1%eth0',
    '[2001:db8::1]',
    '2001:db8::1/64',
    '1::2::3',
    'a'.repeat(10000),
  ])('rejects %j as invalid', (input) => {
    expect(checkAddressAnswer('ipv6', v, input)).toEqual({
      kind: 'invalid',
      message: IPV6_MSG,
    });
  });
  it('accepts an embedded IPv4 form of the same address', () => {
    expect(
      checkAddressAnswer('ipv6', '::ffff:192.0.2.128', '::ffff:c000:280'),
    ).toEqual({ kind: 'correct' });
  });
});

describe('checkAddressAnswer: bad expected value', () => {
  it('never says correct for an unparseable expected value', () => {
    expect(checkAddressAnswer('ipv4', 'nope', 'nope')).toEqual({
      kind: 'invalid',
      message: IPV4_MSG,
    });
    expect(checkAddressAnswer('ipv4', 'nope', '1.2.3.4')).toEqual({
      kind: 'wrong',
    });
    expect(checkAddressAnswer('cidr', 'nope', '1.2.3.4/5')).toEqual({
      kind: 'wrong',
    });
    expect(checkAddressAnswer('ipv6', 'nope', '::1')).toEqual({
      kind: 'wrong',
    });
  });
});

describe('isValidAddressText and numberForAddressText', () => {
  it('computes the number each format promises', () => {
    expect(numberForAddressText('ipv4', '192.168.1.64')).toBe(3232235840);
    expect(numberForAddressText('cidr', '192.168.1.64/26')).toBe(26);
    expect(numberForAddressText('ipv6', '2001:db8::1')).toBe(0);
    expect(numberForAddressText('ipv4', '192.168.01.64')).toBeNull();
    expect(numberForAddressText('cidr', '192.168.1.64/33')).toBeNull();
    expect(numberForAddressText('ipv6', ':::')).toBeNull();
  });
  it('accepts canonical values with matching answer and tolerance 0', () => {
    expect(isValidAddressText('ipv4', '192.168.1.64', 3232235840, 0)).toBe(
      true,
    );
    expect(isValidAddressText('cidr', '192.168.1.77/26', 26, 0)).toBe(true);
    expect(isValidAddressText('ipv6', '2001:db8::1', 0, 0)).toBe(true);
    expect(isValidAddressText('ipv6', '::ffff:192.0.2.128', 0, 0)).toBe(true);
  });
  it.each([
    ['ipv4', '192.168.1.64', 1, 0],
    ['ipv4', '192.168.1.64', 3232235840, 1],
    ['ipv4', '192.168.01.64', 0, 0],
    ['cidr', '192.168.1.64/26', 27, 0],
    ['cidr', '192.168.1.64', 0, 0],
    ['ipv6', '2001:0db8::1', 0, 0],
    ['ipv6', '2001:DB8::1', 0, 0],
    ['ipv6', '2001:db8::1', 1, 0],
    ['ipv6', '2001:db8:0:0:0:0:0:1', 0, 0],
    ['ipv6', ':::', 0, 0],
    ['dns', 'x', 0, 0],
  ])('rejects %s %j answer %d tolerance %d', (format, value, answer, tol) => {
    expect(isValidAddressText(format, value, answer, tol)).toBe(false);
  });
  it('rejects non-string values', () => {
    expect(isValidAddressText('ipv4', 5, 5, 0)).toBe(false);
    expect(isValidAddressText('ipv6', undefined, 0, 0)).toBe(false);
  });
});
