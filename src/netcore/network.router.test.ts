import { describe, expect, it } from 'vitest';
import { ifacesOf, ping, portsOf, routerCablesOf } from './network';
import { link, net, pc, router, simpleLan, sw } from './network.fixtures';

const summary = (n: ReturnType<typeof net>, id: string) =>
  ifacesOf(n, id).map((i) => [i.port, i.linkId]);

const R1_IFACES = [
  { port: 1, ip: '192.168.1.1', mask: '/24' },
  { port: 2, ip: '192.168.2.1', mask: '/24' },
  { port: 3 },
  { port: 4 },
];

describe('ifacesOf', () => {
  it('numbers cables in link order and keeps an explicit port', () => {
    const n = net(
      [router('r1', R1_IFACES), pc('pc1'), pc('pc2'), pc('pc3')],
      [
        link('pc1', 'r1', 'L1'),
        link('pc2', 'r1', 'L2', { bPort: 3 }),
        link('r1', 'pc3', 'L3'),
      ],
    );
    expect(summary(n, 'r1')).toEqual([
      [1, 'L1'],
      [2, 'L3'],
      [3, 'L2'],
    ]);
  });

  it('returns the neighbour, the address and the interface MAC', () => {
    const n = net(
      [router('r1', R1_IFACES), pc('pc1')],
      [link('pc1', 'r1', 'L1')],
    );
    expect(ifacesOf(n, 'r1')).toEqual([
      {
        port: 1,
        linkId: 'L1',
        neighborId: 'pc1',
        ip: '192.168.1.1',
        mask: '/24',
        mac: '00:00:5e:00:53:a1',
      },
    ]);
  });

  it('reads aPort when the router is end a and bPort when it is end b', () => {
    const n = net(
      [router('r1', R1_IFACES), pc('pc1'), pc('pc2')],
      [
        link('r1', 'pc1', 'L1', { aPort: 4, bPort: 7 }),
        link('pc2', 'r1', 'L2', { aPort: 6, bPort: 2 }),
      ],
    );
    expect(summary(n, 'r1')).toEqual([
      [2, 'L2'],
      [4, 'L1'],
    ]);
  });

  it('gives a duplicate claim to the first cable and the lowest free port to the second', () => {
    const n = net(
      [router('r1', R1_IFACES), pc('pc1'), pc('pc2')],
      [
        link('pc1', 'r1', 'L1', { bPort: 2 }),
        link('pc2', 'r1', 'L2', { bPort: 2 }),
      ],
    );
    expect(summary(n, 'r1')).toEqual([
      [1, 'L2'],
      [2, 'L1'],
    ]);
  });

  it.each([0, 5, 2.5, -1, Number.NaN, Infinity, 7])(
    'treats the port %s as missing',
    (bad) => {
      const n = net(
        [router('r1', R1_IFACES), pc('pc1')],
        [link('pc1', 'r1', 'L1', { bPort: bad })],
      );
      expect(summary(n, 'r1')).toEqual([[1, 'L1']]);
    },
  );

  it('skips self-links and cables to unknown devices', () => {
    const n = net(
      [router('r1', R1_IFACES), pc('pc1')],
      [
        link('r1', 'r1', 'self'),
        link('r1', 'ghost', 'dangling'),
        link('pc1', 'r1', 'L1'),
      ],
    );
    expect(summary(n, 'r1')).toEqual([[1, 'L1']]);
  });

  it('ignores a fifth cable (a router has 4 ports)', () => {
    const pcs = ['pc1', 'pc2', 'pc3', 'pc4', 'pc5'].map((id) => pc(id));
    const n = net(
      [router('r1', R1_IFACES), ...pcs],
      pcs.map((p) => link(p.id, 'r1', `L-${p.id}`)),
    );
    expect(ifacesOf(n, 'r1').map((i) => i.port)).toEqual([1, 2, 3, 4]);
    expect(routerCablesOf(n, 'r1')).toHaveLength(4);
  });

  it('leaves out a cabled port that has no interface record (no MAC to show)', () => {
    const n = net(
      [
        router('r1', [{ port: 1, ip: '192.168.1.1', mask: '/24' }]),
        pc('pc1'),
        pc('pc2'),
      ],
      [link('pc1', 'r1', 'L1'), link('pc2', 'r1', 'L2')],
    );
    expect(summary(n, 'r1')).toEqual([[1, 'L1']]);
    expect(routerCablesOf(n, 'r1').map((c) => c.port)).toEqual([1, 2]);
  });

  it('gives a bare interface no ip or mask keys', () => {
    const n = net(
      [router('r1', [{ port: 1 }]), pc('pc1')],
      [link('pc1', 'r1', 'L1')],
    );
    const only = ifacesOf(n, 'r1')[0];
    expect(only).not.toHaveProperty('ip');
    expect(only).not.toHaveProperty('mask');
  });

  it('uses the first device when two share an id', () => {
    const n = net(
      [router('r1', R1_IFACES), pc('r1')],
      [link('r1', 'r1', 'self')],
    );
    expect(ifacesOf(n, 'r1')).toEqual([]);
  });

  it('gives [] for an unknown id, a switch, a pc and a router with no cables', () => {
    const n = net(
      [router('r1', R1_IFACES), sw('sw1'), pc('pc1')],
      [link('pc1', 'sw1')],
    );
    expect(ifacesOf(n, 'ghost')).toEqual([]);
    expect(ifacesOf(n, 'sw1')).toEqual([]);
    expect(ifacesOf(n, 'pc1')).toEqual([]);
    expect(ifacesOf(n, 'r1')).toEqual([]);
  });

  it('never throws on hostile interface lists', () => {
    const base = router('r1');
    const hostile = [null, 'x', 5, [null, 7, 'x', {}], [{ port: 1 }]];
    for (const interfaces of hostile) {
      const n = net(
        [{ ...base, interfaces } as never, pc('pc1')],
        [link('pc1', 'r1', 'L1')],
      );
      expect(Array.isArray(ifacesOf(n, 'r1'))).toBe(true);
    }
  });

  it('leaves portsOf alone: a router is not a switch', () => {
    const n = net(
      [router('r1', R1_IFACES), pc('pc1')],
      [link('pc1', 'r1', 'L1')],
    );
    expect(portsOf(n, 'r1')).toEqual([]);
  });
});

describe('ping and routers (Level 1 behaviour is unchanged)', () => {
  it('ignores every new field on a LAN with no router', () => {
    const lan = simpleLan();
    expect(ping(lan, 'pc1', '192.168.1.20')).toEqual({
      ok: true,
      path: ['pc1', 'sw1', 'pc2'],
      rttMs: 2,
    });
  });

  it('treats a router as an endpoint that never forwards', () => {
    const n = net(
      [
        pc('pc1', '192.168.1.10'),
        router('r1', [{ port: 1, ip: '192.168.1.1', mask: '/24' }]),
        pc('pc2', '192.168.1.20'),
      ],
      [link('pc1', 'r1'), link('r1', 'pc2')],
    );
    expect(ping(n, 'pc1', '192.168.1.20').failure).toBe('no-path');
  });

  it('does not read pc settings from a router (dhcp, icmp, nat, routes)', () => {
    const lan = simpleLan();
    const first = lan.devices[0];
    if (first === undefined) throw new Error('fixture has devices');
    const noisy = {
      ...lan,
      devices: [
        { ...first, dhcp: true, icmp: false } as never,
        ...lan.devices.slice(1),
      ],
    };
    expect(ping(noisy, 'pc1', '192.168.1.20').ok).toBe(true);
  });
});
