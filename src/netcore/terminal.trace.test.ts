import { describe, expect, it } from 'vitest';
import {
  fixtureA,
  fixtureB,
  loopFixture,
  patchDevice,
} from './ipEngine.fixtures';
import { configure } from './lan.fixtures';
import { runCommand } from './terminal';
import type { TerminalOs } from './terminal';
import { lanFixture } from './lan.fixtures';

const run = (
  network = fixtureA(),
  input: string,
  os: TerminalOs = 'windows',
  host = 'pc1',
) => runCommand(network, host, input, os);

const winHead = (ip: string) => [
  '',
  `Tracing route to ${ip} over a maximum of 30 hops`,
  '',
];
const winEnd = ['', 'Trace complete.'];
const MESSAGE = (name: string) =>
  `This practice terminal supports "${name} <ip-address>". Use an IP address; names need DNS, which comes in Level 6.`;

describe('tracert (windows)', () => {
  it('prints the three exact rows of fixture A', () => {
    const result = run(fixtureA(), 'tracert 192.168.2.10');
    expect(result.lines).toEqual([
      ...winHead('192.168.2.10'),
      '  1     1 ms     1 ms     1 ms  192.168.1.1',
      '  2     2 ms     2 ms     2 ms  10.0.0.2',
      '  3     3 ms     3 ms     3 ms  192.168.2.10',
      ...winEnd,
    ]);
    expect(result.lan?.now).toBeGreaterThan(0);
  });

  it('a router that reports the net unreachable ends the trace', () => {
    expect(run(fixtureA(), 'tracert 172.16.0.5').lines).toEqual([
      ...winHead('172.16.0.5'),
      '  1  192.168.1.1  reports: Destination net unreachable.',
      ...winEnd,
    ]);
  });

  it('a router that cannot find the host says so', () => {
    expect(run(fixtureA(), 'tracert 192.168.2.99').lines).toEqual([
      ...winHead('192.168.2.99'),
      '  1     1 ms     1 ms     1 ms  192.168.1.1',
      '  2     2 ms     2 ms     2 ms  10.0.0.2',
      '  3  10.0.0.2  reports: Destination host unreachable.',
      ...winEnd,
    ]);
  });

  it('a source with no route reports itself', () => {
    const network = configure(fixtureA(), 'pc1', { gateway: undefined });
    expect(run(network, 'tracert 192.168.2.10').lines).toEqual([
      ...winHead('192.168.2.10'),
      '  1  192.168.1.10  reports: Destination net unreachable.',
      ...winEnd,
    ]);
  });

  it('its own address answers in under a millisecond', () => {
    expect(run(fixtureA(), 'tracert 192.168.1.10').lines).toEqual([
      ...winHead('192.168.1.10'),
      '  1    <1 ms    <1 ms    <1 ms  192.168.1.10',
      ...winEnd,
    ]);
  });

  it('a silent router gives a Request timed out row, then the trace goes on', () => {
    const quiet = patchDevice(fixtureA(), 'r2', { icmp: false });
    expect(run(quiet, 'tracert 192.168.2.10').lines).toEqual([
      ...winHead('192.168.2.10'),
      '  1     1 ms     1 ms     1 ms  192.168.1.1',
      '  2     *        *        *     Request timed out.',
      '  3     3 ms     3 ms     3 ms  192.168.2.10',
      ...winEnd,
    ]);
  });

  it('a routing loop prints 30 rows alternating between the two routers', () => {
    const lines = run(loopFixture(), 'tracert 172.16.0.5').lines;
    const rows = lines.slice(3, -2);
    expect(rows).toHaveLength(30);
    expect(rows[0]).toBe('  1     1 ms     1 ms     1 ms  192.168.1.1');
    expect(rows[1]).toBe('  2     2 ms     2 ms     2 ms  10.0.0.2');
    expect(rows[2]).toBe('  3     3 ms     3 ms     3 ms  10.0.0.1');
    expect(rows[3]).toContain('10.0.0.2');
    expect(rows[28]).toContain('10.0.0.1');
    expect(rows[29]).toContain('10.0.0.2');
    expect(rows[29]?.startsWith(' 30 ')).toBe(true);
    expect(lines.slice(-2)).toEqual(winEnd);
  });

  it('works through NAT, where only the inside address of the router shows first', () => {
    const rows = run(fixtureB(), 'tracert 203.0.113.50').lines;
    expect(rows[3]).toBe('  1     2 ms     2 ms     2 ms  192.168.1.1');
    expect(rows.at(-3)).toContain('203.0.113.50');
  });

  it.each([
    'tracert',
    'tracert -d 192.168.2.10',
    'tracert -h 5 192.168.2.10',
    'tracert -w 100 192.168.2.10',
    'tracert example.com',
    'tracert 192.168.2',
    'tracert 192.168.2.10 192.168.2.10',
    'tracert 999.1.1.1',
    'tracert /?',
  ])('"%s" explains what is supported', (input) => {
    const result = run(fixtureA(), input);
    expect(result.lines).toEqual([MESSAGE('tracert')]);
    expect(result).not.toHaveProperty('lan');
  });

  it('is not a Unix command, and traceroute is not a Windows one', () => {
    expect(run(fixtureA(), 'tracert 192.168.2.10', 'unix').lines).toEqual([
      'tracert: command not found',
    ]);
    expect(run(fixtureA(), 'traceroute 192.168.2.10').lines[0]).toContain(
      'not recognized',
    );
  });

  it('0.0.0.0 and a host with no address fail with General failure', () => {
    expect(run(fixtureA(), 'tracert 0.0.0.0').lines).toContain(
      '  1  General failure.',
    );
    const blank = configure(fixtureA(), 'pc1', { ip: undefined });
    expect(run(blank, 'tracert 192.168.2.10').lines).toContain(
      '  1  General failure.',
    );
  });

  it('command name and padding do not matter', () => {
    expect(run(fixtureA(), '  TRACERT   192.168.2.10 ').lines).toEqual(
      run(fixtureA(), 'tracert 192.168.2.10').lines,
    );
  });

  it('on a plain LAN the target is one hop away', () => {
    expect(run(lanFixture(), 'tracert 192.168.1.20').lines).toEqual([
      ...winHead('192.168.1.20'),
      '  1     2 ms     2 ms     2 ms  192.168.1.20',
      ...winEnd,
    ]);
  });
});

describe('traceroute (unix)', () => {
  const head = (ip: string) =>
    `traceroute to ${ip} (${ip}), 30 hops max, 60 byte packets`;

  it('prints the three exact rows of fixture A', () => {
    expect(run(fixtureA(), 'traceroute 192.168.2.10', 'unix').lines).toEqual([
      head('192.168.2.10'),
      ' 1  192.168.1.1 (192.168.1.1)  1.000 ms  1.000 ms  1.000 ms',
      ' 2  10.0.0.2 (10.0.0.2)  2.000 ms  2.000 ms  2.000 ms',
      ' 3  192.168.2.10 (192.168.2.10)  3.000 ms  3.000 ms  3.000 ms',
    ]);
  });

  it('flags a net unreachable with !N after the time', () => {
    expect(run(fixtureA(), 'traceroute 172.16.0.5', 'unix').lines).toEqual([
      head('172.16.0.5'),
      ' 1  192.168.1.1 (192.168.1.1)  1.000 ms !N  1.000 ms !N  1.000 ms !N',
    ]);
  });

  it('flags a host unreachable with !H', () => {
    expect(
      run(fixtureA(), 'traceroute 192.168.2.99', 'unix').lines.at(-1),
    ).toBe(' 3  10.0.0.2 (10.0.0.2)  2.000 ms !H  2.000 ms !H  2.000 ms !H');
  });

  it('a silent router gives * * *', () => {
    const quiet = patchDevice(fixtureA(), 'r2', { icmp: false });
    expect(run(quiet, 'traceroute 192.168.2.10', 'unix').lines).toEqual([
      head('192.168.2.10'),
      ' 1  192.168.1.1 (192.168.1.1)  1.000 ms  1.000 ms  1.000 ms',
      ' 2  * * *',
      ' 3  192.168.2.10 (192.168.2.10)  3.000 ms  3.000 ms  3.000 ms',
    ]);
  });

  it('a loop ends after 30 rows', () => {
    const lines = run(loopFixture(), 'traceroute 172.16.0.5', 'unix').lines;
    expect(lines).toHaveLength(31);
    expect(lines[30]?.startsWith('30 ')).toBe(true);
  });

  it('a source with no route says the network is unreachable', () => {
    const network = configure(fixtureA(), 'pc1', { gateway: undefined });
    expect(run(network, 'traceroute 192.168.2.10', 'unix').lines).toEqual([
      'connect: Network is unreachable',
    ]);
  });

  it('its own address answers in 0.050 ms', () => {
    expect(run(fixtureA(), 'traceroute 192.168.1.10', 'unix').lines[1]).toBe(
      ' 1  192.168.1.10 (192.168.1.10)  0.050 ms  0.050 ms  0.050 ms',
    );
  });

  it.each([
    'traceroute',
    'traceroute -n 192.168.2.10',
    'traceroute -I 192.168.2.10',
    'traceroute example.com',
    'traceroute 1.2.3',
    'traceroute 192.168.2.10 extra',
  ])('"%s" explains what is supported', (input) => {
    expect(run(fixtureA(), input, 'unix').lines).toEqual([
      MESSAGE('traceroute'),
    ]);
  });

  it('options stay case-sensitive and the command name is not', () => {
    expect(run(fixtureA(), 'TRACEROUTE 192.168.2.10', 'unix').lines[0]).toBe(
      head('192.168.2.10'),
    );
  });
});
