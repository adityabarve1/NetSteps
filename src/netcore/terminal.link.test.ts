import { describe, expect, it } from 'vitest';
import { configure, lanFixture } from './lan.fixtures';
import { device, net } from './network.fixtures';
import type { Network } from './network';
import { runCommand } from './terminal';
import type { TerminalOs } from './terminal';

const run = (network: Network, input: string, os: TerminalOs, host = 'pc1') =>
  runCommand(network, host, input, os).lines;

const unplugged = (): Network =>
  net(
    [
      device('pc1', 'pc', {
        ip: '192.168.1.10',
        mask: '255.255.255.0',
        gateway: '192.168.1.1',
      }),
    ],
    [],
  );

const TRANSPORT = String.raw`\Device\Tcpip_{7C3A1F52-9E4B-4D8A-B1C6-2F0E5D9A8B34}`;

describe('ipconfig /all', () => {
  it('prints the full adapter block for a configured PC', () => {
    const network = configure(lanFixture(), 'pc1', {
      mask: '255.255.255.0',
      gateway: '192.168.1.1',
    });
    expect(run(network, 'ipconfig /all', 'windows')).toEqual([
      'Windows IP Configuration',
      '',
      '   Host Name . . . . . . . . . . . . : PC1',
      '',
      'Ethernet adapter Ethernet:',
      '',
      '   Description . . . . . . . . . . . : Practice Ethernet Adapter',
      '   Physical Address. . . . . . . . . : 00-00-5E-00-53-01',
      '   DHCP Enabled. . . . . . . . . . . : No',
      '   IPv4 Address. . . . . . . . . . . : 192.168.1.10(Preferred)',
      '   Subnet Mask . . . . . . . . . . . : 255.255.255.0',
      '   Default Gateway . . . . . . . . . : 192.168.1.1',
    ]);
  });

  it('leaves the gateway value empty when there is none', () => {
    const lines = run(lanFixture(), 'ipconfig /all', 'windows');
    expect(lines.at(-1)).toBe('   Default Gateway . . . . . . . . . : ');
  });

  it('shows Media State instead of addresses when there is no IP', () => {
    const network = configure(lanFixture(), 'pc1', {
      ip: undefined,
      mask: undefined,
    });
    expect(run(network, 'ipconfig /all', 'windows')).toEqual([
      'Windows IP Configuration',
      '',
      '   Host Name . . . . . . . . . . . . : PC1',
      '',
      'Ethernet adapter Ethernet:',
      '',
      '   Media State . . . . . . . . . . . : Media disconnected',
      '   Description . . . . . . . . . . . : Practice Ethernet Adapter',
      '   Physical Address. . . . . . . . . : 00-00-5E-00-53-01',
      '   DHCP Enabled. . . . . . . . . . . : No',
    ]);
  });

  it('keeps plain ipconfig unchanged and rejects other options', () => {
    expect(run(lanFixture(), 'ipconfig', 'windows')).toHaveLength(6);
    // Phase 3 (Task 11): Windows options are case-insensitive (C1) and /renew
    // is a real command, so neither is refused any more.
    for (const input of ['ipconfig /flushdns', 'ipconfig /all x']) {
      expect(run(lanFixture(), input, 'windows')).toEqual([
        'This practice terminal supports "ipconfig", "ipconfig /all", "ipconfig /renew" and "ipconfig /release".',
      ]);
    }
    expect(run(lanFixture(), 'ipconfig /ALL', 'windows')).toEqual(
      run(lanFixture(), 'ipconfig /all', 'windows'),
    );
    expect(run(lanFixture(), 'IPCONFIG   /all ', 'windows')).toHaveLength(12);
  });
});

describe('ipconfig with the cable out', () => {
  it('plain ipconfig says Media disconnected and shows no IPv4 lines', () => {
    expect(run(unplugged(), 'ipconfig', 'windows')).toEqual([
      'Windows IP Configuration',
      '',
      'Ethernet adapter Ethernet:',
      '',
      '   Media State . . . . . . . . . . . : Media disconnected',
    ]);
  });

  it('ipconfig /all says Media disconnected and shows no IPv4 lines', () => {
    const network = configure(unplugged(), 'pc1', { mac: '00:00:5e:00:53:01' });
    const lines = run(network, 'ipconfig /all', 'windows');
    expect(lines).toContain(
      '   Media State . . . . . . . . . . . : Media disconnected',
    );
    expect(lines.join('\n')).not.toMatch(/IPv4|Subnet|Gateway/);
    expect(lines).toContain(
      '   Physical Address. . . . . . . . . : 00-00-5E-00-53-01',
    );
  });
});

describe('getmac', () => {
  it('prints the table with the transport name when cabled', () => {
    expect(run(lanFixture(), 'getmac', 'windows')).toEqual([
      '',
      'Physical Address    Transport Name',
      '=================== ==========================================================',
      `00-00-5E-00-53-01   ${TRANSPORT}`,
    ]);
  });

  it('says Media disconnected when there is no cable', () => {
    const noMac = configure(unplugged(), 'pc1', { mac: undefined });
    expect(run(noMac, 'getmac', 'windows').at(-1)).toBe(
      'N/A                 Media disconnected',
    );
    const withMac = configure(unplugged(), 'pc1', { mac: '00:00:5e:00:53:01' });
    expect(run(withMac, 'getmac', 'windows').at(-1)).toBe(
      '00-00-5E-00-53-01   Media disconnected',
    );
  });

  it('refuses options and is not a Unix command', () => {
    expect(run(lanFixture(), 'getmac /v', 'windows')).toEqual([
      'This practice terminal supports plain "getmac", with no options.',
    ]);
    expect(run(lanFixture(), 'getmac', 'unix')).toEqual([
      'getmac: command not found',
    ]);
  });
});

describe('unix ifconfig', () => {
  it('adds the ether line after the inet line', () => {
    expect(run(lanFixture(), 'ifconfig', 'unix')).toEqual([
      'eth0: flags=4163<UP,BROADCAST,RUNNING,MULTICAST>  mtu 1500',
      '        inet 192.168.1.10  netmask 255.255.255.0',
      '        ether 00:00:5e:00:53:01  txqueuelen 1000  (Ethernet)',
    ]);
  });

  it('shows the ether line even without an IP address', () => {
    const network = configure(lanFixture(), 'pc1', {
      ip: undefined,
      mask: undefined,
    });
    expect(run(network, 'ifconfig', 'unix')).toEqual([
      'eth0: flags=4099<UP,BROADCAST,MULTICAST>  mtu 1500',
      '        ether 00:00:5e:00:53:01  txqueuelen 1000  (Ethernet)',
    ]);
  });
});

describe('unix ifconfig with the cable out', () => {
  it('drops RUNNING but keeps the inet line', () => {
    const network = configure(unplugged(), 'pc1', { mac: '00:00:5e:00:53:01' });
    expect(run(network, 'ifconfig', 'unix')).toEqual([
      'eth0: flags=4099<UP,BROADCAST,MULTICAST>  mtu 1500',
      '        inet 192.168.1.10  netmask 255.255.255.0',
      '        ether 00:00:5e:00:53:01  txqueuelen 1000  (Ethernet)',
    ]);
  });
});

describe('unix ip link', () => {
  const up = [
    '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN mode DEFAULT group default qlen 1000',
    '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00',
    '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP mode DEFAULT group default qlen 1000',
    '    link/ether 00:00:5e:00:53:01 brd ff:ff:ff:ff:ff:ff',
  ];

  it('prints lo and a cabled eth0', () => {
    expect(run(lanFixture(), 'ip link', 'unix')).toEqual(up);
    expect(run(lanFixture(), 'ip link show', 'unix')).toEqual(up);
  });

  it('shows NO-CARRIER and state DOWN with no cable', () => {
    const network = configure(unplugged(), 'pc1', { mac: '00:00:5e:00:53:01' });
    expect(run(network, 'ip link', 'unix')).toEqual([
      up[0],
      up[1],
      '2: eth0: <NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 qdisc fq_codel state DOWN mode DEFAULT group default qlen 1000',
      up[3],
    ]);
  });

  it('counts a cable to an unusable neighbour as no cable', () => {
    // "ghost" has no MAC, so the engine treats it as unplugged.
    const network = net(
      [
        device('pc1', 'pc', { ip: '192.168.1.10', mask: '/24' }),
        device('ghost', 'pc'),
      ],
      [{ id: 'l1', a: 'pc1', b: 'ghost' }],
    );
    expect(run(network, 'ip link', 'unix')[2]).toContain('state DOWN');
  });

  it('is not a Windows command and rejects other forms', () => {
    expect(run(lanFixture(), 'ip link', 'windows')[0]).toContain(
      'is not recognized',
    );
    expect(run(lanFixture(), 'ip link set', 'unix')).toEqual([
      'Command "set" is unknown, try "ip link help".',
    ]);
  });
});

describe('help', () => {
  it('lists the new commands for each OS', () => {
    const names = (os: TerminalOs) =>
      run(lanFixture(), 'help', os)
        .map((l) => /^ {2}(\S+)/.exec(l)?.[1])
        .filter(Boolean);
    expect(names('windows')).toEqual([
      'help',
      'ipconfig',
      'getmac',
      'arp',
      'route',
      'ping',
      'tracert',
      'nslookup',
      'cls',
    ]);
    expect(names('unix')).toEqual([
      'help',
      'ifconfig',
      'ip',
      'arp',
      'ping',
      'traceroute',
      'dhclient',
      'nslookup',
      'clear',
    ]);
  });
});
