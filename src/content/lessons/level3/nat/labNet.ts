// Pure data for lesson 3.6: no React. A copy of the lesson's own home network
// (the same shape as the engine's fixture B); it does not import test fixtures.
import { macForIndex } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';

const mac = (n: number): string => macForIndex(n);

function host(
  n: number,
  name: string,
  ip: string,
  gateway: string,
  at: { x: number; y: number },
  kind: 'pc' | 'server' = 'pc',
): Device {
  return {
    id: `${kind}${String(n)}`,
    kind,
    name,
    ip,
    mask: '/24',
    gateway,
    mac: mac(n),
    ...at,
  };
}

function router(
  id: string,
  name: string,
  macs: [number, number],
  faces: [string, string],
  at: { x: number; y: number },
  extra: Partial<Device> = {},
): Device {
  return {
    id,
    kind: 'router',
    name,
    icmp: true,
    interfaces: [
      { port: 1, ip: faces[0], mask: '/24', mac: mac(macs[0]) },
      { port: 2, ip: faces[1], mask: '/24', mac: mac(macs[1]) },
    ],
    ...at,
    ...extra,
  };
}

/** The address of the home router on the provider side: its outside address. */
export const OUTSIDE_ADDRESS = '198.51.100.7';
/** The provider router that the home router's default route must point at. */
export const ISP_ADDRESS = '198.51.100.1';
/** The server out on "the internet" (RFC 5737 documentation block). */
export const SERVER_ADDRESS = '203.0.113.50';

/**
 * The lab network at its start. PC1 192.168.1.10 and PC2 192.168.1.20 are on
 * Switch1 with R1 (eth0 192.168.1.1/24, eth1 198.51.100.7/24). R2 is the
 * provider router (eth0 198.51.100.1/24, eth1 203.0.113.1/24) and the Server
 * is 203.0.113.50. R1 has NO default route and NAT is OFF; R2 and the Server
 * are fully set up. R2 knows only its two connected networks, so it has no
 * way back to 192.168.1.0/24, as in the real internet.
 */
export const NAT_LAB_START: Network = {
  devices: [
    host(1, 'PC1', '192.168.1.10', '192.168.1.1', { x: 70, y: 80 }),
    host(2, 'PC2', '192.168.1.20', '192.168.1.1', { x: 70, y: 290 }),
    { id: 'sw1', kind: 'switch', name: 'Switch1', x: 170, y: 185 },
    router('r1', 'R1', [0x11, 0x12], ['192.168.1.1', OUTSIDE_ADDRESS], {
      x: 290,
      y: 185,
    }),
    router('r2', 'R2', [0x21, 0x22], [ISP_ADDRESS, '203.0.113.1'], {
      x: 390,
      y: 90,
    }),
    host(
      50,
      'Server',
      SERVER_ADDRESS,
      '203.0.113.1',
      { x: 390, y: 290 },
      'server',
    ),
  ],
  links: [
    { id: 'pc1~sw1', a: 'pc1', b: 'sw1', bPort: 2 },
    { id: 'pc2~sw1', a: 'pc2', b: 'sw1', bPort: 3 },
    { id: 'sw1~r1', a: 'sw1', b: 'r1', aPort: 1, bPort: 1 },
    { id: 'r1~r2', a: 'r1', b: 'r2', aPort: 2, bPort: 1 },
    { id: 'r2~server', a: 'r2', b: 'server50', aPort: 2 },
  ],
};
