import { describe, expect, it } from 'vitest';
import { advanceLan, dhcpAcquire } from './dhcpEngine';
import { dhcpFixture } from './dhcpEngine.fixtures';
import { fixtureA } from './ipEngine.fixtures';
import { emptyLanState } from './lan';
import { configure } from './lan.fixtures';
import { runCommand } from './terminal';
import type { LanState } from './lan';
import type { Network } from './network';

const addr = (
  network: Network,
  input = 'ip addr',
  lan?: LanState,
  host = 'pc1',
) => runCommand(network, host, input, 'unix', lan).lines;

const lo = [
  '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000',
  '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00',
  '    inet 127.0.0.1/8 scope host lo',
  '       valid_lft forever preferred_lft forever',
  '    inet6 ::1/128 scope host',
  '       valid_lft forever preferred_lft forever',
];
const up =
  '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000';
const down =
  '2: eth0: <NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 qdisc fq_codel state DOWN group default qlen 1000';

describe('ip addr (unix)', () => {
  it.each(['ip addr', 'ip addr show', 'ip address', 'ip a', 'ip a show'])(
    '"%s" prints lo and a static eth0',
    (input) => {
      expect(addr(fixtureA(), input)).toEqual([
        ...lo,
        up,
        '    link/ether 00:00:5e:00:53:01 brd ff:ff:ff:ff:ff:ff',
        '    inet 192.168.1.10/24 brd 192.168.1.255 scope global eth0',
        '       valid_lft forever preferred_lft forever',
        '    inet6 fe80::200:5eff:fe00:5301/64 scope link',
        '       valid_lft forever preferred_lft forever',
      ]);
    },
  );

  it('has no "mode DEFAULT" (that is ip link)', () => {
    expect(addr(fixtureA()).join('\n')).not.toContain('mode DEFAULT');
  });

  it('with no cable: NO-CARRIER and state DOWN', () => {
    const alone: Network = { ...fixtureA(), links: [] };
    const lines = addr(alone);
    expect(lines[6]).toBe(down);
    expect(lines).toContain(
      '    inet 192.168.1.10/24 brd 192.168.1.255 scope global eth0',
    );
  });

  it('with no IP settings: only the link line and the IPv6 address', () => {
    const network = configure(fixtureA(), 'pc1', { ip: undefined });
    expect(addr(network).slice(6)).toEqual([
      up,
      '    link/ether 00:00:5e:00:53:01 brd ff:ff:ff:ff:ff:ff',
      '    inet6 fe80::200:5eff:fe00:5301/64 scope link',
      '       valid_lft forever preferred_lft forever',
    ]);
  });

  it('with no MAC: no link/ether and no inet6 line', () => {
    const network = configure(fixtureA(), 'pc1', { mac: undefined });
    const text = addr(network).join('\n');
    expect(text).not.toContain('inet6 fe80');
    expect(text).toContain('link/ether 00:00:00:00:00:00');
  });

  it('a /25 gets its own broadcast', () => {
    const network = configure(fixtureA(), 'pc1', {
      ip: '10.1.2.200',
      mask: '255.255.255.128',
    });
    expect(addr(network)).toContain(
      '    inet 10.1.2.200/25 brd 10.1.2.255 scope global eth0',
    );
  });

  describe('DHCP', () => {
    const bound = () =>
      dhcpAcquire(dhcpFixture(), emptyLanState(), 'pc1').state;

    it('says dynamic and counts the lease down', () => {
      const net = dhcpFixture();
      const first = addr(net, 'ip addr', bound());
      expect(first).toContain(
        '    inet 192.168.1.100/24 brd 192.168.1.255 scope global dynamic eth0',
      );
      expect(first).toContain('       valid_lft 600sec preferred_lft 600sec');
      const later = advanceLan(net, bound(), 60);
      expect(addr(net, 'ip addr', later)).toContain(
        '       valid_lft 540sec preferred_lft 540sec',
      );
    });

    it('a client with no lease and no attempt shows no inet line', () => {
      expect(
        addr(dhcpFixture(), 'ip addr', emptyLanState()).join('\n'),
      ).not.toContain('scope global');
    });

    it('a client that fell back to link-local shows a 169.254 address, scope link', () => {
      const full = dhcpFixture({ poolEnd: '192.168.1.100' });
      let lan = dhcpAcquire(full, emptyLanState(), 'pc1').state;
      lan = dhcpAcquire(full, lan, 'pc2').state;
      expect(addr(full, 'ip addr', lan, 'pc2')).toContain(
        '    inet 169.254.83.2/16 brd 169.254.255.255 scope link eth0',
      );
    });

    it('typed static fields are ignored while DHCP is on', () => {
      const net = configure(dhcpFixture(), 'pc1', {
        ip: '10.9.9.9',
        mask: '/24',
      });
      expect(addr(net, 'ip addr', bound()).join('\n')).not.toContain(
        '10.9.9.9',
      );
    });
  });

  it.each([
    'ip addr add 192.168.1.50/24 dev eth0',
    'ip addr del 192.168.1.10/24 dev eth0',
    'ip addr flush dev eth0',
    'ip a add 1.2.3.4/8 dev eth0',
    'ip addr show dev eth0',
  ])('"%s" is refused', (input) => {
    expect(addr(fixtureA(), input)).toEqual([
      'This practice terminal only shows addresses: ip addr.',
    ]);
  });

  it('stays case-sensitive', () => {
    expect(addr(fixtureA(), 'ip ADDR')).toEqual([
      'Object "ADDR" is unknown, try "ip help".',
    ]);
  });

  it('is not a Windows command and returns no lan', () => {
    expect(
      runCommand(fixtureA(), 'pc1', 'ip addr', 'windows').lines[0],
    ).toContain('not recognized');
    expect(runCommand(fixtureA(), 'pc1', 'ip addr', 'unix')).not.toHaveProperty(
      'lan',
    );
  });
});
