import { describe, expect, it } from 'vitest';
import { normalizeNetwork } from '@/labs/builderReducer';
import type { Device, Network } from '@/netcore/network';
import { MAX_ROUTES } from '@/netcore/routerModel';

const mac = (n: number) => `00:00:5e:00:53:${n.toString(16).padStart(2, '0')}`;

/** A hand-made router, with whatever values (even wrong types) a caller might pass. */
function rawRouter(extra: Record<string, unknown> = {}): Device {
  return {
    id: 'r1',
    kind: 'router',
    name: 'R1',
    x: 100,
    y: 100,
    interfaces: [],
    ...extra,
  } as unknown as Device;
}

function rawPc(id: string, extra: Record<string, unknown> = {}): Device {
  return { id, kind: 'pc', name: id, x: 60, y: 50, ...extra };
}

const one = (d: Device, links: Network['links'] = [], more: Device[] = []) =>
  normalizeNetwork({ devices: [d, ...more], links });
const r1 = (net: Network) => net.devices.find((d) => d.id === 'r1');

const IFACE = (port: number, m: string, extra = {}) => ({
  port,
  mac: m,
  ...extra,
});

describe('normalizeNetwork: routes, NAT and DHCP server', () => {
  const route = (id: string, extra = {}) => ({
    id,
    dest: '10.1.0.0',
    mask: '/16',
    nextHop: '192.168.1.254',
    ...extra,
  });

  it('drops a route with an invalid next hop and keeps the others', () => {
    const net = one(
      rawRouter({
        routes: [route('a', { nextHop: '999.1.1.1' }), route('b'), null, 7],
      }),
    );
    expect(r1(net)?.routes).toEqual([route('b')]);
  });

  it('drops host-bit, bad-mask and duplicate-id routes', () => {
    const net = one(
      rawRouter({
        routes: [
          route('a', { dest: '10.1.0.5' }),
          route('b', { mask: '255.0.255.0' }),
          route('c'),
          route('c', { dest: '10.2.0.0' }),
        ],
      }),
    );
    expect(r1(net)?.routes).toEqual([route('c')]);
  });

  it('caps routes at 32 per router, counting only valid ones', () => {
    const routes = [
      route('bad', { nextHop: 'x' }),
      ...Array.from({ length: 40 }, (_, i) =>
        route(`r${String(i)}`, { dest: `10.${String(i)}.0.0` }),
      ),
    ];
    const kept = r1(one(rawRouter({ routes })))?.routes;
    expect(kept).toHaveLength(MAX_ROUTES);
    expect(kept?.[0]?.id).toBe('r0');
    expect(kept?.at(-1)?.id).toBe('r31');
  });

  it('removes a non-array routes value', () => {
    expect(r1(one(rawRouter({ routes: 'x' })))).not.toHaveProperty('routes');
  });

  it('drops an invalid nat but keeps the device; keeps a valid one', () => {
    const faces = [IFACE(1, mac(1)), IFACE(2, mac(2))];
    const bad = r1(
      one(
        rawRouter({
          interfaces: faces,
          nat: { insidePort: 1, outsidePort: 1 },
        }),
      ),
    );
    expect(bad?.id).toBe('r1');
    expect(bad).not.toHaveProperty('nat');
    const missing = r1(
      one(
        rawRouter({
          interfaces: faces,
          nat: { insidePort: 1, outsidePort: 3 },
        }),
      ),
    );
    expect(missing).not.toHaveProperty('nat');
    const good = r1(
      one(
        rawRouter({
          interfaces: faces,
          nat: { insidePort: 1, outsidePort: 2 },
        }),
      ),
    );
    expect(good?.nat).toEqual({ insidePort: 1, outsidePort: 2 });
  });

  const POOL = {
    poolStart: '192.168.1.100',
    poolEnd: '192.168.1.199',
    leaseSeconds: 600,
  };

  it('keeps a valid router dhcpServer and drops one whose start is above the end', () => {
    const faces = [IFACE(1, mac(1), { ip: '192.168.1.1', mask: '/24' })];
    const good = r1(
      one(rawRouter({ interfaces: faces, dhcpServer: { ...POOL, port: 1 } })),
    );
    expect(good?.dhcpServer).toEqual({ ...POOL, port: 1 });
    const bad = r1(
      one(
        rawRouter({
          interfaces: faces,
          dhcpServer: {
            ...POOL,
            port: 1,
            poolStart: '192.168.1.199',
            poolEnd: '192.168.1.100',
          },
        }),
      ),
    );
    expect(bad).not.toHaveProperty('dhcpServer');
    expect(bad?.id).toBe('r1');
  });

  it('drops a router dhcpServer with no port or an unaddressed port', () => {
    const faces = [
      IFACE(1, mac(1), { ip: '192.168.1.1', mask: '/24' }),
      IFACE(2, mac(2)),
    ];
    expect(
      r1(one(rawRouter({ interfaces: faces, dhcpServer: POOL }))),
    ).not.toHaveProperty('dhcpServer');
    expect(
      r1(
        one(rawRouter({ interfaces: faces, dhcpServer: { ...POOL, port: 2 } })),
      ),
    ).not.toHaveProperty('dhcpServer');
  });

  it('keeps a server dhcpServer judged against the server address, and drops it on a pc', () => {
    const server = {
      id: 's1',
      kind: 'server',
      name: 'S1',
      x: 60,
      y: 50,
      ip: '192.168.1.1',
      mask: '/24',
      mac: mac(1),
    };
    const net = normalizeNetwork({
      devices: [
        { ...server, dhcpServer: POOL } as Device,
        {
          ...server,
          id: 's2',
          mac: mac(2),
          ip: '10.0.0.1',
          dhcpServer: POOL,
        } as Device,
        rawPc('p1', { mac: mac(3), dhcpServer: POOL }),
      ],
      links: [],
    });
    expect(net.devices[0]?.dhcpServer).toEqual(POOL);
    expect(net.devices[1]).not.toHaveProperty('dhcpServer');
    expect(net.devices[2]).not.toHaveProperty('dhcpServer');
  });

  it('is idempotent on a router network it already repaired', () => {
    const net = normalizeNetwork({
      devices: [
        rawRouter({
          interfaces: [
            IFACE(1, mac(5), { ip: '192.168.1.1', mask: '/24' }),
            IFACE(2, mac(5)),
          ],
          routes: [route('a'), route('a')],
          nat: { insidePort: 1, outsidePort: 2 },
          dhcpServer: { ...POOL, port: 1 },
        }),
        rawPc('p1'),
      ],
      links: [{ id: 'l1', a: 'p1', b: 'r1' }],
    });
    expect(normalizeNetwork(net)).toEqual(net);
  });

  it('survives hostile router values without throwing', () => {
    const hostile = [
      {
        interfaces: [{ port: 1, mac: { x: 1 }, ip: [] }],
        routes: [{}],
        nat: [],
        dhcpServer: 'x',
      },
      { interfaces: 'x', routes: null, nat: 3, dhcpServer: [] },
      {
        routes: Array.from({ length: 1000 }, (_, i) => route(`r${String(i)}`)),
      },
    ];
    for (const extra of hostile) {
      expect(() => one(rawRouter(extra))).not.toThrow();
    }
  });
});
