// Networks shared by the LAN engine tests. Not imported by app code.
import type { Device, Network } from './network';
import { link, net, pc, sw } from './network.fixtures';

/** The MAC the fixture gave `id`. Throws if the device is missing or has none. */
export function macOf(network: Network, id: string): string {
  const mac = network.devices.find((d) => d.id === id)?.mac;
  if (mac === undefined) throw new Error(`fixture device ${id} has no MAC`);
  return mac;
}

/** A copy of `network` where device `id` gets `patch` (use `undefined` to remove a field). */
export function configure(
  network: Network,
  id: string,
  patch: Partial<Device>,
): Network {
  return {
    ...network,
    devices: network.devices.map((d) => (d.id === id ? { ...d, ...patch } : d)),
  };
}

/** A copy of `network` without the cable `linkId`. */
export function withoutLink(network: Network, linkId: string): Network {
  return { ...network, links: network.links.filter((l) => l.id !== linkId) };
}

/** Freeze a value and everything inside it, so any mutation throws in strict mode. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

/**
 * PC1 (192.168.1.10), PC2 (.20) and PC3 (.30), all /24, on ports 1, 2 and 3
 * of Switch1. Their MACs end in :01, :02 and :03.
 */
export function lanFixture(): Network {
  return net(
    [
      pc('pc1', '192.168.1.10'),
      pc('pc2', '192.168.1.20'),
      pc('pc3', '192.168.1.30'),
      sw('sw1'),
    ],
    [
      link('pc1', 'sw1', 'pc1~sw1', { bPort: 1 }),
      link('pc2', 'sw1', 'pc2~sw1', { bPort: 2 }),
      link('pc3', 'sw1', 'pc3~sw1', { bPort: 3 }),
    ],
  );
}

/** PC1 - Switch1 - Switch2 - PC2. Switch1 port 2 and Switch2 port 1 are the trunk. */
export function chainFixture(): Network {
  return net(
    [
      pc('pc1', '192.168.1.10'),
      sw('sw1'),
      sw('sw2'),
      pc('pc2', '192.168.1.20'),
    ],
    [
      link('pc1', 'sw1', 'pc1~sw1', { bPort: 1 }),
      link('sw1', 'sw2', 'sw1~sw2', { aPort: 2, bPort: 1 }),
      link('sw2', 'pc2', 'sw2~pc2', { aPort: 2 }),
    ],
  );
}

/**
 * Three switches cabled in a triangle, PC1 on Switch1 and PC2 on Switch2.
 * A real network like this would loop for ever without spanning tree.
 */
export function triangleFixture(): Network {
  return net(
    [
      pc('pc1', '192.168.1.10'),
      pc('pc2', '192.168.1.20'),
      sw('sw1'),
      sw('sw2'),
      sw('sw3'),
    ],
    [
      link('pc1', 'sw1', 'pc1~sw1', { bPort: 1 }),
      link('pc2', 'sw2', 'pc2~sw2', { bPort: 1 }),
      link('sw1', 'sw2', 'sw1~sw2', { aPort: 2, bPort: 2 }),
      link('sw2', 'sw3', 'sw2~sw3', { aPort: 3, bPort: 1 }),
      link('sw3', 'sw1', 'sw3~sw1', { aPort: 2, bPort: 3 }),
    ],
  );
}
