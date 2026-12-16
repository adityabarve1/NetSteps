// Pure data for lesson 3.8: no React. Copies of the lesson's own networks (the
// same shape as the engine's fixture A); it does not import test fixtures.
import { macForIndex } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';

/** The device names on screen, by device id (used by the simulation). */
export const TRACE_NAMES: Readonly<Record<string, string>> = {
  pc1: 'PC1',
  r1: 'R1',
  r2: 'R2',
  pc2: 'PC2',
};

/** The address PC1 pings and traces in the lesson. */
export const TARGET = '192.168.2.10';

const mac = (n: number): string => macForIndex(n);

function host(n: number, ip: string, gateway: string | undefined): Device {
  return {
    id: `pc${String(n)}`,
    kind: 'pc',
    name: `PC${String(n)}`,
    ip,
    mask: '/24',
    ...(gateway === undefined ? {} : { gateway }),
    mac: mac(n),
    x: 0,
    y: 0,
  };
}

function router(
  id: string,
  faces: { ip: string; mask: string }[],
  macs: number[],
  routes: { id: string; dest: string; mask: string; nextHop: string }[],
  icmp = true,
): Device {
  return {
    id,
    kind: 'router',
    name: id.toUpperCase(),
    icmp,
    interfaces: faces.map((f, i) => ({
      port: i + 1,
      ip: f.ip,
      mask: f.mask,
      mac: mac(macs[i] ?? 255),
    })),
    routes,
    x: 0,
    y: 0,
  };
}

/** Options that break the lesson network in the ways the try-it shows. */
export type TraceOptions = {
  /** R2 forwards but sends no ICMP (a silent hop). */
  silentR2?: boolean;
  /** R2 loses its row for 192.168.1.0/24, so nothing can come back to PC1 through it. */
  brokenReturn?: boolean;
  /** Extra static routes that send 172.16.0.0/16 round and round between R1 and R2. */
  loop?: boolean;
};

/**
 * PC1 (192.168.1.10) - R1 - R2 - PC2 (192.168.2.10). R1: eth0 192.168.1.1/24,
 * eth1 10.0.0.1/30. R2: eth0 10.0.0.2/30, eth1 192.168.2.1/24. Each router has
 * a static route to the far LAN. The interface MACs are :11 and :12 (R1) and
 * :21 and :22 (R2).
 */
export function traceNet(opts: TraceOptions = {}): Network {
  const r1Routes = [
    { id: 's1', dest: '192.168.2.0', mask: '/24', nextHop: '10.0.0.2' },
    ...(opts.loop === true
      ? [{ id: 'l1', dest: '172.16.0.0', mask: '/16', nextHop: '10.0.0.2' }]
      : []),
  ];
  const r2Routes = [
    ...(opts.brokenReturn === true
      ? []
      : [{ id: 's2', dest: '192.168.1.0', mask: '/24', nextHop: '10.0.0.1' }]),
    ...(opts.loop === true
      ? [{ id: 'l2', dest: '172.16.0.0', mask: '/16', nextHop: '10.0.0.1' }]
      : []),
  ];
  return {
    devices: [
      host(1, '192.168.1.10', '192.168.1.1'),
      router(
        'r1',
        [
          { ip: '192.168.1.1', mask: '/24' },
          { ip: '10.0.0.1', mask: '/30' },
        ],
        [0x11, 0x12],
        r1Routes,
      ),
      router(
        'r2',
        [
          { ip: '10.0.0.2', mask: '/30' },
          { ip: '192.168.2.1', mask: '/24' },
        ],
        [0x21, 0x22],
        r2Routes,
        opts.silentR2 !== true,
      ),
      host(2, '192.168.2.10', '192.168.2.1'),
    ],
    links: [
      { id: 'pc1~r1', a: 'pc1', b: 'r1', bPort: 1 },
      { id: 'r1~r2', a: 'r1', b: 'r2', aPort: 2, bPort: 1 },
      { id: 'r2~pc2', a: 'r2', b: 'pc2', aPort: 2 },
    ],
  };
}

/** The network of the simulation and of every sample in the lesson. */
export const TRACE_NET: Network = traceNet();

/**
 * PC1 - R1 - ... - R`count` - PC2. The link between router k and k+1 is
 * 10.0.0.(4k-4)/30 (router k has .(4k-3), router k+1 has .(4k-2)). R1 port 1 is
 * 192.168.1.1/24 and the last router's port 2 is 192.168.2.1/24. Every router
 * knows both LANs. `silent` is the number of a router (1 to count) that sends
 * no ICMP; `cut` is the number of a router that has no row for 192.168.2.0/24.
 */
export function chainNet(
  count: number,
  opts: { silent?: number; cut?: number } = {},
): Network {
  const n = Math.max(1, Math.min(8, Math.trunc(count)));
  const devices: Device[] = [
    host(1, '192.168.1.10', '192.168.1.1'),
    host(2, '192.168.2.10', '192.168.2.1'),
  ];
  const links: Network['links'] = [
    { id: 'pc1~r1', a: 'pc1', b: 'r1', bPort: 1 },
  ];
  const left = (k: number): string => `10.0.0.${String(4 * k - 6)}`;
  const right = (k: number): string => `10.0.0.${String(4 * k - 3)}`;
  for (let k = 1; k <= n; k += 1) {
    const routes = [];
    if (k < n && opts.cut !== k) {
      routes.push({
        id: `f${String(k)}`,
        dest: '192.168.2.0',
        mask: '/24',
        nextHop: left(k + 1),
      });
    }
    if (k > 1) {
      routes.push({
        id: `b${String(k)}`,
        dest: '192.168.1.0',
        mask: '/24',
        nextHop: right(k - 1),
      });
    }
    devices.push(
      router(
        `r${String(k)}`,
        [
          k === 1
            ? { ip: '192.168.1.1', mask: '/24' }
            : { ip: left(k), mask: '/30' },
          k === n
            ? { ip: '192.168.2.1', mask: '/24' }
            : { ip: right(k), mask: '/30' },
        ],
        [0x10 * k + 1, 0x10 * k + 2],
        routes,
        opts.silent !== k,
      ),
    );
    if (k < n) {
      links.push({
        id: `r${String(k)}~r${String(k + 1)}`,
        a: `r${String(k)}`,
        b: `r${String(k + 1)}`,
        aPort: 2,
        bPort: 1,
      });
    }
  }
  links.push({
    id: `r${String(n)}~pc2`,
    a: `r${String(n)}`,
    b: 'pc2',
    aPort: 2,
  });
  return { devices, links };
}

/** The lab "Read a traceroute": four routers, R2 silent, R3 without a row for the far network. */
export const READ_NET: Network = chainNet(4, { silent: 2, cut: 3 });

/** The address that the lab's right answer is: R3's address on its link to R2. */
export const READ_ANSWER = '10.0.0.6';

/**
 * The lab "Find the fault" at its start. PC1 and the Server are cabled to
 * Router1 (eth0 192.168.1.1/24, eth1 192.168.2.1/24). Two faults: PC1's gateway
 * is 192.168.1.254 (nobody owns it) and the Server has no gateway.
 */
export const FAULT_LAB_START: Network = {
  devices: [
    { ...host(1, '192.168.1.10', '192.168.1.254'), x: 70, y: 90 },
    {
      id: 'router1',
      kind: 'router',
      name: 'Router1',
      icmp: true,
      interfaces: [
        { port: 1, ip: '192.168.1.1', mask: '/24', mac: mac(0x11) },
        { port: 2, ip: '192.168.2.1', mask: '/24', mac: mac(0x12) },
      ],
      x: 240,
      y: 90,
    },
    {
      id: 'server',
      kind: 'server',
      name: 'Server',
      ip: '192.168.2.10',
      mask: '/24',
      mac: mac(50),
      x: 410,
      y: 90,
    },
  ],
  links: [
    { id: 'pc1~router1', a: 'pc1', b: 'router1', bPort: 1 },
    { id: 'server~router1', a: 'server', b: 'router1', bPort: 2 },
  ],
};
