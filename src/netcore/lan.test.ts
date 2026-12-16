import { describe, expect, it } from 'vitest';
import { ETHERTYPE } from '@/netcore/frames';
import {
  advanceClock,
  emptyLanState,
  lanPing,
  reconcileLan,
} from '@/netcore/lan';
import {
  configure,
  lanFixture,
  macOf,
  withoutLink,
} from '@/netcore/lan.fixtures';
import { BROADCAST_MAC } from '@/netcore/mac';

const IP1 = '192.168.1.10';
const IP2 = '192.168.1.20';
const network = lanFixture();
const mac1 = macOf(network, 'pc1');
const mac2 = macOf(network, 'pc2');

describe('lanPing: the first ping on an empty LAN', () => {
  const r = lanPing(network, emptyLanState(), 'pc1', IP2);

  it('succeeds along pc1, sw1, pc2 in two link hops', () => {
    expect(r.outcome).toBe('ok');
    expect(r.path).toEqual(['pc1', 'sw1', 'pc2']);
    expect(r.rttMs).toBe(2);
  });

  it('sends four frames in order: ARP request, ARP reply, echo request, echo reply', () => {
    expect(r.traces.map((t) => t.frame.payload.kind)).toEqual([
      'arp',
      'arp',
      'icmp-echo',
      'icmp-echo',
    ]);
    // The payload is a wider union now: only ARP and echo carry an `op`.
    const ops = r.traces.map((t) =>
      'op' in t.frame.payload ? t.frame.payload.op : undefined,
    );
    expect(ops).toEqual(['request', 'reply', 'request', 'reply']);
    expect(r.traces[0]?.frame.dst).toBe(BROADCAST_MAC);
    expect(r.traces[0]?.frame.etherType).toBe(ETHERTYPE.arp);
    expect(r.traces[2]?.frame.etherType).toBe(ETHERTYPE.ipv4);
  });

  it('floods the ARP request; pc2 and pc3 both accept the broadcast', () => {
    expect(r.traces[0]?.hops).toEqual([
      { device: 'pc1', action: 'sent' },
      { device: 'sw1', inPort: 1, action: 'flooded', outPorts: [2, 3] },
      { device: 'pc2', action: 'accepted' },
      { device: 'pc3', action: 'accepted' },
    ]);
    expect(r.traces[0]?.deliveredTo).toEqual(['pc2', 'pc3']);
    expect(r.traces[0]?.loop).toBe(false);
  });

  it('forwards the reply and both echoes to a single port', () => {
    const forwarded = (i: number): unknown =>
      r.traces[i]?.hops.find((h) => h.device === 'sw1');
    expect(forwarded(1)).toEqual({
      device: 'sw1',
      inPort: 2,
      action: 'forwarded',
      outPorts: [1],
    });
    expect(forwarded(2)).toEqual({
      device: 'sw1',
      inPort: 1,
      action: 'forwarded',
      outPorts: [2],
    });
    expect(forwarded(3)).toEqual({
      device: 'sw1',
      inPort: 2,
      action: 'forwarded',
      outPorts: [1],
    });
    expect(r.traces[3]?.deliveredTo).toEqual(['pc1']);
  });

  it('teaches the switch pc1 and pc2, and nobody else', () => {
    expect(r.state.macTables.sw1).toEqual([
      { mac: mac1, port: 1, learnedAt: 0 },
      { mac: mac2, port: 2, learnedAt: 0 },
    ]);
  });

  it('fills pc1 and pc2 ARP caches; pc3 learns nothing', () => {
    expect(r.state.arpCaches.pc1).toEqual([
      { ip: IP2, mac: mac2, learnedAt: 0 },
    ]);
    expect(r.state.arpCaches.pc2).toEqual([
      { ip: IP1, mac: mac1, learnedAt: 0 },
    ]);
    expect(r.state.arpCaches.pc3 ?? []).toEqual([]);
  });

  it('advances the clock by one second', () => {
    expect(r.state.now).toBe(1);
  });
});

describe('lanPing: later pings and failures', () => {
  it('skips ARP on a second ping (two traces only)', () => {
    const first = lanPing(network, emptyLanState(), 'pc1', IP2);
    const second = lanPing(network, first.state, 'pc1', IP2);
    expect(second.outcome).toBe('ok');
    expect(second.traces).toHaveLength(2);
    expect(second.state.now).toBe(2);
  });

  it('asks ARP again once the cache entry is 60 seconds old, not before', () => {
    const first = lanPing(network, emptyLanState(), 'pc1', IP2);
    const fresh = lanPing(network, advanceClock(first.state, 58), 'pc1', IP2);
    expect(fresh.traces).toHaveLength(2);
    const stale = lanPing(network, advanceClock(first.state, 59), 'pc1', IP2);
    expect(stale.traces).toHaveLength(4);
  });

  it('gives arp-failed for an address nobody owns, and the switch learned pc1 only', () => {
    const r = lanPing(network, emptyLanState(), 'pc1', '192.168.1.99');
    expect(r.outcome).toBe('arp-failed');
    expect(r.path).toEqual([]);
    expect(r.rttMs).toBe(0);
    expect(r.traces).toHaveLength(1);
    expect(r.state.macTables.sw1).toEqual([
      { mac: mac1, port: 1, learnedAt: 0 },
    ]);
  });

  it('floods the echo as unknown unicast and gets no-reply once the cable is gone', () => {
    const warm = lanPing(network, emptyLanState(), 'pc1', IP2).state;
    const cut = withoutLink(network, 'pc2~sw1');
    const r = lanPing(cut, reconcileLan(cut, warm), 'pc1', IP2);
    expect(r.outcome).toBe('no-reply');
    expect(r.traces).toHaveLength(1);
    expect(r.traces[0]?.hops.find((h) => h.device === 'sw1')).toMatchObject({
      action: 'flooded',
      outPorts: [3],
    });
    expect(r.traces[0]?.deliveredTo).toEqual([]);
  });

  it('answers by ARP first when the target cache expired but the sender cache did not', () => {
    const warm = lanPing(network, emptyLanState(), 'pc1', IP2).state;
    const cleared = {
      ...warm,
      arpCaches: { ...warm.arpCaches, pc2: [] },
    };
    const r = lanPing(network, cleared, 'pc1', IP2);
    expect(r.outcome).toBe('ok');
    expect(r.traces.map((t) => t.frame.payload.kind)).toEqual([
      'icmp-echo',
      'arp',
      'arp',
      'icmp-echo',
    ]);
  });
});

describe('lanPing: decision order', () => {
  const noFrames = (r: { traces: unknown[]; state: { now: number } }): void => {
    expect(r.traces).toEqual([]);
    expect(r.state.now).toBe(1);
  };

  it('(a) rejects a bad target before anything else', () => {
    // 0.0.0.0 parses but is no host address (ARP cannot ask for it)
    for (const bad of [
      '999.1.1.1',
      '',
      ' 192.168.1.20',
      '192.168.1',
      'pc2',
      '0.0.0.0',
    ]) {
      const r = lanPing(network, emptyLanState(), 'pc1', bad);
      expect(r.outcome).toBe('bad-target');
      noFrames(r);
    }
    // a bad target wins over an unknown sender
    expect(lanPing(network, emptyLanState(), 'nope', 'x').outcome).toBe(
      'bad-target',
    );
  });

  it('(b) needs a sender with an IP, a mask and a MAC', () => {
    const cases = [
      lanPing(network, emptyLanState(), 'nope', IP2),
      lanPing(network, emptyLanState(), 'sw1', IP2),
      lanPing(
        configure(network, 'pc1', { ip: undefined }),
        emptyLanState(),
        'pc1',
        IP2,
      ),
      lanPing(
        configure(network, 'pc1', { mask: undefined }),
        emptyLanState(),
        'pc1',
        IP2,
      ),
      lanPing(
        configure(network, 'pc1', { mac: undefined }),
        emptyLanState(),
        'pc1',
        IP2,
      ),
      lanPing(
        configure(network, 'pc1', { mac: 'zz' }),
        emptyLanState(),
        'pc1',
        IP2,
      ),
      // 0.0.0.0 means "no address yet", so the sender is not configured
      lanPing(
        configure(network, 'pc1', { ip: '0.0.0.0' }),
        emptyLanState(),
        'pc1',
        IP2,
      ),
    ];
    for (const r of cases) {
      expect(r.outcome).toBe('no-ip-config');
      noFrames(r);
    }
  });

  it('(c) pinging yourself or 127.0.0.0/8 sends no frames', () => {
    for (const target of [IP1, '127.0.0.1', '127.200.3.4']) {
      const r = lanPing(network, emptyLanState(), 'pc1', target);
      expect(r.outcome).toBe('self');
      noFrames(r);
    }
  });

  it('(c) comes before the cable check: a sender with no cable can still ping itself', () => {
    const alone = withoutLink(network, 'pc1~sw1');
    expect(lanPing(alone, emptyLanState(), 'pc1', IP1).outcome).toBe('self');
  });

  it('(d) a configured sender with no cable gets no-route', () => {
    const r = lanPing(
      withoutLink(network, 'pc1~sw1'),
      emptyLanState(),
      'pc1',
      IP2,
    );
    expect(r.outcome).toBe('no-route');
    noFrames(r);
  });

  it('(e) another subnet with no gateway gets no-route', () => {
    const r = lanPing(network, emptyLanState(), 'pc1', '10.0.0.5');
    expect(r.outcome).toBe('no-route');
    noFrames(r);
  });

  it('(e) a gateway outside the sender subnet, or the sender itself, is no valid gateway', () => {
    for (const gateway of ['10.9.9.9', IP1, 'junk']) {
      const cfg = configure(network, 'pc1', { gateway });
      expect(lanPing(cfg, emptyLanState(), 'pc1', '10.0.0.5').outcome).toBe(
        'no-route',
      );
    }
  });

  it('(e) a valid gateway that nobody owns ends in arp-failed', () => {
    const cfg = configure(network, 'pc1', { gateway: '192.168.1.1' });
    const r = lanPing(cfg, emptyLanState(), 'pc1', '10.0.0.5');
    expect(r.outcome).toBe('arp-failed');
    expect(r.traces).toHaveLength(1);
    expect((r.traces[0]?.frame.payload as { targetIp: string }).targetIp).toBe(
      '192.168.1.1',
    );
  });

  it('(g) a PC holding the gateway address does not route, so no-reply', () => {
    const cfg = configure(
      configure(network, 'pc1', { gateway: '192.168.1.1' }),
      'pc3',
      { ip: '192.168.1.1' },
    );
    const r = lanPing(cfg, emptyLanState(), 'pc1', '10.0.0.5');
    expect(r.outcome).toBe('no-reply');
    expect(r.traces).toHaveLength(3);
    expect(r.traces[2]?.deliveredTo).toEqual(['pc3']);
  });
});
