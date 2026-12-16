// Pure data for lesson 3.7: no React. Copies of the lesson's own home network
// (the same shape as the engine's fixture C); it does not import test fixtures.
import { macForIndex } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';

/** R1's address on the home network: the DHCP server's address and the gateway it hands out. */
export const ROUTER_ADDRESS = '192.168.1.1';
/** The lease length of the simulation. Real servers choose their own. */
export const LEASE_SECONDS = 600;
/** The first address of every pool in this lesson. */
export const POOL_FIRST = '192.168.1.100';
/** The most computers the try-it and the demo network can hold. */
export const MAX_CLIENTS = 6;

const ROUTER_MAC = macForIndex(0x11);

/** The pool address `offset` places after the start: 0 gives 192.168.1.100. */
export function poolAddress(offset: number): string {
  return `192.168.1.${String(100 + offset)}`;
}

function client(n: number, typed: boolean): Device {
  return {
    id: `pc${String(n)}`,
    kind: 'pc',
    name: `PC${String(n)}`,
    mac: macForIndex(n),
    // A computer with typed settings (192.168.1.50, .51, ...) or one that asks.
    ...(typed
      ? { ip: `192.168.1.${String(49 + n)}`, mask: '/24' }
      : { dhcp: true }),
    x: 70,
    y: 40 + n * 70,
  };
}

/**
 * R1 (eth0 192.168.1.1/24, DHCP server on that interface, lease 600 seconds,
 * pool from 192.168.1.100 for `poolSize` addresses) on Switch1 port 1, and
 * `clients` computers PC1, PC2, ... on Switch1 ports 2, 3, ... that are set to
 * obtain an address automatically. Their MACs are 00:00:5e:00:53:01, :02, ...
 * and R1's interface MAC is 00:00:5e:00:53:11. With `serverUp` false the cable
 * between R1 and Switch1 is missing.
 */
export function leaseNetwork(opts: {
  clients: number;
  poolSize: number;
  serverUp?: boolean;
  /** False: R1 has no DHCP server setting (the lab start). Default true. */
  serving?: boolean;
  /** How many of the first computers have typed settings instead of DHCP. Default 0. */
  typed?: number;
}): Network {
  const count = Math.max(0, Math.min(MAX_CLIENTS, Math.trunc(opts.clients)));
  const size = Math.max(1, Math.min(150, Math.trunc(opts.poolSize)));
  const typed = Math.max(0, Math.trunc(opts.typed ?? 0));
  const pcs = Array.from({ length: count }, (_, i) => client(i + 1, i < typed));
  const devices: Device[] = [
    {
      id: 'r1',
      kind: 'router',
      name: 'R1',
      icmp: true,
      interfaces: [
        { port: 1, ip: ROUTER_ADDRESS, mask: '/24', mac: ROUTER_MAC },
      ],
      ...(opts.serving === false
        ? {}
        : {
            dhcpServer: {
              port: 1,
              poolStart: POOL_FIRST,
              poolEnd: poolAddress(size - 1),
              gateway: ROUTER_ADDRESS,
              dns: ROUTER_ADDRESS,
              leaseSeconds: LEASE_SECONDS,
            },
          }),
      x: 290,
      y: 120,
    },
    { id: 'sw1', kind: 'switch', name: 'Switch1', x: 180, y: 120 },
    ...pcs,
  ];
  const links = [
    ...(opts.serverUp === false
      ? []
      : [{ id: 'r1~sw1', a: 'r1', b: 'sw1', aPort: 1, bPort: 1 }]),
    ...pcs.map((p, i) => ({
      id: `${p.id}~sw1`,
      a: p.id,
      b: 'sw1',
      bPort: i + 2,
    })),
  ];
  return { devices, links };
}

/** The network of the DORA simulation: two clients, a pool of 100 addresses. */
export const DORA_NET: Network = leaseNetwork({ clients: 2, poolSize: 100 });

/**
 * The lab network at its start: R1 is cabled to Switch1 with 192.168.1.1/24,
 * and PC1, PC2 and PC3 are cabled to Switch1. PC1 and PC2 have typed
 * addresses (192.168.1.50 and 192.168.1.51) and must be switched to
 * "obtain an address automatically"; PC3 already asks. R1 is NOT a DHCP
 * server yet.
 */
export const DHCP_LAB_START: Network = leaseNetwork({
  clients: 3,
  poolSize: 2,
  serving: false,
  typed: 2,
});
