import { describe, expect, it } from 'vitest';
import {
  canReach,
  hasLease,
  natTranslated,
  routeInstalled,
} from '@/labs/labTasksRouting';
import { dhcpFixture } from '@/netcore/dhcpEngine.fixtures';
import { advanceLan, dhcpAcquire, dhcpRelease } from '@/netcore/dhcpEngine';
import { fixtureA, fixtureB, patchDevice } from '@/netcore/ipEngine.fixtures';
import { ipPing } from '@/netcore/ipEngine';
import { emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import type { Device, Network } from '@/netcore/network';
import { link, pc } from '@/netcore/network.fixtures';

const lan0 = emptyLanState();

function device(net: Network, id: string): Device {
  const found = net.devices.find((d) => d.id === id);
  if (found === undefined) throw new Error(`no ${id}`);
  return found;
}

function withIfaceIp(net: Network, routerId: string, port: number, ip: string) {
  const r = device(net, routerId);
  return patchDevice(net, routerId, {
    interfaces: (r.interfaces ?? []).map((i) =>
      i.port === port ? { ...i, ip } : i,
    ),
  });
}

describe('canReach', () => {
  it('is true across a router on fixture A, both ways', () => {
    expect(canReach(fixtureA(), lan0, 'PC1', 'PC2')).toBe(true);
    expect(canReach(fixtureA(), lan0, 'pc2', 'pc1')).toBe(true);
    expect(canReach(fixtureA(), lan0, 'PC1', 'PC2', { viaRouter: true })).toBe(
      true,
    );
  });

  it('is false at mount (an empty network) and for unknown names', () => {
    expect(canReach({ devices: [], links: [] }, lan0, 'PC1', 'PC2')).toBe(
      false,
    );
    expect(canReach(fixtureA(), lan0, 'PC1', 'Nobody')).toBe(false);
    expect(canReach(fixtureA(), lan0, 'PC1', 'PC1')).toBe(false);
  });

  it('is false when the PCs are cabled directly and viaRouter is asked', () => {
    const direct: Network = {
      devices: [pc('pc1', '192.168.1.10'), pc('pc2', '192.168.1.20')],
      links: [link('pc1', 'pc2')],
    };
    expect(canReach(direct, lan0, 'PC1', 'PC2')).toBe(true);
    expect(canReach(direct, lan0, 'PC1', 'PC2', { viaRouter: true })).toBe(
      false,
    );
  });

  it('is false when only the far router lacks the return route', () => {
    const net = patchDevice(fixtureA(), 'r2', { routes: [] });
    expect(canReach(net, lan0, 'PC1', 'PC2')).toBe(false);
  });

  it('is false when the near router lacks the route out', () => {
    const net = patchDevice(fixtureA(), 'r1', { routes: [] });
    expect(canReach(net, lan0, 'PC1', 'PC2')).toBe(false);
  });

  it('is false when the gateway is wrong', () => {
    const net = patchDevice(fixtureA(), 'pc1', { gateway: '192.168.1.99' });
    expect(canReach(net, lan0, 'PC1', 'PC2')).toBe(false);
  });

  it('is false when the sender mask is wrong', () => {
    const net = patchDevice(fixtureA(), 'pc1', { mask: '/16' });
    expect(canReach(net, lan0, 'PC1', 'PC2')).toBe(false);
  });

  it('is false when the target mask puts it on the wrong network', () => {
    const net = patchDevice(fixtureA(), 'pc2', { mask: '/30' });
    expect(canReach(net, lan0, 'PC1', 'PC2')).toBe(false);
  });

  it('is false when another device shares the target address', () => {
    const base = fixtureA();
    const dup: Network = {
      devices: [
        ...base.devices,
        { ...pc('pc3', '192.168.2.10'), gateway: '192.168.2.1' },
      ],
      links: [...base.links, link('r2', 'pc3', 'r2~pc3', { aPort: 3 })],
    };
    expect(canReach(dup, lan0, 'PC1', 'PC2')).toBe(false);
  });

  it('is false when a router interface shares the target address', () => {
    const net = withIfaceIp(fixtureA(), 'r2', 2, '192.168.2.10');
    expect(canReach(net, lan0, 'PC1', 'PC2')).toBe(false);
  });

  it('is false when a working network elsewhere is the only thing that works', () => {
    const base = fixtureA();
    const cut: Network = {
      ...base,
      links: base.links.filter((l) => l.id !== 'r1~r2'),
    };
    const distraction: Network = {
      devices: [
        ...cut.devices,
        pc('pc3', '172.16.0.10'),
        pc('pc4', '172.16.0.20'),
      ],
      links: [...cut.links, link('pc3', 'pc4')],
    };
    expect(canReach(distraction, lan0, 'PC3', 'PC4')).toBe(true);
    expect(canReach(distraction, lan0, 'PC1', 'PC2')).toBe(false);
  });

  it('is false after the cable moves away', () => {
    const base = fixtureA();
    const moved: Network = {
      ...base,
      links: base.links.map((l) =>
        l.id === 'pc1~r1' ? { ...l, b: 'r2', bPort: 3 } : l,
      ),
    };
    expect(canReach(moved, lan0, 'PC1', 'PC2')).toBe(false);
  });

  it('does not depend on, or change, the ARP history it is given', () => {
    const warmed = ipPing(fixtureA(), lan0, 'pc1', '192.168.2.10').state;
    expect(canReach(fixtureA(), warmed, 'PC1', 'PC2')).toBe(true);
    const before = JSON.stringify(warmed);
    canReach(fixtureA(), warmed, 'PC1', 'PC2');
    expect(JSON.stringify(warmed)).toBe(before);
    const stale: LanState = {
      ...warmed,
      arpCaches: {
        pc1: [{ ip: '192.168.1.1', mac: '00:00:5e:00:53:99', learnedAt: 0 }],
      },
    };
    expect(canReach(fixtureA(), stale, 'PC1', 'PC2')).toBe(true);
  });

  it('can reach a router address through that router', () => {
    expect(canReach(fixtureA(), lan0, 'PC1', 'R1')).toBe(true);
    expect(canReach(fixtureA(), lan0, 'PC1', 'R1', { viaRouter: true })).toBe(
      true,
    );
  });

  it('works for a DHCP client only while the lease exists', () => {
    const net = patchDevice(dhcpFixture(), 'pc2', {
      dhcp: false,
      ip: '192.168.1.50',
      mask: '/24',
    });
    expect(canReach(net, lan0, 'PC1', 'PC2')).toBe(false);
    const got = dhcpAcquire(net, lan0, 'pc1').state;
    expect(canReach(net, got, 'PC1', 'PC2')).toBe(true);
    expect(canReach(net, got, 'PC2', 'PC1')).toBe(true);
    const released = dhcpRelease(net, got, 'pc1').state;
    expect(canReach(net, released, 'PC1', 'PC2')).toBe(false);
  });

  it('ignores a lease that has run out even if it was never removed', () => {
    const net = patchDevice(dhcpFixture(), 'pc2', {
      dhcp: false,
      ip: '192.168.1.50',
      mask: '/24',
    });
    const got = dhcpAcquire(net, lan0, 'pc1').state;
    expect(canReach(net, { ...got, now: got.now + 601 }, 'PC1', 'PC2')).toBe(
      false,
    );
  });

  it('never throws on hostile input', () => {
    expect(canReach(fixtureA(), lan0, '', '')).toBe(false);
    expect(canReach(null as unknown as Network, lan0, 'a', 'b')).toBe(false);
    expect(
      canReach(fixtureA(), null as unknown as LanState, 'PC1', 'PC2'),
    ).toBe(true);
  });
});

describe('routeInstalled', () => {
  it('finds connected and static routes by exact network and prefix', () => {
    const net = fixtureA();
    expect(routeInstalled(net, 'R1', '192.168.1.0/24')).toBe(true);
    expect(routeInstalled(net, 'r1', '192.168.2.0/24', '10.0.0.2')).toBe(true);
    expect(routeInstalled(net, 'R1', '192.168.2.0/24')).toBe(true);
  });

  it('is false for the wrong prefix, wrong next hop or a host-bits destination', () => {
    const net = fixtureA();
    expect(routeInstalled(net, 'R1', '192.168.2.0/25')).toBe(false);
    expect(routeInstalled(net, 'R1', '192.168.2.0/24', '10.0.0.9')).toBe(false);
    expect(routeInstalled(net, 'R1', '192.168.2.5/24')).toBe(false);
    expect(routeInstalled(net, 'R1', '192.168.1.0/24', '10.0.0.2')).toBe(false);
  });

  it('is false for an ignored route and after the cable goes', () => {
    const net = fixtureA();
    const cut: Network = {
      ...net,
      links: net.links.filter((l) => l.id !== 'r1~r2'),
    };
    expect(routeInstalled(cut, 'R1', '192.168.2.0/24')).toBe(false);
    expect(routeInstalled(cut, 'R1', '10.0.0.0/30')).toBe(false);
  });

  it('is false for bad names, bad text and non-routers', () => {
    const net = fixtureA();
    expect(routeInstalled(net, 'Nope', '192.168.1.0/24')).toBe(false);
    expect(routeInstalled(net, 'PC1', '192.168.1.0/24')).toBe(false);
    expect(routeInstalled(net, 'R1', 'junk')).toBe(false);
    expect(routeInstalled(net, 'R1', '192.168.1.0/24', 'junk')).toBe(false);
  });
});

describe('natTranslated', () => {
  const crossed = () => ipPing(fixtureB(), lan0, 'pc1', '203.0.113.50').state;

  it('is false until a ping has crossed, then true for the PC that sent it', () => {
    expect(natTranslated(fixtureB(), lan0, 'R1', 'PC1')).toBe(false);
    expect(natTranslated(fixtureB(), crossed(), 'R1', 'PC1')).toBe(true);
  });

  it('is false for a different PC (distraction)', () => {
    expect(natTranslated(fixtureB(), crossed(), 'R1', 'PC2')).toBe(false);
  });

  it('is false when NAT is switched off', () => {
    const off = patchDevice(fixtureB(), 'r1', { nat: undefined });
    expect(natTranslated(off, crossed(), 'R1', 'PC1')).toBe(false);
  });

  it('is false after the entry expires', () => {
    const later = advanceLan(fixtureB(), crossed(), 300);
    expect(natTranslated(fixtureB(), later, 'R1', 'PC1')).toBe(false);
    const stale = { ...crossed(), now: 500 };
    expect(natTranslated(fixtureB(), stale, 'R1', 'PC1')).toBe(false);
  });

  it('is false when the host or the outside address changed', () => {
    const state = crossed();
    const moved = patchDevice(fixtureB(), 'pc1', { ip: '192.168.1.11' });
    expect(natTranslated(moved, state, 'R1', 'PC1')).toBe(false);
    const renumbered = withIfaceIp(fixtureB(), 'r1', 2, '198.51.100.8');
    expect(natTranslated(renumbered, state, 'R1', 'PC1')).toBe(false);
  });

  it('is false for non-routers, unknown names and a router that is no host', () => {
    expect(natTranslated(fixtureB(), crossed(), 'PC1', 'PC1')).toBe(false);
    expect(natTranslated(fixtureB(), crossed(), 'R9', 'PC1')).toBe(false);
    expect(natTranslated(fixtureB(), crossed(), 'R1', 'R2')).toBe(false);
    expect(natTranslated(fixtureB(), crossed(), 'R1', 'Nobody')).toBe(false);
  });
});

describe('hasLease', () => {
  const got = () => dhcpAcquire(dhcpFixture(), lan0, 'pc1').state;

  it('is true only for a real lease from the named server', () => {
    expect(hasLease(dhcpFixture(), lan0, 'PC1', 'R1')).toBe(false);
    expect(hasLease(dhcpFixture(), got(), 'PC1', 'R1')).toBe(true);
    expect(hasLease(dhcpFixture(), got(), 'PC2', 'R1')).toBe(false);
  });

  it('is false for a hand-typed address equal to the first pool address', () => {
    const typed = patchDevice(dhcpFixture(), 'pc1', {
      dhcp: false,
      ip: '192.168.1.100',
      mask: '/24',
    });
    expect(hasLease(typed, got(), 'PC1', 'R1')).toBe(false);
    expect(hasLease(typed, lan0, 'PC1', 'R1')).toBe(false);
  });

  it('is false after release, after expiry and when dhcp is unticked', () => {
    const net = dhcpFixture();
    expect(
      hasLease(net, dhcpRelease(net, got(), 'pc1').state, 'PC1', 'R1'),
    ).toBe(false);
    expect(hasLease(net, { ...got(), now: 601 }, 'PC1', 'R1')).toBe(false);
    // the server renews it while it can be reached...
    expect(hasLease(net, advanceLan(net, got(), 600), 'PC1', 'R1')).toBe(true);
    // ...and the lease ends once the server is out of reach
    const cut: Network = {
      ...net,
      links: net.links.filter((l) => l.id !== 'r1~sw1'),
    };
    expect(hasLease(cut, advanceLan(cut, got(), 600), 'PC1', 'R1')).toBe(false);
    expect(
      hasLease(patchDevice(net, 'pc1', { dhcp: false }), got(), 'PC1', 'R1'),
    ).toBe(false);
  });

  it('is false when the lease came from another server or the server address changed', () => {
    const net = dhcpFixture();
    expect(hasLease(net, got(), 'PC1', 'SW1')).toBe(false);
    expect(hasLease(net, got(), 'PC1', 'Nobody')).toBe(false);
    expect(
      hasLease(withIfaceIp(net, 'r1', 1, '192.168.1.2'), got(), 'PC1', 'R1'),
    ).toBe(false);
  });

  it('is false when the server stopped being a DHCP server', () => {
    const off = patchDevice(dhcpFixture(), 'r1', { dhcpServer: undefined });
    expect(hasLease(off, got(), 'PC1', 'R1')).toBe(false);
  });

  it('is false when the lease names another device even with the same server address', () => {
    const state = got();
    const lease = state.dhcpClients.pc1;
    if (lease === undefined) throw new Error('no lease');
    const forged = { ...lease, serverId: 'pc2' };
    const other = { ...state, dhcpClients: { pc1: forged } };
    expect(hasLease(dhcpFixture(), other, 'PC1', 'R1')).toBe(false);
  });

  it('is false when the named server is a plain client', () => {
    expect(hasLease(dhcpFixture(), got(), 'PC1', 'PC2')).toBe(false);
  });
});
