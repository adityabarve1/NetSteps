import { describe, expect, it } from 'vitest';
import { advanceLan, dhcpAcquire } from './dhcpEngine';
import { dhcpFixture } from './dhcpEngine.fixtures';
import { fixtureA } from './ipEngine.fixtures';
import { emptyLanState } from './lan';
import type { LanState } from './lan';
import { runCommand } from './terminal';
import type { CommandResult, TerminalOs } from './terminal';
import type { Network } from './network';

const go = (
  network: Network,
  input: string,
  os: TerminalOs,
  lan?: LanState,
  host = 'pc1',
): CommandResult => runCommand(network, host, input, os, lan);

const withoutServerCable = (network: Network): Network => ({
  ...network,
  links: network.links.filter((l) => l.id !== 'r1~sw1'),
});

const NO_ADAPTER =
  'The operation failed as no adapter is in the state permissible for this operation.';
const TIMED_OUT =
  'An error occurred while renewing interface Ethernet : unable to contact your DHCP server. Request has timed out.';
const BLOCK = [
  'Windows IP Configuration',
  '',
  'Ethernet adapter Ethernet:',
  '',
];

describe('ipconfig /renew', () => {
  it('a client with no lease asks, and prints the plain block', () => {
    const result = go(dhcpFixture(), 'ipconfig /renew', 'windows');
    expect(result.lines).toEqual([
      ...BLOCK,
      '   IPv4 Address. . . . . . . . . . . : 192.168.1.100',
      '   Subnet Mask . . . . . . . . . . . : 255.255.255.0',
      '   Default Gateway . . . . . . . . . : 192.168.1.1',
    ]);
    expect(result.lan?.dhcpClients.pc1?.ip).toBe('192.168.1.100');
  });

  it('a client with a lease renews it: same address, new acquiredAt', () => {
    const net = dhcpFixture();
    const first = go(net, 'ipconfig /renew', 'windows').lan;
    const aged = advanceLan(net, first ?? emptyLanState(), 100);
    // advanceLan renews at T1 (300 s) only; at 100 s the lease is as it was
    expect(aged.dhcpClients.pc1?.acquiredAt).toBe(0);
    const again = go(net, 'ipconfig /renew', 'windows', aged);
    expect(again.lan?.dhcpClients.pc1).toMatchObject({
      ip: '192.168.1.100',
      acquiredAt: 100,
    });
    expect(again.lines).toContain(
      '   IPv4 Address. . . . . . . . . . . : 192.168.1.100',
    );
  });

  it('no server: the timed-out message, and a first-time client falls back to link-local', () => {
    const net = withoutServerCable(dhcpFixture());
    const result = go(net, 'ipconfig /renew', 'windows');
    expect(result.lines).toEqual([TIMED_OUT]);
    expect(result.lan?.dhcpClients.pc1).toBeUndefined();
    expect(go(net, 'ipconfig', 'windows', result.lan).lines).toContain(
      '   Autoconfiguration IPv4 Address. . : 169.254.83.1',
    );
  });

  it('unplugging the server keeps the lease until it expires', () => {
    const net = dhcpFixture();
    const lan = go(net, 'ipconfig /renew', 'windows').lan;
    const cut = withoutServerCable(net);
    const result = go(cut, 'ipconfig /renew', 'windows', lan);
    expect(result.lines).toEqual([TIMED_OUT]);
    expect(result.lan?.dhcpClients.pc1?.ip).toBe('192.168.1.100');
    const later = advanceLan(cut, result.lan ?? emptyLanState(), 600);
    expect(later.dhcpClients.pc1).toBeUndefined();
  });

  it('a NAK sends the client back to DISCOVER: it ends with a new address', () => {
    const net = dhcpFixture();
    const lan = go(net, 'ipconfig /renew', 'windows').lan;
    // the server's pool moved away from the leased address
    const moved = dhcpFixture({ poolStart: '192.168.1.150' });
    const result = go(moved, 'ipconfig /renew', 'windows', lan);
    expect(result.lines).not.toEqual([TIMED_OUT]);
    expect(result.lines.slice(0, 4)).toEqual(BLOCK);
    expect(result.lines).toContain(
      '   IPv4 Address. . . . . . . . . . . : 192.168.1.150',
    );
    expect(result.lan?.dhcpClients.pc1).toMatchObject({ ip: '192.168.1.150' });
    expect(result.lan?.dhcpFallback.pc1).toBeUndefined();
  });

  it('a NAK with nothing left to offer ends link-local', () => {
    const lan = go(dhcpFixture(), 'ipconfig /renew', 'windows').lan;
    // the pool moved to one address, and another client takes it
    const moved = dhcpFixture({
      poolStart: '192.168.1.150',
      poolEnd: '192.168.1.150',
    });
    const taken = go(moved, 'ipconfig /renew', 'windows', lan, 'pc2').lan;
    expect(taken?.dhcpClients.pc2?.ip).toBe('192.168.1.150');
    const result = go(moved, 'ipconfig /renew', 'windows', taken);
    expect(result.lan?.dhcpClients.pc1).toBeUndefined();
    expect(result.lan?.dhcpFallback.pc1).toBe(true);
    expect(result.lines.join('\n')).toContain('169.254.');
  });

  it('a pool that is full times out too', () => {
    const net = dhcpFixture({ poolEnd: '192.168.1.100' });
    const lan = go(net, 'ipconfig /renew', 'windows').lan;
    expect(go(net, 'ipconfig /renew', 'windows', lan, 'pc2').lines).toEqual([
      TIMED_OUT,
    ]);
  });

  it('a static adapter has nothing to renew', () => {
    const result = go(fixtureA(), 'ipconfig /renew', 'windows');
    expect(result.lines).toEqual([NO_ADAPTER]);
    expect(result).not.toHaveProperty('lan');
  });

  it('is accepted in any case on Windows', () => {
    expect(go(dhcpFixture(), 'IPCONFIG /RENEW', 'windows').lan).toBeDefined();
    expect(go(dhcpFixture(), 'ipconfig /Renew', 'windows').lan).toBeDefined();
  });
});

describe('ipconfig /release', () => {
  it('removes the lease and prints the block with an empty gateway', () => {
    const net = dhcpFixture();
    const lan = go(net, 'ipconfig /renew', 'windows').lan;
    const result = go(net, 'ipconfig /release', 'windows', lan);
    expect(result.lines).toEqual([
      ...BLOCK,
      '   Default Gateway . . . . . . . . . : ',
    ]);
    expect(result.lan?.dhcpClients.pc1).toBeUndefined();
    expect(result.lan?.dhcpBindings.r1).toEqual([]);
  });

  it('a new client can then have the freed address', () => {
    const net = dhcpFixture();
    const one = go(net, 'ipconfig /renew', 'windows').lan;
    const freed = go(net, 'ipconfig /release', 'windows', one).lan;
    const two = go(net, 'ipconfig /renew', 'windows', freed, 'pc2').lan;
    expect(two?.dhcpClients.pc2?.ip).toBe('192.168.1.100');
  });

  it('a static adapter says no adapter is in the right state', () => {
    expect(go(fixtureA(), 'ipconfig /release', 'windows').lines).toEqual([
      NO_ADAPTER,
    ]);
  });

  it('a client with no lease just prints its current block', () => {
    const result = go(dhcpFixture(), 'ipconfig /release', 'windows');
    expect(result.lines).toEqual(BLOCK);
  });
});

describe('ipconfig options', () => {
  it.each(['/flushdns', '/displaydns', '/registerdns', '/all /renew', '/?'])(
    '"%s" gets the extended usage line',
    (option) => {
      expect(go(fixtureA(), `ipconfig ${option}`, 'windows').lines).toEqual([
        'This practice terminal supports "ipconfig", "ipconfig /all", "ipconfig /renew" and "ipconfig /release".',
      ]);
    },
  );

  it('unix has no ipconfig', () => {
    expect(go(fixtureA(), 'ipconfig /renew', 'unix').lines).toEqual([
      'ipconfig: command not found',
    ]);
  });
});

describe('ipconfig /all with DHCP', () => {
  const head = [
    'Windows IP Configuration',
    '',
    '   Host Name . . . . . . . . . . . . : PC1',
    '',
    'Ethernet adapter Ethernet:',
    '',
    '   Description . . . . . . . . . . . : Practice Ethernet Adapter',
    '   Physical Address. . . . . . . . . : 00-00-5E-00-53-01',
    '   DHCP Enabled. . . . . . . . . . . : Yes',
    '   Autoconfiguration Enabled . . . . : Yes',
  ];

  it('shows the lease, the server and DNS', () => {
    const lan = dhcpAcquire(dhcpFixture(), emptyLanState(), 'pc1').state;
    expect(go(dhcpFixture(), 'ipconfig /all', 'windows', lan).lines).toEqual([
      ...head,
      '   IPv4 Address. . . . . . . . . . . : 192.168.1.100(Preferred)',
      '   Subnet Mask . . . . . . . . . . . : 255.255.255.0',
      '   Lease Obtained. . . . . . . . . . : Monday, December 7, 2026 9:00:00 AM',
      '   Lease Expires . . . . . . . . . . : Monday, December 7, 2026 9:10:00 AM',
      '   Default Gateway . . . . . . . . . : 192.168.1.1',
      '   DHCP Server . . . . . . . . . . . : 192.168.1.1',
      '   DNS Servers . . . . . . . . . . . : 192.168.1.1',
    ]);
  });

  it('writes 12 PM, 12 AM and the next day correctly', () => {
    const net = dhcpFixture();
    const lan = dhcpAcquire(net, emptyLanState(), 'pc1').state;
    const lease = lan.dhcpClients.pc1;
    if (lease === undefined) throw new Error('fixture lease missing');
    const at = (seconds: number): string[] =>
      go(net, 'ipconfig /all', 'windows', {
        ...lan,
        dhcpClients: { pc1: { ...lease, acquiredAt: seconds } },
      }).lines.filter((l) => l.includes('Lease Obtained'));
    expect(at(3 * 3600)).toEqual([
      '   Lease Obtained. . . . . . . . . . : Monday, December 7, 2026 12:00:00 PM',
    ]);
    expect(at(15 * 3600)).toEqual([
      '   Lease Obtained. . . . . . . . . . : Tuesday, December 8, 2026 12:00:00 AM',
    ]);
    expect(at(15 * 3600 + 59 * 60 + 7)).toEqual([
      '   Lease Obtained. . . . . . . . . . : Tuesday, December 8, 2026 12:59:07 AM',
    ]);
    expect(at(24 * 3600 * 25 + 3600)).toEqual([
      '   Lease Obtained. . . . . . . . . . : Friday, January 1, 2027 10:00:00 AM',
    ]);
  });

  it('a client with no lease and no attempt shows DHCP Yes and no IPv4 lines', () => {
    expect(go(dhcpFixture(), 'ipconfig /all', 'windows').lines).toEqual(head);
  });

  it('link-local: the Autoconfiguration IPv4 Address line', () => {
    const net = dhcpFixture({ poolEnd: '192.168.1.100' });
    let lan = dhcpAcquire(net, emptyLanState(), 'pc1').state;
    lan = dhcpAcquire(net, lan, 'pc2').state;
    expect(
      go(net, 'ipconfig /all', 'windows', lan, 'pc2').lines.slice(8),
    ).toEqual([
      '   DHCP Enabled. . . . . . . . . . . : Yes',
      '   Autoconfiguration Enabled . . . . : Yes',
      '   Autoconfiguration IPv4 Address. . : 169.254.83.2(Preferred)',
      '   Subnet Mask . . . . . . . . . . . : 255.255.0.0',
      '   Default Gateway . . . . . . . . . : ',
    ]);
  });

  it('static hosts keep the Phase 2 output exactly', () => {
    const lines = go(fixtureA(), 'ipconfig /all', 'windows').lines;
    expect(lines).toContain('   DHCP Enabled. . . . . . . . . . . : No');
    expect(lines.join('\n')).not.toMatch(/Lease|DHCP Server|Autoconfiguration/);
  });

  it('ipconfig plain shows a leased address too', () => {
    const lan = dhcpAcquire(dhcpFixture(), emptyLanState(), 'pc1').state;
    expect(go(dhcpFixture(), 'ipconfig', 'windows', lan).lines).toContain(
      '   IPv4 Address. . . . . . . . . . . : 192.168.1.100',
    );
  });
});
