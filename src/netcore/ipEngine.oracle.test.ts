// Property test: on random routed networks the engine is checked against an
// independent oracle. The static routes are made by a breadth-first search in
// ipEngine.generators.ts (never by routing.ts), and the expected round-trip
// time is the cable count of the shortest path in the device graph, found here
// by another breadth-first search.
import { describe, expect, it, vi } from 'vitest';
import { ipPing } from '@/netcore/ipEngine';
import type { IpPingResult } from '@/netcore/ipEngine';
import { randomRoutedNetwork, rng } from '@/netcore/ipEngine.generators';
import type { RoutedNetwork } from '@/netcore/ipEngine.generators';
import { emptyLanState } from '@/netcore/lan';
import type { Network } from '@/netcore/network';

// This runs thousands of random networks. In a full parallel run it takes 30 to
// 45 seconds, which is over the 20 second default.
vi.setConfig({ testTimeout: 120_000 });

/** Cables on the shortest path between two devices, by breadth-first search. */
function cableDistance(network: Network, from: string, to: string): number {
  const dist = new Map<string, number>([[from, 0]]);
  const queue = [from];
  for (const at of queue) {
    if (at === to) return dist.get(at) ?? -1;
    for (const l of network.links) {
      const other = l.a === at ? l.b : l.b === at ? l.a : undefined;
      if (other === undefined || dist.has(other)) continue;
      dist.set(other, (dist.get(at) ?? 0) + 1);
      queue.push(other);
    }
  }
  return -1;
}

type Pair = { from: string; to: string; s: number; t: number };

/** Up to eight ordered host pairs on different LANs, chosen by the seed. */
function pairsOf(r: RoutedNetwork, seed: number): Pair[] {
  const next = rng(seed);
  const all: Pair[] = [];
  r.hostsByLan.forEach((src, s) => {
    r.hostsByLan.forEach((dst, t) => {
      if (s === t) return;
      for (const from of src) {
        for (const to of dst) all.push({ from, to, s, t });
      }
    });
  });
  const picked: Pair[] = [];
  while (picked.length < 8 && all.length > 0) {
    const [one] = all.splice(Math.floor(next() * all.length), 1);
    if (one !== undefined) picked.push(one);
  }
  return picked;
}

const run = (r: RoutedNetwork, network: Network, p: Pair): IpPingResult =>
  ipPing(network, emptyLanState(), p.from, r.hostIp.get(p.to) ?? '');

describe('ipPing against an independent oracle on 1000 random routed networks', () => {
  it('every host pair is ok and the rtt is the cable count of the shortest path', () => {
    let pairs = 0;
    for (let seed = 1; seed <= 1000; seed += 1) {
      const r = randomRoutedNetwork(seed);
      for (const p of pairsOf(r, seed)) {
        const where = `seed ${String(seed)}, ${p.from} -> ${p.to}`;
        const result = run(r, r.network, p);
        expect(result.outcome, where).toBe('ok');
        expect(result.rttMs, where).toBe(
          cableDistance(r.network, p.from, p.to),
        );
        expect(result.path.length - 1, where).toBe(result.rttMs);
        expect(result.path[0], where).toBe(p.from);
        expect(result.path.at(-1), where).toBe(p.to);
        pairs += 1;
      }
    }
    expect(pairs).toBeGreaterThan(3000);
  });

  it('deleting one route breaks exactly the pairs whose path used it', () => {
    let broke = 0;
    let kept = 0;
    for (let seed = 1; seed <= 1000; seed += 1) {
      const r = randomRoutedNetwork(seed);
      const pick = rng(seed + 99991);
      const gone = r.routes[Math.floor(pick() * r.routes.length)];
      if (gone === undefined) continue;
      const removedId = `s${String(gone.at)}_${String(gone.lan)}`;
      const cut: Network = {
        ...r.network,
        devices: r.network.devices.map((d) =>
          d.id === `r${String(gone.at + 1)}`
            ? {
                ...d,
                routes: (d.routes ?? []).filter((x) => x.id !== removedId),
              }
            : d,
        ),
      };
      for (const p of pairsOf(r, seed)) {
        const where = `seed ${String(seed)}, ${p.from} -> ${p.to}, cut ${removedId}`;
        // the request needs a route at every router before the last, toward
        // LAN t; the reply needs the same toward LAN s
        const forward = r.routerPath(p.s, p.t).slice(0, -1);
        const back = r.routerPath(p.t, p.s).slice(0, -1);
        const usedByRequest = gone.lan === p.t && forward.includes(gone.at);
        const usedByReply = gone.lan === p.s && back.includes(gone.at);
        const result = run(r, cut, p);
        if (usedByRequest) {
          expect(result.outcome, where).toBe('net-unreachable');
          broke += 1;
        } else if (usedByReply) {
          expect(result.outcome, where).toBe('no-reply');
          broke += 1;
        } else {
          expect(result.outcome, where).toBe('ok');
          kept += 1;
        }
      }
    }
    expect(broke).toBeGreaterThan(300);
    expect(kept).toBeGreaterThan(300);
  });

  it('is deterministic: the same seed gives identical results', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const first = randomRoutedNetwork(seed);
      const second = randomRoutedNetwork(seed);
      expect(second.network).toEqual(first.network);
      for (const p of pairsOf(first, seed)) {
        expect(run(second, second.network, p)).toEqual(
          run(first, first.network, p),
        );
      }
    }
  });
});
