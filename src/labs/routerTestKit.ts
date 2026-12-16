// Small helpers shared by the router builder tests. Not imported by app code.
import type { BuilderAction } from '@/labs/builderReducer';
import { add, empty, run } from '@/labs/builderTestKit';
import type { Network } from '@/netcore/network';

export const mac = (n: number) =>
  `00:00:5e:00:53:${n.toString(16).padStart(2, '0')}`;

export const connect = (a: string, b: string): BuilderAction => ({
  type: 'connect',
  a,
  b,
});

export const router1 = (net: Network) =>
  net.devices.find((d) => d.id === 'router1');

/** PC1 and PC2 (MACs 01 and 02) cabled to Router1, whose interfaces get 03 and 04. */
export function cabled(): Network {
  return run(
    empty(),
    add('pc'),
    add('pc'),
    add('router'),
    connect('pc1', 'router1'),
    connect('pc2', 'router1'),
  );
}

export const ROUTE = {
  dest: '10.1.0.0',
  mask: '/16',
  nextHop: '192.168.1.254',
} as const;
