import { describe, expect, it } from 'vitest';
import { classicalClass, classifyIPv4, containsIp, subnetInfo } from './cidr';
import { formatIPv4, parseIPv4 } from './ipv4';

describe('classifyIPv4', () => {
  const cases: [string, string, string, string, string][] = [
    ['192.168.1.10', 'private', 'private', '192.168.0.0/16', 'RFC 1918'],
    ['172.16.0.0', 'private', 'private', '172.16.0.0/12', 'RFC 1918'],
    ['172.31.255.255', 'private', 'private', '172.16.0.0/12', 'RFC 1918'],
    ['10.255.255.255', 'private', 'private', '10.0.0.0/8', 'RFC 1918'],
    ['10.0.0.0', 'private', 'private', '10.0.0.0/8', 'RFC 1918'],
    [
      '100.64.0.1',
      'shared-address-space',
      'private',
      '100.64.0.0/10',
      'RFC 6598',
    ],
    [
      '100.127.255.255',
      'shared-address-space',
      'private',
      '100.64.0.0/10',
      'RFC 6598',
    ],
    ['169.254.1.1', 'link-local', 'special', '169.254.0.0/16', 'RFC 3927'],
    ['127.0.0.1', 'loopback', 'special', '127.0.0.0/8', 'RFC 1122'],
    ['0.0.0.0', 'this-network', 'special', '0.0.0.0/8', 'RFC 1122'],
    ['192.0.0.9', 'ietf-protocol', 'special', '192.0.0.0/24', 'RFC 6890'],
    ['203.0.113.7', 'documentation', 'special', '203.0.113.0/24', 'RFC 5737'],
    ['198.51.100.7', 'documentation', 'special', '198.51.100.0/24', 'RFC 5737'],
    ['192.0.2.1', 'documentation', 'special', '192.0.2.0/24', 'RFC 5737'],
    ['198.18.0.0', 'benchmarking', 'special', '198.18.0.0/15', 'RFC 2544'],
    ['198.19.255.255', 'benchmarking', 'special', '198.18.0.0/15', 'RFC 2544'],
    ['224.0.0.251', 'multicast', 'special', '224.0.0.0/4', 'RFC 5771'],
    ['239.255.255.250', 'multicast', 'special', '224.0.0.0/4', 'RFC 5771'],
    ['240.0.0.1', 'reserved', 'special', '240.0.0.0/4', 'RFC 1112'],
    ['255.255.255.254', 'reserved', 'special', '240.0.0.0/4', 'RFC 1112'],
    [
      '255.255.255.255',
      'limited-broadcast',
      'special',
      '255.255.255.255/32',
      'RFC 919',
    ],
  ];

  it.each(cases)('%s is %s', (ip, kind, scope, range, rfc) => {
    expect(classifyIPv4(ip)).toEqual({ kind, scope, range, rfc });
  });

  it('calls the edges just outside each block public', () => {
    for (const ip of [
      '172.15.255.255',
      '172.32.0.0',
      '100.128.0.0',
      '100.63.255.255',
      '198.20.0.0',
      '198.17.255.255',
      '8.8.8.8',
      '1.0.0.0',
      '11.0.0.0',
      '9.255.255.255',
      '192.169.0.0',
      '192.167.255.255',
      '169.253.255.255',
      '169.255.0.0',
      '126.255.255.255',
      '128.0.0.0',
      '223.255.255.255',
      '192.0.1.0',
      '192.0.3.0',
    ]) {
      expect(classifyIPv4(ip), ip).toEqual({
        kind: 'public',
        scope: 'public',
        range: '',
        rfc: '',
      });
    }
  });

  it('returns null for text that is not an address', () => {
    expect(classifyIPv4('999.1.1.1')).toBeNull();
    expect(classifyIPv4('')).toBeNull();
    expect(classifyIPv4('1.2.3.4/24')).toBeNull();
  });
});

describe('classicalClass', () => {
  it('uses the first octet', () => {
    expect(classicalClass('0.0.0.0')).toBe('A');
    expect(classicalClass('127.0.0.1')).toBe('A');
    expect(classicalClass('128.0.0.1')).toBe('B');
    expect(classicalClass('191.255.0.1')).toBe('B');
    expect(classicalClass('192.168.1.1')).toBe('C');
    expect(classicalClass('223.1.1.1')).toBe('C');
    expect(classicalClass('224.0.0.1')).toBe('D');
    expect(classicalClass('239.255.255.255')).toBe('D');
    expect(classicalClass('240.0.0.1')).toBe('E');
    expect(classicalClass('255.255.255.255')).toBe('E');
    expect(classicalClass('nope')).toBeNull();
  });
});

describe('subnet properties (seeded)', () => {
  it('keeps the ordering, membership and host-count invariants', () => {
    let state = 123456789;
    const next = (): number => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state;
    };
    for (let i = 0; i < 2000; i += 1) {
      const address = next();
      const prefix = next() % 33;
      const text = `${formatIPv4(address)}/${String(prefix)}`;
      const info = subnetInfo(text);
      expect(info, text).not.toBeNull();
      if (info === null) continue;
      const network = parseIPv4(info.network) ?? -1;
      const broadcast = parseIPv4(info.broadcast) ?? -1;
      const first = parseIPv4(info.firstHost) ?? -1;
      const last = parseIPv4(info.lastHost) ?? -1;
      expect(network).toBeLessThanOrEqual(first);
      expect(first).toBeLessThanOrEqual(last);
      expect(last).toBeLessThanOrEqual(broadcast);
      expect(info.usableHosts, text).toBe(last - first + 1);
      expect(info.totalAddresses).toBe(broadcast - network + 1);
      const c = info.cidr;
      for (const edge of [network, broadcast, first, last]) {
        expect(containsIp(c, formatIPv4(edge)), text).toBe(true);
      }
      if (network > 0) {
        expect(containsIp(c, formatIPv4(network - 1)), text).toBe(false);
      }
      if (broadcast < 4294967295) {
        expect(containsIp(c, formatIPv4(broadcast + 1)), text).toBe(false);
      }
      expect(containsIp(text, formatIPv4(address))).toBe(true);
    }
  });
});
