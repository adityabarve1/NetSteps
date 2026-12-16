import { describe, expect, it } from 'vitest';
import {
  fixtureA,
  loopFixture,
  patchDevice,
} from '@/netcore/ipEngine.fixtures';
import { emptyLanState } from '@/netcore/lan';
import { traceRoute } from '@/netcore/traceroute';
import type { TraceProbe } from '@/netcore/traceroute';
import type { Network } from '@/netcore/network';

const trace = (
  network: Network,
  target: string,
  opts?: { maxHops?: number; probes?: number },
  from = 'pc1',
) => traceRoute(network, emptyLanState(), from, target, opts);

const three = (p: TraceProbe): TraceProbe[] => [p, p, p];

describe('traceRoute on fixture A', () => {
  const r = trace(fixtureA(), '192.168.2.10');

  it('shows each router by the address of the interface the probe came in on', () => {
    expect(r.outcome).toBe('reached');
    expect(r.rows).toEqual([
      {
        ttl: 1,
        probes: three({ kind: 'time-exceeded', from: '192.168.1.1', rttMs: 1 }),
      },
      {
        ttl: 2,
        probes: three({ kind: 'time-exceeded', from: '10.0.0.2', rttMs: 2 }),
      },
      {
        ttl: 3,
        probes: three({ kind: 'reply', from: '192.168.2.10', rttMs: 3 }),
      },
    ]);
  });

  it('advances the clock once per probe', () => {
    expect(r.state.now).toBe(9);
  });

  it('honours the probe count and the hop limit', () => {
    expect(
      trace(fixtureA(), '192.168.2.10', { probes: 1 }).rows[0]?.probes,
    ).toHaveLength(1);
    const short = trace(fixtureA(), '192.168.2.10', { maxHops: 2 });
    expect(short.outcome).toBe('gave-up');
    expect(short.rows).toHaveLength(2);
  });

  it('refuses silly limits', () => {
    for (const opts of [
      { maxHops: 0 },
      { maxHops: 256 },
      { probes: 0 },
      { probes: 11 },
      { maxHops: 1.5 },
    ]) {
      expect(() => trace(fixtureA(), '192.168.2.10', opts)).toThrow(RangeError);
    }
  });
});

describe('traceRoute with trouble on the way', () => {
  it('a silent router gives timeouts and the trace goes on', () => {
    const r = trace(
      patchDevice(fixtureA(), 'r2', { icmp: false }),
      '192.168.2.10',
    );
    expect(r.outcome).toBe('reached');
    expect(r.rows[1]).toEqual({ ttl: 2, probes: three({ kind: 'timeout' }) });
    expect(r.rows[2]?.probes[0]).toMatchObject({
      kind: 'reply',
      from: '192.168.2.10',
    });
  });

  it('no route at R1 is reported on the first row as unreachable (net)', () => {
    const r = trace(
      patchDevice(fixtureA(), 'r1', { routes: [] }),
      '192.168.2.10',
    );
    expect(r.outcome).toBe('unreachable');
    expect(r.rows).toEqual([
      {
        ttl: 1,
        probes: three({
          kind: 'unreachable',
          from: '192.168.1.1',
          rttMs: 1,
          text: 'net',
        }),
      },
    ]);
  });

  it('a host nobody answers for is unreachable (host) from the last router', () => {
    const r = trace(fixtureA(), '192.168.2.99');
    expect(r.outcome).toBe('unreachable');
    expect(r.rows).toHaveLength(3);
    expect(r.rows[2]?.probes[0]).toEqual({
      kind: 'unreachable',
      from: '10.0.0.2',
      rttMs: 2,
      text: 'host',
    });
  });

  it('a gateway nobody owns is reported by the sender itself', () => {
    const r = trace(
      patchDevice(fixtureA(), 'pc1', { gateway: '192.168.1.254' }),
      '192.168.2.10',
    );
    expect(r.outcome).toBe('unreachable');
    expect(r.rows[0]?.probes[0]).toEqual({
      kind: 'unreachable',
      from: '192.168.1.10',
      rttMs: 0,
      text: 'host',
    });
  });

  it('a loop alternates between the two routers and gives up after 30 rows', () => {
    const r = trace(loopFixture(), '172.16.0.5');
    expect(r.outcome).toBe('gave-up');
    expect(r.rows).toHaveLength(30);
    const from = r.rows.map((row) => {
      const p = row.probes[0];
      return p?.kind === 'time-exceeded' ? p.from : p?.kind;
    });
    expect(from.slice(0, 5)).toEqual([
      '192.168.1.1',
      '10.0.0.2',
      '10.0.0.1',
      '10.0.0.2',
      '10.0.0.1',
    ]);
    expect(from[29]).toBe('10.0.0.2');
    expect(r.rows[2]?.probes[0]).toMatchObject({ rttMs: 3 });
    expect(r.rows[3]?.probes[0]).toMatchObject({ rttMs: 4 });
  });
});

describe('traceRoute edge cases', () => {
  it('to its own address is one row from itself with no time', () => {
    const r = trace(fixtureA(), '192.168.1.10');
    expect(r.outcome).toBe('reached');
    expect(r.rows).toEqual([
      {
        ttl: 1,
        probes: three({ kind: 'reply', from: '192.168.1.10', rttMs: 0 }),
      },
    ]);
  });

  it('a router address ends the trace at that router', () => {
    const r = trace(fixtureA(), '10.0.0.2');
    expect(r.outcome).toBe('reached');
    expect(r.rows).toHaveLength(2);
    expect(r.rows[1]?.probes[0]).toMatchObject({
      kind: 'reply',
      from: '10.0.0.2',
      rttMs: 2,
    });
  });

  it('bad targets, unknown senders and no gateway have no rows', () => {
    expect(trace(fixtureA(), '999.1.1.1')).toMatchObject({
      outcome: 'bad-target',
      rows: [],
    });
    expect(
      trace(fixtureA(), '192.168.2.10', undefined, 'nobody'),
    ).toMatchObject({
      outcome: 'no-ip-config',
      rows: [],
    });
    const noGateway = patchDevice(fixtureA(), 'pc1', { gateway: undefined });
    expect(trace(noGateway, '192.168.2.10')).toMatchObject({
      outcome: 'no-route',
      rows: [],
    });
  });

  it('never throws on hostile input', () => {
    expect(trace(null as unknown as Network, '1.1.1.1').outcome).toBe(
      'no-ip-config',
    );
    expect(trace(fixtureA(), 5 as never).outcome).toBe('bad-target');
    expect(
      trace(fixtureA(), '192.168.2.10', undefined, 7 as never).outcome,
    ).toBe('no-ip-config');
  });
});
