import { describe, expect, it } from 'vitest';
import { hostConfig } from '@/netcore/hostConfig';
import { emptyLanState, type LanState } from '@/netcore/lanFrames';
import type { Device } from '@/netcore/network';
import { device, net, pc, router, server } from '@/netcore/network.fixtures';

const lan = emptyLanState();

// A test builds a lease by hand (possibly malformed) and casts the state.
function withLease(id: string, lease: Record<string, unknown>): LanState {
  return { ...lan, dhcpClients: { [id]: lease } } as unknown as LanState;
}

describe('hostConfig', () => {
  it('returns the static settings of a pc', () => {
    const d: Device = { ...pc('pc1', '192.168.1.10'), gateway: '192.168.1.1' };
    expect(hostConfig(net([d], []), lan, d)).toEqual({
      ip: '192.168.1.10',
      mask: '/24',
      gateway: '192.168.1.1',
      source: 'static',
    });
  });

  it('works for a server too', () => {
    const d = server('server1', '10.0.0.5', '255.255.255.0');
    expect(hostConfig(net([d], []), lan, d)).toEqual({
      ip: '10.0.0.5',
      mask: '255.255.255.0',
      source: 'static',
    });
  });

  it('drops a gateway outside the subnet but keeps the rest', () => {
    const d: Device = { ...pc('pc1', '192.168.1.10'), gateway: '192.168.2.1' };
    const c = hostConfig(net([d], []), lan, d);
    expect(c).toEqual({ ip: '192.168.1.10', mask: '/24', source: 'static' });
    expect(c).not.toHaveProperty('gateway');
  });

  it('drops an unparseable gateway', () => {
    const d: Device = { ...pc('pc1', '192.168.1.10'), gateway: 'nope' };
    expect(hostConfig(net([d], []), lan, d)?.gateway).toBeUndefined();
  });

  it('is null when the mask or the ip is missing', () => {
    const noMask: Device = { ...device('pc1', 'pc'), ip: '192.168.1.10' };
    const noIp: Device = { ...device('pc2', 'pc'), mask: '/24' };
    expect(hostConfig(net([noMask], []), lan, noMask)).toBeNull();
    expect(hostConfig(net([noIp], []), lan, noIp)).toBeNull();
  });

  it('is null for hostile values and never throws', () => {
    for (const ip of ['999.1.1.1', '', ' 192.168.1.10', '1.2.3']) {
      const d: Device = { ...pc('pc1', ip) };
      expect(hostConfig(net([d], []), lan, d)).toBeNull();
    }
    const badMask: Device = { ...pc('pc1', '192.168.1.10', '255.0.255.0') };
    expect(hostConfig(net([badMask], []), lan, badMask)).toBeNull();
    const junk = {
      id: 'x',
      kind: 'pc',
      name: 'x',
      x: 0,
      y: 0,
      ip: 5,
      mask: {},
    };
    expect(hostConfig(net([], []), lan, junk as unknown as Device)).toBeNull();
  });

  it('is null for routers, even with interface addresses', () => {
    const r = router('r1', [{ port: 1, ip: '192.168.1.1', mask: '/24' }]);
    expect(hostConfig(net([r], []), lan, r)).toBeNull();
  });

  it('is null for a router even when it has a top-level ip and mask', () => {
    const r: Device = { ...router('r1'), ip: '192.168.1.1', mask: '/24' };
    expect(hostConfig(net([r], []), lan, r)).toBeNull();
  });

  it('does not use an inherited lease', () => {
    const d: Device = { ...pc('pc1'), dhcp: true };
    const inherited = Object.create({
      pc1: { ip: '192.168.1.100', mask: '/24' },
    }) as Record<string, unknown>;
    const s = { ...lan, dhcpClients: inherited } as unknown as LanState;
    expect(hostConfig(net([d], []), s, d)).toBeNull();
  });

  it('is null for a switch', () => {
    const s = device('sw1', 'switch', { ip: '192.168.1.5', mask: '/24' });
    expect(hostConfig(net([s], []), lan, s)).toBeNull();
  });

  it('is null for a dhcp client with no lease, ignoring static values', () => {
    const d: Device = { ...pc('pc1', '192.168.1.10'), dhcp: true };
    expect(hostConfig(net([d], []), lan, d)).toBeNull();
  });

  it('reads a lease from lan.dhcpClients when one exists', () => {
    const d: Device = { ...pc('pc1', '192.168.1.10'), dhcp: true };
    const s = withLease('pc1', {
      ip: '192.168.1.100',
      mask: '255.255.255.0',
      gateway: '192.168.1.1',
      dns: '192.168.1.1',
    });
    expect(hostConfig(net([d], []), s, d)).toEqual({
      ip: '192.168.1.100',
      mask: '255.255.255.0',
      gateway: '192.168.1.1',
      dns: '192.168.1.1',
      source: 'dhcp',
    });
  });

  it('ignores a malformed lease', () => {
    const d: Device = { ...pc('pc1'), dhcp: true };
    expect(hostConfig(net([d], []), withLease('pc1', { ip: 5 }), d)).toBeNull();
    expect(
      hostConfig(
        net([d], []),
        withLease('pc1', { ip: '1.2.3.4', mask: 'x' }),
        d,
      ),
    ).toBeNull();
  });

  it('does not use a lease of another device or a prototype key', () => {
    const d: Device = { ...pc('toString'), dhcp: true };
    expect(hostConfig(net([d], []), lan, d)).toBeNull();
    const o: Device = { ...pc('pc2'), dhcp: true };
    expect(
      hostConfig(
        net([o], []),
        withLease('pc1', { ip: '1.2.3.4', mask: '/24' }),
        o,
      ),
    ).toBeNull();
  });

  it('survives a hostile lan state', () => {
    const d: Device = { ...pc('pc1'), dhcp: true };
    expect(hostConfig(net([d], []), null as unknown as LanState, d)).toBeNull();
  });

  describe('link-local fallback (APIPA)', () => {
    const d: Device = { ...pc('pc3'), dhcp: true };
    const marked = (id = 'pc3', value: unknown = true): LanState =>
      ({ ...lan, dhcpFallback: { [id]: value } }) as unknown as LanState;

    it('a client that tried and failed uses 169.254.x.y with a /16 mask', () => {
      expect(hostConfig(net([d], []), marked(), d)).toEqual({
        ip: '169.254.83.3',
        mask: '255.255.0.0',
        source: 'link-local',
      });
    });

    it('a lease wins over the marker', () => {
      const s = {
        ...withLease('pc3', { ip: '192.168.1.100', mask: '/24' }),
        dhcpFallback: { pc3: true },
      } as unknown as LanState;
      expect(hostConfig(net([d], []), s, d)?.source).toBe('dhcp');
    });

    it('needs a valid MAC, a real marker and a client set to obtain automatically', () => {
      const noMac: Device = { ...d, mac: undefined };
      expect(hostConfig(net([noMac], []), marked(), noMac)).toBeNull();
      expect(hostConfig(net([d], []), marked('pc3', false), d)).toBeNull();
      expect(hostConfig(net([d], []), marked('pc3', 'yes'), d)).toBeNull();
      expect(hostConfig(net([d], []), marked('pc9'), d)).toBeNull();
      const fixed: Device = { ...pc('pc3', '10.0.0.5') };
      expect(hostConfig(net([fixed], []), marked(), fixed)?.source).toBe(
        'static',
      );
    });

    it('does not use an inherited marker', () => {
      const inherited = Object.create({ pc3: true }) as Record<string, unknown>;
      const s = { ...lan, dhcpFallback: inherited } as unknown as LanState;
      expect(hostConfig(net([d], []), s, d)).toBeNull();
    });
  });
});
