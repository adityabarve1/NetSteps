import { describe, expect, it } from 'vitest';
import { reconcileLan } from './lan';
import { configure, lanFixture, withoutLink } from './lan.fixtures';
import { device, net, pc } from './network.fixtures';
import type { Network } from './network';
import { runCommand } from './terminal';
import type { TerminalOs } from './terminal';
import { lines4 } from './terminal.fixtures';

const ping = (network: Network, to: string, os: TerminalOs, host = 'pc1') =>
  runCommand(network, host, `ping ${to}`, os);

const winHead = (ip: string) => `Pinging ${ip} with 32 bytes of data:`;
const winStats = (ip: string, received: number) => [
  '',
  `Ping statistics for ${ip}:`,
  `    Packets: Sent = 4, Received = ${String(received)}, Lost = ${String(4 - received)} (${String(received === 4 ? 0 : 100)}% loss),`,
];
const unixHead = (ip: string) => `PING ${ip} (${ip}) 56(84) bytes of data.`;
const unixStats = (ip: string, tail: string) => [
  '',
  `--- ${ip} ping statistics ---`,
  tail,
];

/** pc1 has an address but no cable at all. */
const unplugged = (): Network =>
  net([device('pc1', 'pc', { ip: '192.168.1.10', mask: '/24' })], []);

describe('ping through the LAN engine: ok', () => {
  it('windows: four replies, with the time the engine reports', () => {
    const result = ping(lanFixture(), '192.168.1.20', 'windows');
    expect(result.lines).toEqual([
      winHead('192.168.1.20'),
      ...lines4('Reply from 192.168.1.20: bytes=32 time=2ms TTL=128'),
      ...winStats('192.168.1.20', 4),
      'Approximate round trip times in milli-seconds:',
      '    Minimum = 2ms, Maximum = 2ms, Average = 2ms',
    ]);
    expect(result.lan?.now).toBe(4);
    expect(result.lan?.arpCaches.pc1).toEqual([
      { ip: '192.168.1.20', mac: '00:00:5e:00:53:02', learnedAt: 0 },
    ]);
  });

  it('unix: four replies and the rtt summary', () => {
    expect(ping(lanFixture(), '192.168.1.20', 'unix').lines).toEqual([
      unixHead('192.168.1.20'),
      ...[1, 2, 3, 4].map(
        (n) =>
          `64 bytes from 192.168.1.20: icmp_seq=${String(n)} ttl=64 time=2 ms`,
      ),
      ...unixStats(
        '192.168.1.20',
        '4 packets transmitted, 4 received, 0% packet loss, time 3004ms',
      ),
      'rtt min/avg/max/mdev = 2.000/2.000/2.000/0.000 ms',
    ]);
  });

  it('keeps the state between commands, so the second ping needs no ARP', () => {
    const first = ping(lanFixture(), '192.168.1.20', 'windows');
    const second = runCommand(
      lanFixture(),
      'pc1',
      'ping 192.168.1.20',
      'windows',
      first.lan,
    );
    expect(second.lan?.now).toBe(8);
    expect(second.lan?.arpCaches.pc1).toEqual(first.lan?.arpCaches.pc1);
  });

  it('answers a ping to its own address in under 1 ms', () => {
    const lines = ping(lanFixture(), '192.168.1.10', 'windows').lines;
    expect(lines[1]).toBe('Reply from 192.168.1.10: bytes=32 time<1ms TTL=128');
    expect(ping(lanFixture(), '192.168.1.10', 'unix').lines[1]).toContain(
      'time=0.05 ms',
    );
  });

  it('answers loopback without touching the state', () => {
    const result = ping(lanFixture(), '127.0.0.1', 'windows');
    expect(result.lines[1]).toBe(
      'Reply from 127.0.0.1: bytes=32 time<1ms TTL=128',
    );
    expect(result).not.toHaveProperty('lan');
  });
});

describe('ping through the LAN engine: arp-failed', () => {
  it('windows: four "Destination host unreachable" replies that count as received', () => {
    const result = ping(lanFixture(), '192.168.1.99', 'windows');
    expect(result.lines).toEqual([
      winHead('192.168.1.99'),
      ...lines4('Reply from 192.168.1.10: Destination host unreachable.'),
      '',
      'Ping statistics for 192.168.1.99:',
      '    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),',
    ]);
    expect(result.lan?.now).toBe(4);
  });

  it('unix: four errors and 100% packet loss', () => {
    expect(ping(lanFixture(), '192.168.1.99', 'unix').lines).toEqual([
      unixHead('192.168.1.99'),
      ...[1, 2, 3, 4].map(
        (n) =>
          `From 192.168.1.10 icmp_seq=${String(n)} Destination Host Unreachable`,
      ),
      ...unixStats(
        '192.168.1.99',
        '4 packets transmitted, 0 received, +4 errors, 100% packet loss, time 3004ms',
      ),
    ]);
  });

  it('a missing cable on the other side gives the same answer (ARP got no reply)', () => {
    const cut = withoutLink(lanFixture(), 'pc2~sw1');
    expect(ping(cut, '192.168.1.20', 'windows').lines[1]).toBe(
      'Reply from 192.168.1.10: Destination host unreachable.',
    );
  });

  it('an off-subnet target with a gateway nobody owns also ends in ARP', () => {
    const network = configure(lanFixture(), 'pc1', { gateway: '192.168.1.1' });
    expect(ping(network, '10.0.0.5', 'windows').lines[1]).toBe(
      'Reply from 192.168.1.10: Destination host unreachable.',
    );
  });
});

describe('ping through the LAN engine: no-ip-config and no-route', () => {
  const generalFailure = [
    winHead('192.168.1.20'),
    ...lines4('PING: transmit failed. General failure.'),
    ...winStats('192.168.1.20', 0),
  ];

  it('windows: General failure for no IP configuration', () => {
    const network = configure(lanFixture(), 'pc1', {
      ip: undefined,
      mask: undefined,
    });
    expect(ping(network, '192.168.1.20', 'windows').lines).toEqual(
      generalFailure,
    );
  });

  it('windows: General failure with no cable, and for a target needing a missing gateway', () => {
    expect(ping(unplugged(), '192.168.1.20', 'windows').lines).toEqual(
      generalFailure,
    );
    expect(ping(lanFixture(), '10.0.0.5', 'windows').lines).toEqual([
      winHead('10.0.0.5'),
      ...lines4('PING: transmit failed. General failure.'),
      ...winStats('10.0.0.5', 0),
    ]);
  });

  it('unix: one "Network is unreachable" line in every such case', () => {
    const noIp = configure(lanFixture(), 'pc1', { ip: undefined });
    for (const network of [noIp, unplugged(), lanFixture()]) {
      const target = network === noIp ? '192.168.1.20' : '10.0.0.5';
      expect(ping(network, target, 'unix').lines).toEqual([
        'ping: connect: Network is unreachable',
      ]);
    }
    expect(ping(unplugged(), '192.168.1.20', 'unix').lines).toEqual([
      'ping: connect: Network is unreachable',
    ]);
  });

  it('0.0.0.0 is no usable address', () => {
    expect(ping(lanFixture(), '0.0.0.0', 'windows').lines[1]).toBe(
      'PING: transmit failed. General failure.',
    );
    expect(ping(lanFixture(), '0.0.0.0', 'unix').lines).toEqual([
      'ping: connect: Network is unreachable',
    ]);
  });
});

describe('ping through the LAN engine: no-reply', () => {
  /** pc1 pinged pc2 once, then pc2's cable was pulled; the ARP entry is still fresh. */
  function staleCase() {
    const first = ping(lanFixture(), '192.168.1.20', 'windows');
    const cut = withoutLink(lanFixture(), 'pc2~sw1');
    const lan =
      first.lan === undefined ? undefined : reconcileLan(cut, first.lan);
    return { cut, lan };
  }

  it('windows: four timeouts and 100% loss', () => {
    const { cut, lan } = staleCase();
    expect(
      runCommand(cut, 'pc1', 'ping 192.168.1.20', 'windows', lan).lines,
    ).toEqual([
      winHead('192.168.1.20'),
      ...lines4('Request timed out.'),
      ...winStats('192.168.1.20', 0),
    ]);
  });

  it('unix: no per-packet lines at all, only the summary', () => {
    const { cut, lan } = staleCase();
    expect(
      runCommand(cut, 'pc1', 'ping 192.168.1.20', 'unix', lan).lines,
    ).toEqual([
      unixHead('192.168.1.20'),
      ...unixStats(
        '192.168.1.20',
        '4 packets transmitted, 0 received, 100% packet loss, time 3004ms',
      ),
    ]);
  });

  it('a gateway held by a PC gives no reply (a PC does not route)', () => {
    const network = net(
      [
        device('pc1', 'pc', {
          ip: '192.168.1.10',
          mask: '/24',
          gateway: '192.168.1.1',
        }),
        pc('pc2', '192.168.1.1'),
        device('sw1', 'switch'),
      ],
      [
        { id: 'a', a: 'pc1', b: 'sw1', bPort: 1 },
        { id: 'b', a: 'pc2', b: 'sw1', bPort: 2 },
      ],
    );
    expect(ping(network, '10.0.0.5', 'windows').lines[1]).toBe(
      'Request timed out.',
    );
  });
});

describe('ping through the LAN engine: unchanged messages', () => {
  it.each(['999.1.1.1', 'google.com', '01.2.3.4'])(
    'still says it could not find %s',
    (target) => {
      expect(ping(lanFixture(), target, 'windows').lines).toEqual([
        `Ping request could not find host ${target}. Please check the name and try again.`,
      ]);
      expect(ping(lanFixture(), target, 'unix').lines).toEqual([
        `ping: ${target}: Name or service not known`,
      ]);
      expect(ping(lanFixture(), target, 'unix')).not.toHaveProperty('lan');
    },
  );

  it('still prints the usage line without calling the engine', () => {
    expect(runCommand(lanFixture(), 'pc1', 'ping', 'unix')).toEqual({
      lines: ['Usage: ping <ip-address>'],
    });
  });
});
