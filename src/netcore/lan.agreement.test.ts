// Property test: on a fresh state the LAN engine and the simple `ping` must
// agree about who can reach whom, and on the path and the round-trip time.
import { describe, expect, it } from 'vitest';
import { emptyLanState, lanPing } from '@/netcore/lan';
import { macForIndex } from '@/netcore/mac';
import { ping } from '@/netcore/network';
import type { Device, Link, Network } from '@/netcore/network';

/** A small seeded random number generator (mulberry32), so failures repeat. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomNetwork(seed: number): Network {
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
    const isSwitch = i < switchCount;
    if (isSwitch) {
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
  // switches form a tree; every host is a leaf on one switch (or, with no
  // switch at all, the first two hosts share a cable); some stay unplugged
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

describe('lanPing agrees with ping on 2000 random loop-free networks', () => {
  it('has the same verdict, path and round-trip time', () => {
    let okCount = 0;
    let failCount = 0;
    for (let seed = 1; seed <= 2000; seed += 1) {
      const network = randomNetwork(seed);
      const ips = network.devices.flatMap((d) =>
        d.ip === undefined ? [] : [d.ip],
      );
      const targets = [...ips, '192.168.1.200'];
      for (const from of network.devices.filter((d) => d.kind !== 'switch')) {
        for (const target of targets) {
          const where = `seed ${String(seed)}, ${from.id} -> ${target}`;
          const simple = ping(network, from.id, target);
          const lan = lanPing(network, emptyLanState(), from.id, target);
          const lanOk = lan.outcome === 'ok' || lan.outcome === 'self';
          expect(lanOk, where).toBe(simple.ok);
          if (simple.ok) {
            okCount += 1;
            expect(lan.path, where).toEqual(simple.path);
            expect(lan.rttMs, where).toBe(simple.rttMs);
          } else {
            failCount += 1;
          }
        }
      }
    }
    // the generator must exercise both verdicts, or the test proves nothing
    expect(okCount).toBeGreaterThan(1000);
    expect(failCount).toBeGreaterThan(1000);
  });
});
