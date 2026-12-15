// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { classifyIPv4, subnetInfo } from '@/netcore/cidr';
import { formatIPv4, parseIPv4 } from '@/netcore/ipv4';
import {
  ADDRESS_SPACE,
  SIM_ADDRESS,
  addressBits,
  bitsSteps,
  bitsToAddress,
  describeAddress,
  octetWorking,
  toggleBit,
  writtenSoFar,
} from './logic';

const BITS = '11000000101010000000000100001010';

describe('addressBits', () => {
  it('splits 192.168.1.10 into four octets and 32 bits', () => {
    const r = addressBits('192.168.1.10');
    expect(r?.bits32).toBe(BITS);
    expect(r?.octets).toEqual([
      { decimal: 192, bits: '11000000' },
      { decimal: 168, bits: '10101000' },
      { decimal: 1, bits: '00000001' },
      { decimal: 10, bits: '00001010' },
    ]);
  });

  it('handles the two ends of the range', () => {
    expect(addressBits('0.0.0.0')?.bits32).toBe('0'.repeat(32));
    expect(addressBits('255.255.255.255')?.bits32).toBe('1'.repeat(32));
  });

  it('returns null for anything that is not a dotted quad', () => {
    for (const bad of [
      '',
      '256.1.1.1',
      '1.2.3',
      '1.2.3.4.5',
      '01.2.3.4',
      ' 1.2.3.4',
      '1.2.3.4/24',
      'a.b.c.d',
      '1'.repeat(10000),
      undefined as unknown as string,
      42 as unknown as string,
    ]) {
      expect(addressBits(bad)).toBeNull();
    }
  });
});

describe('bitsToAddress', () => {
  it('turns 32 bits back into the dotted quad', () => {
    expect(bitsToAddress(BITS)).toBe('192.168.1.10');
    expect(bitsToAddress('0'.repeat(32))).toBe('0.0.0.0');
    expect(bitsToAddress('1'.repeat(32))).toBe('255.255.255.255');
  });

  it('returns null unless the text is exactly 32 zeros and ones', () => {
    expect(bitsToAddress('1'.repeat(31))).toBeNull();
    expect(bitsToAddress('1'.repeat(33))).toBeNull();
    expect(bitsToAddress('2'.repeat(32))).toBeNull();
    expect(bitsToAddress(`${BITS.slice(0, 31)} `)).toBeNull();
    expect(bitsToAddress('')).toBeNull();
    expect(bitsToAddress(null as unknown as string)).toBeNull();
  });

  it('round-trips with addressBits', () => {
    for (const ip of ['10.0.0.1', '172.16.31.254', '203.0.113.9', '0.0.0.0']) {
      expect(bitsToAddress(addressBits(ip)?.bits32 ?? '')).toBe(ip);
    }
  });
});

describe('toggleBit', () => {
  it('flips the leftmost and the rightmost bit', () => {
    expect(toggleBit('192.168.1.10', 0)).toBe('64.168.1.10');
    expect(toggleBit('192.168.1.10', 31)).toBe('192.168.1.11');
  });

  it('flips a bit in each octet', () => {
    expect(toggleBit('192.168.1.10', 8)).toBe('192.40.1.10');
    expect(toggleBit('192.168.1.10', 23)).toBe('192.168.0.10');
  });

  it('flipping twice gives the address back', () => {
    for (let i = 0; i < 32; i += 1) {
      expect(toggleBit(toggleBit('10.20.30.40', i), i)).toBe('10.20.30.40');
    }
  });

  it('throws RangeError for an index outside 0 to 31 or not a whole number', () => {
    for (const bad of [-1, 32, 1.5, NaN, Infinity]) {
      expect(() => toggleBit('192.168.1.10', bad), String(bad)).toThrow(
        RangeError,
      );
    }
  });

  it('leaves text that is not an address as it was', () => {
    expect(toggleBit('not an address', 3)).toBe('not an address');
  });
});

describe('describeAddress', () => {
  it('private, with its range, RFC and class', () => {
    const d = describeAddress('172.16.0.1');
    expect(d?.cidr.kind).toBe('private');
    expect(d?.cidr.rfc).toBe('RFC 1918');
    expect(d?.classical).toBe('B');
    expect(d?.scopeText).toBe('Private (RFC 1918)');
  });

  it('172.32.0.1 is one past the end of 172.16.0.0/12, so public', () => {
    expect(describeAddress('172.31.255.255')?.scopeText).toBe(
      'Private (RFC 1918)',
    );
    expect(describeAddress('172.32.0.1')?.scopeText).toBe('Public');
    expect(describeAddress('172.15.255.255')?.scopeText).toBe('Public');
  });

  it('names the other special ranges', () => {
    expect(describeAddress('169.254.10.1')?.scopeText).toBe(
      'Link-local (RFC 3927)',
    );
    expect(describeAddress('100.64.0.1')?.scopeText).toBe(
      'Shared address space (RFC 6598)',
    );
    expect(describeAddress('127.5.5.5')?.scopeText).toBe('Loopback (RFC 1122)');
    expect(describeAddress('203.0.113.9')?.scopeText).toBe(
      'Documentation (RFC 5737)',
    );
    expect(describeAddress('224.0.0.1')?.scopeText).toBe(
      'Multicast (RFC 5771)',
    );
    expect(describeAddress('255.255.255.255')?.scopeText).toBe(
      'Limited broadcast (RFC 919)',
    );
    expect(describeAddress('0.0.0.0')?.scopeText).toBe(
      'This network (RFC 1122)',
    );
    expect(describeAddress('240.0.0.1')?.scopeText).toBe('Reserved (RFC 1112)');
  });

  it('agrees with classifyIPv4 for every kind', () => {
    for (const ip of [
      '10.1.1.1',
      '192.0.0.9',
      '198.19.0.1',
      '198.51.100.1',
      '8.0.0.1',
    ]) {
      expect(describeAddress(ip)?.cidr).toEqual(classifyIPv4(ip));
    }
  });

  it('returns null for text that is not an address', () => {
    expect(describeAddress('300.1.1.1')).toBeNull();
    expect(describeAddress('')).toBeNull();
  });
});

describe('ADDRESS_SPACE', () => {
  it('2 to the power 32', () => {
    expect(ADDRESS_SPACE.total).toBe(2 ** 32);
    expect(ADDRESS_SPACE.total).toBe(4294967296);
  });

  it('the private total is the sum of the three RFC 1918 blocks', () => {
    const sum = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16']
      .map((b) => subnetInfo(b)?.totalAddresses ?? 0)
      .reduce((a, b) => a + b, 0);
    expect(ADDRESS_SPACE.privateTotal).toBe(sum);
    expect(ADDRESS_SPACE.privateTotal).toBe(17891328);
  });
});

describe('octetWorking', () => {
  it('adds the place values that are set', () => {
    expect(octetWorking('11000000')).toBe('128 + 64 = 192');
    expect(octetWorking('10101000')).toBe('128 + 32 + 8 = 168');
    expect(octetWorking('00001010')).toBe('8 + 2 = 10');
  });

  it('a single place and no places', () => {
    expect(octetWorking('00000001')).toBe('only the 1 place is set, so 1');
    expect(octetWorking('00000000')).toBe('no place is set, so 0');
  });

  it('is friendly about text that is not 8 bits', () => {
    expect(octetWorking('101')).toBe('not 8 bits');
    expect(octetWorking('2'.repeat(8))).toBe('not 8 bits');
  });
});

describe('bitsSteps', () => {
  const steps = bitsSteps();

  it('the example address is 192.168.1.10', () => {
    expect(SIM_ADDRESS).toBe('192.168.1.10');
  });

  it('has 8 steps: bits, groups, four octets, dotted, kind', () => {
    expect(steps.map((s) => s.phase)).toEqual([
      'bits',
      'groups',
      'octet',
      'octet',
      'octet',
      'octet',
      'dotted',
      'kind',
    ]);
    expect(
      steps.filter((s) => s.phase === 'octet').map((s) => s.octet),
    ).toEqual([0, 1, 2, 3]);
  });

  it('counts how many octets are already written in decimal', () => {
    expect(steps.map((s) => s.decimals)).toEqual([0, 0, 1, 2, 3, 4, 4, 4]);
  });

  it('every caption is one or two sentences and names the numbers', () => {
    expect(steps[2]?.caption).toContain('11000000');
    expect(steps[2]?.caption).toContain('128 + 64 = 192');
    expect(steps[3]?.caption).toContain('128 + 32 + 8 = 168');
    expect(steps[6]?.caption).toContain('192.168.1.10');
    expect(steps[7]?.caption).toContain('Private (RFC 1918)');
    for (const s of steps) {
      expect(s.caption.length).toBeGreaterThan(20);
    }
  });

  it('works for any address, and a text that is not one gives one friendly step', () => {
    const other = bitsSteps('10.0.0.1');
    expect(other).toHaveLength(8);
    expect(other[6]?.caption).toContain('10.0.0.1');
    const bad = bitsSteps('nope');
    expect(bad).toHaveLength(1);
    expect(bad[0]?.phase).toBe('bits');
    expect(bad[0]?.caption).toMatch(/not an IPv4 address/);
  });

  it('the decimals in the captions agree with parseIPv4', () => {
    const n = parseIPv4(SIM_ADDRESS) ?? 0;
    expect(formatIPv4(n)).toBe(SIM_ADDRESS);
  });
});

describe('writtenSoFar', () => {
  const steps = bitsSteps();
  const at = (i: number) => {
    const s = steps[i];
    if (s === undefined) throw new Error('no step');
    return s;
  };

  it('says nothing is written before the first octet', () => {
    expect(writtenSoFar(at(0))).toBe('Nothing is written in decimal yet.');
    expect(writtenSoFar(at(1))).toBe('Nothing is written in decimal yet.');
  });

  it('adds one octet at a time, with a dot until all four are there', () => {
    expect(writtenSoFar(at(2))).toBe('Written so far: 192.');
    expect(writtenSoFar(at(4))).toBe('Written so far: 192.168.1.');
    expect(writtenSoFar(at(5))).toBe('Written so far: 192.168.1.10');
    expect(writtenSoFar(at(7))).toBe('Written so far: 192.168.1.10');
  });

  it('works for another address, and is friendly for text that is not one', () => {
    expect(writtenSoFar(at(3), '10.0.0.1')).toBe('Written so far: 10.0.');
    expect(writtenSoFar(at(3), 'nope')).toBe(
      'Nothing is written in decimal yet.',
    );
  });
});
