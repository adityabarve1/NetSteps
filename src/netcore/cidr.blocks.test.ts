import { describe, expect, it } from 'vitest';
import { aggregate, hostsToPrefix, splitSubnet } from './cidr';

describe('aggregate', () => {
  it('merges four consecutive /24 into a /22', () => {
    expect(
      aggregate([
        '192.168.0.0/24',
        '192.168.1.0/24',
        '192.168.2.0/24',
        '192.168.3.0/24',
      ]),
    ).toEqual(['192.168.0.0/22']);
  });

  it('merges only aligned sibling pairs', () => {
    expect(
      aggregate(['192.168.0.0/24', '192.168.1.0/24', '192.168.2.0/24']),
    ).toEqual(['192.168.0.0/23', '192.168.2.0/24']);
    expect(aggregate(['192.168.1.0/24', '192.168.2.0/24'])).toEqual([
      '192.168.1.0/24',
      '192.168.2.0/24',
    ]);
  });

  it('drops contained blocks, duplicates and garbage', () => {
    expect(aggregate(['10.0.0.0/8', '10.1.0.0/16'])).toEqual(['10.0.0.0/8']);
    expect(aggregate(['10.1.0.0/16', '10.0.0.0/8'])).toEqual(['10.0.0.0/8']);
    expect(
      aggregate(['10.0.0.0/24', '10.0.0.0/24', 'nope', '10.0.0.0/33', '']),
    ).toEqual(['10.0.0.0/24']);
    expect(aggregate(['10.0.0.0/24', '10.0.0.255/32'])).toEqual([
      '10.0.0.0/24',
    ]);
    expect(aggregate([])).toEqual([]);
  });

  it('masks host bits and sorts by address then prefix', () => {
    expect(aggregate(['10.0.1.5/24', '10.0.0.9/24'])).toEqual(['10.0.0.0/23']);
    expect(aggregate(['192.168.5.0/24', '10.0.0.0/24'])).toEqual([
      '10.0.0.0/24',
      '192.168.5.0/24',
    ]);
  });

  it('merges repeatedly all the way up', () => {
    expect(aggregate(['0.0.0.0/1', '128.0.0.0/1'])).toEqual(['0.0.0.0/0']);
    const quarters = splitSubnet('172.16.0.0/16', 20) ?? [];
    expect(aggregate(quarters)).toEqual(['172.16.0.0/16']);
  });

  it('does not merge /0 or unaligned equal-size neighbours', () => {
    expect(aggregate(['0.0.0.0/0'])).toEqual(['0.0.0.0/0']);
    expect(aggregate(['10.0.0.128/25', '10.0.1.0/25'])).toEqual([
      '10.0.0.128/25',
      '10.0.1.0/25',
    ]);
  });
});

describe('hostsToPrefix', () => {
  it('finds the longest prefix with enough usable hosts', () => {
    expect(hostsToPrefix(100)).toBe(25);
    expect(hostsToPrefix(2)).toBe(30);
    expect(hostsToPrefix(1)).toBe(30);
    expect(hostsToPrefix(254)).toBe(24);
    expect(hostsToPrefix(255)).toBe(23);
    expect(hostsToPrefix(4094)).toBe(20);
    expect(hostsToPrefix(65534)).toBe(16);
    expect(hostsToPrefix(4294967294)).toBe(0);
    expect(hostsToPrefix(3)).toBe(29);
    expect(hostsToPrefix(6)).toBe(29);
    expect(hostsToPrefix(7)).toBe(28);
  });

  it('uses /31 only when allowed and exactly two hosts', () => {
    expect(hostsToPrefix(2, { allowSlash31: true })).toBe(31);
    expect(hostsToPrefix(1, { allowSlash31: true })).toBe(30);
    expect(hostsToPrefix(3, { allowSlash31: true })).toBe(29);
  });

  it('throws RangeError for impossible host counts', () => {
    for (const bad of [0, -1, 1.5, 4294967295, NaN, Infinity]) {
      expect(() => hostsToPrefix(bad), String(bad)).toThrow(RangeError);
    }
    expect(() => hostsToPrefix('5' as unknown as number)).toThrow(RangeError);
  });
});
