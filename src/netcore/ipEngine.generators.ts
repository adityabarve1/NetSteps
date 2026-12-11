// Seeded random networks for the layer 3 engine property tests. Not imported
// by app code. The same seed always builds the same network.
import { macForIndex } from './mac';
import type { Device, Link, Network } from './network';
import { link, net, pc, router, sw } from './network.fixtures';
import { staticRoute } from './routing.fixtures';

/** A small seeded random number generator (mulberry32), so failures repeat. */
export function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2 to 8 hosts and switches on one 192.168.1.0/24, no routers (as lan.agreement.test.ts). */
export function randomFlatNetwork(seed: number): Network {
  const next = rng(seed);
  const int = (lo: number, hi: number): number =>
    lo + Math.floor(next() * (hi - lo + 1));
  const total = int(2, 8);
  const switchCount = total === 2 ? int(0, 1) : int(0, Math.min(3, total - 1));
  const devices: Device[] = [];
  const links: Link[] = [];
  const switches: string[] = [];
  let hosts = 0;
  for (let i = 0; i < total; i += 1) {
    if (i < switchCount) {
      const id = `sw${String(i + 1)}`;
      switches.push(id);
      devices.push({ id, kind: 'switch', name: id, x: 0, y: 0 });
    } else {
      hosts += 1;
      const id = `${next() < 0.5 ? 'pc' : 'server'}${String(hosts)}`;
      devices.push({
        id,
        kind: id.startsWith('pc') ? 'pc' : 'server',
        name: id,
        ip: `192.168.1.${String(10 + i)}`,
        mask: '/24',
        mac: macForIndex(i + 1),
        x: 0,
        y: 0,
      });
    }
  }
  switches.forEach((id, i) => {
    if (i === 0) return;
    const other = switches[int(0, i - 1)] ?? 'sw1';
    links.push({ id: `${id}~${other}`, a: id, b: other });
  });
  const endpoints = devices.filter((d) => d.kind !== 'switch');
  endpoints.forEach((d, i) => {
    if (switches.length === 0) {
      const first = endpoints[0];
      if (i === 1 && first !== undefined) {
        links.push({ id: `${d.id}~${first.id}`, a: d.id, b: first.id });
      }
    } else if (next() < 0.8) {
      const sw = switches[int(0, switches.length - 1)] ?? 'sw1';
      links.push({ id: `${d.id}~${sw}`, a: d.id, b: sw });
    }
  });
  return { devices, links };
}

/** One generated route: router `at` sends traffic for LAN `lan` to `nextHop`. */
export type GeneratedRoute = { at: number; lan: number; nextHop: string };

export type RoutedNetwork = {
  network: Network;
  /** Host ids by LAN (index = router number). */
  hostsByLan: string[][];
  hostIp: Map<string, string>;
  /** The static routes, found by breadth-first search over the router graph. */
  routes: GeneratedRoute[];
  /** For LAN pair (s, t): the routers a packet crosses, s's router first. */
  routerPath: (s: number, t: number) => number[];
};

/**
 * 2 to 4 routers in a tree, 1 to 3 hosts per LAN (one direct cable for a lone
 * host, or one switch), router links 10.0.<n>.0/30, LANs 192.168.<n>.0/24.
 * The static routes come from a breadth-first search written here; this file
 * never calls routing.ts.
 */
export function randomRoutedNetwork(seed: number): RoutedNetwork {
  const next = rng(seed * 7919 + 13);
  const int = (lo: number, hi: number): number =>
    lo + Math.floor(next() * (hi - lo + 1));
  const count = int(2, 4);
  const parent: number[] = [-1];
  const freePort: number[] = [2, 3, 3, 3]; // port 1 is the LAN; others are links
  const linkPorts: { a: number; aPort: number; b: number; bPort: number }[] =
    [];
  for (let i = 1; i < count; i += 1) {
    // a router has 4 ports: LAN + parent + up to 2 children (root: up to 3)
    const open = Array.from({ length: i }, (_, k) => k).filter(
      (k) => (freePort[k] ?? 5) <= 4,
    );
    const p = open[int(0, open.length - 1)] ?? 0;
    parent.push(p);
    linkPorts.push({ a: p, aPort: freePort[p] ?? 2, b: i, bPort: 2 });
    freePort[p] = (freePort[p] ?? 2) + 1;
  }
  const ifaces: { port: number; ip: string; mask: string }[][] = Array.from(
    { length: count },
    (_, i) => [{ port: 1, ip: `192.168.${String(i + 1)}.1`, mask: '/24' }],
  );
  linkPorts.forEach((l, n) => {
    ifaces[l.a]?.push({
      port: l.aPort,
      ip: `10.0.${String(n)}.1`,
      mask: '/30',
    });
    ifaces[l.b]?.push({
      port: l.bPort,
      ip: `10.0.${String(n)}.2`,
      mask: '/30',
    });
  });
  // adjacency with the neighbour's address on the shared link
  const adjacent: { to: number; viaIp: string }[][] = Array.from(
    { length: count },
    () => [],
  );
  linkPorts.forEach((l, n) => {
    adjacent[l.a]?.push({ to: l.b, viaIp: `10.0.${String(n)}.2` });
    adjacent[l.b]?.push({ to: l.a, viaIp: `10.0.${String(n)}.1` });
  });
  // breadth-first from every router: first step toward every other router
  const firstStep = (
    from: number,
  ): Map<number, { viaIp: string; prev: number }> => {
    const seen = new Map<number, { viaIp: string; prev: number }>();
    const queue: number[] = [from];
    const visited = new Set<number>([from]);
    for (const at of queue) {
      for (const edge of adjacent[at] ?? []) {
        if (visited.has(edge.to)) continue;
        visited.add(edge.to);
        const first = at === from ? edge.viaIp : (seen.get(at)?.viaIp ?? '');
        seen.set(edge.to, { viaIp: first, prev: at });
        queue.push(edge.to);
      }
    }
    return seen;
  };
  const routes: GeneratedRoute[] = [];
  const steps = Array.from({ length: count }, (_, i) => firstStep(i));
  for (let a = 0; a < count; a += 1) {
    for (let b = 0; b < count; b += 1) {
      const hop = steps[a]?.get(b);
      if (a !== b && hop !== undefined) {
        routes.push({ at: a, lan: b, nextHop: hop.viaIp });
      }
    }
  }
  const routerPath = (s: number, t: number): number[] => {
    const path = [t];
    let cur = t;
    while (cur !== s) {
      const prev = steps[s]?.get(cur)?.prev;
      if (prev === undefined) break;
      path.push(prev);
      cur = prev;
    }
    return path.reverse();
  };

  const devices: Device[] = [];
  const links: Link[] = [];
  const hostsByLan: string[][] = [];
  const hostIp = new Map<string, string>();
  let hostNo = 0;
  for (let i = 0; i < count; i += 1) {
    const mine = routes
      .filter((r) => r.at === i)
      .map((r) =>
        staticRoute(
          `s${String(i)}_${String(r.lan)}`,
          `192.168.${String(r.lan + 1)}.0`,
          '/24',
          r.nextHop,
        ),
      );
    devices.push(
      router(`r${String(i + 1)}`, ifaces[i] ?? [], { routes: mine }),
    );
  }
  linkPorts.forEach((l, n) => {
    links.push(
      link(`r${String(l.a + 1)}`, `r${String(l.b + 1)}`, `rr${String(n)}`, {
        aPort: l.aPort,
        bPort: l.bPort,
      }),
    );
  });
  for (let i = 0; i < count; i += 1) {
    const size = int(1, 3);
    const direct = size === 1 && next() < 0.5;
    const ids: string[] = [];
    const hub = `sw${String(i + 1)}`;
    if (!direct) {
      devices.push(sw(hub));
      links.push(
        link(`r${String(i + 1)}`, hub, `lan${String(i)}`, { aPort: 1 }),
      );
    }
    for (let j = 0; j < size; j += 1) {
      hostNo += 1;
      const id = `pc${String(hostNo)}`;
      const ip = `192.168.${String(i + 1)}.${String(10 + j)}`;
      devices.push({ ...pc(id, ip), gateway: `192.168.${String(i + 1)}.1` });
      hostIp.set(id, ip);
      ids.push(id);
      links.push(
        direct
          ? link(`r${String(i + 1)}`, id, `h${id}`, { aPort: 1 })
          : link(id, hub, `h${id}`),
      );
    }
    hostsByLan.push(ids);
  }
  return {
    network: net(devices, links),
    hostsByLan,
    hostIp,
    routes,
    routerPath,
  };
}
