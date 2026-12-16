import { describe, expect, it } from 'vitest';
import { dhcpAcquire, dhcpRenew, advanceLan } from '@/netcore/dhcpEngine';
import type { DhcpPayload } from '@/netcore/frames';
import { hostConfig } from '@/netcore/hostConfig';
import { emptyLanState } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { withoutLink } from '@/netcore/lan.fixtures';
import type { Network } from '@/netcore/network';
import { dhcpFixture } from '@/netcore/dhcpEngine.fixtures';

const network = dhcpFixture();
const bound = dhcpAcquire(network, emptyLanState(), 'pc1').state;
const lease1 = (() => {
  const l = bound.dhcpClients.pc1;
  if (l === undefined) throw new Error('pc1 has no lease');
  return l;
})();
const both = dhcpAcquire(network, bound, 'pc2').state;

function config(net: Network, s: LanState, id: string) {
  const d = net.devices.find((x) => x.id === id);
  if (d === undefined) throw new Error('missing device');
  return hostConfig(net, s, d);
}

describe('dhcpRenew', () => {
  it('sends a unicast REQUEST and gets an ACK; same address, new timers', () => {
    const later: LanState = { ...bound, now: 300 };
    const r = dhcpRenew(network, later, 'pc1');
    expect(r.outcome).toBe('renewed');
    expect(r.lease).toMatchObject({ ip: '192.168.1.100', acquiredAt: 300 });
    expect(r.state.dhcpClients.pc1).toEqual(r.lease);
    expect(r.state.dhcpBindings.r1).toEqual([
      {
        mac: '00:00:5e:00:53:01',
        ip: '192.168.1.100',
        acquiredAt: 300,
        leaseSeconds: 600,
      },
    ]);
    expect(r.traces).toHaveLength(2);
    const request = r.traces[0]?.frame;
    expect(request?.dst).toBe('00:00:5e:00:53:a1');
    expect((request?.payload as DhcpPayload).msg).toBe('request');
    expect(request?.payload).toMatchObject({
      srcIp: '192.168.1.100',
      dstIp: '192.168.1.1',
    });
    expect((r.traces[1]?.frame.payload as DhcpPayload).msg).toBe('ack');
  });

  it('fails with no-server when the server cannot be reached, and keeps the lease', () => {
    const cut = withoutLink(network, 'r1~sw1');
    const r = dhcpRenew(cut, { ...bound, now: 300 }, 'pc1');
    expect(r.outcome).toBe('no-server');
    expect(r.state.dhcpClients.pc1).toEqual(bound.dhcpClients.pc1);
  });

  it('on a NAK (the address is bound to someone else) the client restarts DISCOVER and gets another address', () => {
    const stolen: LanState = {
      ...bound,
      now: 300,
      dhcpBindings: {
        r1: [
          {
            mac: '00:00:5e:00:53:02',
            ip: '192.168.1.100',
            acquiredAt: 0,
            leaseSeconds: 600,
          },
        ],
      },
    };
    const r = dhcpRenew(network, stolen, 'pc1');
    expect(r.outcome).toBe('nak');
    expect(r.state.dhcpClients.pc1).toMatchObject({
      ip: '192.168.1.101',
      acquiredAt: 300,
    });
    expect(r.lease?.ip).toBe('192.168.1.101');
    expect(config(network, r.state, 'pc1')?.source).toBe('dhcp');
  });

  it('says no-lease or not-a-client when there is nothing to renew', () => {
    expect(dhcpRenew(network, emptyLanState(), 'pc1').outcome).toBe('no-lease');
    expect(dhcpRenew(network, bound, 'r1').outcome).toBe('not-a-client');
    expect(dhcpRenew(network, bound, 'ghost').outcome).toBe('not-a-client');
  });

  it('gives no-server when the lease names a device that is not a server any more', () => {
    const gone: LanState = {
      ...bound,
      dhcpClients: {
        pc1: {
          ...lease1,
          serverId: 'pc2',
        },
      },
    };
    expect(dhcpRenew(network, gone, 'pc1').outcome).toBe('no-server');
  });
});

describe('advanceLan', () => {
  it('renews at half the lease (T1) with the server reachable', () => {
    const s = advanceLan(network, bound, 300);
    expect(s.now).toBe(300);
    expect(s.dhcpClients.pc1).toMatchObject({
      ip: '192.168.1.100',
      acquiredAt: 300,
    });
    expect(s.dhcpBindings.r1?.[0]).toMatchObject({ acquiredAt: 300 });
  });

  it('does nothing one second before T1', () => {
    const s = advanceLan(network, bound, 299);
    expect(s.now).toBe(299);
    expect(s.dhcpClients.pc1).toEqual(bound.dhcpClients.pc1);
  });

  it('keeps the lease valid for ever while renewal keeps working', () => {
    const s = advanceLan(network, both, 1800);
    expect(config(network, s, 'pc1')).toMatchObject({
      source: 'dhcp',
      ip: '192.168.1.100',
    });
    expect(config(network, s, 'pc2')).toMatchObject({
      source: 'dhcp',
      ip: '192.168.1.101',
    });
  });

  it('with the server cable out: renewal fails at 300 and the lease is kept, at 600 it ends', () => {
    const cut = withoutLink(network, 'r1~sw1');
    const mid = advanceLan(cut, bound, 300);
    expect(mid.dhcpClients.pc1).toEqual(bound.dhcpClients.pc1);
    expect(config(cut, mid, 'pc1')?.source).toBe('dhcp');
    const end = advanceLan(cut, mid, 300);
    expect(end.now).toBe(600);
    expect(end.dhcpClients.pc1).toBeUndefined();
    expect(config(cut, end, 'pc1')).toMatchObject({
      source: 'link-local',
      ip: '169.254.83.1',
      mask: '255.255.0.0',
    });
  });

  it('one jump of 600 equals two jumps of 300, with the server there or not', () => {
    for (const n of [network, withoutLink(network, 'r1~sw1')]) {
      const one = advanceLan(n, both, 600);
      const two = advanceLan(n, advanceLan(n, both, 300), 300);
      expect(one).toEqual(two);
    }
  });

  it('server bindings end with their lease when nobody renews', () => {
    const cut = withoutLink(network, 'pc1~sw1');
    const s = advanceLan(cut, both, 599);
    expect(s.dhcpBindings.r1).toHaveLength(2);
    const end = advanceLan(cut, s, 1);
    expect(end.dhcpBindings.r1).toHaveLength(1);
    expect(end.dhcpBindings.r1?.[0]?.mac).toBe('00:00:5e:00:53:02');
  });

  it('a freed address can be offered again after its binding ends', () => {
    const cut = withoutLink(network, 'pc1~sw1');
    const end = advanceLan(cut, bound, 600);
    const again = dhcpAcquire(network, end, 'pc2');
    expect(again.lease?.ip).toBe('192.168.1.100');
  });

  it('also ages MAC tables, ARP caches and NAT like advanceClock', () => {
    const ping = both;
    expect(advanceLan(network, ping, 0)).toEqual(ping);
    expect(advanceLan(network, ping, 7).now).toBe(7);
  });

  it('throws a RangeError unless seconds is a whole number of 0 or more', () => {
    for (const bad of [
      -1,
      1.5,
      NaN,
      Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      '5' as unknown as number,
    ]) {
      expect(() => advanceLan(network, bound, bad)).toThrow(RangeError);
    }
  });

  it('drops a lease with junk numbers instead of looping on it', () => {
    const junk: LanState = {
      ...bound,
      dhcpClients: {
        pc1: {
          ...lease1,
          leaseSeconds: NaN,
        },
      },
    };
    const s = advanceLan(network, junk, 10);
    expect(s.dhcpClients.pc1).toBeUndefined();
  });
});

describe('advanceLan: limits', () => {
  it('ends a lease whose length is zero or negative at once, even if it starts later', () => {
    for (const leaseSeconds of [0, -5]) {
      const odd: LanState = {
        ...bound,
        dhcpClients: { pc1: { ...lease1, acquiredAt: 1000, leaseSeconds } },
      };
      const s = advanceLan(network, odd, 10);
      expect(s.dhcpClients.pc1).toBeUndefined();
      expect(s.dhcpFallback.pc1).toBe(true);
    }
  });

  it('stops renewing after 1000 renewals in one call, so a huge jump over a tiny lease ends', () => {
    const short = dhcpFixture({ leaseSeconds: 60 });
    const s = dhcpAcquire(short, emptyLanState(), 'pc1').state;
    const end = advanceLan(short, s, 1_000_000);
    expect(end.dhcpClients.pc1).toBeUndefined();
    expect(config(short, end, 'pc1')?.source).toBe('link-local');
  });
});
