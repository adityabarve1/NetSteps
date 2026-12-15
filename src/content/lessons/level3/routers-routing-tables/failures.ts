// The failures of section 6, with the exact line the practice terminal prints
// for each. Pure TypeScript: no React. The lines are read from `runCommand`,
// never typed by hand.
import type { Device, Network } from '@/netcore/network';
import { runCommand } from '@/netcore/terminal';
import { HOP_NET } from './labNet';

export type FailureCase = {
  id: string;
  /** What is wrong. */
  cause: string;
  /** The first reply line of a Windows ping from PC1. */
  symptom: string;
  fix: string;
};

function patched(id: string, p: Partial<Device>): Network {
  return {
    ...HOP_NET,
    devices: HOP_NET.devices.map((d) => (d.id === id ? { ...d, ...p } : d)),
  };
}

const firstReply = (net: Network, target: string): string =>
  runCommand(net, 'pc1', `ping ${target}`, 'windows').lines[1] ?? '';

/** The first line of a healthy Windows ping from PC1 to PC2. */
export function healthyReply(): string {
  return firstReply(HOP_NET, '192.168.2.10');
}

function withLoop(): Network {
  const loop = (id: string, hop: string): Partial<Device> => ({
    routes: [
      ...(HOP_NET.devices.find((d) => d.id === id)?.routes ?? []),
      { id: 'loop', dest: '172.16.0.0', mask: '/16', nextHop: hop },
    ],
  });
  const a = patched('r1', loop('r1', '10.0.0.2'));
  return {
    ...a,
    devices: a.devices.map((d) =>
      d.id === 'r2' ? { ...d, ...loop('r2', '10.0.0.1') } : d,
    ),
  };
}

/** The five failures, from the lab network, in the order of section 6. */
export function failureCases(): FailureCase[] {
  return [
    {
      id: 'no-route',
      cause: 'R1 has no row for the destination network and no default route',
      symptom: firstReply(patched('r1', { routes: [] }), '192.168.2.10'),
      fix: 'Add a route (or a default route) to R1.',
    },
    {
      id: 'wrong-gateway',
      cause: 'PC1 has a gateway that no router answers for',
      symptom: firstReply(
        patched('pc1', { gateway: '192.168.1.254' }),
        '192.168.2.10',
      ),
      fix: 'Set the gateway to the address of the router on PC1’s network.',
    },
    {
      id: 'too-big-mask',
      cause:
        'PC1 has a mask that is too big, so it thinks the far network is its own',
      symptom: firstReply(patched('pc1', { mask: '/16' }), '192.168.2.10'),
      fix: 'Correct the mask so that only the local network is on-link.',
    },
    {
      id: 'no-way-back',
      cause: 'The request arrives, but PC2 has no gateway to send the reply to',
      symptom: firstReply(
        patched('pc2', { gateway: undefined }),
        '192.168.2.10',
      ),
      fix: 'Give PC2 the address of R2 as its gateway.',
    },
    {
      id: 'loop',
      cause: 'Two routers each send a network to the other: a routing loop',
      symptom: firstReply(withLoop(), '172.16.5.5'),
      fix: 'Correct one of the two routes so the packet moves forward.',
    },
  ];
}
