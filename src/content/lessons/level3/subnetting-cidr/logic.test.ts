// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { splitSubnet, subnetInfo } from '@/netcore/cidr';
import { parseIPv4 } from '@/netcore/ipv4';
import {
  SLIDER_ADDRESS,
  andWalk,
  bitColumns,
  sameNetwork,
  sliderState,
  sliderSteps,
  subnetQuestion,
} from './logic';

describe('sliderState', () => {
  it('/26: mask, 26 network bits, 6 host bits, 62 usable hosts', () => {
    const s = sliderState(26);
    expect(s.prefix).toBe(26);
    expect(s.mask).toBe('255.255.255.192');
    expect(s.networkBits).toHaveLength(26);
    expect(s.hostBits).toBe('000000');
    expect(s.networkBits + s.hostBits).toBe('11000000101010000000000100000000');
    expect(s.info.usableHosts).toBe(62);
    expect(s.info.cidr).toBe('192.168.1.0/26');
  });

  it('/0 has no network bits and mask 0.0.0.0; /32 is one host', () => {
    const zero = sliderState(0);
    expect(zero.mask).toBe('0.0.0.0');
    expect(zero.networkBits).toBe('');
    expect(zero.hostBits).toBe('0'.repeat(32));
    expect(sliderState(32).info.usableHosts).toBe(1);
    expect(sliderState(32).hostBits).toBe('');
    expect(sliderState(32).mask).toBe('255.255.255.255');
  });

  it('masks the example address: host bits are cleared', () => {
    const s = sliderState(26, '192.168.1.77');
    expect(s.info.network).toBe('192.168.1.64');
    expect(s.hostBits).toBe('000000');
    expect(parseInt(s.networkBits + s.hostBits, 2)).toBe(
      parseIPv4('192.168.1.64'),
    );
  });

  it('uses the default address when the text is not an address', () => {
    expect(sliderState(24, 'not an ip').info.cidr).toBe(
      sliderState(24, SLIDER_ADDRESS).info.cidr,
    );
    expect(sliderState(24, 'x'.repeat(10000)).info.network).toBe('192.168.1.0');
  });

  it.each([33, -1, 1.5, NaN, Infinity])('throws RangeError for %s', (p) => {
    expect(() => sliderState(p)).toThrow(RangeError);
  });

  it('every prefix agrees with subnetInfo', () => {
    for (let p = 0; p <= 32; p += 1) {
      const s = sliderState(p);
      expect(s.networkBits.length + s.hostBits.length).toBe(32);
      expect(s.info).toEqual(subnetInfo(`${SLIDER_ADDRESS}/${String(p)}`));
    }
  });
});

describe('bitColumns', () => {
  it('has 32 entries: network first, then host', () => {
    const c = bitColumns(26);
    expect(c).toHaveLength(32);
    expect(c.slice(0, 26).every((x) => x === 'network')).toBe(true);
    expect(c.slice(26).every((x) => x === 'host')).toBe(true);
  });

  it('/0 is all host and /32 all network', () => {
    expect(bitColumns(0).every((x) => x === 'host')).toBe(true);
    expect(bitColumns(32).every((x) => x === 'network')).toBe(true);
  });

  it('throws RangeError outside 0 to 32', () => {
    expect(() => bitColumns(33)).toThrow(RangeError);
    expect(() => bitColumns(-1)).toThrow(RangeError);
  });
});

describe('subnetQuestion', () => {
  it('192.168.10.77/26: octet 4, magic number 64, block of 64', () => {
    const q = subnetQuestion('192.168.10.77/26');
    expect(q?.interestingOctet).toBe(4);
    expect(q?.magicNumber).toBe(64);
    expect(q?.blockSize).toBe(64);
    expect(q?.info.network).toBe('192.168.10.64');
    expect(q?.info.broadcast).toBe('192.168.10.127');
    expect(q?.info.firstHost).toBe('192.168.10.65');
    expect(q?.info.lastHost).toBe('192.168.10.126');
  });

  it('172.16.45.200/20: octet 3, magic number 16, network 172.16.32.0', () => {
    const q = subnetQuestion('172.16.45.200/20');
    expect(q?.interestingOctet).toBe(3);
    expect(q?.magicNumber).toBe(16);
    expect(q?.blockSize).toBe(4096);
    expect(q?.info.network).toBe('172.16.32.0');
  });

  it('whole-octet masks: /24 and /16 give 256, /32 gives 1', () => {
    expect(subnetQuestion('10.1.2.3/24')?.magicNumber).toBe(256);
    expect(subnetQuestion('10.1.2.3/24')?.interestingOctet).toBe(4);
    expect(subnetQuestion('10.1.2.3/16')?.interestingOctet).toBe(3);
    expect(subnetQuestion('10.1.2.3/16')?.magicNumber).toBe(256);
    expect(subnetQuestion('10.1.2.3/32')?.magicNumber).toBe(1);
    expect(subnetQuestion('10.1.2.3/0')?.interestingOctet).toBe(1);
  });

  it('a mask number of 254 is a changing octet: /7, /15, /23 and /31', () => {
    const at = (p: number) => {
      const q = subnetQuestion(`10.1.2.3/${String(p)}`);
      return [q?.interestingOctet, q?.magicNumber];
    };
    expect(at(7)).toEqual([1, 2]);
    expect(at(15)).toEqual([2, 2]);
    expect(at(23)).toEqual([3, 2]);
    expect(at(31)).toEqual([4, 2]);
  });

  it('the magic number is 256 minus the mask octet for every prefix', () => {
    for (let p = 0; p <= 32; p += 1) {
      const q = subnetQuestion(`10.1.2.3/${String(p)}`);
      const mask = (q?.info.mask ?? '').split('.').map(Number);
      const octet = mask[(q?.interestingOctet ?? 1) - 1] ?? 0;
      expect(q?.magicNumber).toBe(256 - octet);
    }
  });

  it.each([
    '',
    '192.168.10.77',
    '192.168.10.77/33',
    '192.168.10.77/-1',
    '192.168.10.77/024',
    ' 192.168.10.77/26',
    '192.168.10/26',
    'x'.repeat(10000),
  ])('returns null for %j', (text) => {
    expect(subnetQuestion(text)).toBeNull();
  });
});

describe('sameNetwork', () => {
  it('.10 and .200 are the same /24 but different /25 networks', () => {
    expect(sameNetwork('192.168.1.10', '192.168.1.200', 24)).toBe(true);
    expect(sameNetwork('192.168.1.10', '192.168.1.200', 25)).toBe(false);
  });

  it('/0 puts everything together; /32 needs the same address', () => {
    expect(sameNetwork('1.2.3.4', '200.1.1.1', 0)).toBe(true);
    expect(sameNetwork('10.0.0.1', '10.0.0.2', 32)).toBe(false);
    expect(sameNetwork('10.0.0.1', '10.0.0.1', 32)).toBe(true);
  });

  it('is false for text that is not an address, and throws for a bad prefix', () => {
    expect(sameNetwork('nope', '10.0.0.1', 24)).toBe(false);
    expect(sameNetwork('10.0.0.1', '10.0.0.256', 24)).toBe(false);
    expect(sameNetwork('', '', 24)).toBe(false);
    expect(() => sameNetwork('10.0.0.1', '10.0.0.2', 33)).toThrow(RangeError);
    expect(() => sameNetwork('10.0.0.1', '10.0.0.2', -1)).toThrow(RangeError);
  });

  it('agrees with subnetInfo on the boundary of a /26', () => {
    expect(sameNetwork('192.168.10.64', '192.168.10.127', 26)).toBe(true);
    expect(sameNetwork('192.168.10.63', '192.168.10.64', 26)).toBe(false);
  });
});

describe('andWalk', () => {
  it('shows the AND of both addresses with the mask in bits', () => {
    const w = andWalk('192.168.1.10', '192.168.1.200', 25);
    expect(w?.maskBits).toBe('11111111111111111111111110000000');
    expect(w?.aBits).toBe('11000000101010000000000100001010');
    expect(w?.aNetwork).toBe('11000000101010000000000100000000');
    expect(w?.bNetwork).toBe('11000000101010000000000110000000');
    expect(w?.aNetworkText).toBe('192.168.1.0');
    expect(w?.bNetworkText).toBe('192.168.1.128');
    expect(w?.same).toBe(false);
  });

  it('says same when the networks match', () => {
    const w = andWalk('192.168.1.10', '192.168.1.200', 24);
    expect(w?.same).toBe(true);
    expect(w?.aNetwork).toBe(w?.bNetwork);
  });

  it('is null for a bad address and throws for a bad prefix', () => {
    expect(andWalk('x', '10.0.0.1', 24)).toBeNull();
    expect(() => andWalk('10.0.0.1', '10.0.0.2', 40)).toThrow(RangeError);
  });
});

describe('sliderSteps', () => {
  const steps = sliderSteps();

  it('visits /24, /25, /26, /27, /16 and /8 in that order', () => {
    expect(steps.map((s) => s.state.prefix)).toEqual([24, 25, 26, 27, 16, 8]);
  });

  it('every caption states the usable hosts from the state', () => {
    for (const s of steps) {
      expect(s.caption).toContain(
        s.state.info.usableHosts.toLocaleString('en-US'),
      );
      expect(s.caption).toContain(`/${String(s.state.prefix)}`);
    }
  });

  it('captions count the subnets a /24 splits into, from splitSubnet', () => {
    for (const p of [25, 26, 27]) {
      const n = splitSubnet('192.168.1.0/24', p)?.length;
      const s = steps.find((x) => x.state.prefix === p);
      expect(s?.caption).toContain(`${String(n)} subnets`);
    }
    expect(steps[0]?.caption).toContain('254 usable hosts');
    expect(steps[2]?.caption).toContain('62 usable hosts');
    expect(steps[3]?.caption).toContain('30 usable hosts');
  });

  it('the bigger blocks say how many /24 networks they hold', () => {
    expect(steps[4]?.caption).toContain('256 networks');
    expect(steps[5]?.caption).toContain('65,536 networks');
  });
});
