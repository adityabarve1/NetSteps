import { describe, expect, it } from 'vitest';
import { link, net, pc, router } from './network.fixtures';
import type { StaticRoute } from './routerModel';
import { buildRoutingTable, lookupRoute, routeFor } from './routing';
import { entry, ip, staticRoute } from './routing.fixtures';

describe('lookupRoute hostile input', () => {
  const t = [entry('0.0.0.0', 0, '1.1.1.1')];

  it('returns null for odd destinations and never throws', () => {
    for (const bad of [NaN, -1, 4294967296, 1.5, Infinity, -Infinity]) {
      expect(lookupRoute(t, bad)).toBeNull();
    }
    expect(lookupRoute(t, '10.0.0.1' as unknown as number)).toBeNull();
    expect(lookupRoute(t, undefined as unknown as number)).toBeNull();
    expect(lookupRoute(null as unknown as [], 5)).toBeNull();
  });

  it('matches both extremes with a default route', () => {
    expect(lookupRoute(t, 0)).not.toBeNull();
    expect(lookupRoute(t, 4294967295)).not.toBeNull();
  });

  it('skips malformed entries instead of throwing', () => {
    const bad = [
      { ...entry('10.0.0.0', 8, '1.1.1.1'), prefix: 33 },
      { ...entry('10.0.0.0', 8, '1.1.1.1'), prefix: -1 },
      { ...entry('10.0.0.0', 8, '1.1.1.1'), prefix: 1.5 },
      { ...entry('10.0.0.0', 8, '1.1.1.1'), dest: NaN },
      null as never,
      entry('10.0.0.0', 8, '2.2.2.2'),
    ];
    expect(lookupRoute(bad, ip('10.1.1.1'))?.nextHop).toBe(ip('2.2.2.2'));
  });
});

describe('buildRoutingTable hostile networks', () => {
  function lanWith(routes: StaticRoute[]) {
    return net(
      [
        pc('pc1', '192.168.1.10'),
        router('r1', [{ port: 1, ip: '192.168.1.1', mask: '/24' }], {
          routes,
        }),
      ],
      [link('pc1', 'r1')],
    );
  }

  it('considers only the first 64 static routes of 1000', () => {
    const routes: StaticRoute[] = [];
    for (let i = 0; i < 1000; i += 1) {
      const dest = `10.${String(i % 256)}.${String(Math.floor(i / 256))}.0`;
      routes.push(staticRoute(`s${String(i)}`, dest, '/24', '192.168.1.254'));
    }
    const n = lanWith(routes);
    const t = buildRoutingTable(n, 'r1');
    expect(t.routes.filter((r) => r.source === 'static')).toHaveLength(64);
    expect(t.ignored).toEqual([]);
    expect(routeFor(n, 'r1', ip('10.63.0.5')).route?.prefix).toBe(24);
    expect(routeFor(n, 'r1', ip('10.64.0.5')).route).toBeNull();
  });

  it('survives garbage stored in the device', () => {
    const weird = {
      ...router('r1'),
      interfaces: [
        null,
        5,
        { port: 1 },
        { port: 1, mac: 'x', ip: 7, mask: {} },
      ],
      routes: [null, 3, { id: 1 }, 'x'],
    } as unknown as ReturnType<typeof router>;
    const n = net([weird, pc('pc1', '192.168.1.10')], [link('pc1', 'r1')]);
    expect(buildRoutingTable(n, 'r1').routes).toEqual([]);
  });

  it('survives routes that are not an array, and a self-link', () => {
    const r = {
      ...router('r1', [{ port: 1, ip: '10.0.0.1', mask: '/24' }]),
      routes: 'nope',
    } as unknown as ReturnType<typeof router>;
    expect(buildRoutingTable(net([r], [link('r1', 'r1')]), 'r1')).toEqual({
      routes: [],
      ignored: [],
    });
    const t = buildRoutingTable(
      net([r, pc('pc1', '10.0.0.5')], [link('pc1', 'r1')]),
      'r1',
    );
    expect(t.routes).toHaveLength(1);
  });

  it('keeps overlapping static routes and picks the longer', () => {
    const n = lanWith([
      staticRoute('a', '10.0.0.0', '/8', '192.168.1.2'),
      staticRoute('b', '10.0.0.0', '/16', '192.168.1.3'),
    ]);
    expect(routeFor(n, 'r1', ip('10.0.5.5')).route?.nextHop).toBe(
      ip('192.168.1.3'),
    );
    expect(routeFor(n, 'r1', ip('10.9.5.5')).route?.nextHop).toBe(
      ip('192.168.1.2'),
    );
  });

  it('does not change the network', () => {
    const n = lanWith([staticRoute('a', '10.0.0.0', '/8', '192.168.1.2')]);
    const before = structuredClone(n);
    buildRoutingTable(n, 'r1');
    expect(n).toEqual(before);
  });
});
