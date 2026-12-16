import { describe, expect, it } from 'vitest';
import { ipPing } from '@/netcore/ipEngine';
import { MAC, fixtureA } from '@/netcore/ipEngine.fixtures';
import { emptyLanState } from '@/netcore/lan';
import type { FrameTrace } from '@/netcore/lan';

type Row = {
  kind: string;
  op?: string;
  src: string;
  dst: string;
  ttl?: number;
};

/** One line per trace: what the frame is, who sent it to whom, and its TTL. */
function digest(traces: FrameTrace[]): Row[] {
  return traces.map((t) => {
    const p = t.frame.payload;
    const row: Row = {
      kind: p.kind,
      src: t.frame.src,
      dst: t.frame.dst,
    };
    if ('op' in p) row.op = p.op;
    if ('ttl' in p && p.ttl !== undefined) row.ttl = p.ttl;
    return row;
  });
}

const BCAST = 'ff:ff:ff:ff:ff:ff';

describe('ipPing across two routers (fixture A)', () => {
  const result = ipPing(fixtureA(), emptyLanState(), 'pc1', '192.168.2.10');

  it('reaches PC2 over R1 and R2 in three milliseconds', () => {
    expect(result.outcome).toBe('ok');
    expect(result.path).toEqual(['pc1', 'r1', 'r2', 'pc2']);
    expect(result.rttMs).toBe(3);
    expect(result.replyTtl).toBe(62);
    expect(result.state.now).toBe(1);
  });

  it('sends twelve frames, each hop with fresh MACs and a lower TTL', () => {
    expect(digest(result.traces)).toEqual([
      { kind: 'arp', op: 'request', src: MAC.pc1, dst: BCAST },
      { kind: 'arp', op: 'reply', src: MAC.r1eth0, dst: MAC.pc1 },
      {
        kind: 'icmp-echo',
        op: 'request',
        src: MAC.pc1,
        dst: MAC.r1eth0,
        ttl: 64,
      },
      { kind: 'arp', op: 'request', src: MAC.r1eth1, dst: BCAST },
      { kind: 'arp', op: 'reply', src: MAC.r2eth0, dst: MAC.r1eth1 },
      {
        kind: 'icmp-echo',
        op: 'request',
        src: MAC.r1eth1,
        dst: MAC.r2eth0,
        ttl: 63,
      },
      { kind: 'arp', op: 'request', src: MAC.r2eth1, dst: BCAST },
      { kind: 'arp', op: 'reply', src: MAC.pc2, dst: MAC.r2eth1 },
      {
        kind: 'icmp-echo',
        op: 'request',
        src: MAC.r2eth1,
        dst: MAC.pc2,
        ttl: 62,
      },
      {
        kind: 'icmp-echo',
        op: 'reply',
        src: MAC.pc2,
        dst: MAC.r2eth1,
        ttl: 64,
      },
      {
        kind: 'icmp-echo',
        op: 'reply',
        src: MAC.r2eth0,
        dst: MAC.r1eth1,
        ttl: 63,
      },
      {
        kind: 'icmp-echo',
        op: 'reply',
        src: MAC.r1eth0,
        dst: MAC.pc1,
        ttl: 62,
      },
    ]);
  });

  it('asks ARP questions with the right sender and target addresses', () => {
    const arp = result.traces
      .map((t) => t.frame.payload)
      .filter((p) => p.kind === 'arp');
    expect(arp[0]).toMatchObject({
      senderIp: '192.168.1.10',
      targetIp: '192.168.1.1',
    });
    expect(arp[2]).toMatchObject({
      senderIp: '10.0.0.1',
      targetIp: '10.0.0.2',
    });
    expect(arp[4]).toMatchObject({
      senderIp: '192.168.2.1',
      targetIp: '192.168.2.10',
    });
  });

  it('lists the hops with the arrival address and both TTLs', () => {
    expect(result.hops).toHaveLength(4);
    expect(result.hops[0]).toMatchObject({
      device: 'pc1',
      action: 'originate',
      ttlIn: 64,
    });
    expect(result.hops[1]).toEqual({
      device: 'r1',
      action: 'forward',
      inIp: '192.168.1.1',
      inPort: 1,
      outPort: 2,
      nextHop: '10.0.0.2',
      ttlIn: 64,
      ttlOut: 63,
    });
    expect(result.hops[2]).toMatchObject({
      device: 'r2',
      action: 'forward',
      inIp: '10.0.0.2',
      nextHop: '192.168.2.10',
      ttlIn: 63,
      ttlOut: 62,
    });
    expect(result.hops[3]).toMatchObject({
      device: 'pc2',
      action: 'deliver',
      ttlIn: 62,
    });
  });

  it('leaves every device with exactly the ARP entries it learned, all at time 0', () => {
    const c = result.state.arpCaches;
    expect(c.pc1).toEqual([
      { ip: '192.168.1.1', mac: MAC.r1eth0, learnedAt: 0 },
    ]);
    expect(c.r1).toEqual([
      { ip: '10.0.0.2', mac: MAC.r2eth0, learnedAt: 0 },
      { ip: '192.168.1.10', mac: MAC.pc1, learnedAt: 0 },
    ]);
    expect(c.r2).toEqual([
      { ip: '10.0.0.1', mac: MAC.r1eth1, learnedAt: 0 },
      { ip: '192.168.2.10', mac: MAC.pc2, learnedAt: 0 },
    ]);
    expect(c.pc2).toEqual([
      { ip: '192.168.2.1', mac: MAC.r2eth1, learnedAt: 0 },
    ]);
  });

  it('needs no ARP the second time: three requests and three replies', () => {
    const again = ipPing(fixtureA(), result.state, 'pc1', '192.168.2.10');
    expect(again.outcome).toBe('ok');
    expect(again.traces).toHaveLength(6);
    expect(
      again.traces.every((t) => t.frame.payload.kind === 'icmp-echo'),
    ).toBe(true);
    expect(again.state.now).toBe(2);
  });

  it('does not change the network or the state it was given', () => {
    const network = fixtureA();
    const before = JSON.stringify(network);
    const state = emptyLanState();
    ipPing(network, state, 'pc1', '192.168.2.10');
    expect(JSON.stringify(network)).toBe(before);
    expect(state).toEqual(emptyLanState());
  });
});

describe('ipPing with a small TTL', () => {
  it('ttl 1 expires at R1, which answers from its arrival address', () => {
    const r = ipPing(fixtureA(), emptyLanState(), 'pc1', '192.168.2.10', {
      ttl: 1,
    });
    expect(r.outcome).toBe('ttl-exceeded');
    expect(r.errorFrom).toBe('192.168.1.1');
    expect(r.path).toEqual(['pc1', 'r1']);
    expect(r.rttMs).toBe(1);
    const rows = digest(r.traces);
    expect(rows).toHaveLength(4);
    expect(rows[3]).toEqual({
      kind: 'icmp-error',
      src: MAC.r1eth0,
      dst: MAC.pc1,
      ttl: 64,
    });
    expect(r.traces[3]?.frame.payload).toMatchObject({
      icmpType: 'time-exceeded',
      code: 0,
      srcIp: '192.168.1.1',
      dstIp: '192.168.1.10',
      quoted: { dstIp: '192.168.2.10' },
    });
    expect(r.hops.map((h) => h.action)).toEqual(['originate', 'ttl-exceeded']);
    expect(r.hops[1]).toMatchObject({
      device: 'r1',
      ttlIn: 1,
      inIp: '192.168.1.1',
    });
  });

  it('ttl 2 expires at R2 and the error crosses R1 on its way back', () => {
    const r = ipPing(fixtureA(), emptyLanState(), 'pc1', '192.168.2.10', {
      ttl: 2,
    });
    expect(r.outcome).toBe('ttl-exceeded');
    expect(r.errorFrom).toBe('10.0.0.2');
    expect(r.path).toEqual(['pc1', 'r1', 'r2']);
    expect(r.rttMs).toBe(2);
    const errors = digest(r.traces).filter((t) => t.kind === 'icmp-error');
    expect(errors.map((e) => e.ttl)).toEqual([64, 63]);
    expect(errors[1]).toMatchObject({ src: MAC.r1eth0, dst: MAC.pc1 });
  });

  it('ttl 3 is just enough: the request arrives with ttl 1, the reply too', () => {
    const r = ipPing(fixtureA(), emptyLanState(), 'pc1', '192.168.2.10', {
      ttl: 3,
    });
    expect(r.outcome).toBe('ok');
    expect(r.replyTtl).toBe(1);
    expect(r.hops[3]).toMatchObject({ action: 'deliver', ttlIn: 1 });
  });

  it('the default is 64 and 255 works', () => {
    const r = ipPing(fixtureA(), emptyLanState(), 'pc1', '192.168.2.10', {
      ttl: 255,
    });
    expect(r.replyTtl).toBe(253);
  });

  it.each([0, 256, 1.5, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuses ttl %s with a RangeError',
    (ttl) => {
      expect(() =>
        ipPing(fixtureA(), emptyLanState(), 'pc1', '192.168.2.10', { ttl }),
      ).toThrow(RangeError);
    },
  );
});
