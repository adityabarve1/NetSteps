import { describe, expect, it } from 'vitest';
import { dhcpAcquire } from './dhcpEngine';
import { dhcpFixture } from './dhcpEngine.fixtures';
import { fixtureA } from './ipEngine.fixtures';
import { configure, lanFixture } from './lan.fixtures';
import { emptyLanState } from './lan';
import { runCommand } from './terminal';
import type { TerminalOs } from './terminal';
import type { LanState } from './lan';
import type { Network } from './network';

const run = (
  network: Network,
  input: string,
  os: TerminalOs,
  lan?: LanState,
  host = 'pc1',
) => runCommand(network, host, input, os, lan).lines;

const rule = '='.repeat(75);
// Columns of Microsoft's documented example, right-aligned.
const row = (a: string, b: string, c: string, d: string, e: string) =>
  `${a.padStart(17)}${b.padStart(17)}${c.padStart(17)}${d.padStart(16)}${e.padStart(7)}`;
const HEADER =
  'Network Destination        Netmask          Gateway       Interface  Metric';
const TAIL = [rule, 'Persistent Routes:', '  None'];
const NONE = '255.255.255.255';

function table(rows: string[]): string[] {
  return [
    rule,
    'Interface List',
    '  4...00 00 5e 00 53 01 ......Practice Ethernet Adapter',
    '  1...........................Software Loopback Interface 1',
    rule,
    '',
    'IPv4 Route Table',
    rule,
    'Active Routes:',
    HEADER,
    ...rows,
    ...TAIL,
  ];
}

const loopRows = [
  row('127.0.0.0', '255.0.0.0', 'On-link', '127.0.0.1', '331'),
  row('127.0.0.1', NONE, 'On-link', '127.0.0.1', '331'),
  row('127.255.255.255', NONE, 'On-link', '127.0.0.1', '331'),
];

describe('route print (windows)', () => {
  it('prints the full table for PC1 of fixture A', () => {
    const lines = run(fixtureA(), 'route print', 'windows');
    expect(lines).toEqual(
      table([
        row('0.0.0.0', '0.0.0.0', '192.168.1.1', '192.168.1.10', '25'),
        ...loopRows,
        row('192.168.1.0', '255.255.255.0', 'On-link', '192.168.1.10', '281'),
        row('192.168.1.10', NONE, 'On-link', '192.168.1.10', '281'),
        row('192.168.1.255', NONE, 'On-link', '192.168.1.10', '281'),
        row('224.0.0.0', '240.0.0.0', 'On-link', '127.0.0.1', '331'),
        row('224.0.0.0', '240.0.0.0', 'On-link', '192.168.1.10', '281'),
        row(NONE, NONE, 'On-link', '127.0.0.1', '331'),
        row(NONE, NONE, 'On-link', '192.168.1.10', '281'),
      ]),
    );
    // one literal row, so the widths are pinned independently of `row`
    expect(lines[10]).toBe(
      '          0.0.0.0          0.0.0.0      192.168.1.1    192.168.1.10     25',
    );
  });

  it('has no default row without a gateway', () => {
    const network = configure(fixtureA(), 'pc1', { gateway: undefined });
    expect(run(network, 'route print', 'windows')[10]).toBe(loopRows[0]);
  });

  it('ignores a gateway that is not on the PC subnet', () => {
    const network = configure(fixtureA(), 'pc1', { gateway: '10.9.9.9' });
    expect(run(network, 'route print', 'windows').join('\n')).not.toContain(
      '10.9.9.9',
    );
  });

  it('a host with no configuration prints the header and the loopback rows only', () => {
    const network = configure(fixtureA(), 'pc1', { ip: undefined });
    expect(run(network, 'route print', 'windows')).toEqual(
      table([
        ...loopRows,
        row('224.0.0.0', '240.0.0.0', 'On-link', '127.0.0.1', '331'),
        row(NONE, NONE, 'On-link', '127.0.0.1', '331'),
      ]),
    );
  });

  it('uses the mask of the host (a /25 has its own broadcast)', () => {
    const network = configure(fixtureA(), 'pc1', {
      ip: '192.168.1.130',
      mask: '255.255.255.128',
      gateway: undefined,
    });
    const text = run(network, 'route print', 'windows').join('\n');
    expect(text).toContain(
      row(
        '192.168.1.128',
        '255.255.255.128',
        'On-link',
        '192.168.1.130',
        '281',
      ),
    );
    expect(text).toContain(
      row('192.168.1.255', NONE, 'On-link', '192.168.1.130', '281'),
    );
  });

  it('a DHCP client shows its leased address', () => {
    const lan = dhcpAcquire(dhcpFixture(), emptyLanState(), 'pc1').state;
    const text = run(dhcpFixture(), 'route print', 'windows', lan).join('\n');
    expect(text).toContain(
      row('0.0.0.0', '0.0.0.0', '192.168.1.1', '192.168.1.100', '25'),
    );
  });

  it.each([
    'route',
    'route -4 print',
    'route -6 print',
    'route add 10.0.0.0 mask 255.0.0.0 192.168.1.1',
    'route delete 10.0.0.0',
    'route change 10.0.0.0 192.168.1.1',
    'route print 192.168.*',
    'route print extra',
  ])('"%s" is refused', (input) => {
    expect(run(fixtureA(), input, 'windows')).toEqual([
      'This practice terminal supports plain "route print". Changing routes is done in the builder.',
    ]);
  });

  it('accepts any case for the option (Windows) and the name', () => {
    const expected = run(fixtureA(), 'route print', 'windows');
    expect(run(fixtureA(), 'ROUTE PRINT', 'windows')).toEqual(expected);
    expect(run(fixtureA(), 'route Print', 'windows')).toEqual(expected);
  });

  it('is not a Unix command', () => {
    expect(run(fixtureA(), 'route print', 'unix')).toEqual([
      'route: command not found',
    ]);
  });

  it('never changes the lan state', () => {
    expect(
      runCommand(fixtureA(), 'pc1', 'route print', 'windows'),
    ).not.toHaveProperty('lan');
  });
});

describe('ip route (unix)', () => {
  const staticRoutes = [
    'default via 192.168.1.1 dev eth0',
    '192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.10',
  ];

  it.each(['ip route', 'ip route show', 'ip r', 'ip r show'])(
    '"%s" prints the static routes',
    (input) => {
      expect(run(fixtureA(), input, 'unix')).toEqual(staticRoutes);
    },
  );

  it('has no default line without a gateway', () => {
    const network = configure(fixtureA(), 'pc1', { gateway: undefined });
    expect(run(network, 'ip route', 'unix')).toEqual([staticRoutes[1]]);
  });

  it('prints nothing without a configuration or without a cable', () => {
    const blank = configure(fixtureA(), 'pc1', { ip: undefined });
    expect(run(blank, 'ip route', 'unix')).toEqual([]);
    const alone: Network = { ...fixtureA(), links: [] };
    expect(run(alone, 'ip route', 'unix')).toEqual([]);
  });

  it('shows the real network for a /25', () => {
    const network = configure(fixtureA(), 'pc1', {
      ip: '10.1.2.200',
      mask: '255.255.255.128',
      gateway: undefined,
    });
    expect(run(network, 'ip route', 'unix')).toEqual([
      '10.1.2.128/25 dev eth0 proto kernel scope link src 10.1.2.200',
    ]);
  });

  it('a DHCP client shows proto dhcp and metric 100', () => {
    const lan = dhcpAcquire(dhcpFixture(), emptyLanState(), 'pc1').state;
    expect(run(dhcpFixture(), 'ip route', 'unix', lan)).toEqual([
      'default via 192.168.1.1 dev eth0 proto dhcp src 192.168.1.100 metric 100',
      '192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.100 metric 100',
    ]);
  });

  it('a client that fell back to link-local shows the 169.254.0.0/16 route', () => {
    const full = dhcpFixture({ poolEnd: '192.168.1.100' });
    let lan = dhcpAcquire(full, emptyLanState(), 'pc1').state;
    lan = dhcpAcquire(full, lan, 'pc2').state;
    expect(run(full, 'ip route', 'unix', lan, 'pc2')).toEqual([
      '169.254.0.0/16 dev eth0 proto kernel scope link src 169.254.83.2 metric 1000',
    ]);
  });

  it.each([
    'ip route add 10.0.0.0/8 via 192.168.1.1',
    'ip route del default',
    'ip route flush',
    'ip route show table all',
    'ip r add default via 1.2.3.4',
  ])('"%s" is refused', (input) => {
    expect(run(fixtureA(), input, 'unix')).toEqual([
      'This practice terminal only shows routes: ip route.',
    ]);
  });

  it('is not a Windows command and stays case-sensitive', () => {
    expect(run(lanFixture(), 'ip route', 'windows')[0]).toContain(
      'not recognized',
    );
    expect(run(fixtureA(), 'ip ROUTE', 'unix')).toEqual([
      'Object "ROUTE" is unknown, try "ip help".',
    ]);
  });
});
