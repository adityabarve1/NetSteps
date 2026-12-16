// Shared by the routing tests. Not imported by app code.
import { formatIPv4, parseIPv4 } from './ipv4';
import { link, net, pc, router } from './network.fixtures';
import type { Network } from './network';
import type { RouteEntry } from './routing';
import type { StaticRoute } from './routerModel';

export function ip(text: string): number {
  const n = parseIPv4(text);
  if (n === null) throw new Error(`bad test address ${text}`);
  return n;
}

export function entry(
  dest: string,
  prefix: number,
  nextHop: string | null,
  extra: Partial<RouteEntry> = {},
): RouteEntry {
  return {
    dest: ip(dest),
    prefix,
    nextHop: nextHop === null ? null : ip(nextHop),
    port: 1,
    source: nextHop === null ? 'connected' : 'static',
    metric: nextHop === null ? 0 : 1,
    ...extra,
  };
}

export function show(r: RouteEntry | null): string {
  if (r === null) return 'none';
  const via = r.nextHop === null ? 'connected' : `via ${formatIPv4(r.nextHop)}`;
  return `${formatIPv4(r.dest)}/${String(r.prefix)} ${via}`;
}

export function staticRoute(
  id: string,
  dest: string,
  mask: string,
  nextHop: string,
  metric?: number,
): StaticRoute {
  return metric === undefined
    ? { id, dest, mask, nextHop }
    : { id, dest, mask, nextHop, metric };
}

/** PC1 - R1 - R2 - PC2 with direct cables (the Task 8 fixture A). */
export function fixtureA(): Network {
  return net(
    [
      pc('pc1', '192.168.1.10'),
      router(
        'r1',
        [
          { port: 1, ip: '192.168.1.1', mask: '/24' },
          { port: 2, ip: '10.0.0.1', mask: '/30' },
        ],
        { routes: [staticRoute('s1', '192.168.2.0', '/24', '10.0.0.2')] },
      ),
      router(
        'r2',
        [
          { port: 1, ip: '10.0.0.2', mask: '/30' },
          { port: 2, ip: '192.168.2.1', mask: '/24' },
        ],
        { routes: [staticRoute('s2', '192.168.1.0', '/24', '10.0.0.1')] },
      ),
      pc('pc2', '192.168.2.10'),
    ],
    [
      // Explicit ports, so unplugging one cable does not renumber the others.
      link('pc1', 'r1', 'pc1~r1', { bPort: 1 }),
      link('r1', 'r2', 'r1~r2', { aPort: 2, bPort: 1 }),
      link('r2', 'pc2', 'r2~pc2', { aPort: 2 }),
    ],
  );
}
