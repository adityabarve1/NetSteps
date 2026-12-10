import { describe, expect, it } from 'vitest';
import { arpRequest } from '@/netcore/arp';
import { ETHERTYPE, ethernetFrame } from '@/netcore/frames';
import type { EthernetFrame } from '@/netcore/frames';
import { deliver, emptyLanState, sendFrame } from '@/netcore/lanFrames';
import { configure, deepFreeze, macOf } from '@/netcore/lan.fixtures';
import type { Network } from '@/netcore/network';
import { ifacesOf } from '@/netcore/network';
import { link, net, pc, router, sw } from '@/netcore/network.fixtures';
import { fixtureA } from '@/netcore/routing.fixtures';

const BROADCAST = 'ff:ff:ff:ff:ff:ff';

function echoFrame(dst: string, src: string): EthernetFrame {
  return ethernetFrame(dst, src, ETHERTYPE.ipv4, {
    kind: 'icmp-echo',
    op: 'request',
    srcIp: '192.168.1.10',
    dstIp: '192.168.2.10',
    seq: 1,
    ttl: 64,
  });
}

function ifaceMac(n: Network, id: string, port: number): string {
  const m = ifacesOf(n, id).find((i) => i.port === port)?.mac;
  if (m === undefined) throw new Error(`no interface ${id}:${String(port)}`);
  return m;
}

const A = deepFreeze(fixtureA());
const pc1Mac = macOf(A, 'pc1');

/** PC1 and PC2 on Switch1, plus the given routers cabled to it. */
function switched(routerIds: string[]): Network {
  const routers = routerIds.map((id) =>
    router(id, [{ port: 1, ip: '192.168.1.1', mask: '/24' }]),
  );
  return net(
    [
      pc('pc1', '192.168.1.10'),
      pc('pc2', '192.168.1.20'),
      sw('sw1'),
      ...routers,
    ],
    [
      link('pc1', 'sw1', 'pc1~sw1', { bPort: 1 }),
      link('pc2', 'sw1', 'pc2~sw1', { bPort: 2 }),
      ...routerIds.map((id, i) =>
        link(id, 'sw1', `${id}~sw1`, { aPort: 1, bPort: 3 + i }),
      ),
    ],
  );
}

describe('a router interface is an endpoint', () => {
  it('accepts a frame addressed to the interface it arrived on', () => {
    const d = deliver(
      A,
      emptyLanState(),
      'pc1',
      echoFrame(ifaceMac(A, 'r1', 1), pc1Mac),
    );
    expect(d.trace.hops).toEqual([
      { device: 'pc1', action: 'sent' },
      { device: 'r1', inPort: 1, action: 'accepted' },
    ]);
    expect(d.trace.deliveredTo).toEqual(['r1']);
    expect(d.arrivedOn.get('r1')).toBe(1);
  });

  it('ignores a frame addressed to its other interface', () => {
    const d = deliver(
      A,
      emptyLanState(),
      'pc1',
      echoFrame(ifaceMac(A, 'r1', 2), pc1Mac),
    );
    expect(d.trace.hops[1]).toEqual({
      device: 'r1',
      inPort: 1,
      action: 'ignored',
    });
    expect(d.trace.deliveredTo).toEqual([]);
  });

  it('accepts a broadcast', () => {
    const t = sendFrame(
      A,
      emptyLanState(),
      'pc1',
      arpRequest({ ip: '192.168.1.10', mac: pc1Mac }, '192.168.1.1'),
    );
    expect(t.trace.deliveredTo).toEqual(['r1']);
  });

  it('ignores a frame for another host (a pc MAC)', () => {
    const t = sendFrame(
      A,
      emptyLanState(),
      'pc1',
      echoFrame(macOf(A, 'pc2'), pc1Mac),
    );
    expect(t.trace.deliveredTo).toEqual([]);
    expect(t.trace.hops[1]?.action).toBe('ignored');
  });

  it('never forwards at layer 2: pc2 and r2 see nothing', () => {
    const t = sendFrame(
      A,
      emptyLanState(),
      'pc1',
      arpRequest({ ip: '192.168.1.10', mac: pc1Mac }, '192.168.2.10'),
    );
    expect(t.trace.hops.map((h) => h.device)).toEqual(['pc1', 'r1']);
  });

  it('a frame a router sends leaves only on the interface it names', () => {
    const f = echoFrame(BROADCAST, ifaceMac(A, 'r1', 2));
    const out2 = deliver(A, emptyLanState(), 'r1', f, { fromPort: 2 });
    expect(out2.trace.hops).toEqual([
      { device: 'r1', action: 'sent' },
      { device: 'r2', inPort: 1, action: 'accepted' },
    ]);
    expect(out2.arrivedOn.get('r2')).toBe(1);
    const out1 = deliver(A, emptyLanState(), 'r1', f, { fromPort: 1 });
    expect(out1.trace.deliveredTo).toEqual(['pc1']);
    expect(out1.arrivedOn.get('pc1')).toBe(1);
  });

  it('a router sender with no port named uses its lowest cabled interface', () => {
    const d = deliver(A, emptyLanState(), 'r1', echoFrame(BROADCAST, pc1Mac));
    expect(d.trace.deliveredTo).toEqual(['pc1']);
  });

  it('a router sender naming an uncabled or invalid interface sends nothing', () => {
    const f = echoFrame(BROADCAST, ifaceMac(A, 'r1', 1));
    for (const fromPort of [3, 0, 5, 1.5, NaN]) {
      const d = deliver(A, emptyLanState(), 'r1', f, { fromPort });
      expect(d.trace.hops).toEqual([]);
    }
  });

  it('a router with no interface MAC is unplugged: it accepts nothing and sends nothing', () => {
    const bare = configure(A, 'r1', { interfaces: [] });
    const toIt = deliver(
      bare,
      emptyLanState(),
      'pc1',
      echoFrame(BROADCAST, pc1Mac),
    );
    expect(toIt.trace.hops).toEqual([]);
    const fromIt = deliver(
      bare,
      emptyLanState(),
      'r1',
      echoFrame(BROADCAST, pc1Mac),
    );
    expect(fromIt.trace.hops).toEqual([]);
  });

  it('an interface with a bad MAC does not count; one good interface is enough', () => {
    const r1 = A.devices.find((d) => d.id === 'r1');
    const ifaces = (r1?.interfaces ?? []).map((i) =>
      i.port === 1 ? { ...i, mac: 'zz' } : i,
    );
    const mixed = configure(A, 'r1', { interfaces: ifaces });
    // Interface 1 has no usable MAC: a broadcast arriving there is ignored.
    const bad = deliver(
      mixed,
      emptyLanState(),
      'pc1',
      echoFrame(BROADCAST, pc1Mac),
    );
    expect(bad.trace.hops[1]).toEqual({
      device: 'r1',
      inPort: 1,
      action: 'ignored',
    });
    // Interface 2 is fine: the router is alive and r2 hears it.
    const good = deliver(
      mixed,
      emptyLanState(),
      'r1',
      echoFrame(BROADCAST, pc1Mac),
      {
        fromPort: 2,
      },
    );
    expect(good.trace.deliveredTo).toEqual(['r2']);
    // And r2 can reach r1 on interface 2's cable (r2 port 1).
    const back = deliver(
      mixed,
      emptyLanState(),
      'r2',
      echoFrame(BROADCAST, pc1Mac),
      {
        fromPort: 1,
      },
    );
    expect(back.trace.deliveredTo).toEqual(['r1']);
  });

  it('a multicast interface MAC is not valid', () => {
    const r1 = A.devices.find((d) => d.id === 'r1');
    const ifaces = (r1?.interfaces ?? []).map((i) => ({
      ...i,
      mac: '01:00:5e:00:00:01',
    }));
    const m = configure(A, 'r1', { interfaces: ifaces });
    expect(
      deliver(m, emptyLanState(), 'pc1', echoFrame(BROADCAST, pc1Mac)).trace
        .hops,
    ).toEqual([]);
  });
});

describe('routers behind a switch', () => {
  const n = switched(['r1']);
  const r1Mac = ifaceMac(n, 'r1', 1);

  it('the switch learns the interface MAC on the right port', () => {
    const t = sendFrame(n, emptyLanState(), 'r1', echoFrame(BROADCAST, r1Mac), {
      fromPort: 1,
    });
    expect(t.state.macTables.sw1).toEqual([
      { mac: r1Mac, port: 3, learnedAt: 0 },
    ]);
    expect(t.trace.deliveredTo).toEqual(['pc1', 'pc2']);
  });

  it('a unicast to the interface MAC is accepted by the router only', () => {
    const d = deliver(n, emptyLanState(), 'pc1', echoFrame(r1Mac, pc1Mac));
    expect(d.trace.deliveredTo).toEqual(['r1']);
    expect(d.arrivedOn.get('r1')).toBe(1);
    expect(d.trace.hops.find((h) => h.device === 'sw1')?.action).toBe(
      'flooded',
    );
  });

  it('two routers on one switch both receive a broadcast', () => {
    const two = switched(['r1', 'r2']);
    const t = sendFrame(
      two,
      emptyLanState(),
      'pc1',
      arpRequest({ ip: '192.168.1.10', mac: pc1Mac }, '192.168.1.1'),
    );
    expect(t.trace.deliveredTo).toEqual(['pc2', 'r1', 'r2']);
  });

  it('pcs and servers report arrival interface 1', () => {
    const d = deliver(
      n,
      emptyLanState(),
      'pc1',
      arpRequest({ ip: '192.168.1.10', mac: pc1Mac }, '192.168.1.20'),
    );
    expect(d.arrivedOn.get('pc2')).toBe(1);
    expect(d.arrivedOn.get('r1')).toBe(1);
    expect(d.arrivedOn.has('sw1')).toBe(false);
  });

  it('a switch triangle with a router on it still terminates and flags a loop', () => {
    const tri = net(
      [
        pc('pc1', '192.168.1.10'),
        sw('sw1'),
        sw('sw2'),
        sw('sw3'),
        router('r1', [{ port: 1, ip: '192.168.1.1', mask: '/24' }]),
      ],
      [
        link('pc1', 'sw1', 'pc1~sw1', { bPort: 1 }),
        link('sw1', 'sw2', 'sw1~sw2', { aPort: 2, bPort: 1 }),
        link('sw2', 'sw3', 'sw2~sw3', { aPort: 2, bPort: 1 }),
        link('sw3', 'sw1', 'sw3~sw1', { aPort: 2, bPort: 3 }),
        link('r1', 'sw2', 'r1~sw2', { aPort: 1, bPort: 3 }),
      ],
    );
    const t = sendFrame(
      tri,
      emptyLanState(),
      'pc1',
      arpRequest({ ip: '192.168.1.10', mac: pc1Mac }, '192.168.1.1'),
    );
    expect(t.trace.loop).toBe(true);
    expect(t.trace.deliveredTo).toEqual(['r1']);
  });
});
