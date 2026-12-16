// Property test: with no routers the layer 3 engine and the frame-level
// `lanPing` must agree on the outcome, the path, the round-trip time and what
// every ARP cache and MAC table holds afterwards.
import { describe, expect, it, vi } from 'vitest';
import { ipPing } from '@/netcore/ipEngine';
import { randomFlatNetwork } from '@/netcore/ipEngine.generators';
import { emptyLanState, lanPing } from '@/netcore/lan';

// This runs thousands of random networks. In a full parallel run it takes 30 to
// 45 seconds, which is over the 20 second default.
vi.setConfig({ testTimeout: 120_000 });

describe('ipPing agrees with lanPing on 2000 random router-free networks', () => {
  it('has the same outcome, path, rtt, ARP caches, MAC tables and clock', () => {
    let okCount = 0;
    let failCount = 0;
    for (let seed = 1; seed <= 2000; seed += 1) {
      const network = randomFlatNetwork(seed);
      const ips = network.devices.flatMap((d) =>
        d.ip === undefined ? [] : [d.ip],
      );
      for (const from of network.devices.filter((d) => d.kind !== 'switch')) {
        for (const target of [...ips, '192.168.1.200']) {
          const where = `seed ${String(seed)}, ${from.id} -> ${target}`;
          const lan = lanPing(network, emptyLanState(), from.id, target);
          const ip = ipPing(network, emptyLanState(), from.id, target);
          expect(ip.outcome, where).toBe(lan.outcome);
          expect(ip.path, where).toEqual(lan.path);
          expect(ip.rttMs, where).toBe(lan.rttMs);
          expect(ip.state, where).toEqual(lan.state);
          expect(ip.traces.length, where).toBe(lan.traces.length);
          if (lan.outcome === 'ok') okCount += 1;
          else failCount += 1;
        }
      }
    }
    // the generator must exercise both verdicts, or the test proves nothing
    expect(okCount).toBeGreaterThan(1000);
    expect(failCount).toBeGreaterThan(1000);
  });

  it('still agrees on a second ping from the state the first one left', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const network = randomFlatNetwork(seed);
      const hosts = network.devices.filter((d) => d.kind !== 'switch');
      const a = hosts[0];
      const b = hosts[1];
      if (a?.ip === undefined || b?.ip === undefined) continue;
      const lan1 = lanPing(network, emptyLanState(), a.id, b.ip);
      const ip1 = ipPing(network, emptyLanState(), a.id, b.ip);
      const lan2 = lanPing(network, lan1.state, b.id, a.ip);
      const ip2 = ipPing(network, ip1.state, b.id, a.ip);
      expect(ip2.outcome, `seed ${String(seed)}`).toBe(lan2.outcome);
      expect(ip2.state, `seed ${String(seed)}`).toEqual(lan2.state);
      expect(ip2.traces.length, `seed ${String(seed)}`).toBe(
        lan2.traces.length,
      );
    }
  });
});
