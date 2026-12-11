import { describe, expect, it } from 'vitest';
import { ipPing } from '@/netcore/ipEngine';
import type { IpPingOptions } from '@/netcore/ipEngine';
import { MAC, fixtureA, patchDevice } from '@/netcore/ipEngine.fixtures';
import { emptyLanState } from '@/netcore/lan';
import type { Network } from '@/netcore/network';

const ping = (
  network: Network,
  target: string,
  from = 'pc1',
  opts?: IpPingOptions,
) => ipPing(network, emptyLanState(), from, target, opts);

const kinds = (r: ReturnType<typeof ping>): string[] =>
  r.traces.map((t) => t.frame.payload.kind);

describe('ICMP errors from routers', () => {
  it('no route at R1: network unreachable, from the arrival interface', () => {
    const network = patchDevice(fixtureA(), 'r1', { routes: [] });
    const r = ping(network, '192.168.2.10');
    expect(r.outcome).toBe('net-unreachable');
    expect(r.errorFrom).toBe('192.168.1.1');
    expect(r.path).toEqual(['pc1', 'r1']);
    expect(r.hops.map((h) => h.action)).toEqual(['originate', 'no-route']);
    const error = r.traces.at(-1)?.frame.payload;
    expect(error).toMatchObject({ icmpType: 'dest-unreachable', code: 0 });
  });

  it('no ARP answer for the last hop: host unreachable from R2, R1 forwarded once', () => {
    const r = ping(fixtureA(), '192.168.2.99');
    expect(r.outcome).toBe('host-unreachable');
    expect(r.errorFrom).toBe('10.0.0.2');
    expect(r.hops.filter((h) => h.action === 'forward')).toHaveLength(1);
    expect(r.hops.at(-1)).toMatchObject({
      device: 'r2',
      action: 'arp-failed',
      ttlIn: 63,
    });
    expect(r.traces.at(-1)?.frame.payload).toMatchObject({
      icmpType: 'dest-unreachable',
      code: 1,
      srcIp: '10.0.0.2',
    });
    expect(r.rttMs).toBe(2);
  });

  it('a router with icmp off forwards but stays silent about a missing route', () => {
    const network = patchDevice(
      patchDevice(fixtureA(), 'r1', { routes: [] }),
      'r1',
      { icmp: false },
    );
    const r = ping(network, '192.168.2.10');
    expect(r.outcome).toBe('no-reply');
    expect(kinds(r)).not.toContain('icmp-error');
  });

  it('R2 with icmp off drops an expired packet without a word', () => {
    const r = ping(
      patchDevice(fixtureA(), 'r2', { icmp: false }),
      '192.168.2.10',
      'pc1',
      { ttl: 2 },
    );
    expect(r.outcome).toBe('no-reply');
    expect(r.errorFrom).toBeUndefined();
    expect(kinds(r)).not.toContain('icmp-error');
    expect(r.path).toEqual([]);
  });

  it('never sends an error about an error: no route for the error means silence', () => {
    // ttl 2 expires at R2, but R2 has no way back to 192.168.1.0/24
    const network = patchDevice(fixtureA(), 'r2', { routes: [] });
    const r = ping(network, '192.168.2.10', 'pc1', { ttl: 2 });
    expect(r.outcome).toBe('no-reply');
    expect(kinds(r)).not.toContain('icmp-error');
  });
});

describe('failures at the sender', () => {
  it('no gateway for an outside target is no-route', () => {
    const network = patchDevice(fixtureA(), 'pc1', { gateway: undefined });
    expect(ping(network, '192.168.2.10').outcome).toBe('no-route');
    expect(ping(network, '192.168.2.10').traces).toHaveLength(0);
  });

  it('a gateway outside the subnet is no gateway', () => {
    const network = patchDevice(fixtureA(), 'pc1', { gateway: '10.9.9.9' });
    expect(ping(network, '192.168.2.10').outcome).toBe('no-route');
  });

  it('a gateway nobody owns is arp-failed', () => {
    const network = patchDevice(fixtureA(), 'pc1', {
      gateway: '192.168.1.254',
    });
    const r = ping(network, '192.168.2.10');
    expect(r.outcome).toBe('arp-failed');
    expect(r.hops).toEqual([
      expect.objectContaining({
        device: 'pc1',
        action: 'arp-failed',
        nextHop: '192.168.1.254',
      }),
    ]);
  });

  it('a mask that makes the far PC look on-link meets a router that does not proxy', () => {
    const network = patchDevice(fixtureA(), 'pc1', { mask: '255.255.0.0' });
    const r = ping(network, '192.168.2.10');
    expect(r.outcome).toBe('arp-failed');
    expect(r.traces).toHaveLength(1);
  });

  it('own address and loopback are self, with no frames', () => {
    for (const target of ['192.168.1.10', '127.0.0.1', '127.9.9.9']) {
      const r = ping(fixtureA(), target);
      expect(r.outcome).toBe('self');
      expect(r.path).toEqual(['pc1']);
      expect(r.traces).toHaveLength(0);
      expect(r.state.now).toBe(1);
    }
  });

  it('bad targets, unknown senders and a router as sender', () => {
    for (const target of [
      '999.1.1.1',
      '0.0.0.0',
      '',
      '1.2.3',
      ' 192.168.2.10',
    ]) {
      expect(ping(fixtureA(), target).outcome).toBe('bad-target');
    }
    expect(ping(fixtureA(), '192.168.2.10', 'nobody').outcome).toBe(
      'no-ip-config',
    );
    expect(ping(fixtureA(), '192.168.2.10', 'r1').outcome).toBe('no-ip-config');
    const dhcp = patchDevice(fixtureA(), 'pc1', { dhcp: true });
    expect(ping(dhcp, '192.168.2.10').outcome).toBe('no-ip-config');
  });

  it('an unplugged sender has no route', () => {
    const network = { ...fixtureA(), links: fixtureA().links.slice(1) };
    expect(ping(network, '192.168.2.10').outcome).toBe('no-route');
  });
});

describe('replies that cannot come back', () => {
  it('PC2 with no gateway gets the request but cannot answer', () => {
    const network = patchDevice(fixtureA(), 'pc2', { gateway: undefined });
    const r = ping(network, '192.168.2.10');
    expect(r.outcome).toBe('no-reply');
    expect(r.path).toEqual([]);
    expect(r.rttMs).toBe(0);
    expect(
      r.traces.filter((t) => t.frame.payload.kind === 'icmp-echo'),
    ).toHaveLength(3);
  });
});

describe('pinging a router', () => {
  it('its far interface address answers: path ends at the router', () => {
    const r = ping(fixtureA(), '10.0.0.2');
    expect(r.outcome).toBe('ok');
    expect(r.path).toEqual(['pc1', 'r1', 'r2']);
    expect(r.rttMs).toBe(2);
    expect(r.hops.at(-1)).toMatchObject({
      device: 'r2',
      action: 'deliver',
      inIp: '10.0.0.2',
    });
    expect(r.replyTtl).toBe(63);
  });

  it('answers for any of its own addresses, even the one on the far side', () => {
    const r = ping(fixtureA(), '192.168.2.1');
    expect(r.outcome).toBe('ok');
    expect(r.path).toEqual(['pc1', 'r1', 'r2']);
  });

  it('the first router on the way answers for itself with the shorter trip', () => {
    const r = ping(fixtureA(), '192.168.1.1');
    expect(r.outcome).toBe('ok');
    expect(r.path).toEqual(['pc1', 'r1']);
    expect(r.replyTtl).toBe(64);
    expect(r.traces).toHaveLength(4);
  });

  it('with icmp off a router does not answer pings to itself', () => {
    const network = patchDevice(fixtureA(), 'r2', { icmp: false });
    expect(ping(network, '10.0.0.2').outcome).toBe('no-reply');
  });

  it('a router that forwards with icmp off is still passed through', () => {
    const network = patchDevice(fixtureA(), 'r1', { icmp: false });
    expect(ping(network, '192.168.2.10').outcome).toBe('ok');
  });
});

describe('the MAC addresses are not reused', () => {
  it('every forwarded frame is a new frame from the exit interface', () => {
    const r = ping(fixtureA(), '192.168.2.10');
    const request = r.traces
      .map((t) => t.frame)
      .filter(
        (f) => f.payload.kind === 'icmp-echo' && f.payload.op === 'request',
      );
    expect(request.map((f) => [f.src, f.dst])).toEqual([
      [MAC.pc1, MAC.r1eth0],
      [MAC.r1eth1, MAC.r2eth0],
      [MAC.r2eth1, MAC.pc2],
    ]);
  });
});

describe('the other direction', () => {
  it('PC2 pings PC1: R2 answers ARP from its second interface, R1 from its second', () => {
    const r = ping(fixtureA(), '192.168.1.10', 'pc2');
    expect(r.outcome).toBe('ok');
    expect(r.path).toEqual(['pc2', 'r2', 'r1', 'pc1']);
    const arpReplies = r.traces
      .map((t) => t.frame)
      .filter((f) => f.payload.kind === 'arp' && f.payload.op === 'reply');
    expect(arpReplies.map((f) => f.src)).toEqual([
      MAC.r2eth1,
      MAC.r1eth1,
      MAC.pc1,
    ]);
    expect(r.state.arpCaches.r2).toEqual([
      { ip: '10.0.0.1', mac: MAC.r1eth1, learnedAt: 0 },
      { ip: '192.168.2.10', mac: MAC.pc2, learnedAt: 0 },
    ]);
  });

  it('a host that gets a frame for its MAC but another IP does not deliver or answer it', () => {
    const network = patchDevice(fixtureA(), 'r1', {
      routes: [
        { id: 'd', dest: '0.0.0.0', mask: '0.0.0.0', nextHop: '192.168.1.10' },
      ],
    });
    const r = ping(network, '172.16.0.5');
    expect(r.hops.some((h) => h.action === 'deliver')).toBe(false);
    expect(
      r.traces.some(
        (t) =>
          t.frame.payload.kind === 'icmp-echo' &&
          t.frame.payload.op === 'reply',
      ),
    ).toBe(false);
  });
});
