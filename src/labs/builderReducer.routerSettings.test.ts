import { describe, expect, it } from 'vitest';
import { builderReducer, type BuilderAction } from '@/labs/builderReducer';
import { canAddRoute, canSetDhcpServer, canSetNat } from '@/labs/builderRouter';
import { add, empty, run } from '@/labs/builderTestKit';
import { ROUTE, cabled, mac, router1 } from '@/labs/routerTestKit';
import type { Network } from '@/netcore/network';
import { MAX_ROUTES } from '@/netcore/routerModel';

describe('static routes', () => {
  const addRoute = (route: Record<string, unknown> = ROUTE) =>
    ({ type: 'addRoute', deviceId: 'router1', route }) as BuilderAction;
  const routes = (net: Network) => router1(net)?.routes;

  it('adds a valid route and gives it the lowest free id', () => {
    let net = run(cabled(), addRoute());
    expect(routes(net)).toEqual([{ id: 'route1', ...ROUTE }]);
    net = run(net, addRoute({ ...ROUTE, dest: '10.2.0.0', metric: 5 }));
    expect(routes(net)?.map((r) => r.id)).toEqual(['route1', 'route2']);
    net = run(net, {
      type: 'removeRoute',
      deviceId: 'router1',
      routeId: 'route1',
    });
    net = run(net, addRoute({ ...ROUTE, dest: '10.3.0.0' }));
    expect(routes(net)?.map((r) => r.id)).toEqual(['route2', 'route1']);
  });

  it('keeps a given id and refuses a duplicate id', () => {
    const net = run(cabled(), addRoute({ ...ROUTE, id: 'mine' }));
    expect(routes(net)?.[0]?.id).toBe('mine');
    expect(builderReducer(net, addRoute({ ...ROUTE, id: 'mine' }))).toBe(net);
  });

  it('refuses invalid routes and returns the same object', () => {
    const net = cabled();
    for (const bad of [
      { ...ROUTE, nextHop: '999.1.1.1' },
      { ...ROUTE, dest: '10.1.0.5' },
      { ...ROUTE, mask: '255.0.255.0' },
      { ...ROUTE, metric: -1 },
      { ...ROUTE, id: '' },
      null,
      'route',
    ]) {
      expect(builderReducer(net, addRoute(bad as never))).toBe(net);
    }
  });

  it('stops at 32 routes per router', () => {
    let net = cabled();
    for (let i = 0; i < MAX_ROUTES + 3; i += 1) {
      net = run(net, addRoute({ ...ROUTE, dest: `10.${String(i)}.0.0` }));
    }
    expect(routes(net)).toHaveLength(MAX_ROUTES);
    expect(canAddRoute(net, 'router1', ROUTE)).toMatch(/32/);
  });

  it('is a no-op on a pc or an unknown device', () => {
    const net = cabled();
    const onPc = { ...addRoute(), deviceId: 'pc1' } as BuilderAction;
    const onGhost = { ...addRoute(), deviceId: 'ghost' } as BuilderAction;
    expect(builderReducer(net, onPc)).toBe(net);
    expect(builderReducer(net, onGhost)).toBe(net);
  });

  it('removeRoute needs a router and an existing id', () => {
    const net = run(cabled(), addRoute());
    const rm = (deviceId: string, routeId: string): BuilderAction => ({
      type: 'removeRoute',
      deviceId,
      routeId,
    });
    expect(builderReducer(net, rm('router1', 'nope'))).toBe(net);
    expect(builderReducer(net, rm('pc1', 'route1'))).toBe(net);
    expect(builderReducer(net, rm('ghost', 'route1'))).toBe(net);
    expect(routes(builderReducer(net, rm('router1', 'route1')))).toEqual([]);
  });

  it('canAddRoute explains each refusal', () => {
    const net = cabled();
    expect(canAddRoute(net, 'router1', ROUTE)).toBeNull();
    expect(canAddRoute(net, 'router1', { ...ROUTE, dest: '10.1.0.5' })).toMatch(
      /host bits/i,
    );
    expect(canAddRoute(net, 'pc1', ROUTE)).toMatch(/router/i);
    expect(canAddRoute(net, 'ghost', ROUTE)).toMatch(/router/i);
  });
});

describe('NAT', () => {
  const nat = (value: unknown) =>
    ({ type: 'setNat', deviceId: 'router1', nat: value }) as BuilderAction;

  it('stores a valid setting and removes it with null', () => {
    let net = run(cabled(), nat({ insidePort: 1, outsidePort: 2 }));
    expect(router1(net)?.nat).toEqual({ insidePort: 1, outsidePort: 2 });
    net = run(net, nat(null));
    expect(router1(net)).not.toHaveProperty('nat');
  });

  it('refuses the same port twice and ports with no interface', () => {
    const net = cabled();
    expect(builderReducer(net, nat({ insidePort: 1, outsidePort: 1 }))).toBe(
      net,
    );
    expect(builderReducer(net, nat({ insidePort: 1, outsidePort: 3 }))).toBe(
      net,
    );
    expect(
      canSetNat(net, 'router1', { insidePort: 1, outsidePort: 3 }),
    ).toMatch(/outside/i);
    expect(
      canSetNat(net, 'router1', { insidePort: 1, outsidePort: 2 }),
    ).toBeNull();
  });

  it('is a no-op when nothing changes or the device is not a router', () => {
    const net = run(cabled(), nat({ insidePort: 1, outsidePort: 2 }));
    expect(builderReducer(net, nat({ insidePort: 1, outsidePort: 2 }))).toBe(
      net,
    );
    const onPc = { ...nat({ insidePort: 1, outsidePort: 2 }), deviceId: 'pc1' };
    const start = cabled();
    expect(builderReducer(start, onPc as BuilderAction)).toBe(start);
    const ghost = { ...nat(null), deviceId: 'ghost' } as BuilderAction;
    expect(builderReducer(start, ghost)).toBe(start);
  });

  it('removing NAT from a router that has none returns the same object', () => {
    const net = cabled();
    expect(builderReducer(net, nat(null))).toBe(net);
  });
});

describe('DHCP server', () => {
  const POOL = {
    poolStart: '192.168.1.100',
    poolEnd: '192.168.1.199',
    leaseSeconds: 600,
  };
  const dhcp = (deviceId: string, value: unknown) =>
    ({ type: 'setDhcpServer', deviceId, dhcp: value }) as BuilderAction;
  const withIface = () =>
    run(cabled(), {
      type: 'setInterface',
      deviceId: 'router1',
      port: 1,
      settings: { ip: '192.168.1.1', mask: '255.255.255.0' },
    });

  it('stores a valid pool on a router, checked against that port', () => {
    const net = run(withIface(), dhcp('router1', { ...POOL, port: 1 }));
    expect(router1(net)?.dhcpServer).toEqual({ ...POOL, port: 1 });
  });

  it('refuses a router setting with no port, an unknown port or an unaddressed port', () => {
    const net = withIface();
    expect(builderReducer(net, dhcp('router1', POOL))).toBe(net);
    expect(canSetDhcpServer(net, 'router1', POOL)).toMatch(/port/i);
    expect(builderReducer(net, dhcp('router1', { ...POOL, port: 2 }))).toBe(
      net,
    );
    expect(canSetDhcpServer(net, 'router1', { ...POOL, port: 2 })).toMatch(
      /address/i,
    );
    expect(builderReducer(net, dhcp('router1', { ...POOL, port: 3 }))).toBe(
      net,
    );
  });

  it('refuses an invalid pool without storing it', () => {
    const net = withIface();
    for (const bad of [
      { ...POOL, poolStart: '192.168.1.150', poolEnd: '192.168.1.100' },
      { ...POOL, poolStart: '192.168.1.0', poolEnd: '192.168.1.50' },
      { ...POOL, poolStart: '192.168.1.1', poolEnd: '192.168.1.50' },
      { ...POOL, poolStart: '192.168.2.1', poolEnd: '192.168.2.9' },
      { ...POOL, leaseSeconds: 30 },
    ]) {
      expect(builderReducer(net, dhcp('router1', { ...bad, port: 1 }))).toBe(
        net,
      );
    }
    expect(
      canSetDhcpServer(net, 'router1', {
        ...POOL,
        port: 1,
        poolStart: '192.168.1.150',
        poolEnd: '192.168.1.100',
      }),
    ).toMatch(/start/i);
  });

  it('serves from a server using its own address, and takes no port', () => {
    const base = run(empty(), add('server'), {
      type: 'setConfig',
      id: 'server1',
      ip: '192.168.1.1',
      mask: '/24',
    });
    const net = run(base, dhcp('server1', POOL));
    expect(net.devices[0]?.dhcpServer).toEqual(POOL);
    const noAddress = run(empty(), add('server'));
    expect(builderReducer(noAddress, dhcp('server1', POOL))).toBe(noAddress);
  });

  it('removes with null and treats a repeat as a no-op', () => {
    const net = run(withIface(), dhcp('router1', { ...POOL, port: 1 }));
    const gone = run(net, dhcp('router1', null));
    expect(router1(gone)).not.toHaveProperty('dhcpServer');
    expect(builderReducer(gone, dhcp('router1', null))).toBe(gone);
    expect(builderReducer(net, dhcp('router1', { ...POOL, port: 1 }))).toBe(
      net,
    );
  });

  it('is a no-op on a pc, a switch or an unknown device', () => {
    const net = run(withIface(), add('switch'));
    for (const id of ['pc1', 'switch1', 'ghost']) {
      expect(builderReducer(net, dhcp(id, POOL))).toBe(net);
    }
  });
});

describe('setInterface', () => {
  const set = (settings: { ip?: string; mask?: string }, port = 1) =>
    ({ type: 'setInterface', deviceId: 'router1', port, settings }) as const;

  it('stores the typed strings untouched and clears with an empty string', () => {
    let net = run(cabled(), set({ ip: ' 192.168.1.1 ', mask: '/24' }));
    expect(router1(net)?.interfaces?.[0]).toMatchObject({
      ip: ' 192.168.1.1 ',
      mask: '/24',
    });
    net = run(net, set({ ip: '' }));
    expect(router1(net)?.interfaces?.[0]).toEqual({
      port: 1,
      mask: '/24',
      mac: mac(3),
    });
  });

  it('leaves a field alone when its key is absent or undefined', () => {
    const net = run(cabled(), set({ ip: '192.168.1.1', mask: '/24' }));
    const next = run(net, set({ ip: undefined, mask: '/16' }));
    expect(router1(next)?.interfaces?.[0]).toMatchObject({
      ip: '192.168.1.1',
      mask: '/16',
    });
  });

  it('returns the same object when nothing changes', () => {
    const net = run(cabled(), set({ ip: '192.168.1.1' }));
    expect(builderReducer(net, set({ ip: '192.168.1.1' }))).toBe(net);
    expect(builderReducer(net, set({}))).toBe(net);
    const fresh = cabled();
    expect(builderReducer(fresh, set({ ip: '' }))).toBe(fresh);
  });

  it('is a no-op for an unknown device, a pc, a missing interface or a bad port', () => {
    const net = cabled();
    const other = (a: Record<string, unknown>): BuilderAction => ({
      ...set({ ip: '1.1.1.1' }),
      ...a,
    });
    expect(builderReducer(net, other({ deviceId: 'ghost' }))).toBe(net);
    expect(builderReducer(net, other({ deviceId: 'pc1' }))).toBe(net);
    expect(builderReducer(net, other({ port: 3 }))).toBe(net);
    for (const port of [0, 5, 1.5, NaN, -1]) {
      expect(builderReducer(net, other({ port }))).toBe(net);
    }
  });

  it('ignores the whole change when a value is not a string', () => {
    const net = cabled();
    const bad = {
      ...set({ ip: '1.1.1.1' }),
      settings: { ip: '1.1.1.1', mask: 5 },
    } as unknown as BuilderAction;
    expect(builderReducer(net, bad)).toBe(net);
    const nul = {
      ...set({}),
      settings: null,
    } as unknown as BuilderAction;
    expect(builderReducer(net, nul)).toBe(net);
  });
});
