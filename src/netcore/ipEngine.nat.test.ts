import { describe, expect, it } from 'vitest';
import { ipPing } from '@/netcore/ipEngine';
import { fixtureB, patchDevice } from '@/netcore/ipEngine.fixtures';
import { advanceClock, emptyLanState } from '@/netcore/lan';
import type { LanState } from '@/netcore/lan';
import type { EchoPayload } from '@/netcore/frames';
import type { NatEntry } from '@/netcore/nat';

const OUT = '198.51.100.7';

function ping(
  from: string,
  target: string,
  state = emptyLanState(),
  net = fixtureB(),
  ttl?: number,
) {
  return ipPing(net, state, from, target, ttl === undefined ? {} : { ttl });
}

function table(s: LanState, id = 'r1'): readonly NatEntry[] {
  return s.natTables[id] ?? [];
}

describe('NAT on fixture B: a ping through the home router', () => {
  const first = ping('pc1', '203.0.113.50');

  it('succeeds and the server sees the router address, not the private one', () => {
    expect(first.outcome).toBe('ok');
    const requests = first.traces.filter(
      (t) =>
        t.frame.payload.kind === 'icmp-echo' &&
        t.frame.payload.op === 'request',
    );
    const last = requests.at(-1)?.frame.payload;
    expect(last).toMatchObject({
      srcIp: OUT,
      dstIp: '203.0.113.50',
      id: 49152,
      ttl: 62,
    });
    const firstHop = requests[0]?.frame.payload;
    expect(firstHop).toMatchObject({ srcIp: '192.168.1.10', id: 1000 });
  });

  it('answers the router address: the reply never goes to a private address', () => {
    const replies = first.traces
      .map((t) => t.frame.payload)
      .filter(
        (p): p is EchoPayload => p.kind === 'icmp-echo' && p.op === 'reply',
      );
    expect(replies[0]).toMatchObject({
      srcIp: '203.0.113.50',
      dstIp: OUT,
      id: 49152,
    });
    expect(replies.at(-1)).toMatchObject({ dstIp: '192.168.1.10', id: 1000 });
    // only the last hop, inside the home network, uses the private address
    expect(replies.filter((p) => p.dstIp.startsWith('192.168.'))).toHaveLength(
      1,
    );
  });

  it('records one icmp entry in the table of R1', () => {
    expect(table(first.state)).toEqual([
      {
        proto: 'icmp',
        insideIp: '192.168.1.10',
        insidePort: 1000,
        outsideIp: OUT,
        outsidePort: 49152,
        remoteIp: '203.0.113.50',
        remotePort: 0,
        createdAt: 0,
        lastUsedAt: 0,
      },
    ]);
    expect(Object.keys(first.state.natTables)).toEqual(['r1']);
  });

  it('marks the rewrite in the hops', () => {
    expect(first.hops.map((h) => `${h.device}:${h.action}`)).toEqual([
      'pc1:originate',
      'r1:nat-translate',
      'r2:forward',
      'server:deliver',
    ]);
    expect(first.path).toEqual(['pc1', 'sw1', 'r1', 'r2', 'server']);
    expect(first.replyTtl).toBe(62);
  });

  it('gives a second PC its own entry with the next outside port', () => {
    const second = ping('pc2', '203.0.113.50', first.state);
    expect(second.outcome).toBe('ok');
    expect(table(second.state).map((e) => [e.insideIp, e.outsidePort])).toEqual(
      [
        ['192.168.1.10', 49152],
        ['192.168.1.20', 49153],
      ],
    );
  });

  it('reuses the entry when the same PC pings again', () => {
    const again = ping('pc1', '203.0.113.50', first.state);
    expect(again.outcome).toBe('ok');
    expect(table(again.state)).toHaveLength(1);
    expect(table(again.state)[0]?.lastUsedAt).toBe(1);
  });

  it('forgets the entries after a minute and starts again from the lowest port', () => {
    const second = ping('pc2', '203.0.113.50', first.state);
    const aged = advanceClock(second.state, 60);
    expect(table(aged)).toEqual([]);
    const third = ping('pc2', '203.0.113.50', aged);
    expect(table(third.state).map((e) => e.outsidePort)).toEqual([49152]);
    const kept = advanceClock(second.state, 58);
    expect(table(kept)).toHaveLength(1);
  });

  it('does not change the state it was given', () => {
    const frozen = structuredClone(first.state);
    ping('pc2', '203.0.113.50', frozen);
    expect(frozen).toEqual(first.state);
  });
});

describe('NAT on fixture B: without NAT, or the wrong way round', () => {
  it('gets no reply when R1 has no nat setting', () => {
    const r = ping(
      'pc1',
      '203.0.113.50',
      emptyLanState(),
      patchDevice(fixtureB(), 'r1', { nat: undefined }),
    );
    expect(r.outcome).toBe('no-reply');
    expect(r.state.natTables).toEqual({});
  });

  it('the server cannot reach a private address: net unreachable from the ISP router', () => {
    const r = ping('server', '192.168.1.10');
    expect(r.outcome).toBe('net-unreachable');
    expect(r.errorFrom).toBe('203.0.113.1');
  });

  it('the server can ping the router outside address (the router answers for itself)', () => {
    const r = ping('server', OUT);
    expect(r.outcome).toBe('ok');
    expect(r.path).toEqual(['server', 'r2', 'r1']);
    expect(r.state.natTables).toEqual({});
  });

  it('a PC can ping the router inside address with no mapping made', () => {
    const r = ping('pc1', '192.168.1.1');
    expect(r.outcome).toBe('ok');
    expect(r.state.natTables).toEqual({});
  });

  it('two PCs on the inside reach each other without NAT', () => {
    const r = ping('pc1', '192.168.1.20');
    expect(r.outcome).toBe('ok');
    expect(r.state.natTables).toEqual({});
  });
});

describe('NAT and ICMP errors', () => {
  it('translates a time-exceeded from the ISP back to the private sender', () => {
    const r = ping('pc1', '203.0.113.50', emptyLanState(), fixtureB(), 2);
    expect(r.outcome).toBe('ttl-exceeded');
    expect(r.errorFrom).toBe('198.51.100.1');
    const err = r.traces
      .map((t) => t.frame.payload)
      .filter((p) => p.kind === 'icmp-error');
    expect(err[0]).toMatchObject({
      dstIp: OUT,
      quoted: { srcIp: OUT, id: 49152 },
    });
    expect(err.at(-1)).toMatchObject({
      dstIp: '192.168.1.10',
      quoted: { srcIp: '192.168.1.10', id: 1000 },
    });
  });

  it('is never asked about a packet that expires at R1', () => {
    const r = ping('pc1', '203.0.113.50', emptyLanState(), fixtureB(), 1);
    expect(r.outcome).toBe('ttl-exceeded');
    expect(r.errorFrom).toBe('192.168.1.1');
    expect(r.state.natTables).toEqual({});
  });

  it('translates a host-unreachable from the ISP router', () => {
    const r = ping('pc1', '203.0.113.99');
    expect(r.outcome).toBe('host-unreachable');
    expect(r.errorFrom).toBe('198.51.100.1');
  });
});

describe('a hostile clock in the state never makes a ping or the NAT seam throw', () => {
  for (const now of [1.5, 1e300, -1, NaN, Infinity, 2 ** 53]) {
    it(`now = ${String(now)}`, () => {
      const hostile: LanState = { ...emptyLanState(), now };
      let result: ReturnType<typeof ping> | undefined;
      expect(() => {
        result = ping('pc1', '203.0.113.50', hostile);
      }).not.toThrow();
      // the bad clock is replaced by the default (second 0), so NAT still works
      expect(result?.outcome).toBe('ok');
      expect(result?.state.now).toBe(ping('pc1', '203.0.113.50').state.now);
      expect(() =>
        ping('pc1', '192.168.1.10', { ...hostile, now }, fixtureB(), 1),
      ).not.toThrow();
    });
  }
});
