import { describe, expect, it } from 'vitest';
import { dhcpFixture } from './dhcpEngine.fixtures';
import { fixtureA } from './ipEngine.fixtures';
import type { LanState } from './lan';
import { configure } from './lan.fixtures';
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

describe('dhclient (unix)', () => {
  const banner = [
    'Internet Systems Consortium DHCP Client 4.4.1',
    'Copyright 2004-2018 Internet Systems Consortium.',
    'All rights reserved.',
    'For info, please visit https://www.isc.org/software/dhcp/',
    '',
  ];
  const xid = '0x5e7d1a2c';

  it('dhclient -v prints the exact conversation and binds', () => {
    const result = go(dhcpFixture(), 'dhclient -v', 'unix');
    expect(result.lines).toEqual([
      ...banner,
      'Listening on LPF/eth0/00:00:5e:00:53:01',
      'Sending on   LPF/eth0/00:00:5e:00:53:01',
      'Sending on   Socket/fallback',
      `DHCPDISCOVER on eth0 to 255.255.255.255 port 67 interval 3 (xid=${xid})`,
      'DHCPOFFER of 192.168.1.100 from 192.168.1.1',
      `DHCPREQUEST for 192.168.1.100 on eth0 to 255.255.255.255 port 67 (xid=${xid})`,
      `DHCPACK of 192.168.1.100 from 192.168.1.1 (xid=${xid})`,
      'bound to 192.168.1.100 -- renewal in 300 seconds.',
    ]);
    expect(result.lan?.dhcpClients.pc1?.ip).toBe('192.168.1.100');
  });

  it('the xid depends on the MAC', () => {
    const lines = go(
      dhcpFixture(),
      'dhclient -v',
      'unix',
      undefined,
      'pc2',
    ).lines;
    expect(lines.join('\n')).toContain('(xid=0x5e7d1a2f)');
  });

  it('dhclient without -v prints nothing on success', () => {
    const result = go(dhcpFixture(), 'dhclient', 'unix');
    expect(result.lines).toEqual([]);
    expect(result.lan?.dhcpClients.pc1?.ip).toBe('192.168.1.100');
  });

  it('dhclient -r releases and prints nothing', () => {
    const net = dhcpFixture();
    const lan = go(net, 'dhclient', 'unix').lan;
    const result = go(net, 'dhclient -r', 'unix', lan);
    expect(result.lines).toEqual([]);
    expect(result.lan?.dhcpClients.pc1).toBeUndefined();
  });

  it('no server: the discover is repeated, then it gives up', () => {
    const net = withoutServerCable(dhcpFixture());
    const lines = go(net, 'dhclient -v', 'unix').lines;
    expect(lines.slice(-4)).toEqual([
      `DHCPDISCOVER on eth0 to 255.255.255.255 port 67 interval 3 (xid=${xid})`,
      `DHCPDISCOVER on eth0 to 255.255.255.255 port 67 interval 6 (xid=${xid})`,
      'No DHCPOFFERS received.',
      'No working leases in persistent database - sleeping.',
    ]);
    expect(lines.join('\n')).not.toContain('bound to');
    expect(go(net, 'dhclient', 'unix').lines).toEqual([
      'No DHCPOFFERS received.',
      'No working leases in persistent database - sleeping.',
    ]);
  });

  it('a static host has nothing to ask for', () => {
    const result = go(fixtureA(), 'dhclient -v', 'unix');
    expect(result.lines).toEqual([
      'dhclient: this computer has a fixed address. Tick "Obtain an address automatically" in the builder first.',
    ]);
    expect(result).not.toHaveProperty('lan');
  });

  it.each([
    'dhclient -x',
    'dhclient -V',
    'dhclient eth0',
    'dhclient -v -r',
    'dhclient -1',
  ])('"%s" lists what is supported', (input) => {
    expect(go(dhcpFixture(), input, 'unix').lines).toEqual([
      'This practice terminal supports "dhclient", "dhclient -v" and "dhclient -r".',
    ]);
  });

  it('is not a Windows command', () => {
    expect(go(dhcpFixture(), 'dhclient -v', 'windows').lines[0]).toContain(
      'not recognized',
    );
  });

  it('does not use a typed address of a client that is set to DHCP', () => {
    const net = configure(dhcpFixture(), 'pc1', {
      ip: '10.9.9.9',
      mask: '/24',
    });
    expect(go(net, 'dhclient -v', 'unix').lines.join('\n')).not.toContain(
      '10.9.9.9',
    );
  });
});
