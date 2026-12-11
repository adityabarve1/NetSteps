import { describe, expect, it } from 'vitest';
import { fixtureA, patchDevice } from '@/netcore/ipEngine.fixtures';
import { emptyLanState } from '@/netcore/lan';
import {
  decideForward,
  echoReply,
  errorFor,
  errorPayload,
  ttlOf,
} from '@/netcore/routerForward';
import type { IpPayload } from '@/netcore/routerForward';

const echo = (dstIp: string, ttl?: number): IpPayload => ({
  kind: 'icmp-echo',
  op: 'request',
  srcIp: '192.168.1.10',
  dstIp,
  seq: 1,
  id: 1000,
  ...(ttl === undefined ? {} : { ttl }),
});

const decide = (payload: IpPayload, id = 'r1', port = 1, net = fixtureA()) =>
  decideForward(net, emptyLanState(), id, port, payload).decision;

describe('decideForward', () => {
  it('forwards with the TTL one lower and the next hop from the route', () => {
    expect(decide(echo('192.168.2.10', 64))).toMatchObject({
      action: 'forward',
      exitPort: 2,
      ttlIn: 64,
      ttlOut: 63,
      translated: false,
    });
    const d = decide(echo('192.168.2.10', 64));
    if (d.action !== 'forward') throw new Error('expected forward');
    expect(d.payload).toMatchObject({ ttl: 63, dstIp: '192.168.2.10' });
    expect(d.nextHop).toBe(0x0a000002);
  });

  it('for a connected network the next hop is the destination itself', () => {
    const d = decide(echo('192.168.2.10', 5), 'r2', 1);
    expect(d).toMatchObject({
      action: 'forward',
      exitPort: 2,
      nextHop: 0xc0a8020a,
    });
  });

  it('a TTL of 1 or less expires, with the arrival interface as the error source', () => {
    for (const ttl of [1, 0, -3, Number.NaN]) {
      expect(decide(echo('192.168.2.10', ttl))).toEqual({
        action: 'ttl-exceeded',
        error: { icmpType: 'time-exceeded', code: 0, from: '192.168.1.1' },
      });
    }
    expect(decide(echo('192.168.1.10', 1), 'r2', 1)).toMatchObject({
      error: { from: '10.0.0.2' },
    });
  });

  it('an echo with no TTL (a Phase 2 frame) counts as 64', () => {
    expect(ttlOf(echo('1.1.1.1'))).toBe(64);
    expect(decide(echo('192.168.2.10'))).toMatchObject({
      ttlIn: 64,
      ttlOut: 63,
    });
  });

  it('there is no error about an error', () => {
    const error = errorPayload(
      { icmpType: 'time-exceeded', code: 0, from: '10.0.0.2' },
      echo('192.168.2.10', 1),
    );
    expect(decide({ ...error, ttl: 1 })).toEqual({
      action: 'ttl-exceeded',
      error: null,
    });
    expect(decide({ ...error, dstIp: '172.16.0.1' })).toEqual({
      action: 'no-route',
      error: null,
    });
  });

  it('a router with icmp off says nothing, but still forwards', () => {
    const quiet = patchDevice(fixtureA(), 'r1', { icmp: false });
    expect(decide(echo('192.168.2.10', 1), 'r1', 1, quiet)).toEqual({
      action: 'ttl-exceeded',
      error: null,
    });
    expect(decide(echo('192.168.2.10', 9), 'r1', 1, quiet).action).toBe(
      'forward',
    );
  });

  it('no route is network unreachable from the arrival interface', () => {
    expect(decide(echo('172.16.0.1', 9))).toEqual({
      action: 'no-route',
      error: { icmpType: 'dest-unreachable', code: 0, from: '192.168.1.1' },
    });
  });

  it('own addresses make the router the target, on any interface, whatever the TTL', () => {
    expect(decide(echo('192.168.2.1', 1), 'r2', 1)).toEqual({
      action: 'local',
      ownIp: '192.168.2.1',
      answers: true,
    });
    expect(decide(echo('10.0.0.1', 1), 'r1', 1)).toEqual({
      action: 'local',
      ownIp: '10.0.0.1',
      answers: true,
    });
  });

  it('only echo requests are answered', () => {
    const reply: IpPayload = { ...echo('10.0.0.1'), op: 'reply' } as IpPayload;
    expect(decide(reply, 'r1')).toMatchObject({
      action: 'local',
      answers: false,
    });
  });

  it('unparseable destinations are dropped without an error', () => {
    expect(decide(echo('not-an-ip', 9))).toEqual({
      action: 'no-route',
      error: null,
    });
  });

  it('a router that does not exist drops everything', () => {
    expect(decide(echo('192.168.2.10', 9), 'nobody')).toEqual({
      action: 'no-route',
      error: null,
    });
  });
});

describe('error packets', () => {
  it('addresses the sender, quotes the original and starts with TTL 64', () => {
    const spec = errorFor(
      fixtureA(),
      'r1',
      1,
      echo('192.168.2.10', 1),
      'time-exceeded',
      0,
    );
    expect(spec).toEqual({
      icmpType: 'time-exceeded',
      code: 0,
      from: '192.168.1.1',
    });
    if (spec === null) throw new Error('expected a spec');
    expect(errorPayload(spec, echo('192.168.2.10', 1))).toEqual({
      kind: 'icmp-error',
      icmpType: 'time-exceeded',
      code: 0,
      srcIp: '192.168.1.1',
      dstIp: '192.168.1.10',
      ttl: 64,
      quoted: {
        srcIp: '192.168.1.10',
        dstIp: '192.168.2.10',
        seq: 1,
        id: 1000,
      },
    });
  });

  it('an interface with no address cannot send one', () => {
    const net = patchDevice(fixtureA(), 'r1', {
      interfaces: [{ port: 1, mac: '00:00:5e:00:53:11' }],
    });
    expect(
      errorFor(net, 'r1', 1, echo('1.1.1.1', 1), 'time-exceeded', 0),
    ).toBeNull();
  });

  it('an echo reply swaps the addresses and keeps the identifier', () => {
    const req = echo('10.0.0.1') as Extract<IpPayload, { kind: 'icmp-echo' }>;
    expect(echoReply(req, 128)).toEqual({
      kind: 'icmp-echo',
      op: 'reply',
      srcIp: '10.0.0.1',
      dstIp: '192.168.1.10',
      seq: 1,
      ttl: 128,
      id: 1000,
    });
  });
});

describe('no route versus a used-up TTL', () => {
  it('reports no route first, as Linux does, so a traceroute row 1 can say unreachable', () => {
    expect(decide(echo('172.16.0.1', 1))).toEqual({
      action: 'no-route',
      error: { icmpType: 'dest-unreachable', code: 0, from: '192.168.1.1' },
    });
    expect(decide(echo('192.168.2.10', 1)).action).toBe('ttl-exceeded');
  });
});
