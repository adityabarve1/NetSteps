import { describe, expect, it } from 'vitest';
import { dhcpAcquire, dhcpRelease } from '@/netcore/dhcpEngine';
import type { DhcpPayload } from '@/netcore/frames';
import { hostConfig } from '@/netcore/hostConfig';
import { ipPing } from '@/netcore/ipEngine';
import { emptyLanState } from '@/netcore/lanFrames';
import type { FrameTrace } from '@/netcore/lanFrames';
import type { LanState } from '@/netcore/lanFrames';
import { configure, withoutLink } from '@/netcore/lan.fixtures';
import type { Network } from '@/netcore/network';
import { link, router } from '@/netcore/network.fixtures';
import { POOL, client, dhcpFixture } from '@/netcore/dhcpEngine.fixtures';

const R1_MAC = '00:00:5e:00:53:a1';
const BROADCAST = 'ff:ff:ff:ff:ff:ff';

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('expected a value');
  return value;
}

function acquire(network: Network, id: string, state = emptyLanState()) {
  return dhcpAcquire(network, state, id);
}

function cfg(network: Network, state: LanState, id: string) {
  const d = must(network.devices.find((x) => x.id === id));
  return hostConfig(network, state, d);
}

function payloadOf(r: { traces: FrameTrace[] }, i: number): DhcpPayload {
  const p = must(r.traces[i]).frame.payload;
  if (p.kind !== 'dhcp') throw new Error('expected a DHCP payload');
  return p;
}

/** The fixture plus a third DHCP client on Switch1 port 5 (MAC ...:03). */
function withPc3(base: Network): Network {
  return {
    devices: [...base.devices, client('pc3')],
    links: [...base.links, link('pc3', 'sw1', 'pc3~sw1', { bPort: 5 })],
  };
}

describe('dhcpAcquire on fixture C', () => {
  const network = dhcpFixture();
  const first = acquire(network, 'pc1');

  it('binds pc1 to the lowest address of the pool', () => {
    expect(first.outcome).toBe('bound');
    expect(first.lease).toEqual({
      ip: '192.168.1.100',
      mask: '255.255.255.0',
      gateway: '192.168.1.1',
      dns: '192.168.1.1',
      serverIp: '192.168.1.1',
      serverId: 'r1',
      leaseSeconds: 600,
      acquiredAt: 0,
    });
    expect(first.state.dhcpClients.pc1).toEqual(first.lease);
    expect(first.state.dhcpBindings.r1).toEqual([
      {
        mac: '00:00:5e:00:53:01',
        ip: '192.168.1.100',
        acquiredAt: 0,
        leaseSeconds: 600,
      },
    ]);
  });

  it('sends DISCOVER, OFFER, REQUEST, ACK as four frames in that order', () => {
    expect(first.traces).toHaveLength(4);
    expect(first.traces.map((_, i) => payloadOf(first, i).msg)).toEqual([
      'discover',
      'offer',
      'request',
      'ack',
    ]);
  });

  it('DISCOVER is a broadcast from 0.0.0.0 to 255.255.255.255 that the switch floods', () => {
    const t = must(first.traces[0]);
    expect(t.frame.dst).toBe(BROADCAST);
    expect(t.frame.src).toBe('00:00:5e:00:53:01');
    const p = payloadOf(first, 0);
    expect([p.srcIp, p.dstIp, p.clientMac]).toEqual([
      '0.0.0.0',
      '255.255.255.255',
      '00:00:5e:00:53:01',
    ]);
    const flood = t.hops.find((h) => h.device === 'sw1');
    expect(flood).toMatchObject({ action: 'flooded', outPorts: [1, 3] });
    expect(t.hops.find((h) => h.device === 'r1')).toMatchObject({
      action: 'accepted',
      inPort: 1,
    });
  });

  it('OFFER is unicast to the client MAC and carries the offered address', () => {
    const t = must(first.traces[1]);
    expect(t.frame.dst).toBe('00:00:5e:00:53:01');
    expect(t.frame.src).toBe(R1_MAC);
    expect(t.deliveredTo).toEqual(['pc1']);
    const p = payloadOf(first, 1);
    expect(p).toMatchObject({
      srcIp: '192.168.1.1',
      dstIp: '192.168.1.100',
      yiaddr: '192.168.1.100',
      serverId: '192.168.1.1',
    });
  });

  it('REQUEST is a broadcast that names the chosen server and the address', () => {
    expect(must(first.traces[2]).frame.dst).toBe(BROADCAST);
    expect(payloadOf(first, 2)).toMatchObject({
      serverId: '192.168.1.1',
      requestedIp: '192.168.1.100',
      srcIp: '0.0.0.0',
      dstIp: '255.255.255.255',
    });
  });

  it('ACK is unicast with the mask, gateway, dns and lease length', () => {
    expect(must(first.traces[3]).frame.dst).toBe('00:00:5e:00:53:01');
    expect(payloadOf(first, 3)).toMatchObject({
      yiaddr: '192.168.1.100',
      mask: '255.255.255.0',
      gateway: '192.168.1.1',
      dns: '192.168.1.1',
      leaseSeconds: 600,
    });
  });

  it('the other client sends nothing and the client gains no ARP entry', () => {
    expect(first.traces.every((t) => t.frame.payload.kind === 'dhcp')).toBe(
      true,
    );
    expect(first.state.arpCaches.pc1 ?? []).toEqual([]);
    expect(first.state.now).toBe(0);
  });

  it('gives the second client the next address and lets them ping each other', () => {
    const second = acquire(network, 'pc2', first.state);
    expect(second.lease?.ip).toBe('192.168.1.101');
    expect(cfg(network, second.state, 'pc1')).toMatchObject({
      source: 'dhcp',
      ip: '192.168.1.100',
    });
    expect(ipPing(network, second.state, 'pc1', '192.168.1.101').outcome).toBe(
      'ok',
    );
    expect(ipPing(network, second.state, 'pc2', '192.168.1.100').outcome).toBe(
      'ok',
    );
  });

  it('keeps the same address when the client acquires again', () => {
    const again = acquire(network, 'pc1', first.state);
    expect(again.outcome).toBe('bound');
    expect(again.lease?.ip).toBe('192.168.1.100');
    expect(again.state.dhcpBindings.r1).toHaveLength(1);
  });

  it('does not change the state it was given', () => {
    const s = emptyLanState();
    const copy = JSON.stringify(s);
    acquire(network, 'pc1', s);
    expect(JSON.stringify(s)).toBe(copy);
  });
});

describe('dhcpRelease', () => {
  const network = dhcpFixture();
  const one = acquire(network, 'pc1').state;

  it('gives the address back: no configuration, and the next client reuses it', () => {
    const r = dhcpRelease(network, one, 'pc1');
    expect(r.outcome).toBe('released');
    expect(r.state.dhcpClients.pc1).toBeUndefined();
    expect(r.state.dhcpBindings.r1 ?? []).toEqual([]);
    expect(cfg(network, r.state, 'pc1')).toBeNull();
    expect(must(r.traces[0]).frame.dst).toBe(R1_MAC);
    expect(payloadOf(r, 0)).toMatchObject({
      msg: 'release',
      srcIp: '192.168.1.100',
      dstIp: '192.168.1.1',
    });
    const next = acquire(network, 'pc2', r.state);
    expect(next.lease?.ip).toBe('192.168.1.100');
  });

  it('removes the lease even when the server cannot hear it, and keeps the binding', () => {
    const cut = withoutLink(network, 'r1~sw1');
    const r = dhcpRelease(cut, one, 'pc1');
    expect(r.outcome).toBe('released');
    expect(r.state.dhcpClients.pc1).toBeUndefined();
    expect(r.state.dhcpBindings.r1).toHaveLength(1);
  });

  it('says there was nothing to release, and refuses a non-client', () => {
    expect(dhcpRelease(network, emptyLanState(), 'pc1').outcome).toBe(
      'no-lease',
    );
    expect(dhcpRelease(network, one, 'r1').outcome).toBe('not-a-client');
    expect(dhcpRelease(network, one, 'ghost').outcome).toBe('not-a-client');
  });
});

describe('no answer from any server', () => {
  it('a full pool gives no-offer and the client falls back to a link-local address', () => {
    const network = withPc3(dhcpFixture({ poolEnd: '192.168.1.101' }));
    let s = acquire(network, 'pc1').state;
    s = acquire(network, 'pc2', s).state;
    const third = acquire(network, 'pc3', s);
    expect(third.outcome).toBe('no-offer');
    expect(third.lease).toBeUndefined();
    expect(third.traces).toHaveLength(1);
    expect(cfg(network, third.state, 'pc3')).toEqual({
      source: 'link-local',
      ip: '169.254.83.3',
      mask: '255.255.0.0',
    });
    expect(ipPing(network, third.state, 'pc3', '192.168.1.100').outcome).toBe(
      'no-route',
    );
  });

  it('a pc with no cable gets no-server and a link-local address', () => {
    const network = withoutLink(dhcpFixture(), 'pc1~sw1');
    const r = acquire(network, 'pc1');
    expect(r.outcome).toBe('no-server');
    expect(r.traces).toEqual([]);
    expect(cfg(network, r.state, 'pc1')?.source).toBe('link-local');
  });

  it('a server that is only reachable through a router is never heard', () => {
    const network: Network = {
      devices: [
        router('r1', [{ port: 1, ip: '10.0.0.1', mask: '/24' }], {
          dhcpServer: {
            ...POOL,
            poolStart: '10.0.0.100',
            poolEnd: '10.0.0.110',
          },
        }),
        router('r2', [
          { port: 1, ip: '192.168.1.1', mask: '/24' },
          { port: 2, ip: '10.0.0.2', mask: '/24' },
        ]),
        client('pc1'),
      ],
      links: [
        link('pc1', 'r2', 'pc1~r2', { bPort: 1 }),
        link('r2', 'r1', 'r2~r1', { aPort: 2, bPort: 1 }),
      ],
    };
    const r = acquire(network, 'pc1');
    expect(r.outcome).toBe('no-server');
    expect(must(r.traces[0]).deliveredTo).toEqual(['r2']);
    expect(r.traces).toHaveLength(1);
  });

  it('refuses a pc that is not set to obtain an address automatically', () => {
    const network = configure(dhcpFixture(), 'pc1', { dhcp: false });
    const r = acquire(network, 'pc1');
    expect(r.outcome).toBe('not-a-client');
    expect(r.traces).toEqual([]);
    expect(r.state.dhcpClients).toEqual({});
  });

  it('refuses a router, a switch and an unknown id', () => {
    for (const id of ['r1', 'sw1', 'ghost']) {
      expect(acquire(dhcpFixture(), id).outcome).toBe('not-a-client');
    }
  });
});
