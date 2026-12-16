// Pure data for lesson 3.5: no React. These are copies of the lesson's own
// networks; they do not import the engine's test fixtures.
import { macForIndex } from '@/netcore/mac';
import type { Device, Network } from '@/netcore/network';

/** The router names on screen, by device id (used by the simulation). */
export const HOP_NAMES: Readonly<Record<string, string>> = {
  pc1: 'PC1',
  r1: 'R1',
  r2: 'R2',
  pc2: 'PC2',
};

const mac = (n: number): string => macForIndex(n);

function host(n: number, ip: string, gateway: string): Device {
  return {
    id: `pc${String(n)}`,
    kind: 'pc',
    name: `PC${String(n)}`,
    ip,
    mask: '/24',
    gateway,
    mac: mac(n),
    x: 0,
    y: 0,
  };
}

/**
 * PC1 (192.168.1.10) - R1 - R2 - PC2 (192.168.2.10). R1: eth0 192.168.1.1/24,
 * eth1 10.0.0.1/30. R2: eth0 10.0.0.2/30, eth1 192.168.2.1/24. Each router has
 * a static route to the far LAN. The interface MACs are 00:00:5e:00:53:11 and
 * :12 (R1) and :21 and :22 (R2).
 */
export const HOP_NET: Network = {
  devices: [
    host(1, '192.168.1.10', '192.168.1.1'),
    {
      id: 'r1',
      kind: 'router',
      name: 'R1',
      icmp: true,
      interfaces: [
        { port: 1, ip: '192.168.1.1', mask: '/24', mac: mac(0x11) },
        { port: 2, ip: '10.0.0.1', mask: '/30', mac: mac(0x12) },
      ],
      routes: [
        { id: 's1', dest: '192.168.2.0', mask: '/24', nextHop: '10.0.0.2' },
      ],
      x: 0,
      y: 0,
    },
    {
      id: 'r2',
      kind: 'router',
      name: 'R2',
      icmp: true,
      interfaces: [
        { port: 1, ip: '10.0.0.2', mask: '/30', mac: mac(0x21) },
        { port: 2, ip: '192.168.2.1', mask: '/24', mac: mac(0x22) },
      ],
      routes: [
        { id: 's2', dest: '192.168.1.0', mask: '/24', nextHop: '10.0.0.1' },
      ],
      x: 0,
      y: 0,
    },
    host(2, '192.168.2.10', '192.168.2.1'),
  ],
  links: [
    { id: 'pc1~r1', a: 'pc1', b: 'r1', bPort: 1 },
    { id: 'r1~r2', a: 'r1', b: 'r2', aPort: 2, bPort: 1 },
    { id: 'r2~pc2', a: 'r2', b: 'pc2', aPort: 2 },
  ],
};

/**
 * The router of the try-it: eth0 192.168.1.1/24 and eth1 192.168.2.1/24, with
 * a default route and three overlapping static routes, all through neighbours
 * on 192.168.1.0/24. Its routing table is built by the engine, never typed.
 */
export const LOOKUP_NET: Network = {
  devices: [
    host(1, '192.168.1.10', '192.168.1.1'),
    {
      id: 'r1',
      kind: 'router',
      name: 'R1',
      icmp: true,
      interfaces: [
        { port: 1, ip: '192.168.1.1', mask: '/24', mac: mac(0x11) },
        { port: 2, ip: '192.168.2.1', mask: '/24', mac: mac(0x12) },
      ],
      routes: [
        { id: 'a', dest: '10.0.0.0', mask: '/8', nextHop: '192.168.1.2' },
        { id: 'b', dest: '10.1.0.0', mask: '/16', nextHop: '192.168.1.3' },
        { id: 'c', dest: '10.1.2.0', mask: '/24', nextHop: '192.168.1.4' },
        { id: 'd', dest: '0.0.0.0', mask: '/0', nextHop: '192.168.1.254' },
      ],
      x: 0,
      y: 0,
    },
    host(2, '192.168.2.10', '192.168.2.1'),
  ],
  links: [
    { id: 'pc1~r1', a: 'pc1', b: 'r1', bPort: 1 },
    { id: 'r1~pc2', a: 'r1', b: 'pc2', aPort: 2 },
  ],
};

/**
 * The builder lab at its start: PC1 and PC2 are addressed but have no
 * gateway, Router1 has no cables and no addresses. The builder gives Router1 an
 * interface for each cable and keeps these MACs for the computers.
 */
export const JOIN_LAB_START: Network = {
  devices: [
    {
      id: 'pc1',
      kind: 'pc',
      name: 'PC1',
      ip: '192.168.1.10',
      mask: '255.255.255.0',
      mac: mac(1),
      x: 70,
      y: 90,
    },
    {
      id: 'pc2',
      kind: 'pc',
      name: 'PC2',
      ip: '192.168.2.10',
      mask: '255.255.255.0',
      mac: mac(2),
      x: 410,
      y: 90,
    },
    {
      id: 'router1',
      kind: 'router',
      name: 'Router1',
      icmp: true,
      interfaces: [],
      x: 240,
      y: 260,
    },
  ],
  links: [],
};
