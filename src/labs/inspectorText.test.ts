import { describe, expect, it } from 'vitest';
import {
  clientLine,
  durationText,
  endpointText,
  networkText,
} from '@/labs/inspectorText';
import type { Lease } from '@/netcore/dhcp';

const lease: Lease = {
  ip: '192.168.1.100',
  mask: '255.255.255.0',
  serverIp: '192.168.1.1',
  serverId: 'r1',
  leaseSeconds: 600,
  acquiredAt: 0,
};

describe('durationText', () => {
  it('writes minutes and seconds', () => {
    expect(durationText(240)).toBe('4 min 0 s');
    expect(durationText(65)).toBe('1 min 5 s');
    expect(durationText(59)).toBe('59 s');
    expect(durationText(0)).toBe('0 s');
  });

  it('reads junk and negative numbers as 0 and rounds down', () => {
    expect(durationText(-5)).toBe('0 s');
    expect(durationText(Number.NaN)).toBe('0 s');
    expect(durationText(Infinity)).toBe('0 s');
    expect(durationText(90.9)).toBe('1 min 30 s');
  });
});

describe('networkText', () => {
  it('joins the network address and prefix length', () => {
    expect(networkText(0xc0a80200, 24)).toBe('192.168.2.0/24');
    expect(networkText(0, 0)).toBe('0.0.0.0/0');
    expect(networkText(0x0a000000, 30)).toBe('10.0.0.0/30');
  });

  it('never throws on a malformed route', () => {
    expect(networkText(-1, 24)).toBe('?/24');
    expect(networkText(2 ** 32, 24)).toBe('?/24');
    expect(networkText(Number.NaN, 99)).toBe('?/99');
  });
});

describe('endpointText', () => {
  it('shows address and port for tcp and udp', () => {
    expect(endpointText('tcp', '192.168.1.10', 50000)).toBe(
      '192.168.1.10:50000',
    );
    expect(endpointText('udp', '198.51.100.7', 49152)).toBe(
      '198.51.100.7:49152',
    );
  });

  it('shows the echo identifier for icmp, and nothing for a zero remote port', () => {
    expect(endpointText('icmp', '192.168.1.10', 1000)).toBe(
      '192.168.1.10 (echo id 1000)',
    );
    expect(endpointText('icmp', '203.0.113.50', 0)).toBe('203.0.113.50');
    expect(endpointText('tcp', '203.0.113.50', 0)).toBe('203.0.113.50:0');
  });
});

describe('clientLine', () => {
  it('says when the lease renews', () => {
    expect(clientLine('PC1', lease, 0, null)).toBe(
      'PC1: 192.168.1.100 from 192.168.1.1, renews in 5 min 0 s',
    );
    expect(clientLine('PC1', lease, 60, null)).toBe(
      'PC1: 192.168.1.100 from 192.168.1.1, renews in 4 min 0 s',
    );
  });

  it('says when it ends once the renewal time has passed', () => {
    expect(clientLine('PC1', lease, 300, null)).toBe(
      'PC1: 192.168.1.100 from 192.168.1.1, lease ends in 5 min 0 s',
    );
    expect(clientLine('PC1', lease, 590, null)).toBe(
      'PC1: 192.168.1.100 from 192.168.1.1, lease ends in 10 s',
    );
  });

  it('says so when there is no address or only a link-local one', () => {
    expect(clientLine('PC1', undefined, 0, null)).toBe('PC1: no address yet');
    expect(clientLine('PC2', undefined, 0, '169.254.83.1')).toBe(
      'PC2: no DHCP answer, using the link-local address 169.254.83.1',
    );
  });

  it('survives a lease with junk numbers', () => {
    const junk = { ...lease, leaseSeconds: Number.NaN };
    expect(clientLine('PC1', junk, 0, null)).toContain('PC1: 192.168.1.100');
  });
});
