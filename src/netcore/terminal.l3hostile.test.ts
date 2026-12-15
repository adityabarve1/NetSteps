import { describe, expect, it } from 'vitest';
import { dhcpFixture } from './dhcpEngine.fixtures';
import { chainFixture, fixtureA, fixtureB } from './ipEngine.fixtures';
import { runCommand } from './terminal';
import type { TerminalOs } from './terminal';
import type { Network } from './network';

const NSLOOKUP =
  'This practice terminal has no DNS yet. DNS arrives in Level 6, so use an IP address with ping and tracert.';

const commands = [
  'ping -i',
  'ping -i 999 1.2.3.4',
  'ping -t -1 1.2.3.4',
  'ping -i 1 ;',
  'tracert',
  'tracert ' + '9'.repeat(500),
  'tracert -h',
  'traceroute 1.2.3.4.5',
  'traceroute ../../etc',
  'route',
  'route print print',
  'route PRINT -4',
  'ip route add',
  'ip r flush',
  'ip a',
  'ip addr add',
  'ip address show eth0 extra',
  'ipconfig /renew /release',
  'ipconfig /',
  'ipconfig /RELEASE x',
  'dhclient -v -v',
  'dhclient --help',
  'dhclient ; rm',
  'nslookup',
  'nslookup example.com',
  'nslookup -type=any x',
  '__proto__',
  'ip __proto__',
];

const networks: [string, Network][] = [
  ['fixture A', fixtureA()],
  ['fixture B', fixtureB()],
  ['dhcp', dhcpFixture()],
  ['32-router chain', chainFixture(32)],
  ['empty', { devices: [], links: [] }],
  [
    'junk device',
    {
      devices: [
        {
          id: 'pc1',
          kind: 'pc',
          name: 5 as unknown as string,
          x: 0,
          y: 0,
          ip: 7 as unknown as string,
          mask: {} as unknown as string,
          dhcp: true,
        },
      ],
      links: [],
    },
  ],
];

describe('the Level 3 commands never throw on hostile input', () => {
  for (const [label, network] of networks) {
    for (const os of ['windows', 'unix'] as TerminalOs[]) {
      it(`${label} / ${os}`, () => {
        for (const command of commands) {
          for (const host of ['pc1', 'r1', 'nobody', '__proto__']) {
            const result = runCommand(network, host, command, os);
            expect(Array.isArray(result.lines)).toBe(true);
            expect(result.lines.every((l) => typeof l === 'string')).toBe(true);
          }
        }
      });
    }
  }

  it('a broken lan state is treated as empty', () => {
    for (const lan of [null, 5, { now: 'x' }, []] as unknown[]) {
      for (const input of [
        'ping 192.168.2.10',
        'tracert 192.168.2.10',
        'ip addr',
      ]) {
        const result = runCommand(
          fixtureA(),
          'pc1',
          input,
          input.startsWith('tracert') ? 'windows' : 'unix',
          lan as never,
        );
        expect(Array.isArray(result.lines)).toBe(true);
      }
    }
  });

  it('a broken lan state does not break a DHCP client either', () => {
    for (const lan of [{ now: 'x' }, 5, []] as unknown[]) {
      for (const input of ['ipconfig /all', 'ipconfig', 'ipconfig /renew']) {
        const result = runCommand(
          dhcpFixture(),
          'pc1',
          input,
          'windows',
          lan as never,
        );
        expect(result.lines.length).toBeGreaterThan(0);
      }
      for (const input of ['ip addr', 'ip route', 'ifconfig', 'dhclient -v']) {
        const result = runCommand(
          dhcpFixture(),
          'pc1',
          input,
          'unix',
          lan as never,
        );
        expect(Array.isArray(result.lines)).toBe(true);
      }
    }
  });

  it('routers have no command line', () => {
    expect(
      runCommand(fixtureA(), 'r1', 'route print', 'windows').lines,
    ).toEqual([
      'This device has no command line. Open a terminal on a PC or a server.',
    ]);
  });

  it('a 32-router chain traces to the end in 30 rows or fewer', () => {
    const lines = runCommand(
      chainFixture(32),
      'pc1',
      'tracert 192.168.2.10',
      'windows',
    ).lines;
    expect(lines.length).toBeLessThanOrEqual(35);
  });
});

describe('nslookup', () => {
  it.each(['windows', 'unix'] as const)('is a polite stub on %s', (os) => {
    for (const input of ['nslookup', 'nslookup example.com', 'NSLOOKUP -x y']) {
      const result = runCommand(fixtureA(), 'pc1', input, os);
      expect(result.lines).toEqual([NSLOOKUP]);
      expect(result).not.toHaveProperty('lan');
    }
  });
});
