import { describe, expect, it } from 'vitest';
import { link, net, pc, router } from './network.fixtures';
import {
  buildRoutingTable,
  lookupRoute,
  routeFor,
  sortForDisplay,
} from './routing';
import { entry, fixtureA, ip, show, staticRoute } from './routing.fixtures';

const table = [
  entry('0.0.0.0', 0, '203.0.113.1'),
  entry('10.0.0.0', 8, '192.168.1.2'),
  entry('10.1.0.0', 16, '192.168.1.3'),
  entry('10.1.2.0', 24, '192.168.1.4'),
];

describe('lookupRoute', () => {
  it('picks the longest matching prefix', () => {
    expect(show(lookupRoute(table, ip('10.1.2.77')))).toBe(
      '10.1.2.0/24 via 192.168.1.4',
    );
    expect(show(lookupRoute(table, ip('10.1.2.255')))).toBe(
      '10.1.2.0/24 via 192.168.1.4',
    );
    expect(show(lookupRoute(table, ip('10.1.9.9')))).toBe(
      '10.1.0.0/16 via 192.168.1.3',
    );
    expect(show(lookupRoute(table, ip('10.200.0.1')))).toBe(
      '10.0.0.0/8 via 192.168.1.2',
    );
    expect(show(lookupRoute(table, ip('198.51.100.8')))).toBe(
      '0.0.0.0/0 via 203.0.113.1',
    );
  });

  it('returns null without a default route', () => {
    expect(lookupRoute(table.slice(1), ip('198.51.100.8'))).toBeNull();
    expect(lookupRoute([], ip('10.1.2.3'))).toBeNull();
  });

  it('lets specificity beat metric', () => {
    const t = [
      entry('10.1.2.0', 24, '192.168.1.4', { metric: 100 }),
      entry('10.1.0.0', 16, '192.168.1.3', { metric: 1 }),
    ];
    expect(show(lookupRoute(t, ip('10.1.2.5')))).toBe(
      '10.1.2.0/24 via 192.168.1.4',
    );
  });

  it('breaks prefix ties by metric, then connected, then order', () => {
    const lowMetric = [
      entry('10.0.0.0', 8, '1.1.1.1', { metric: 20 }),
      entry('10.0.0.0', 8, '2.2.2.2', { metric: 5 }),
    ];
    expect(show(lookupRoute(lowMetric, ip('10.9.9.9')))).toBe(
      '10.0.0.0/8 via 2.2.2.2',
    );
    const kind = [
      entry('10.0.0.0', 8, '1.1.1.1', { metric: 0 }),
      entry('10.0.0.0', 8, null, { metric: 0 }),
    ];
    expect(show(lookupRoute(kind, ip('10.9.9.9')))).toBe(
      '10.0.0.0/8 connected',
    );
    const same = [
      entry('10.0.0.0', 8, '1.1.1.1'),
      entry('10.0.0.0', 8, '2.2.2.2'),
    ];
    expect(show(lookupRoute(same, ip('10.9.9.9')))).toBe(
      '10.0.0.0/8 via 1.1.1.1',
    );
  });

  it('prefers a /32 host route over its /24', () => {
    const t = [
      entry('10.1.2.0', 24, '1.1.1.1'),
      entry('10.1.2.9', 32, '2.2.2.2'),
    ];
    expect(show(lookupRoute(t, ip('10.1.2.9')))).toBe(
      '10.1.2.9/32 via 2.2.2.2',
    );
    expect(show(lookupRoute(t, ip('10.1.2.8')))).toBe(
      '10.1.2.0/24 via 1.1.1.1',
    );
  });

  it('matches the boundaries of a prefix exactly', () => {
    const t = [entry('10.1.2.0', 24, '1.1.1.1')];
    expect(lookupRoute(t, ip('10.1.1.255'))).toBeNull();
    expect(lookupRoute(t, ip('10.1.3.0'))).toBeNull();
    expect(lookupRoute(t, ip('10.1.2.0'))).not.toBeNull();
  });

  it('does not change the table it is given', () => {
    const copy = structuredClone(table);
    lookupRoute(table, ip('10.1.2.3'));
    expect(table).toEqual(copy);
  });
});

describe('sortForDisplay', () => {
  it('orders longest prefix first, then destination, then metric', () => {
    const sorted = sortForDisplay([
      entry('0.0.0.0', 0, '1.1.1.1'),
      entry('192.168.2.0', 24, '1.1.1.1', { metric: 3 }),
      entry('10.0.0.0', 24, '1.1.1.1'),
      entry('192.168.2.0', 24, '1.1.1.1', { metric: 1 }),
      entry('10.0.0.0', 8, '1.1.1.1'),
    ]);
    expect(
      sorted.map(
        (r) => `${String(r.dest)}/${String(r.prefix)}/${String(r.metric)}`,
      ),
    ).toEqual([
      `${String(ip('10.0.0.0'))}/24/1`,
      `${String(ip('192.168.2.0'))}/24/1`,
      `${String(ip('192.168.2.0'))}/24/3`,
      `${String(ip('10.0.0.0'))}/8/1`,
      '0/0/1',
    ]);
  });

  it('returns a new array and leaves the input alone', () => {
    const input = [
      entry('10.0.0.0', 8, '1.1.1.1'),
      entry('10.0.0.0', 24, null),
    ];
    const out = sortForDisplay(input);
    expect(out).not.toBe(input);
    expect(input[0]?.prefix).toBe(8);
    expect(out[0]?.prefix).toBe(24);
  });
});

describe('buildRoutingTable on fixture A', () => {
  it('gives R1 two connected routes and the static route', () => {
    const { routes, ignored } = buildRoutingTable(fixtureA(), 'r1');
    expect(ignored).toEqual([]);
    const shown = sortForDisplay(routes).map(
      (r) =>
        `${show(r)} port ${String(r.port)} metric ${String(r.metric)} ${r.source}`,
    );
    expect(shown).toEqual([
      '10.0.0.0/30 connected port 2 metric 0 connected',
      '192.168.1.0/24 connected port 1 metric 0 connected',
      '192.168.2.0/24 via 10.0.0.2 port 2 metric 1 static',
    ]);
  });

  it('routes lookups the way the table says', () => {
    const n = fixtureA();
    const r = (a: string) => routeFor(n, 'r1', ip(a)).route;
    expect(show(r('192.168.2.10'))).toBe('192.168.2.0/24 via 10.0.0.2');
    expect(r('192.168.2.10')?.port).toBe(2);
    expect(show(r('192.168.1.10'))).toBe('192.168.1.0/24 connected');
    expect(r('192.168.1.10')?.port).toBe(1);
    expect(r('172.16.0.5')).toBeNull();
    expect(routeFor(n, 'r1', ip('172.16.0.5')).table).toHaveLength(3);
  });

  it('drops the connected and static routes when the router cable is unplugged', () => {
    const n = fixtureA();
    n.links = n.links.filter((l) => l.id !== 'r1~r2');
    const { routes, ignored } = buildRoutingTable(n, 'r1');
    expect(routes.map(show)).toEqual(['192.168.1.0/24 connected']);
    expect(ignored.map((i) => [i.route.id, i.reason])).toEqual([
      ['s1', 'next-hop-not-connected'],
    ]);
  });

  it('drops 192.168.1.0/24 when PC1 is unplugged', () => {
    const n = fixtureA();
    n.links = n.links.filter((l) => l.id !== 'pc1~r1');
    const { routes } = buildRoutingTable(n, 'r1');
    expect(routes.map((r) => r.dest)).not.toContain(ip('192.168.1.0'));
    expect(routes).toHaveLength(2);
  });

  it('gives a pc, an unknown id and an empty router an empty table', () => {
    const n = fixtureA();
    expect(buildRoutingTable(n, 'pc1')).toEqual({ routes: [], ignored: [] });
    expect(buildRoutingTable(n, 'nope')).toEqual({ routes: [], ignored: [] });
    expect(buildRoutingTable(net([router('r9')], []), 'r9')).toEqual({
      routes: [],
      ignored: [],
    });
  });
});

describe('buildRoutingTable static route rules', () => {
  function one(routes: ReturnType<typeof staticRoute>[], mask = '/24') {
    return buildRoutingTable(
      net(
        [
          pc('pc1', '192.168.1.10'),
          router('r1', [{ port: 1, ip: '192.168.1.1', mask }], { routes }),
        ],
        [link('pc1', 'r1')],
      ),
      'r1',
    );
  }

  it('ignores a next hop on no connected subnet', () => {
    const t = one([staticRoute('a', '10.1.0.0', '/16', '172.16.0.9')]);
    expect(t.routes).toHaveLength(1);
    expect(t.ignored.map((i) => i.reason)).toEqual(['next-hop-not-connected']);
  });

  it('ignores host bits set', () => {
    const t = one([staticRoute('a', '10.1.0.5', '/16', '192.168.1.254')]);
    expect(t.ignored.map((i) => i.reason)).toEqual(['host-bits-set']);
  });

  it('ignores invalid addresses and masks', () => {
    const t = one([
      staticRoute('a', '10.1.0.0', '255.0.255.0', '192.168.1.254'),
      staticRoute('b', '999.1.0.0', '/16', '192.168.1.254'),
      staticRoute('c', '10.1.0.0', '/16', 'x'),
      staticRoute('d', '10.1.0.0', '/16', '127.0.0.1'),
    ]);
    expect(t.ignored.map((i) => i.reason)).toEqual([
      'invalid',
      'invalid',
      'invalid',
      'invalid',
    ]);
    expect(t.routes).toHaveLength(1);
  });

  it('installs a valid static route with the exit port and default metric', () => {
    const t = one([
      staticRoute('a', '10.1.0.0', '/16', '192.168.1.254'),
      staticRoute('b', '0.0.0.0', '/0', '192.168.1.253', 7),
    ]);
    expect(t.ignored).toEqual([]);
    const statics = t.routes.filter((r) => r.source === 'static');
    expect(statics.map((r) => [r.prefix, r.port, r.metric])).toEqual([
      [16, 1, 1],
      [0, 1, 7],
    ]);
  });

  it('does not accept the router own address as next hop', () => {
    const t = one([staticRoute('a', '10.1.0.0', '/16', '192.168.1.1')]);
    expect(t.ignored.map((i) => i.reason)).toEqual(['next-hop-not-connected']);
  });

  it('accepts a default route written with a dotted mask', () => {
    const t = one([staticRoute('d', '0.0.0.0', '0.0.0.0', '192.168.1.254')]);
    const r = lookupRoute(t.routes, ip('198.51.100.7'));
    expect(r?.prefix).toBe(0);
    expect(r?.nextHop).toBe(ip('192.168.1.254'));
  });

  it('treats an interface with an address but no mask as down', () => {
    const n = net(
      [
        pc('pc1', '192.168.1.10'),
        router('r1', [{ port: 1, ip: '192.168.1.1' }], {
          routes: [staticRoute('a', '10.1.0.0', '/16', '192.168.1.254')],
        }),
      ],
      [link('pc1', 'r1')],
    );
    const t = buildRoutingTable(n, 'r1');
    expect(t.routes).toEqual([]);
    expect(t.ignored).toHaveLength(1);
  });

  it('treats a cable-less interface as down', () => {
    const n = net(
      [router('r1', [{ port: 1, ip: '192.168.1.1', mask: '/24' }])],
      [],
    );
    expect(buildRoutingTable(n, 'r1').routes).toEqual([]);
  });

  it('installs both connected routes when two interfaces share a subnet, tie broken by order', () => {
    const n = net(
      [
        pc('pc1', '192.168.1.10'),
        pc('pc2', '192.168.1.11'),
        router('r1', [
          { port: 1, ip: '192.168.1.1', mask: '/24' },
          { port: 2, ip: '192.168.1.2', mask: '/24' },
        ]),
      ],
      [link('pc1', 'r1'), link('pc2', 'r1')],
    );
    const { routes } = buildRoutingTable(n, 'r1');
    expect(routes.map((r) => r.port)).toEqual([1, 2]);
    expect(lookupRoute(routes, ip('192.168.1.50'))?.port).toBe(1);
  });
});
