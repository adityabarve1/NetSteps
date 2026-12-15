import { describe, expect, it } from 'vitest';
import { fixtureA, fixtureB, patchDevice } from './ipEngine.fixtures';
import { configure } from './lan.fixtures';
import { runCommand } from './terminal';
import type { TerminalOs } from './terminal';
import type { LanState } from '@/netcore/lan';

const run = (
  network = fixtureA(),
  input: string,
  os: TerminalOs = 'windows',
  lan?: LanState,
  host = 'pc1',
) => runCommand(network, host, input, os, lan);

const four = (line: string): string[] => [line, line, line, line];
const unixSeq = (make: (n: number) => string): string[] =>
  [1, 2, 3, 4].map(make);

describe('ping across routers: success', () => {
  it('windows: the reply TTL is 128 minus the two routers on the way back', () => {
    expect(run(fixtureA(), 'ping 192.168.2.10').lines).toEqual([
      'Pinging 192.168.2.10 with 32 bytes of data:',
      ...four('Reply from 192.168.2.10: bytes=32 time=3ms TTL=126'),
      '',
      'Ping statistics for 192.168.2.10:',
      '    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),',
      'Approximate round trip times in milli-seconds:',
      '    Minimum = 3ms, Maximum = 3ms, Average = 3ms',
    ]);
  });

  it('unix: ttl=62 and the rtt line', () => {
    expect(run(fixtureA(), 'ping 192.168.2.10', 'unix').lines).toEqual([
      'PING 192.168.2.10 (192.168.2.10) 56(84) bytes of data.',
      ...unixSeq(
        (n) =>
          `64 bytes from 192.168.2.10: icmp_seq=${String(n)} ttl=62 time=3 ms`,
      ),
      '',
      '--- 192.168.2.10 ping statistics ---',
      '4 packets transmitted, 4 received, 0% packet loss, time 3004ms',
      'rtt min/avg/max/mdev = 3.000/3.000/3.000/0.000 ms',
    ]);
  });

  it('returns the new lan state: four seconds on, ARP learned for the gateway', () => {
    const result = run(fixtureA(), 'ping 192.168.2.10');
    expect(result.lan?.now).toBe(4);
    expect(result.lan?.arpCaches.pc1?.map((e) => e.ip)).toEqual([
      '192.168.1.1',
    ]);
  });

  it('a ping through NAT is answered, and the router now holds a table entry', () => {
    const result = run(fixtureB(), 'ping 203.0.113.50');
    expect(result.lines[1]).toBe(
      'Reply from 203.0.113.50: bytes=32 time=4ms TTL=126',
    );
    expect(result.lan?.natTables.r1?.length).toBeGreaterThan(0);
  });

  it('a silent router still forwards: the echo reply arrives', () => {
    const quiet = patchDevice(fixtureA(), 'r2', { icmp: false });
    expect(run(quiet, 'ping 192.168.2.10').lines[1]).toContain('TTL=126');
  });
});

describe('ping across routers: ICMP errors', () => {
  it('windows: TTL expired in transit counts as received', () => {
    expect(run(fixtureA(), 'ping -i 1 192.168.2.10').lines).toEqual([
      'Pinging 192.168.2.10 with 32 bytes of data:',
      ...four('Reply from 192.168.1.1: TTL expired in transit.'),
      '',
      'Ping statistics for 192.168.2.10:',
      '    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),',
    ]);
  });

  it('windows: the router that runs out of TTL is the one named', () => {
    expect(run(fixtureA(), 'ping -i 2 192.168.2.10').lines[1]).toBe(
      'Reply from 10.0.0.2: TTL expired in transit.',
    );
  });

  it('windows: a TTL just big enough gets a reply with what is left', () => {
    expect(run(fixtureA(), 'ping -i 3 192.168.2.10').lines[1]).toBe(
      'Reply from 192.168.2.10: bytes=32 time=3ms TTL=1',
    );
  });

  it('unix: Time to live exceeded, four errors, 100% loss', () => {
    expect(run(fixtureA(), 'ping -t 2 192.168.2.10', 'unix').lines).toEqual([
      'PING 192.168.2.10 (192.168.2.10) 56(84) bytes of data.',
      ...unixSeq(
        (n) => `From 10.0.0.2 icmp_seq=${String(n)} Time to live exceeded`,
      ),
      '',
      '--- 192.168.2.10 ping statistics ---',
      '4 packets transmitted, 0 received, +4 errors, 100% packet loss, time 3004ms',
    ]);
  });

  it('a router with no route sends Destination net unreachable', () => {
    expect(run(fixtureA(), 'ping 172.16.0.5').lines).toEqual([
      'Pinging 172.16.0.5 with 32 bytes of data:',
      ...four('Reply from 192.168.1.1: Destination net unreachable.'),
      '',
      'Ping statistics for 172.16.0.5:',
      '    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),',
    ]);
    expect(run(fixtureA(), 'ping 172.16.0.5', 'unix').lines[1]).toBe(
      'From 192.168.1.1 icmp_seq=1 Destination Net Unreachable',
    );
  });

  it('the last router cannot find the host: it reports with its address on the link the packet came in on', () => {
    expect(run(fixtureA(), 'ping 192.168.2.99').lines[1]).toBe(
      'Reply from 10.0.0.2: Destination host unreachable.',
    );
    expect(run(fixtureA(), 'ping 192.168.2.99', 'unix').lines[1]).toBe(
      'From 10.0.0.2 icmp_seq=1 Destination Host Unreachable',
    );
  });

  it('a router that has been told to stay silent gives a timeout, not an error', () => {
    const quiet = patchDevice(fixtureA(), 'r1', { icmp: false });
    expect(run(quiet, 'ping 172.16.0.5').lines[1]).toBe('Request timed out.');
    expect(run(quiet, 'ping 172.16.0.5', 'unix').lines).toEqual([
      'PING 172.16.0.5 (172.16.0.5) 56(84) bytes of data.',
      '',
      '--- 172.16.0.5 ping statistics ---',
      '4 packets transmitted, 0 received, 100% packet loss, time 3004ms',
    ]);
  });
});

describe('the ping TTL flag', () => {
  const usage = ['Usage: ping <ip-address>'];

  it.each([
    'ping -i 0 192.168.2.10',
    'ping -i 256 192.168.2.10',
    'ping -i -1 192.168.2.10',
    'ping -i abc 192.168.2.10',
    'ping -i 1.5 192.168.2.10',
    'ping -i 0005 192.168.2.10',
    'ping -i 1e1 192.168.2.10',
    'ping -i 99999999999999999999 192.168.2.10',
    'ping -i 1',
    'ping -i',
    'ping -i 1 192.168.2.10 extra',
    'ping -t 5 192.168.2.10',
    'ping -n 1 192.168.2.10',
  ])('windows: "%s" gives the usage line', (input) => {
    expect(run(fixtureA(), input).lines).toEqual(usage);
    expect(run(fixtureA(), input)).not.toHaveProperty('lan');
  });

  it.each([
    'ping -t 0 192.168.2.10',
    'ping -t 256 192.168.2.10',
    'ping -t x 192.168.2.10',
    'ping -t 1',
    'ping -c 1 192.168.2.10',
    'ping -T 5 192.168.2.10',
  ])('unix: "%s" gives the usage line', (input) => {
    expect(run(fixtureA(), input, 'unix').lines).toEqual(usage);
  });

  it('unix: -i is the interval on Linux, so it gets its own explanation', () => {
    expect(run(fixtureA(), 'ping -i 1 192.168.2.10', 'unix').lines).toEqual([
      'This practice terminal supports "ping -t <ttl> <ip>" on Linux.',
    ]);
  });

  it('accepts leading zeros up to three digits', () => {
    expect(run(fixtureA(), 'ping -i 002 192.168.2.10').lines[1]).toBe(
      'Reply from 10.0.0.2: TTL expired in transit.',
    );
  });

  it('accepts the whole range, 1 and 255', () => {
    expect(run(fixtureA(), 'ping -i 255 192.168.2.10').lines[1]).toContain(
      'TTL=253',
    );
    expect(
      run(fixtureA(), 'ping -t 255 192.168.2.10', 'unix').lines[1],
    ).toContain('ttl=253');
  });
});

describe('ping with the DHCP and link-local rules', () => {
  it('a DHCP client with no lease has no configuration: General failure', () => {
    const network = configure(fixtureA(), 'pc1', { dhcp: true });
    expect(run(network, 'ping 192.168.2.10').lines[1]).toBe(
      'PING: transmit failed. General failure.',
    );
  });

  it('keeps the Phase 2 failure lines on a routed network', () => {
    const network = configure(fixtureA(), 'pc1', { gateway: undefined });
    expect(run(network, 'ping 192.168.2.10').lines[1]).toBe(
      'PING: transmit failed. General failure.',
    );
    expect(run(network, 'ping 192.168.2.10', 'unix').lines).toEqual([
      'ping: connect: Network is unreachable',
    ]);
  });

  it('own address and loopback still answer on a routed host', () => {
    expect(run(fixtureA(), 'ping 192.168.1.10').lines[1]).toBe(
      'Reply from 192.168.1.10: bytes=32 time<1ms TTL=128',
    );
    expect(run(fixtureA(), 'ping 127.0.0.1', 'unix').lines[1]).toContain(
      'ttl=64',
    );
  });
});
