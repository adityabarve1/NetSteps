// Networks shared by the layer 3 engine tests. Not imported by app code.
// Every cable has explicit ports, so unplugging one does not renumber a
// router's other interfaces.
import { macForIndex } from './mac';
import type { Device, Network } from './network';
import { link, net, pc, router, server, sw } from './network.fixtures';
import { staticRoute } from './routing.fixtures';

/** Give each interface of router `id` the MAC `macs[port - 1]` (as an index for `macForIndex`). */
function withMacs(r: Device, macs: number[]): Device {
  return {
    ...r,
    interfaces: (r.interfaces ?? []).map((i) => ({
      ...i,
      mac: macForIndex(macs[i.port - 1] ?? 255),
    })),
  };
}

/** The six MACs of fixture A, by device and interface. */
export const MAC = {
  pc1: '00:00:5e:00:53:01',
  pc2: '00:00:5e:00:53:02',
  r1eth0: '00:00:5e:00:53:11',
  r1eth1: '00:00:5e:00:53:12',
  r2eth0: '00:00:5e:00:53:21',
  r2eth1: '00:00:5e:00:53:22',
} as const;

/**
 * PC1 (192.168.1.10) - R1 - R2 - PC2 (192.168.2.10) with direct cables.
 * R1: eth0 192.168.1.1/24 (port 1), eth1 10.0.0.1/30 (port 2).
 * R2: eth0 10.0.0.2/30 (port 1), eth1 192.168.2.1/24 (port 2).
 * Each router has a static route to the far LAN. The PCs' gateways are the
 * router addresses on their LAN.
 */
export function fixtureA(): Network {
  return net(
    [
      { ...pc('pc1', '192.168.1.10'), gateway: '192.168.1.1' },
      withMacs(
        router(
          'r1',
          [
            { port: 1, ip: '192.168.1.1', mask: '/24' },
            { port: 2, ip: '10.0.0.1', mask: '/30' },
          ],
          { routes: [staticRoute('s1', '192.168.2.0', '/24', '10.0.0.2')] },
        ),
        [0x11, 0x12],
      ),
      withMacs(
        router(
          'r2',
          [
            { port: 1, ip: '10.0.0.2', mask: '/30' },
            { port: 2, ip: '192.168.2.1', mask: '/24' },
          ],
          { routes: [staticRoute('s2', '192.168.1.0', '/24', '10.0.0.1')] },
        ),
        [0x21, 0x22],
      ),
      { ...pc('pc2', '192.168.2.10'), gateway: '192.168.2.1' },
    ],
    [
      link('pc1', 'r1', 'pc1~r1', { bPort: 1 }),
      link('r1', 'r2', 'r1~r2', { aPort: 2, bPort: 1 }),
      link('r2', 'pc2', 'r2~pc2', { aPort: 2 }),
    ],
  );
}

/** A copy of `network` where device `id` gets `patch`. */
export function patchDevice(
  network: Network,
  id: string,
  patch: Partial<Device>,
): Network {
  return {
    ...network,
    devices: network.devices.map((d) => (d.id === id ? { ...d, ...patch } : d)),
  };
}

/** Fixture A with `172.16.0.0/16` routed in a circle: R1 to R2, R2 to R1. */
export function loopFixture(): Network {
  const base = fixtureA();
  const extra = (id: string, routeId: string, nextHop: string): Device => {
    const d = base.devices.find((x) => x.id === id);
    if (d === undefined) throw new Error(`fixture has no ${id}`);
    return {
      ...d,
      routes: [
        ...(d.routes ?? []),
        staticRoute(routeId, '172.16.0.0', '/16', nextHop),
      ],
    };
  };
  const r1 = extra('r1', 'loop1', '10.0.0.2');
  const r2 = extra('r2', 'loop2', '10.0.0.1');
  return {
    ...base,
    devices: base.devices.map((d) =>
      d.id === 'r1' ? r1 : d.id === 'r2' ? r2 : d,
    ),
  };
}

/**
 * PC1 - r1 - r2 - ... - r`count` - PC2. Router k is 10.1.k.0/30 to router k+1
 * (k on its port 2, k+1 on its port 1); r1 port 1 is 192.168.1.1/24 and
 * r`count` port 2 is 192.168.2.1/24. Every router knows both LANs.
 */
export function chainFixture(count: number): Network {
  const devices: Device[] = [
    { ...pc('pc1', '192.168.1.10'), gateway: '192.168.1.1' },
    { ...pc('pc2', '192.168.2.10'), gateway: '192.168.2.1' },
  ];
  const links = [link('pc1', 'r1', 'pc1~r1', { bPort: 1 })];
  for (let k = 1; k <= count; k += 1) {
    const left = k === 1 ? '192.168.1.1' : `10.1.${String(k - 1)}.2`;
    const right = k === count ? '192.168.2.1' : `10.1.${String(k)}.1`;
    const routes = [];
    if (k < count) {
      routes.push(
        staticRoute(
          `f${String(k)}`,
          '192.168.2.0',
          '/24',
          `10.1.${String(k)}.2`,
        ),
      );
    }
    if (k > 1) {
      routes.push(
        staticRoute(
          `b${String(k)}`,
          '192.168.1.0',
          '/24',
          `10.1.${String(k - 1)}.1`,
        ),
      );
    }
    const mac = (port: number): string =>
      `00:00:5e:01:${k.toString(16).padStart(2, '0')}:0${String(port)}`;
    // built by hand: the shared `router` helper numbers MACs for a few routers only
    devices.push({
      id: `r${String(k)}`,
      kind: 'router',
      name: `R${String(k)}`,
      x: 0,
      y: 0,
      icmp: true,
      routes,
      interfaces: [
        { port: 1, ip: left, mask: k === 1 ? '/24' : '/30', mac: mac(1) },
        { port: 2, ip: right, mask: k === count ? '/24' : '/30', mac: mac(2) },
      ],
    });
    if (k < count) {
      links.push(
        link(
          `r${String(k)}`,
          `r${String(k + 1)}`,
          `r${String(k)}~r${String(k + 1)}`,
          {
            aPort: 2,
            bPort: 1,
          },
        ),
      );
    }
  }
  links.push(link(`r${String(count)}`, 'pc2', 'rn~pc2', { aPort: 2 }));
  return net(devices, links);
}

/**
 * Fixture B, a home network behind NAT. PC1 192.168.1.10 and PC2 192.168.1.20
 * are on Switch1 with R1 (eth0 192.168.1.1/24, port 1, inside). R1 eth1
 * 198.51.100.7/24 (port 2, outside) goes to R2 eth0 198.51.100.1/24 (the
 * ISP); R2 eth1 203.0.113.1/24 goes to the Server 203.0.113.50. R1 has a
 * default route via 198.51.100.1 and `nat { insidePort: 1, outsidePort: 2 }`.
 * R2 knows only its connected networks.
 */
export function fixtureB(): Network {
  return net(
    [
      { ...pc('pc1', '192.168.1.10'), gateway: '192.168.1.1' },
      { ...pc('pc2', '192.168.1.20'), gateway: '192.168.1.1' },
      sw('sw1'),
      router(
        'r1',
        [
          { port: 1, ip: '192.168.1.1', mask: '/24' },
          { port: 2, ip: '198.51.100.7', mask: '/24' },
        ],
        {
          routes: [staticRoute('def', '0.0.0.0', '/0', '198.51.100.1')],
          nat: { insidePort: 1, outsidePort: 2 },
        },
      ),
      router('r2', [
        { port: 1, ip: '198.51.100.1', mask: '/24' },
        { port: 2, ip: '203.0.113.1', mask: '/24' },
      ]),
      {
        ...server('server', '203.0.113.50'),
        mac: macForIndex(50),
        gateway: '203.0.113.1',
      },
    ],
    [
      link('pc1', 'sw1', 'pc1~sw1', { bPort: 2 }),
      link('pc2', 'sw1', 'pc2~sw1', { bPort: 3 }),
      link('sw1', 'r1', 'sw1~r1', { aPort: 1, bPort: 1 }),
      link('r1', 'r2', 'r1~r2', { aPort: 2, bPort: 1 }),
      link('r2', 'server', 'r2~server', { aPort: 2 }),
    ],
  );
}
