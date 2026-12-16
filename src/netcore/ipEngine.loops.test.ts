import { describe, expect, it } from 'vitest';
import { ipPing } from '@/netcore/ipEngine';
import type { IpPingOptions } from '@/netcore/ipEngine';
import {
  chainFixture,
  fixtureA,
  loopFixture,
  patchDevice,
} from '@/netcore/ipEngine.fixtures';
import { emptyLanState } from '@/netcore/lan';
import { link, net, pc, router } from '@/netcore/network.fixtures';
import type { Network } from '@/netcore/network';
import type { NatSeam } from '@/netcore/routerForward';

const ping = (
  network: Network,
  target: string,
  from = 'pc1',
  opts?: IpPingOptions,
) => ipPing(network, emptyLanState(), from, target, opts);

describe('a routing loop', () => {
  const r = ping(loopFixture(), '172.16.0.5');

  it('ends with ttl-exceeded at R2, which sees TTL 1', () => {
    expect(r.outcome).toBe('ttl-exceeded');
    expect(r.errorFrom).toBe('10.0.0.2');
    expect(r.hops.at(-1)).toMatchObject({
      device: 'r2',
      action: 'ttl-exceeded',
      ttlIn: 1,
    });
  });

  it('forwards 63 times: 32 at R1 (even TTLs) and 31 at R2 (odd TTLs)', () => {
    const forwards = r.hops.filter((h) => h.action === 'forward');
    expect(forwards).toHaveLength(63);
    expect(forwards.filter((h) => h.device === 'r1')).toHaveLength(32);
    expect(forwards.filter((h) => h.device === 'r2')).toHaveLength(31);
    expect(
      forwards
        .filter((h) => h.device === 'r1')
        .map((h) => h.ttlIn)
        .slice(0, 3),
    ).toEqual([64, 62, 60]);
    expect(
      forwards
        .filter((h) => h.device === 'r2')
        .map((h) => h.ttlIn)
        .slice(0, 3),
    ).toEqual([63, 61, 59]);
    expect(r.hops.filter((h) => h.action === 'ttl-exceeded')).toHaveLength(1);
  });

  it('stays well inside the frame limit and the clock moves once', () => {
    expect(r.traces.length).toBeLessThan(100);
    expect(r.state.now).toBe(1);
  });

  it('a default route that sends the packet back where it came from does not loop', () => {
    const network = patchDevice(fixtureA(), 'r1', {
      routes: [
        { id: 'd', dest: '0.0.0.0', mask: '0.0.0.0', nextHop: '192.168.1.10' },
      ],
    });
    const back = ping(network, '172.16.0.5');
    expect(back.outcome).toBe('no-reply');
    expect(back.traces.length).toBeLessThan(10);
    expect(back.hops.filter((h) => h.action === 'forward')).toHaveLength(1);
  });
});

describe('long chains of routers', () => {
  it('64 routers with TTL 64: the packet expires at the 64th', () => {
    const r = ping(chainFixture(64), '192.168.2.10');
    expect(r.outcome).toBe('ttl-exceeded');
    expect(r.errorFrom).toBe('10.1.63.2');
    expect(r.hops.filter((h) => h.action === 'forward')).toHaveLength(63);
    expect(r.hops.at(-1)).toMatchObject({
      device: 'r64',
      action: 'ttl-exceeded',
      ttlIn: 1,
    });
    expect(r.path).toHaveLength(65);
    expect(r.rttMs).toBe(64);
  });

  it('63 routers still work, both ways', () => {
    const r = ping(chainFixture(63), '192.168.2.10');
    expect(r.outcome).toBe('ok');
    expect(r.replyTtl).toBe(1);
  });

  it('a path of 200 routers hits the 512-frame cap and ends as ttl-exceeded, not an exception', () => {
    const r = ping(chainFixture(200), '192.168.2.10', 'pc1', { ttl: 255 });
    expect(r.outcome).toBe('ttl-exceeded');
    expect(r.errorFrom).toBeUndefined();
    expect(r.traces.length).toBeGreaterThan(512);
    expect(r.traces.length).toBeLessThan(520);
  });
});

describe('hostile networks', () => {
  it('a router with no interfaces at all is not on the way to anything', () => {
    const network = net(
      [{ ...pc('pc1', '192.168.1.10'), gateway: '192.168.1.1' }, router('r1')],
      [link('pc1', 'r1')],
    );
    expect(ping(network, '192.168.2.10').outcome).toBe('no-route');
  });

  it('two interfaces on one subnet: the first connected route in table order is used', () => {
    const network = net(
      [
        { ...pc('pc1', '10.0.0.10', '/25'), gateway: '10.0.0.1' },
        pc('pc2', '10.0.0.200'),
        router('r1', [
          { port: 1, ip: '10.0.0.1', mask: '/24' },
          { port: 2, ip: '10.0.0.2', mask: '/24' },
        ]),
      ],
      [
        link('pc1', 'r1', 'pc1~r1', { bPort: 1 }),
        link('pc2', 'r1', 'pc2~r1', { bPort: 2 }),
      ],
    );
    const r = ping(network, '10.0.0.200');
    // pc2 sits on port 2, but the router looks for it on port 1 (the first route) and finds nobody
    expect(r.outcome).toBe('host-unreachable');
    expect(r.hops.at(-1)).toMatchObject({
      device: 'r1',
      action: 'arp-failed',
      outPort: 1,
    });
  });

  it('the same address on two routers does not crash or loop', () => {
    const base = fixtureA();
    const network = {
      ...base,
      devices: base.devices.map((d) =>
        d.id === 'r2'
          ? {
              ...d,
              interfaces: (d.interfaces ?? []).map((i) =>
                i.port === 1 ? { ...i, ip: '10.0.0.1' } : i,
              ),
            }
          : d,
      ),
    };
    const r = ping(network, '192.168.2.10');
    expect(typeof r.outcome).toBe('string');
    expect(r.traces.length).toBeLessThan(40);
  });

  it('undefined and null entries in the network are ignored', () => {
    const base = fixtureA();
    const messy = {
      devices: [undefined, ...base.devices, null],
      links: [null, ...base.links, undefined],
    } as unknown as Network;
    expect(ping(messy, '192.168.2.10').outcome).toBe('ok');
    expect(ping({} as unknown as Network, '192.168.2.10').outcome).toBe(
      'no-ip-config',
    );
    expect(ping(null as unknown as Network, '192.168.2.10').outcome).toBe(
      'no-ip-config',
    );
  });

  it('a hostile state and non-string arguments never throw', () => {
    const bad = { now: 'x', macTables: null, arpCaches: 3 } as never;
    expect(ipPing(fixtureA(), bad, 'pc1', '192.168.2.10').outcome).toBe('ok');
    expect(ping(fixtureA(), 5 as never).outcome).toBe('bad-target');
    expect(ping(fixtureA(), '192.168.2.10', 7 as never).outcome).toBe(
      'no-ip-config',
    );
  });
});

describe('the NAT seam (Task 9 fills it; a stub proves it is wired)', () => {
  const calls: string[] = [];
  const rewrite: NatSeam = ({ routerId, payload }) => {
    calls.push(routerId);
    if (routerId === 'r1' && payload.dstIp === '203.0.113.5') {
      return {
        verdict: 'translate',
        payload: { ...payload, dstIp: '192.168.2.10' },
      };
    }
    return { verdict: 'pass' };
  };

  it('runs after the route is chosen from the rewritten address', () => {
    calls.length = 0;
    const r = ping(fixtureA(), '203.0.113.5', 'pc1', { nat: rewrite });
    expect(r.outcome).toBe('ok');
    expect(r.hops[1]).toMatchObject({ device: 'r1', action: 'nat-translate' });
    expect(calls[0]).toBe('r1');
  });

  it('without a seam the same address has no route', () => {
    expect(ping(fixtureA(), '203.0.113.5').outcome).toBe('net-unreachable');
  });

  it('is never asked about an expired packet or a packet for the router itself', () => {
    calls.length = 0;
    ping(fixtureA(), '203.0.113.5', 'pc1', { ttl: 1, nat: rewrite });
    ping(fixtureA(), '192.168.1.1', 'pc1', { nat: rewrite });
    expect(calls).toEqual([]);
  });

  it('can drop a packet: nothing comes back and the hop says why', () => {
    const drop: NatSeam = () => ({ verdict: 'drop' });
    const r = ping(fixtureA(), '192.168.2.10', 'pc1', { nat: drop });
    expect(r.outcome).toBe('no-reply');
    expect(r.hops.at(-1)).toMatchObject({ device: 'r1', action: 'nat-drop' });
  });
});
